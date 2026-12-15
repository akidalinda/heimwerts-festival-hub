import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { ReminderDialog } from "@/components/intern/ReminderDialog";
import { ReminderRow, reminderState } from "@/components/intern/ReminderRow";
import { RouteError, RouteNotFound } from "@/components/site/RouteStates";
import { Button } from "@/components/ui/button";
import { isAdmin, isTeam } from "@/lib/access";
import { todayKey } from "@/lib/dates";
import { peopleQuery, remindersQuery } from "@/lib/queries";
import type { Reminder } from "@/lib/reminders.functions";

export const Route = createFileRoute("/_authenticated/intern/erinnerungen")({
  beforeLoad: ({ context }) => {
    if (!isTeam(context.access)) throw redirect({ to: "/bereich" });
  },
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(remindersQuery),
      context.queryClient.ensureQueryData(peopleQuery),
    ]);
  },
  head: () => ({ meta: [{ title: "Erinnerungen | hEimWeRTs intern" }, { name: "robots", content: "noindex" }] }),
  component: Erinnerungen,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Erinnerungen() {
  const { access } = Route.useRouteContext();
  const { data: reminders } = useSuspenseQuery(remindersQuery);
  const { data: people } = useSuspenseQuery(peopleQuery);
  const [dialog, setDialog] = useState<Reminder | "new" | null>(null);
  const today = todayKey();
  const team = people.filter((p) => p.roles.includes("member") || p.roles.includes("admin"));
  const nameOf = (id: string) => people.find((p) => p.user_id === id)?.display_name ?? "jemand";

  const mine = reminders
    .filter((r) => r.recipient_id === null || r.recipient_id === access.userId)
    .map((r) => reminderState(r, today))
    .sort((a, b) => a.date.localeCompare(b.date));
  const open = mine.filter((s) => !s.done);
  const done = mine.filter((s) => s.done);
  const forOthers = reminders.filter((r) => r.recipient_id !== null && r.recipient_id !== access.userId);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <h1 className="text-3xl font-extrabold md:text-4xl">Erinnerungen</h1>
        <Button onClick={() => setDialog("new")}>
          <Plus className="size-4" /> Neue Erinnerung
        </Button>
      </div>
      <p className="mt-2 text-muted-foreground">
        Hake ab, was du erledigt hast. Wiederkehrende Erinnerungen melden sich zum nächsten Termin von selbst wieder.
      </p>

      <h2 className="mt-8 text-xl font-bold">Offen</h2>
      {open.length > 0 ? (
        <ul className="mt-3 divide-y rounded-2xl border bg-card">
          {open.map((s) => (
            <ReminderRow key={s.reminder.id} state={s} onEdit={() => setDialog(s.reminder)} />
          ))}
        </ul>
      ) : (
        <p className="mt-3 rounded-2xl border border-dashed p-8 text-center text-muted-foreground">Alles erledigt – nichts offen.</p>
      )}

      {done.length > 0 ? (
        <>
          <h2 className="mt-8 text-xl font-bold">Erledigt</h2>
          <ul className="mt-3 divide-y rounded-2xl border bg-card">
            {done.map((s) => (
              <ReminderRow key={s.reminder.id} state={s} onEdit={() => setDialog(s.reminder)} />
            ))}
          </ul>
        </>
      ) : null}

      {forOthers.length > 0 ? (
        <>
          <h2 className="mt-8 text-xl font-bold">Für einzelne Mitglieder angelegt</h2>
          <ul className="mt-3 divide-y rounded-2xl border bg-card">
            {forOthers.map((r) => (
              <ReminderRow
                key={r.id}
                canTick={false}
                state={{ ...reminderState({ ...r, completed: [] }, today), reminder: { ...r, note: `Für ${nameOf(r.recipient_id ?? "")}${r.note ? ` · ${r.note}` : ""}` } }}
                onEdit={() => setDialog(r)}
              />
            ))}
          </ul>
        </>
      ) : null}

      {dialog ? (
        <ReminderDialog
          reminder={dialog === "new" ? null : dialog}
          me={access.userId}
          admin={isAdmin(access)}
          team={team}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </div>
  );
}
