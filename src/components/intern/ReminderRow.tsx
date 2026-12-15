import { useServerFn } from "@tanstack/react-start";
import { Repeat } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { useAction } from "@/hooks/use-action";
import { formatDay } from "@/lib/dates";
import { currentOccurrence, urgency, type Urgency } from "@/lib/reminders";
import { setReminderDone, type Reminder } from "@/lib/reminders.functions";
import { cn } from "@/lib/utils";

export interface ReminderState {
  reminder: Reminder;
  date: string;
  done: boolean;
  urgency: Urgency;
}

export function reminderState(reminder: Reminder, today: string): ReminderState {
  const occ = currentOccurrence(reminder.due_date, reminder.repeat, today, new Set(reminder.completed));
  return { reminder, ...occ, urgency: urgency(occ.date, occ.done, today) };
}

const urgencyLabel: Record<Urgency, string> = {
  overdue: "überfällig",
  today: "heute fällig",
  soon: "bald fällig",
  later: "",
  done: "erledigt",
};

export function ReminderRow({ state, onEdit, canTick = true }: { state: ReminderState; onEdit?: () => void; canTick?: boolean }) {
  const { reminder, date, done } = state;
  const toggle = useAction(useServerFn(setReminderDone), ["reminders"]);
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 p-4">
      {canTick ? (
        <Checkbox
          className="mt-1 size-5"
          checked={done}
          disabled={toggle.isPending}
          aria-label={`${reminder.title} als erledigt markieren`}
          onCheckedChange={(v) => toggle.mutate({ reminder_id: reminder.id, occurrence_date: date, done: v === true })}
        />
      ) : (
        <span className="mt-1 size-5" />
      )}
      <button type="button" className="min-w-0 text-left disabled:cursor-default" onClick={onEdit} disabled={!onEdit}>
        <p className={cn("font-bold", done && "text-muted-foreground line-through")}>{reminder.title}</p>
        {reminder.note ? <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{reminder.note}</p> : null}
        <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
          <span>{reminder.recipient_id === null ? "Für alle Mitglieder" : "Persönlich"}</span>
          {reminder.repeat !== "none" ? (
            <span className="inline-flex items-center gap-1">
              <Repeat className="size-3" /> {reminder.repeat === "yearly" ? "jährlich" : "monatlich"}
            </span>
          ) : null}
        </p>
      </button>
      <div className="text-right">
        <p className="text-sm font-medium">{formatDay(date)}</p>
        {urgencyLabel[state.urgency] ? (
          <p
            className={cn(
              "mt-0.5 inline-block rounded-full px-2 py-0.5 text-xs font-bold",
              state.urgency === "overdue" && "bg-destructive text-destructive-foreground",
              (state.urgency === "today" || state.urgency === "soon") && "bg-brand text-brand-foreground",
              state.urgency === "done" && "bg-muted text-muted-foreground",
            )}
          >
            {urgencyLabel[state.urgency]}
          </p>
        ) : null}
      </div>
    </li>
  );
}
