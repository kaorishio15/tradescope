import { sessionDateFromUnix } from "./sessions";

export interface DailyBar {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

const HISTORY_START = Math.floor(Date.UTC(2007, 0, 3) / 1000);

function finitePositive(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

export function barsFromChart(payload: unknown): DailyBar[] {
  const result = (payload as { chart?: { result?: Array<Record<string, unknown>> } }).chart?.result?.[0];
  if (!result) return [];
  const timestamps = Array.isArray(result.timestamp) ? result.timestamp : [];
  const indicators = result.indicators as
    | { quote?: Array<Record<string, unknown>>; adjclose?: Array<{ adjclose?: unknown[] }> }
    | undefined;
  const quote = indicators?.quote?.[0];
  const adjusted = indicators?.adjclose?.[0]?.adjclose;
  if (!quote) return [];

  const opens = Array.isArray(quote.open) ? quote.open : [];
  const highs = Array.isArray(quote.high) ? quote.high : [];
  const lows = Array.isArray(quote.low) ? quote.low : [];
  const closes = Array.isArray(quote.close) ? quote.close : [];
  const volumes = Array.isArray(quote.volume) ? quote.volume : [];
  const bars: DailyBar[] = [];

  for (let i = 0; i < timestamps.length; i += 1) {
    const stamp = timestamps[i];
    const open = opens[i];
    const high = highs[i];
    const low = lows[i];
    const close = closes[i];
    const volume = volumes[i];
    if (typeof stamp !== "number" || !finitePositive(open) || !finitePositive(high) || !finitePositive(low) || !finitePositive(close)) {
      continue;
    }
    if (typeof volume !== "number" || !Number.isFinite(volume) || volume < 0) continue;
    const rawAdj = Array.isArray(adjusted) ? adjusted[i] : undefined;
    const adj = finitePositive(rawAdj) ? rawAdj : close;
    const factor = adj / close;
    const scaledOpen = open * factor;
    const scaledHigh = Math.max(high * factor, scaledOpen, adj);
    const scaledLow = Math.min(low * factor, scaledOpen, adj);
    if (!(scaledHigh >= scaledLow && scaledLow > 0)) continue;
    bars.push({
      date: sessionDateFromUnix(stamp),
      open: scaledOpen,
      high: scaledHigh,
      low: scaledLow,
      close: adj,
      volume: Math.round(volume),
    });
  }
  return bars;
}

export async function fetchDailyBars(ticker: string, fromUnix = HISTORY_START): Promise<DailyBar[]> {
  const period2 = Math.floor(Date.now() / 1000) + 86_400;
  const url =
    `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}` +
    `?interval=1d&period1=${fromUnix}&period2=${period2}&events=div%7Csplit`;
  let lastError = "request failed";
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" },
    });
    if (response.ok) {
      const bars = barsFromChart(await response.json());
      if (bars.length === 0) throw new Error(`No daily bars returned for ${ticker}.`);
      return bars;
    }
    lastError = `${response.status} ${response.statusText}`;
    await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
  }
  throw new Error(`Yahoo Finance did not return ${ticker}: ${lastError}`);
}
