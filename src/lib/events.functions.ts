import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { publicClient } from "./public-client.server";

export interface EventItem {
  id: string;
  title: string;
  description: string;
  location: string;
  starts_at: string;
  ends_at: string | null;
  is_public: boolean;
}

const cols = "id, title, description, location, starts_at, ends_at, is_public";

/** Upcoming public dates for the website. */
export const listPublicEvents = createServerFn({ method: "GET" }).handler(
  async (): Promise<EventItem[]> => {
    const since = new Date(Date.now() - 12 * 3600_000).toISOString();
    const { data, error } = await publicClient()
      .from("events")
      .select(cols)
      .eq("is_public", true)
      .gte("starts_at", since)
      .order("starts_at")
      .order("id")
      .limit(50);
    if (error) {
      console.error("listPublicEvents failed", error);
      return [];
    }
    return data;
  },
);

/** All dates (internal and public) for the members' calendar. */
export const listEvents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<EventItem[]> => {
    const since = new Date(Date.now() - 400 * 86_400_000).toISOString();
    const { data, error } = await context.supabase
      .from("events")
      .select(cols)
      .gte("starts_at", since)
      .order("starts_at")
      .order("id")
      .limit(1000);
    if (error) throw new Error(error.message);
    return data;
  });

const eventInput = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1).max(200),
  description: z.string().max(5000),
  location: z.string().max(300),
  starts_at: z.string().datetime({ offset: true }),
  ends_at: z.string().datetime({ offset: true }).nullable(),
  is_public: z.boolean(),
});

export const saveEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => eventInput.parse(d))
  .handler(async ({ data, context }) => {
    const { id, ...fields } = data;
    const q = id
      ? context.supabase.from("events").update(fields).eq("id", id).select("id")
      : context.supabase.from("events").insert({ ...fields, created_by: context.userId }).select("id");
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    if (rows.length === 0) throw new Error("Der Termin konnte nicht gespeichert werden.");
    return { ok: true };
  });

export const deleteEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("events").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
