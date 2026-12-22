/** Shared analytic definitions. PostgreSQL text in db/analytics.sql mirrors these rules. */

export function sampleStdev(
  values: ArrayLike<number>,
  start: number,
  endInclusive: number,
): number | null {
  const n = endInclusive - start + 1;
  if (n < 2) return null;
  let sum = 0;
  for (let i = start; i <= endInclusive; i += 1) {
    const value = values[i];
    if (value === undefined || !Number.isFinite(value)) return null;
    sum += value;
  }
  const mean = sum / n;
  let acc = 0;
  for (let i = start; i <= endInclusive; i += 1) {
    const diff = (values[i] as number) - mean;
    acc += diff * diff;
  }
  return Math.sqrt(acc / (n - 1));
}

export function mean(values: ArrayLike<number>, start: number, endInclusive: number): number | null {
  if (endInclusive < start) return null;
  let sum = 0;
  let n = 0;
  for (let i = start; i <= endInclusive; i += 1) {
    const value = values[i];
    if (value === undefined || !Number.isFinite(value)) continue;
    sum += value;
    n += 1;
  }
  return n === 0 ? null : sum / n;
}

export function annualizedVolatility(dailyReturns: number[]): number | null {
  if (dailyReturns.length < 2) return null;
  const sd = sampleStdev(dailyReturns, 0, dailyReturns.length - 1);
  return sd === null ? null : sd * Math.sqrt(252);
}

function listedSpan(closes: ArrayLike<number>, start: number, endInclusive: number): { first: number; last: number } | null {
  let first = -1;
  let last = -1;
  for (let i = start; i <= endInclusive; i += 1) {
    const close = closes[i];
    if (close === undefined || !Number.isFinite(close) || close <= 0) {
      if (first >= 0) return null;
      continue;
    }
    if (first < 0) first = i;
    last = i;
  }
  if (first < 0 || last < 0) return null;
  return { first, last };
}

export function maxDrawdown(closes: ArrayLike<number>, start: number, endInclusive: number): number | null {
  if (endInclusive < start) return null;
  const span = listedSpan(closes, start, endInclusive);
  if (!span) return null;
  const opening = closes[span.first];
  if (opening === undefined || !Number.isFinite(opening) || opening <= 0) return null;
  let peak = opening;
  let worst = 0;
  for (let i = span.first; i <= span.last; i += 1) {
    const close = closes[i];
    if (close === undefined || !Number.isFinite(close) || close <= 0) return null;
    if (close > peak) peak = close;
    const drawdown = close / peak - 1;
    if (drawdown < worst) worst = drawdown;
  }
  return worst;
}

export function totalReturn(closes: ArrayLike<number>, start: number, endInclusive: number): number | null {
  const span = listedSpan(closes, start, endInclusive);
  if (!span) return null;
  const first = closes[span.first];
  const last = closes[span.last];
  if (
    first === undefined ||
    last === undefined ||
    !Number.isFinite(first) ||
    !Number.isFinite(last) ||
    first <= 0
  ) {
    return null;
  }
  return last / first - 1;
}

export function fillSma(src: Float64Array, dest: Float64Array, window: number): void {
  dest.fill(Number.NaN);
  if (window <= 0 || src.length < window) return;
  let sum = 0;
  for (let i = 0; i < src.length; i += 1) {
    sum += src[i] ?? 0;
    if (i >= window) sum -= src[i - window] ?? 0;
    if (i >= window - 1) dest[i] = sum / window;
  }
}

/** Average of the prior `window` observations, excluding the current index. */
export function fillPriorAverage(src: Float64Array, dest: Float64Array, window: number): void {
  dest.fill(Number.NaN);
  if (window <= 0 || src.length <= window) return;
  let sum = 0;
  for (let i = 0; i < window; i += 1) sum += src[i] ?? 0;
  dest[window] = sum / window;
  for (let i = window + 1; i < src.length; i += 1) {
    sum += src[i - 1] ?? 0;
    sum -= src[i - 1 - window] ?? 0;
    dest[i] = sum / window;
  }
}

export function fillRollingVolatility(returns: Float64Array, dest: Float64Array, window: number): void {
  dest.fill(Number.NaN);
  const scale = Math.sqrt(252);
  for (let i = window; i < returns.length; i += 1) {
    const sd = sampleStdev(returns, i - window + 1, i);
    if (sd !== null) dest[i] = sd * scale;
  }
}

export function compound(returns: number[]): number | null {
  if (returns.length === 0) return null;
  let level = 1;
  for (const value of returns) {
    if (!Number.isFinite(value) || value <= -1) return null;
    level *= 1 + value;
  }
  return level - 1;
}

export function meanOf(values: number[]): number | null {
  const finite = values.filter((value) => Number.isFinite(value));
  if (finite.length === 0) return null;
  let sum = 0;
  for (const value of finite) sum += value;
  return sum / finite.length;
}

export function roundTo(value: number, digits: number): number {
  const power = 10 ** digits;
  return Math.round(value * power) / power;
}

export function finiteOrNull(value: number | null | undefined): number | null {
  return value !== null && value !== undefined && Number.isFinite(value) ? value : null;
}

export function chooseInterval(sessions: number): "day" | "week" | "month" {
  if (sessions <= 420) return "day";
  if (sessions <= 1400) return "week";
  return "month";
}
