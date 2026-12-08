import { buildDataset } from "./generate";
import { createSampleEngine } from "./engine";
import type { MarketRepository } from "./repository";

let cached: MarketRepository | null = null;

export function createSampleRepository(): MarketRepository {
  if (cached) return cached;
  const started = Date.now();
  const dataset = buildDataset();
  const engine = createSampleEngine(dataset);
  cached = {
    source: "sample",
    meta: async () => engine.meta(),
    listCompanies: async (q, sector, limit) => engine.listCompanies(q, sector, limit),
    overview: async (input, sector) => engine.overview(input, sector),
    series: async (input, metric, ticker, sector) => engine.series(input, metric, ticker, sector),
    stock: async (ticker, input) => engine.stock(ticker, input),
    volume: async (ticker, input, threshold, window) => engine.volume(ticker, input, threshold, window),
    sectors: async (input) => engine.sectors(input),
    sector: async (slug, input) => engine.sector(slug, input),
    compare: async (tickers, input) => engine.compare(tickers, input),
    movingAverage: async (ticker, input) => engine.movingAverage(ticker, input),
    volatility: async (ticker, input, window) => engine.volatility(ticker, input, window),
    rankings: async (input, metric, sector, limit) => engine.rankings(input, metric, sector, limit),
    prices: async (input) => engine.prices(input),
    catalog: async () => engine.catalog(),
  };
  const counts = engine.meta().counts;
  console.log(
    `Sample dataset ready in ${Date.now() - started} ms: ${counts.companies} companies, ${counts.priceRecords.toLocaleString("en-US")} prices, ${counts.totalRecords.toLocaleString("en-US")} rows`,
  );
  return cached;
}
