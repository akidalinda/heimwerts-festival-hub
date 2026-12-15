import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight } from "lucide-react";
import { ReminderRow, reminderState } from "@/components/intern/ReminderRow";
import { EventList } from "@/components/site/EventList";
import { RouteError, RouteNotFound } from "@/components/site/RouteStates";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAction } from "@/hooks/use-action";
import { isTeam } from "@/lib/access";
import { updateMyProfile } from "@/lib/access.functions";
import { dayKey, formatDay, todayKey } from "@/lib/dates";
import { eventsQuery, remindersQuery, tasksQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/intern/")({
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
  head: () => ({ meta: [{ title: "Mitgliederbereich | hEimWeRTs" }, { name: "robots", content: "noindex" }] }),
  component: Uebersicht,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Uebersicht() {
  const { access } = Route.useRouteContext();
  const router = useRouter();
  const today = todayKey();
  const { data: events } = useSuspenseQuery(eventsQuery);
  const { data: tasks } = useSuspenseQuery(tasksQuery);
  const { data: reminders } = useSuspenseQuery(remindersQuery);
  const saveProfile = useAction(useServerFn(updateMyProfile), ["access"], "Einstellung gespeichert");

  const openReminders = reminders
    .filter((r) => r.recipient_id === null || r.recipient_id === access.userId)
    .map((r) => reminderState(r, today))
    .filter((s) => !s.done)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5);
  const myTasks = tasks.filter((t) => t.assignee_id === access.userId && t.status !== "done");
  const generalOpen = tasks.filter((t) => t.assignee_id === null && t.status !== "done").length;
  const upcoming = events.filter((e) => dayKey(e.starts_at) >= today).slice(0, 3);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <p className="text-sm font-bold uppercase tracking-widest text-primary">Mitgliederbereich</p>
      <h1 className="mt-2 text-3xl font-extrabold md:text-5xl">Hallo{access.displayName ? `, ${access.displayName.split(" ")[0]}` : ""}!</h1>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section>
          <SectionHead title="Deine Erinnerungen" to="/intern/erinnerungen" />
          {openReminders.length > 0 ? (
            <ul className="divide-y rounded-2xl border bg-card">
              {openReminders.map((s) => (
                <ReminderRow key={s.reminder.id} state={s} />
              ))}
            </ul>
          ) : (
            <Empty>Keine offenen Erinnerungen.</Empty>
          )}
        </section>

        <section>
          <SectionHead title="Deine Aufgaben" to="/intern/aufgaben" />
          {myTasks.length > 0 ? (
            <ul className="divide-y rounded-2xl border bg-card">
              {myTasks.slice(0, 6).map((t) => (
                <li key={t.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
                  <p className="truncate font-bold">{t.title}</p>
                  {t.due_date ? (
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", t.due_date < today ? "bg-destructive text-destructive-foreground" : "bg-secondary text-secondary-foreground")}>
                      {formatDay(t.due_date, { year: false })}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Dir ist gerade nichts zugewiesen.</Empty>
          )}
          <p className="mt-3 text-sm text-muted-foreground">
            {generalOpen === 0 ? "Keine offenen allgemeinen Aufgaben." : `${generalOpen} offene allgemeine ${generalOpen === 1 ? "Aufgabe" : "Aufgaben"} für alle.`}
          </p>
        </section>
      </div>

      <section className="mt-10">
        <SectionHead title="Nächste Termine" to="/intern/kalender" />
        {upcoming.length > 0 ? <EventList events={upcoming} showBadge /> : <Empty>Noch keine Termine eingetragen.</Empty>}
      </section>

      <section className="mt-10 rounded-2xl bg-brand-soft p-6">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
          <div>
            <Label htmlFor="mail-reminders" className="text-base font-bold">Erinnerungen zusätzlich per E-Mail</Label>
            <p className="mt-1 text-sm text-muted-foreground">
              Deine Wahl wird gespeichert. Der E-Mail-Versand startet, sobald die Absender-Adresse des Vereins eingerichtet ist –
              bis dahin findest du alle Erinnerungen hier.
            </p>
          </div>
          <Switch
            id="mail-reminders"
            checked={access.emailReminders}
            disabled={saveProfile.isPending}
            onCheckedChange={(v) => saveProfile.mutate({ email_reminders: v }, { onSuccess: () => void router.invalidate() })}
          />
        </div>
      </section>
    </div>
  );
}

function SectionHead({ title, to }: { title: string; to: "/intern/erinnerungen" | "/intern/aufgaben" | "/intern/kalender" }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-4">
      <h2 className="text-2xl font-extrabold">{title}</h2>
      <Link to={to} className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-primary">
        Alle ansehen <ArrowRight className="size-4" />
      </Link>
    </div>
  );
}

function Empty({ children }: { children: string }) {
  return <p className="rounded-2xl border border-dashed p-8 text-center text-muted-foreground">{children}</p>;
}
