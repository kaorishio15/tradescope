import { HttpError } from "../http/errors";
import type { DateRange } from "../../../shared/types";

export const DATA_START = "2007-01-03";
export const DATA_END = "2026-10-02";

const PRESETS: Record<string, number | "ytd" | "all"> = {
  "1M": 21,
  "3M": 63,
  "6M": 126,
  YTD: "ytd",
  "1Y": 252,
  "5Y": 1260,
  ALL: "all",
};

export function parseYmd(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return year * 10000 + month * 100 + day;
}

export function formatYmd(ymd: number): string {
  const year = Math.floor(ymd / 10000);
  const month = Math.floor((ymd % 10000) / 100);
  const day = ymd % 100;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function ymdToUtc(ymd: number): Date {
  return new Date(Date.UTC(Math.floor(ymd / 10000), Math.floor((ymd % 10000) / 100) - 1, ymd % 100));
}

export function buildCalendar(startYmd: string, endYmd: string): Int32Array {
  const start = parseYmd(startYmd);
  const end = parseYmd(endYmd);
  if (start === null || end === null) throw new Error("Invalid calendar bounds");
  const dates: number[] = [];
  const cursor = ymdToUtc(start);
  while (true) {
    const ymd =
      cursor.getUTCFullYear() * 10000 + (cursor.getUTCMonth() + 1) * 100 + cursor.getUTCDate();
    if (ymd > end) break;
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) dates.push(ymd);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return Int32Array.from(dates);
}

export function lowerBound(dates: Int32Array, ymd: number): number {
  let lo = 0;
  let hi = dates.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((dates[mid] ?? 0) < ymd) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function lastOnOrBefore(dates: Int32Array, ymd: number): number {
  let lo = 0;
  let hi = dates.length - 1;
  let answer = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if ((dates[mid] ?? 0) <= ymd) {
      answer = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return answer;
}

export interface ResolvedRange extends DateRange {
  start: number;
  end: number;
}

export function resolveRange(
  calendar: Int32Array,
  query: { preset?: string; from?: string; to?: string },
): ResolvedRange {
  const last = calendar.length - 1;
  if (last < 1) throw new HttpError(500, "Price calendar is empty");

  if (query.from || query.to) {
    const fromN = query.from ? parseYmd(query.from) : null;
    const toN = query.to ? parseYmd(query.to) : null;
    if (query.from && fromN === null) throw new HttpError(400, "Invalid from date. Use YYYY-MM-DD.");
    if (query.to && toN === null) throw new HttpError(400, "Invalid to date. Use YYYY-MM-DD.");
    const start = fromN === null ? 0 : lowerBound(calendar, fromN);
    const end = toN === null ? last : lastOnOrBefore(calendar, toN);
    if (start > last || end < 0 || start > end) {
      throw new HttpError(400, "Date range is outside the loaded dataset.");
    }
    return {
      preset: "custom",
      from: formatYmd(calendar[start] ?? 0),
      to: formatYmd(calendar[end] ?? 0),
      sessions: end - start + 1,
      start,
      end,
    };
  }

  const key = (query.preset ?? "1Y").toUpperCase();
  const spec = PRESETS[key] ?? 252;
  const preset = PRESETS[key] === undefined ? "1Y" : key;
  const end = last;
  let start = 0;
  if (spec === "all") start = 0;
  else if (spec === "ytd") {
    const year = Math.floor((calendar[end] ?? 0) / 10000);
    const first = lowerBound(calendar, year * 10000 + 101);
    start = Math.max(0, first - 1);
  } else start = Math.max(0, end - spec);

  return {
    preset,
    from: formatYmd(calendar[start] ?? 0),
    to: formatYmd(calendar[end] ?? 0),
    sessions: end - start + 1,
    start,
    end,
  };
}

export function weekKey(ymd: number): number {
  return Math.floor(ymdToUtc(ymd).getTime() / 86_400_000 / 7);
}

export function monthKey(ymd: number): number {
  return Math.floor(ymd / 100);
}
