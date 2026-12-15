import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { EventDialog } from "@/components/intern/EventDialog";
import { reminderState } from "@/components/intern/ReminderRow";
import { EventList } from "@/components/site/EventList";
import { RouteError, RouteNotFound } from "@/components/site/RouteStates";
import { Button } from "@/components/ui/button";
import { isTeam } from "@/lib/access";
import { dayKey, formatTime, todayKey } from "@/lib/dates";
import type { EventItem } from "@/lib/events.functions";
import { eventsQuery, remindersQuery, tasksQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/intern/kalender")({
  // monat: "YYYY-MM"; the current month when missing
  validateSearch: z.object({ monat: z.string().optional() }),
  beforeLoad: ({ context }) => {
    if (!isTeam(context.access)) throw redirect({ to: "/bereich" });
  },
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(eventsQuery),
      context.queryClient.ensureQueryData(tasksQuery),
      context.queryClient.ensureQueryData(remindersQuery),
    ]);
  },
  head: () => ({ meta: [{ title: "Kalender | hEimWeRTs intern" }, { name: "robots", content: "noindex" }] }),
  component: Kalender,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const pad = (n: number) => String(n).padStart(2, "0");
const monthTitle = new Intl.DateTimeFormat("de-DE", { timeZone: "UTC", month: "long", year: "numeric" });

function shiftMonth(month: string, by: number): string {
  const [y = 1970, m = 1] = month.split("-").map(Number);
  const total = y * 12 + (m - 1) + by;
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}`;
}

/** The days shown for a month: whole weeks, Monday first. */
function monthGrid(month: string): string[] {
  const [y = 1970, m = 1] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const offset = (first.getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = Math.ceil((offset + daysInMonth) / 7) * 7;
  return Array.from({ length: cells }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1, 1 - offset + i));
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  });
}

function Kalender() {
  const { access } = Route.useRouteContext();
  const today = todayKey();
  const search = Route.useSearch();
  const month = search.monat && /^\d{4}-\d{2}$/.test(search.monat) ? search.monat : today.slice(0, 7);
  const { data: events } = useSuspenseQuery(eventsQuery);
  const { data: tasks } = useSuspenseQuery(tasksQuery);
  const { data: reminders } = useSuspenseQuery(remindersQuery);
  const [dialog, setDialog] = useState<{ event: EventItem | null; day?: string } | null>(null);

  const byDay = new Map<string, { key: string; label: string; kind: "event" | "public" | "task" | "reminder"; event?: EventItem }[]>();
  const add = (day: string, item: { key: string; label: string; kind: "event" | "public" | "task" | "reminder"; event?: EventItem }) =>
    byDay.set(day, [...(byDay.get(day) ?? []), item]);
  for (const e of events) {
    add(dayKey(e.starts_at), { key: e.id, label: `${formatTime(e.starts_at)} ${e.title}`, kind: e.is_public ? "public" : "event", event: e });
  }
  for (const t of tasks) {
    if (t.due_date && t.status !== "done") add(t.due_date, { key: t.id, label: t.title, kind: "task" });
  }
  for (const r of reminders) {
    if (r.recipient_id !== null && r.recipient_id !== access.userId) continue;
    const s = reminderState(r, today);
    if (!s.done) add(s.date, { key: r.id, label: r.title, kind: "reminder" });
  }
  const upcoming = events.filter((e) => dayKey(e.starts_at) >= today).slice(0, 8);
  const [y = 1970, m = 1] = month.split("-").map(Number);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-center">
        <h1 className="text-3xl font-extrabold md:text-4xl">Kalender</h1>
        <div className="flex items-center gap-1">
          <Button asChild variant="outline" size="icon" aria-label="Vorheriger Monat">
            <Link to="." search={{ monat: shiftMonth(month, -1) }}><ChevronLeft className="size-4" /></Link>
          </Button>
          <p className="w-44 text-center font-display text-lg font-bold">{monthTitle.format(new Date(Date.UTC(y, m - 1, 1)))}</p>
          <Button asChild variant="outline" size="icon" aria-label="Nächster Monat">
            <Link to="." search={{ monat: shiftMonth(month, 1) }}><ChevronRight className="size-4" /></Link>
          </Button>
        </div>
        <Button onClick={() => setDialog({ event: null, day: today })}>
          <Plus className="size-4" /> Neuer Termin
        </Button>
      </div>

      <div className="mt-6 overflow-hidden rounded-2xl border bg-card">
        <div className="grid grid-cols-7 border-b bg-muted text-center text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((d) => (
            <div key={d} className="py-2">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {monthGrid(month).map((day) => {
            const items = byDay.get(day) ?? [];
            const inMonth = day.startsWith(month);
            return (
              <div key={day} className={cn("min-h-20 min-w-0 border-b border-r p-1 md:min-h-28 md:p-1.5", !inMonth && "bg-muted/50 text-muted-foreground")}>
                <button
                  type="button"
                  aria-label={`Termin am ${day} anlegen`}
                  onClick={() => setDialog({ event: null, day })}
                  className={cn("grid size-7 place-items-center rounded-full text-sm font-medium hover:bg-accent", day === today && "bg-brand font-bold text-brand-foreground")}
                >
                  {Number(day.slice(8))}
                </button>
                <ul className="mt-1 grid gap-1 [&>li]:min-w-0">
                  {items.slice(0, 3).map((item) => (
                    <li key={`${item.kind}-${item.key}`}>
                      {item.event ? (
                        <button
                          type="button"
                          onClick={() => setDialog({ event: item.event ?? null })}
                          className={cn("block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] font-medium md:text-xs", item.kind === "public" ? "bg-brand text-brand-foreground" : "bg-primary text-primary-foreground")}
                        >
                          {item.label}
                        </button>
                      ) : (
                        <Link
                          to={item.kind === "task" ? "/intern/aufgaben" : "/intern/erinnerungen"}
                          className="block truncate rounded border border-dashed px-1.5 py-0.5 text-[11px] md:text-xs"
                        >
                          {item.kind === "task" ? "✓ " : "⏰ "}
                          {item.label}
                        </Link>
                      )}
                    </li>
                  ))}
                  {items.length > 3 ? <li className="px-1 text-[11px] text-muted-foreground">+{items.length - 3} mehr</li> : null}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
        <span><span className="mr-1 inline-block size-2.5 rounded-sm bg-primary" />interner Termin</span>
        <span><span className="mr-1 inline-block size-2.5 rounded-sm bg-brand" />öffentlicher Termin</span>
        <span>✓ fällige Aufgabe</span>
        <span>⏰ Erinnerung</span>
      </p>

      <h2 className="mt-10 text-2xl font-extrabold">Kommende Termine</h2>
      <div className="mt-4">
        {upcoming.length > 0 ? (
          <EventList events={upcoming} showBadge />
        ) : (
          <p className="rounded-2xl border border-dashed p-8 text-center text-muted-foreground">Noch keine Termine eingetragen.</p>
        )}
      </div>

      {dialog ? <EventDialog event={dialog.event} {...(dialog.day ? { day: dialog.day } : {})} onClose={() => setDialog(null)} /> : null}
    </div>
  );
}
