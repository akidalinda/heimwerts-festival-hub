import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CalendarClock, Plus } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { statusLabels, TaskDialog } from "@/components/intern/TaskDialog";
import { RouteError, RouteNotFound } from "@/components/site/RouteStates";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAction } from "@/hooks/use-action";
import { isTeam } from "@/lib/access";
import { formatDay, todayKey } from "@/lib/dates";
import { peopleQuery, tasksQuery } from "@/lib/queries";
import { moveTask, type Task, type TaskStatus } from "@/lib/tasks.functions";
import { cn } from "@/lib/utils";

const columns: TaskStatus[] = ["todo", "doing", "done"];

export const Route = createFileRoute("/_authenticated/intern/aufgaben")({
  // wer: "alle" (default), "allgemein", "ich" or a person's id
  validateSearch: z.object({ wer: z.string().optional() }),
  beforeLoad: ({ context }) => {
    if (!isTeam(context.access)) throw redirect({ to: "/bereich" });
  },
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(tasksQuery),
      context.queryClient.ensureQueryData(peopleQuery),
    ]);
  },
  head: () => ({ meta: [{ title: "Aufgaben | hEimWeRTs intern" }, { name: "robots", content: "noindex" }] }),
  component: Aufgaben,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function Aufgaben() {
  const { access } = Route.useRouteContext();
  const { wer = "alle" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: tasks } = useSuspenseQuery(tasksQuery);
  const { data: people } = useSuspenseQuery(peopleQuery);
  const move = useAction(useServerFn(moveTask), ["tasks"]);
  const [dialog, setDialog] = useState<{ task: Task | null; status?: TaskStatus } | null>(null);
  const [dragOver, setDragOver] = useState<TaskStatus | null>(null);
  const today = todayKey();
  const team = people.filter((p) => p.roles.includes("member") || p.roles.includes("admin"));
  const nameOf = (id: string | null) => (id ? (people.find((p) => p.user_id === id)?.display_name ?? "Unbekannt") : "Allgemein");
  const personId = wer === "ich" ? access.userId : wer;
  // Shown explicitly so the filter is labelled before the option list has mounted.
  const filterLabel =
    wer === "alle" ? "Alle Aufgaben" : wer === "allgemein" ? "Allgemeine Aufgaben" : wer === "ich" ? "Meine Aufgaben" : nameOf(wer);
  const visible = tasks.filter((t) =>
    wer === "alle" ? true : wer === "allgemein" ? t.assignee_id === null : t.assignee_id === personId,
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-center">
        <h1 className="text-3xl font-extrabold md:text-4xl">Aufgaben</h1>
        <Select value={wer} onValueChange={(v) => void navigate({ to: ".", search: v === "alle" ? {} : { wer: v } })}>
          <SelectTrigger className="w-full md:w-56" aria-label="Aufgaben filtern"><SelectValue>{filterLabel}</SelectValue></SelectTrigger>
          <SelectContent>
            <SelectItem value="alle">Alle Aufgaben</SelectItem>
            <SelectItem value="allgemein">Allgemeine Aufgaben</SelectItem>
            <SelectItem value="ich">Meine Aufgaben</SelectItem>
            {team.filter((p) => p.user_id !== access.userId).map((p) => (
              <SelectItem key={p.user_id} value={p.user_id}>{p.display_name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button onClick={() => setDialog({ task: null })}>
          <Plus className="size-4" /> Neue Aufgabe
        </Button>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {columns.map((status) => {
          const items = visible.filter((t) => t.status === status);
          return (
            <section
              key={status}
              aria-label={statusLabels[status]}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(status);
              }}
              onDragLeave={() => setDragOver((s) => (s === status ? null : s))}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(null);
                const id = e.dataTransfer.getData("text/plain");
                const task = tasks.find((t) => t.id === id);
                if (task && task.status !== status) move.mutate({ id, status });
              }}
              className={cn("rounded-2xl bg-muted p-3 transition-colors", dragOver === status && "bg-accent")}
            >
              <div className="flex items-center justify-between px-2 py-1">
                <h2 className="font-display text-lg font-bold">
                  {statusLabels[status]} <span className="text-muted-foreground">{items.length}</span>
                </h2>
                <Button variant="ghost" size="icon" aria-label={`Aufgabe in „${statusLabels[status]}“ anlegen`} onClick={() => setDialog({ task: null, status })}>
                  <Plus className="size-4" />
                </Button>
              </div>
              <ul className="mt-2 grid min-h-16 gap-2">
                {items.map((t) => {
                  const overdue = t.due_date !== null && t.due_date < today && t.status !== "done";
                  return (
                    <li key={t.id}>
                      <article
                        draggable
                        onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)}
                        className="cursor-grab rounded-xl border bg-card p-3 shadow-xs active:cursor-grabbing"
                      >
                        <button type="button" className="w-full text-left" onClick={() => setDialog({ task: t })}>
                          <p className={cn("font-bold leading-snug", t.status === "done" && "text-muted-foreground line-through")}>{t.title}</p>
                          {t.description ? <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{t.description}</p> : null}
                        </button>
                        <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                          <div className="flex min-w-0 items-center gap-2 text-xs">
                            <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-[10px] font-bold", t.assignee_id ? "bg-primary text-primary-foreground" : "bg-brand text-brand-foreground")}>
                              {t.assignee_id ? initials(nameOf(t.assignee_id)) : "★"}
                            </span>
                            <span className="truncate text-muted-foreground">{nameOf(t.assignee_id)}</span>
                            {t.due_date ? (
                              <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-medium", overdue ? "bg-destructive text-destructive-foreground" : "bg-secondary text-secondary-foreground")}>
                                <CalendarClock className="size-3" /> {formatDay(t.due_date, { year: false })}
                              </span>
                            ) : null}
                          </div>
                          <select
                            aria-label={`Status von „${t.title}“`}
                            value={t.status}
                            onChange={(e) => move.mutate({ id: t.id, status: e.target.value as TaskStatus })}
                            className="rounded-md border bg-background px-1.5 py-1 text-xs md:hidden"
                          >
                            {columns.map((s) => (
                              <option key={s} value={s}>{statusLabels[s]}</option>
                            ))}
                          </select>
                        </div>
                      </article>
                    </li>
                  );
                })}
                {items.length === 0 ? <li className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">Keine Aufgaben</li> : null}
              </ul>
            </section>
          );
        })}
      </div>
      <p className="mt-4 hidden text-sm text-muted-foreground md:block">Tipp: Karten lassen sich mit der Maus in eine andere Spalte ziehen.</p>

      {dialog ? (
        <TaskDialog
          task={dialog.task}
          defaults={{ ...(dialog.status ? { status: dialog.status } : {}), assignee_id: wer === "ich" ? access.userId : wer !== "alle" && wer !== "allgemein" ? wer : null }}
          team={team}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </div>
  );
}
