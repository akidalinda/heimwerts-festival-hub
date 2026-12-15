import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { publicClient } from "./public-client.server";

export type Content = Record<string, string>;

/** Editable texts and images of the given page groups, by key. */
export const getContent = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ groups: z.array(z.string().max(40)).min(1).max(8) }).parse(d))
  .handler(async ({ data }): Promise<Content> => {
    const { data: rows, error } = await publicClient()
      .from("site_content")
      .select("key, value")
      .in("grp", data.groups)
      .limit(500);
    if (error) {
      console.error("getContent failed", error);
      return {};
    }
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  });

export interface NewsPost {
  id: string;
  title: string;
  body: string;
  image_url: string;
  published: boolean;
  published_at: string;
}

const newsCols = "id, title, body, image_url, published, published_at";

export const listNews = createServerFn({ method: "GET" }).handler(async (): Promise<NewsPost[]> => {
  const { data, error } = await publicClient()
    .from("news_posts")
    .select(newsCols)
    .eq("published", true)
    .order("published_at", { ascending: false })
    .order("id")
    .limit(30);
  if (error) {
    console.error("listNews failed", error);
    return [];
  }
  return data;
});

export interface ContentRow {
  key: string;
  grp: string;
  label: string;
  type: string;
  value: string;
}

export const listContentRows = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ContentRow[]> => {
    const { data, error } = await context.supabase
      .from("site_content")
      .select("key, grp, label, type, value")
      .order("sort")
      .order("key")
      .limit(500);
    if (error) throw new Error(error.message);
    return data;
  });

export const saveContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        items: z.array(z.object({ key: z.string().max(80), value: z.string().max(60000) })).min(1).max(60),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    for (const item of data.items) {
      const { data: rows, error } = await context.supabase
        .from("site_content")
        .update({ value: item.value, updated_at: new Date().toISOString() })
        .eq("key", item.key)
        .select("key");
      if (error) throw new Error(error.message);
      if (rows.length === 0) throw new Error("Nur die Verwaltung kann Inhalte ändern.");
    }
    return { ok: true };
  });

export const listAllNews = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<NewsPost[]> => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Nur für die Verwaltung.");
    const { data, error } = await context.supabase
      .from("news_posts")
      .select(newsCols)
      .order("published_at", { ascending: false })
      .order("id")
      .limit(500);
    if (error) throw new Error(error.message);
    return data;
  });

const newsInput = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1).max(200),
  body: z.string().max(20000),
  image_url: z.string().max(400),
  published: z.boolean(),
  published_at: z.string().datetime({ offset: true }),
});

export const saveNews = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => newsInput.parse(d))
  .handler(async ({ data, context }) => {
    const { id, ...fields } = data;
    const q = id
      ? context.supabase.from("news_posts").update(fields).eq("id", id).select("id")
      : context.supabase.from("news_posts").insert(fields).select("id");
    const { data: rows, error } = await q;
    if (error || rows.length === 0) {
      if (error) console.error("saveNews failed", error);
      throw new Error("Der Beitrag konnte nicht gespeichert werden.");
    }
    return { ok: true };
  });

export const deleteNews = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("news_posts")
      .delete()
      .eq("id", data.id)
      .select("id");
    if (error) throw new Error(error.message);
    if (rows.length === 0) throw new Error("Nur die Verwaltung kann Beiträge löschen.");
    return { ok: true };
  });
