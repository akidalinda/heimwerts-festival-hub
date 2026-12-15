import { MapPin } from "lucide-react";
import type { EventItem } from "@/lib/events.functions";
import { dayKey, formatTime } from "@/lib/dates";

const monthFmt = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", month: "short" });

export function EventList({ events, showBadge = false }: { events: EventItem[]; showBadge?: boolean }) {
  return (
    <ul className="divide-y rounded-2xl border bg-card">
      {events.map((e) => (
        <li key={e.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 p-4 md:gap-6 md:p-6">
          <div className="grid w-16 shrink-0 place-items-center self-start rounded-xl bg-primary py-2 text-primary-foreground">
            <span className="font-display text-2xl font-extrabold leading-none">{dayKey(e.starts_at).slice(8)}</span>
            <span className="text-xs font-bold uppercase">{monthFmt.format(new Date(e.starts_at))}</span>
          </div>
          <div className="min-w-0">
            <h3 className="text-xl font-bold leading-snug">{e.title}</h3>
            <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span>
                {formatTime(e.starts_at)} Uhr{e.ends_at ? ` – ${formatTime(e.ends_at)} Uhr` : ""}
              </span>
              {e.location ? (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3.5" /> {e.location}
                </span>
              ) : null}
              {showBadge ? (
                <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                  {e.is_public ? "öffentlich" : "intern"}
                </span>
              ) : null}
            </p>
            {e.description ? <p className="mt-2 whitespace-pre-line">{e.description}</p> : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
