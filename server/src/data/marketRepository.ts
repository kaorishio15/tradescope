import { createSampleEngine, type SampleEngine } from "./engine";
import { loadMarketDataset } from "./marketCache";
import type { MarketRepository } from "./repository";

function bind(engine: SampleEngine): MarketRepository {
  return {
    source: "market",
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
}

export async function createMarketRepository(): Promise<MarketRepository> {
  const started = Date.now();
  let engine = createSampleEngine(await loadMarketDataset());
  const counts = engine.meta().counts;
  console.log(
    `Market dataset ready in ${Date.now() - started} ms: ${counts.companies} companies, ${counts.priceRecords.toLocaleString("en-US")} prices, through ${engine.meta().endDate}.`,
  );

  const repo = bind(engine);
  const refresh = async () => {
    try {
      const next = createSampleEngine(await loadMarketDataset());
      if (next.meta().endDate !== engine.meta().endDate || next.meta().counts.priceRecords !== engine.meta().counts.priceRecords) {
        engine = next;
        Object.assign(repo, bind(engine));
        console.log(`Market dataset refreshed through ${engine.meta().endDate}.`);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`Market refresh failed (${message}). Keeping the last completed session.`);
    }
  };
  setInterval(() => {
    void refresh();
  }, 30 * 60 * 1000).unref();

  return repo;
}
