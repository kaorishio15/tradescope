import { Router, type NextFunction, type Request, type Response } from "express";
import type { ChartMetric, PriceSort, RankingMetric } from "../../../shared/types";
import type { PriceInput, RangeInput } from "../data/engine";
import type { MarketRepository } from "../data/repository";
import { HttpError } from "../http/errors";

const PRICE_SORTS = new Set<PriceSort>([
  "trading_date",
  "ticker",
  "company",
  "open",
  "high",
  "low",
  "close",
  "volume",
]);

function wrap(fn: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };
}

function text(value: unknown): string | undefined {
  if (Array.isArray(value)) return text(value[0]);
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

function integer(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isInteger(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function tickerOf(value: string): string {
  const ticker = value.trim().toUpperCase();
  if (!/^[A-Z]{1,5}$/.test(ticker)) throw new HttpError(400, "Invalid ticker.");
  return ticker;
}

function slugOf(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const slug = value.trim().toLowerCase();
  if (!/^[a-z0-9-]+$/.test(slug)) throw new HttpError(400, "Invalid sector.");
  return slug;
}

function rangeOf(req: Request): RangeInput {
  return {
    preset: text(req.query.preset),
    from: text(req.query.from),
    to: text(req.query.to),
  };
}

function metricOf(value: unknown): ChartMetric {
  const metric = text(value) ?? "price";
  if (metric !== "price" && metric !== "return" && metric !== "volume") {
    throw new HttpError(400, "Metric must be price, return, or volume.");
  }
  return metric;
}

function rankingOf(value: unknown): RankingMetric {
  const metric = text(value) ?? "return";
  if (metric !== "return" && metric !== "volatility" && metric !== "drawdown" && metric !== "volume") {
    throw new HttpError(400, "Ranking metric must be return, volatility, drawdown, or volume.");
  }
  return metric;
}

function priceInput(req: Request): PriceInput {
  const sortValue = text(req.query.sort) ?? "trading_date";
  if (!PRICE_SORTS.has(sortValue as PriceSort)) throw new HttpError(400, "Unsupported sort column.");
  const direction = text(req.query.dir) ?? "desc";
  if (direction !== "asc" && direction !== "desc") throw new HttpError(400, "Sort direction must be asc or desc.");
  const ticker = text(req.query.ticker);
  return {
    page: integer(text(req.query.page), 1, 1, 100_000),
    pageSize: integer(text(req.query.pageSize), 25, 1, 100),
    sort: sortValue as PriceSort,
    dir: direction,
    q: text(req.query.q),
    ticker: ticker ? tickerOf(ticker) : undefined,
    sector: slugOf(text(req.query.sector)),
    from: text(req.query.from),
    to: text(req.query.to),
  };
}

export function createRouter(repo: MarketRepository): Router {
  const router = Router();

  router.get("/api/health", wrap(async (_req, res) => {
    const meta = await repo.meta();
    res.json({ ok: true, source: meta.source, companies: meta.counts.companies });
  }));

  router.get("/api/meta", wrap(async (_req, res) => {
    res.json(await repo.meta());
  }));

  router.get("/api/companies", wrap(async (req, res) => {
    const limit = text(req.query.limit);
    res.json(
      await repo.listCompanies(text(req.query.q), slugOf(text(req.query.sector)), limit ? integer(limit, 8, 1, 100) : undefined),
    );
  }));

  router.get("/api/companies/:ticker", wrap(async (req, res) => {
    const ticker = tickerOf(String(req.params.ticker));
    const [company] = await repo.listCompanies(ticker, undefined, 1);
    if (!company || company.ticker !== ticker) throw new HttpError(404, `No company found for ticker ${ticker}.`);
    res.json(company);
  }));

  router.get("/api/market/overview", wrap(async (req, res) => {
    res.json(await repo.overview(rangeOf(req), slugOf(text(req.query.sector))));
  }));

  router.get("/api/market/series", wrap(async (req, res) => {
    const ticker = text(req.query.ticker);
    res.json(
      await repo.series(rangeOf(req), metricOf(req.query.metric), ticker ? tickerOf(ticker) : undefined, slugOf(text(req.query.sector))),
    );
  }));

  router.get("/api/stocks/:ticker", wrap(async (req, res) => {
    res.json(await repo.stock(tickerOf(String(req.params.ticker)), rangeOf(req)));
  }));

  router.get("/api/stocks/:ticker/prices", wrap(async (req, res) => {
    res.json(await repo.stock(tickerOf(String(req.params.ticker)), rangeOf(req)));
  }));

  router.get("/api/stocks/:ticker/analytics", wrap(async (req, res) => {
    const detail = await repo.stock(tickerOf(String(req.params.ticker)), rangeOf(req));
    res.json({ company: detail.company, range: detail.range, metrics: detail.metrics });
  }));

  router.get("/api/stocks/:ticker/volume-anomalies", wrap(async (req, res) => {
    res.json(
      await repo.volume(
        tickerOf(String(req.params.ticker)),
        rangeOf(req),
        Number(text(req.query.threshold) ?? 2),
        integer(text(req.query.window), 20, 5, 120),
      ),
    );
  }));

  router.get("/api/sectors", wrap(async (req, res) => {
    res.json(await repo.sectors(rangeOf(req)));
  }));

  router.get("/api/sectors/:sector/performance", wrap(async (req, res) => {
    res.json(await repo.sector(slugOf(String(req.params.sector)) ?? "", rangeOf(req)));
  }));

  router.get("/api/sectors/:sector", wrap(async (req, res) => {
    res.json(await repo.sector(slugOf(String(req.params.sector)) ?? "", rangeOf(req)));
  }));

  router.get("/api/compare", wrap(async (req, res) => {
    const raw = text(req.query.tickers) ?? "";
    const tickers = raw.split(",").map((item) => item.trim()).filter(Boolean).map(tickerOf);
    res.json(await repo.compare(tickers, rangeOf(req)));
  }));

  router.get("/api/analytics/moving-average", wrap(async (req, res) => {
    const ticker = text(req.query.ticker) ?? "AAPL";
    res.json(await repo.movingAverage(tickerOf(ticker), rangeOf(req)));
  }));

  router.get("/api/analytics/volatility", wrap(async (req, res) => {
    const ticker = text(req.query.ticker) ?? "AAPL";
    res.json(await repo.volatility(tickerOf(ticker), rangeOf(req), integer(text(req.query.window), 20, 5, 120)));
  }));

  router.get("/api/analytics/volume-anomalies", wrap(async (req, res) => {
    const ticker = text(req.query.ticker) ?? "AAPL";
    res.json(
      await repo.volume(
        tickerOf(ticker),
        rangeOf(req),
        Number(text(req.query.threshold) ?? 2),
        integer(text(req.query.window), 20, 5, 120),
      ),
    );
  }));

  router.get("/api/analytics/rankings", wrap(async (req, res) => {
    res.json(
      await repo.rankings(
        rangeOf(req),
        rankingOf(req.query.metric),
        slugOf(text(req.query.sector)),
        integer(text(req.query.limit), 10, 1, 100),
      ),
    );
  }));

  router.get("/api/analytics/queries", wrap(async (_req, res) => {
    res.json(await repo.catalog());
  }));

  router.get("/api/analytics/performance", wrap(async (_req, res) => {
    const meta = await repo.meta();
    res.json({ benchmark: meta.benchmark, steps: meta.optimizationSteps, source: meta.source });
  }));

  router.get("/api/prices", wrap(async (req, res) => {
    res.json(await repo.prices(priceInput(req)));
  }));

  router.use("/api", (_req, res) => {
    res.status(404).json({ error: "API route not found." });
  });

  return router;
}
