import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type AppRole = "admin" | "member" | "artist";

export interface Access {
  userId: string;
  roles: AppRole[];
  displayName: string;
  email: string;
  emailReminders: boolean;
}

/** Who the signed-in person is and which areas they were approved for. */
export const getMyAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Access> => {
    const { supabase, userId } = context;
    const [roles, profile] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", userId),
      supabase
        .from("profiles")
        .select("display_name, email, email_reminders")
        .eq("user_id", userId)
        .maybeSingle(),
    ]);
    if (roles.error) throw new Error(roles.error.message);
    let row = profile.data;
    if (!row) {
      // Sessions that predate the sign-in hook have no profile yet.
      const { getRequest } = await import("@tanstack/react-start/server");
      const { lovable } = await import("@/integrations/lovable.server");
      const session = await lovable.auth.getClientSession({ request: getRequest() });
      const created = await supabase
        .from("profiles")
        .upsert(
          {
            user_id: userId,
            display_name: session?.user.name ?? session?.user.email ?? null,
            email: session?.user.email ?? null,
          },
          { onConflict: "user_id" },
        )
        .select("display_name, email, email_reminders")
        .maybeSingle();
      row = created.data;
    }
    return {
      userId,
      roles: roles.data.map((r) => r.role),
      displayName: row?.display_name ?? row?.email ?? "",
      email: row?.email ?? "",
      emailReminders: row?.email_reminders ?? false,
    };
  });

export const updateMyProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        display_name: z.string().trim().min(1).max(80).optional(),
        email_reminders: z.boolean().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const patch: { user_id: string; display_name?: string; email_reminders?: boolean; updated_at: string } = {
      user_id: context.userId,
      updated_at: new Date().toISOString(),
    };
    if (data.display_name !== undefined) patch.display_name = data.display_name;
    if (data.email_reminders !== undefined) patch.email_reminders = data.email_reminders;
    const { error } = await context.supabase.from("profiles").upsert(patch, { onConflict: "user_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export interface Person {
  user_id: string;
  display_name: string;
  email: string;
  roles: AppRole[];
  created_at: string;
}

/** Everyone with an account plus their roles. Members see it to assign tasks; admins to approve people. */
export const listPeople = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Person[]> => {
    const [profiles, roles] = await Promise.all([
      context.supabase
        .from("profiles")
        .select("user_id, display_name, email, created_at")
        .order("created_at", { ascending: false })
        .order("user_id")
        .limit(1000),
      context.supabase.from("user_roles").select("user_id, role").limit(3000),
    ]);
    if (profiles.error) throw new Error(profiles.error.message);
    if (roles.error) throw new Error(roles.error.message);
    const byUser = new Map<string, AppRole[]>();
    for (const r of roles.data) byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), r.role]);
    return profiles.data.map((p) => ({
      user_id: p.user_id,
      display_name: p.display_name ?? p.email ?? "Ohne Namen",
      email: p.email ?? "",
      roles: byUser.get(p.user_id) ?? [],
      created_at: p.created_at,
    }));
  });

export const setRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        user_id: z.string().uuid(),
        role: z.enum(["admin", "member", "artist"]),
        enabled: z.boolean(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (!isAdmin) throw new Error("Nur die Verwaltung darf Rollen vergeben.");
    if (data.user_id === userId && data.role === "admin" && !data.enabled) {
      throw new Error("Du kannst dir die Verwaltungsrechte nicht selbst entziehen.");
    }
    const q = data.enabled
      ? supabase
          .from("user_roles")
          .upsert({ user_id: data.user_id, role: data.role }, { onConflict: "user_id,role", ignoreDuplicates: true })
      : supabase.from("user_roles").delete().eq("user_id", data.user_id).eq("role", data.role);
    const { error } = await q;
    if (error) throw new Error(error.message);
    return { ok: true };
  });
