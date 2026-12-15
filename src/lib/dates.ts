// All dates are shown in the association's local time so server and browser render the same text.
const TZ = "Europe/Berlin";

const dayKeyFmt = new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, dateStyle: "short" });
const dateFmt = new Intl.DateTimeFormat("de-DE", {
  timeZone: TZ,
  weekday: "short",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const timeFmt = new Intl.DateTimeFormat("de-DE", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
const localInputFmt = new Intl.DateTimeFormat("sv-SE", {
  timeZone: TZ,
  dateStyle: "short",
  timeStyle: "short",
});

/** "YYYY-MM-DD" of an instant in Berlin time. */
export function dayKey(d: Date | string): string {
  return dayKeyFmt.format(typeof d === "string" ? new Date(d) : d);
}

export function todayKey(): string {
  return dayKey(new Date());
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return `${dateFmt.format(d)}, ${timeFmt.format(d)} Uhr`;
}

export function formatTime(iso: string): string {
  return timeFmt.format(new Date(iso));
}

/** Formats a plain "YYYY-MM-DD" date. */
export function formatDay(key: string, opts: { year?: boolean } = {}): string {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1, 12));
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    ...(opts.year === false ? {} : { year: "numeric" }),
  }).format(date);
}

/** Value for <input type="datetime-local"> in Berlin time. */
export function toLocalInput(iso: string): string {
  return localInputFmt.format(new Date(iso)).replace(" ", "T");
}

/** Whole days from a to b (both "YYYY-MM-DD"). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** Turns a <input type="datetime-local"> value, read as Berlin time, into an ISO instant. */
export function fromLocalInput(value: string): string {
  const asUtc = Date.parse(`${value.length === 16 ? `${value}:00` : value}Z`);
  // How far Berlin's wall clock is ahead of UTC around that moment (handles summer time).
  const offset = (at: number) => Date.parse(`${toLocalInput(new Date(at).toISOString())}:00Z`) - at;
  const first = asUtc - offset(asUtc);
  return new Date(asUtc - offset(first)).toISOString();
}
