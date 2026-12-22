import { formatYmd, monthKey, weekKey } from "./calendar";
import type { ChartPoint, StockChartPoint } from "../../../shared/types";

export type Interval = "day" | "week" | "month";

export function intervalKey(ymd: number, interval: Interval): number {
  if (interval === "week") return weekKey(ymd);
  if (interval === "month") return monthKey(ymd);
  return ymd;
}

interface Bucket {
  ymd: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  ma20: number;
  ma50: number;
  ma200: number;
}

function finite(value: number): number | null {
  return Number.isFinite(value) ? value : null;
}

export function downsampleStock(
  calendar: Int32Array,
  open: Float64Array,
  high: Float64Array,
  low: Float64Array,
  close: Float64Array,
  volume: Float64Array,
  ma20: Float64Array,
  ma50: Float64Array,
  ma200: Float64Array,
  start: number,
  end: number,
  interval: Interval,
): StockChartPoint[] {
  const buckets: Bucket[] = [];
  let current = Number.NaN;
  let bucket: Bucket | null = null;

  for (let i = start; i <= end; i += 1) {
    const ymd = calendar[i] ?? 0;
    const key = intervalKey(ymd, interval);
    const o = open[i];
    const h = high[i];
    const l = low[i];
    const c = close[i];
    const v = volume[i];
    if (
      o === undefined ||
      h === undefined ||
      l === undefined ||
      c === undefined ||
      v === undefined ||
      !Number.isFinite(o) ||
      !Number.isFinite(h) ||
      !Number.isFinite(l) ||
      !Number.isFinite(c) ||
      !Number.isFinite(v)
    ) {
      continue;
    }
    if (!bucket || key !== current) {
      if (bucket) buckets.push(bucket);
      current = key;
      bucket = {
        ymd,
        open: o,
        high: h,
        low: l,
        close: c,
        volume: v,
        ma20: ma20[i] ?? Number.NaN,
        ma50: ma50[i] ?? Number.NaN,
        ma200: ma200[i] ?? Number.NaN,
      };
    } else {
      bucket.ymd = ymd;
      bucket.high = Math.max(bucket.high, h);
      bucket.low = Math.min(bucket.low, l);
      bucket.close = c;
      bucket.volume += v;
      bucket.ma20 = ma20[i] ?? Number.NaN;
      bucket.ma50 = ma50[i] ?? Number.NaN;
      bucket.ma200 = ma200[i] ?? Number.NaN;
    }
  }
  if (bucket) buckets.push(bucket);

  return buckets.map((item) => ({
    date: formatYmd(item.ymd),
    open: item.open,
    high: item.high,
    low: item.low,
    close: item.close,
    volume: Math.round(item.volume),
    ma20: finite(item.ma20),
    ma50: finite(item.ma50),
    ma200: finite(item.ma200),
  }));
}

export function downsampleValues(
  calendar: Int32Array,
  values: Float64Array,
  start: number,
  end: number,
  interval: Interval,
): ChartPoint[] {
  const points: ChartPoint[] = [];
  let current = Number.NaN;
  let ymd = 0;
  let value = Number.NaN;

  for (let i = start; i <= end; i += 1) {
    const day = calendar[i] ?? 0;
    const key = intervalKey(day, interval);
    if (key !== current) {
      if (Number.isFinite(value)) points.push({ date: formatYmd(ymd), value });
      current = key;
      value = Number.NaN;
    }
    const next = values[i];
    if (next !== undefined && Number.isFinite(next)) {
      ymd = day;
      value = next;
    }
  }
  if (Number.isFinite(value)) points.push({ date: formatYmd(ymd), value });
  return points;
}

export function stridePoints<T>(items: T[], max: number): T[] {
  if (items.length <= max) return items;
  const out: T[] = [];
  const step = (items.length - 1) / (max - 1);
  for (let i = 0; i < max; i += 1) {
    out.push(items[Math.round(i * step)] as T);
  }
  return out;
}
