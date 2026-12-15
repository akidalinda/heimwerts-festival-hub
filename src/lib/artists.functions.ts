import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { publicClient } from "./public-client.server";

export interface Artist {
  id: string;
  user_id: string | null;
  name: string;
  genre: string;
  tagline: string;
  bio: string;
  website: string;
  instagram: string;
  photo_credit: string;
  images: string[];
  published: boolean;
  updated_at: string;
}

const cols =
  "id, user_id, name, genre, tagline, bio, website, instagram, photo_credit, images, published, updated_at";

export const listArtists = createServerFn({ method: "GET" }).handler(async (): Promise<Artist[]> => {
  const { data, error } = await publicClient()
    .from("artist_profiles")
    .select(cols)
    .eq("published", true)
    .order("name")
    .order("id")
    .limit(500);
  if (error) {
    console.error("listArtists failed", error);
    return [];
  }
  return data;
});

export const getArtist = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }): Promise<Artist | null> => {
    const { data: row, error } = await publicClient()
      .from("artist_profiles")
      .select(cols)
      .eq("id", data.id)
      .eq("published", true)
      .maybeSingle();
    if (error) throw new Error("Das Profil konnte nicht geladen werden.");
    return row;
  });

/** The signed-in artist's own profile, published or not. */
export const getMyArtist = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Artist | null> => {
    const { data, error } = await context.supabase
      .from("artist_profiles")
      .select(cols)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  });

/** Every artist profile, for the content management. */
export const listAllArtists = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Artist[]> => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Nur für die Verwaltung.");
    const { data, error } = await context.supabase
      .from("artist_profiles")
      .select(cols)
      .order("name")
      .order("id")
      .limit(1000);
    if (error) throw new Error(error.message);
    return data;
  });

const artistInput = z.object({
  /** Set by the content management to edit someone else's profile; "new" creates one without an account. */
  id: z.union([z.string().uuid(), z.literal("new")]).optional(),
  name: z.string().trim().min(1).max(120),
  genre: z.string().trim().max(120),
  tagline: z.string().trim().max(240),
  bio: z.string().max(8000),
  website: z.string().trim().max(300),
  instagram: z.string().trim().max(300),
  photo_credit: z.string().trim().max(200),
  images: z.array(z.string().regex(/^(site|artists)\/[\w\-./]+$/)).max(12),
  published: z.boolean(),
});

export const saveArtist = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => artistInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { id, ...fields } = data;
    const row = { ...fields, updated_at: new Date().toISOString() };
    const q =
      id === "new"
        ? supabase.from("artist_profiles").insert(row).select("id")
        : id
          ? supabase.from("artist_profiles").update(row).eq("id", id).select("id")
          : supabase
              .from("artist_profiles")
              .upsert({ ...row, user_id: userId }, { onConflict: "user_id" })
              .select("id");
    if (!id) {
      // Artists may add pictures from their own folder only; ones already on the profile stay.
      const { data: current } = await supabase
        .from("artist_profiles")
        .select("images")
        .eq("user_id", userId)
        .maybeSingle();
      const kept = new Set(current?.images ?? []);
      if (fields.images.some((p) => !kept.has(p) && !p.startsWith(`artists/${userId}/`))) {
        throw new Error("Es können nur eigene Bilder verwendet werden.");
      }
    }
    const { data: rows, error } = await q;
    if (error) {
      console.error("saveArtist failed", error);
      throw new Error("Das Profil konnte nicht gespeichert werden.");
    }
    const saved = rows[0];
    if (!saved) throw new Error("Das Profil konnte nicht gespeichert werden.");
    return { id: saved.id };
  });

export const deleteArtist = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("artist_profiles")
      .delete()
      .eq("id", data.id)
      .select("id");
    if (error) throw new Error(error.message);
    if (rows.length === 0) throw new Error("Nur die Verwaltung kann Profile löschen.");
    return { ok: true };
  });
