import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { COMPANIES } from "./companies";
import { buildMarketDataset } from "./marketDataset";
import { lastCompletedSessionDate } from "./sessions";
import type { Dataset } from "./generate";
import { fetchDailyBars, type DailyBar } from "./yahoo";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
export const marketCacheDirectory = path.join(root, "data", "market-cache");

interface CacheFile {
  ticker: string;
  fetchedAt: string;
  bars: DailyBar[];
}

function cachePath(ticker: string): string {
  return path.join(marketCacheDirectory, `${ticker}.json`);
}

function readCache(ticker: string): CacheFile | null {
  const file = cachePath(ticker);
  if (!fs.existsSync(file)) return null;
  const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as CacheFile;
  if (parsed.ticker !== ticker || !Array.isArray(parsed.bars)) return null;
  return parsed;
}

function writeCache(ticker: string, bars: DailyBar[]): void {
  fs.mkdirSync(marketCacheDirectory, { recursive: true });
  const payload: CacheFile = { ticker, fetchedAt: new Date().toISOString(), bars };
  fs.writeFileSync(cachePath(ticker), JSON.stringify(payload));
}

function mergeBars(existing: DailyBar[], incoming: DailyBar[]): DailyBar[] {
  const byDate = new Map(existing.map((bar) => [bar.date, bar]));
  for (const bar of incoming) byDate.set(bar.date, bar);
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

function latestCompleted(bars: DailyBar[], completedThrough: string): string | null {
  for (let i = bars.length - 1; i >= 0; i -= 1) {
    const date = bars[i]?.date;
    if (date && date <= completedThrough) return date;
  }
  return null;
}

async function mapPool<T>(items: T[], limit: number, worker: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  async function run(): Promise<void> {
    while (next < items.length) {
      const index = next;
      next += 1;
      const item = items[index];
      if (item !== undefined) await worker(item);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()));
}

export async function loadMarketDataset(now: Date = new Date()): Promise<Dataset> {
  const completedThrough = lastCompletedSessionDate(now);
  const barsByTicker = new Map<string, DailyBar[]>();
  const tickers = COMPANIES.map((company) => company.ticker);

  await mapPool(tickers, 3, async (ticker) => {
    const cached = readCache(ticker);
    const cachedEnd = cached ? latestCompleted(cached.bars, completedThrough) : null;
    if (cached && cachedEnd === completedThrough) {
      barsByTicker.set(ticker, cached.bars);
      return;
    }
    const fromUnix = cached?.bars.length
      ? Math.floor(Date.parse(`${cached.bars[Math.max(0, cached.bars.length - 8)]?.date ?? "2007-01-03"}T00:00:00Z`) / 1000)
      : undefined;
    const downloaded = await fetchDailyBars(ticker, fromUnix);
    const merged = mergeBars(cached?.bars ?? [], downloaded);
    writeCache(ticker, merged);
    barsByTicker.set(ticker, merged);
  });

  return buildMarketDataset(barsByTicker, completedThrough);
}
