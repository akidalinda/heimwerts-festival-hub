import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ReminderRepeat } from "./reminders";

export interface Reminder {
  id: string;
  title: string;
  note: string;
  due_date: string;
  repeat: ReminderRepeat;
  recipient_id: string | null;
  created_by: string;
  /** Occurrence dates the signed-in person has ticked off. */
  completed: string[];
}

/** Reminders that concern the signed-in person (their own and those for all members). */
export const listReminders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Reminder[]> => {
    const { supabase, userId } = context;
    const [reminders, completions] = await Promise.all([
      supabase
        .from("reminders")
        .select("id, title, note, due_date, repeat, recipient_id, created_by")
        .order("due_date")
        .order("id")
        .limit(1000),
      supabase
        .from("reminder_completions")
        .select("reminder_id, occurrence_date")
        .eq("user_id", userId)
        .limit(5000),
    ]);
    if (reminders.error) throw new Error(reminders.error.message);
    if (completions.error) throw new Error(completions.error.message);
    const done = new Map<string, string[]>();
    for (const c of completions.data) {
      done.set(c.reminder_id, [...(done.get(c.reminder_id) ?? []), c.occurrence_date]);
    }
    return reminders.data.map((r) => ({ ...r, completed: done.get(r.id) ?? [] }));
  });

const reminderInput = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1).max(200),
  note: z.string().max(2000),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  repeat: z.enum(["none", "monthly", "yearly"]),
  /** null = all members (admins only). */
  recipient_id: z.string().uuid().nullable(),
});

export const saveReminder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => reminderInput.parse(d))
  .handler(async ({ data, context }) => {
    const { id, ...fields } = data;
    const q = id
      ? context.supabase.from("reminders").update(fields).eq("id", id).select("id")
      : context.supabase.from("reminders").insert({ ...fields, created_by: context.userId }).select("id");
    const { data: rows, error } = await q;
    if (error) {
      console.error("saveReminder failed", error);
      throw new Error("Die Erinnerung konnte nicht gespeichert werden. Erinnerungen für andere kann nur die Verwaltung anlegen.");
    }
    if (rows.length === 0) throw new Error("Die Erinnerung konnte nicht gespeichert werden.");
    return { ok: true };
  });

export const deleteReminder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("reminders")
      .delete()
      .eq("id", data.id)
      .select("id");
    if (error) throw new Error(error.message);
    if (rows.length === 0) throw new Error("Diese Erinnerung kann nur löschen, wer sie angelegt hat.");
    return { ok: true };
  });

export const setReminderDone = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        reminder_id: z.string().uuid(),
        occurrence_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        done: z.boolean(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const q = data.done
      ? supabase.from("reminder_completions").upsert(
          { reminder_id: data.reminder_id, user_id: userId, occurrence_date: data.occurrence_date },
          { onConflict: "reminder_id,user_id,occurrence_date", ignoreDuplicates: true },
        )
      : supabase
          .from("reminder_completions")
          .delete()
          .eq("reminder_id", data.reminder_id)
          .eq("user_id", userId)
          .eq("occurrence_date", data.occurrence_date);
    const { error } = await q;
    if (error) throw new Error(error.message);
    return { ok: true };
  });
