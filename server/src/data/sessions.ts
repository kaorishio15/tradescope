const NEW_YORK = "America/New_York";

export interface NewYorkClock {
  date: string;
  weekday: string;
  minutes: number;
}

export function newYorkClock(now: Date = new Date()): NewYorkClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: NEW_YORK,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  const hour = Number(value("hour"));
  const minute = Number(value("minute"));
  return {
    date: `${value("year")}-${value("month")}-${value("day")}`,
    weekday: value("weekday"),
    minutes: hour * 60 + minute,
  };
}

export function sessionDateFromUnix(seconds: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: NEW_YORK,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(seconds * 1000));
}

function shiftDate(ymd: string, days: number): string {
  const [year, month, day] = ymd.split("-").map(Number);
  const cursor = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, (day ?? 1) + days));
  return cursor.toISOString().slice(0, 10);
}

function weekdayOf(ymd: string): string {
  const [year, month, day] = ymd.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short" }).format(
    new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1)),
  );
}

/** Latest calendar day whose regular session can be treated as finished. Holidays are resolved by the vendor bars. */
export function lastCompletedSessionDate(now: Date = new Date()): string {
  const clock = newYorkClock(now);
  const afterClose = clock.weekday !== "Sat" && clock.weekday !== "Sun" && clock.minutes >= 16 * 60 + 20;
  let candidate = afterClose ? clock.date : shiftDate(clock.date, -1);
  while (weekdayOf(candidate) === "Sat" || weekdayOf(candidate) === "Sun") {
    candidate = shiftDate(candidate, -1);
  }
  return candidate;
}
