import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type TaskStatus = "todo" | "doing" | "done";
export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  due_date: string | null;
  assignee_id: string | null;
  created_by: string;
  updated_at: string;
}

const cols = "id, title, description, status, due_date, assignee_id, created_by, updated_at";

export const listTasks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Task[]> => {
    const { data, error } = await context.supabase
      .from("tasks")
      .select(cols)
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at")
      .order("id")
      .limit(1000);
    if (error) throw new Error(error.message);
    return data;
  });

const taskInput = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1).max(200),
  description: z.string().max(5000),
  status: z.enum(["todo", "doing", "done"]),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  assignee_id: z.string().uuid().nullable(),
});

export const saveTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => taskInput.parse(d))
  .handler(async ({ data, context }) => {
    const { id, ...fields } = data;
    const q = id
      ? context.supabase
          .from("tasks")
          .update({ ...fields, updated_at: new Date().toISOString() })
          .eq("id", id)
          .select("id")
      : context.supabase.from("tasks").insert({ ...fields, created_by: context.userId }).select("id");
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    if (rows.length === 0) throw new Error("Die Aufgabe konnte nicht gespeichert werden.");
    return { ok: true };
  });

export const moveTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ id: z.string().uuid(), status: z.enum(["todo", "doing", "done"]) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("tasks")
      .update({ status: data.status, updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .select("id");
    if (error) throw new Error(error.message);
    if (rows.length === 0) throw new Error("Die Aufgabe konnte nicht verschoben werden.");
    return { ok: true };
  });

export const deleteTask = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("tasks").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
