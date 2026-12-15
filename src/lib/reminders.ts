import { daysBetween } from "./dates";

export type ReminderRepeat = "none" | "monthly" | "yearly";

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** The n-th occurrence of a repeating date; the day is clamped to the month's length (31 Jan -> 28 Feb). */
export function occurrence(dueDate: string, repeat: ReminderRepeat, n: number): string {
  if (repeat === "none" || n === 0) return dueDate;
  const [y = 1970, m = 1, d = 1] = dueDate.split("-").map(Number);
  const months = repeat === "monthly" ? n : n * 12;
  const total = y * 12 + (m - 1) + months;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${pad(month)}-${pad(Math.min(d, lastDay))}`;
}

export interface CurrentOccurrence {
  date: string;
  done: boolean;
}

/**
 * Which occurrence a person has to deal with today: the latest one that is already due and not
 * ticked off, otherwise the next upcoming one.
 */
export function currentOccurrence(
  dueDate: string,
  repeat: ReminderRepeat,
  today: string,
  completed: ReadonlySet<string>,
): CurrentOccurrence {
  if (repeat === "none") return { date: dueDate, done: completed.has(dueDate) };
  if (today < dueDate) return { date: dueDate, done: completed.has(dueDate) };
  let n = 0;
  while (occurrence(dueDate, repeat, n + 1) <= today) n += 1;
  const last = occurrence(dueDate, repeat, n);
  if (!completed.has(last)) return { date: last, done: false };
  const next = occurrence(dueDate, repeat, n + 1);
  return { date: next, done: completed.has(next) };
}

export type Urgency = "done" | "overdue" | "today" | "soon" | "later";

/** "soon" means due within the next 14 days. */
export function urgency(date: string, done: boolean, today: string): Urgency {
  if (done) return "done";
  const days = daysBetween(today, date);
  if (days < 0) return "overdue";
  if (days === 0) return "today";
  return days <= 14 ? "soon" : "later";
}
