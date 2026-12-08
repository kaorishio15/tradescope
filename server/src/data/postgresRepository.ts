import pg from "pg";
import type {
  ChartMetric,
  CompanyPerformance,
  CompanySummary,
  RankingMetric,
} from "../../../shared/types";
import { benchmarkDisclosure, optimizationSteps } from "./benchmark";
import { formatYmd, parseYmd, resolveRange } from "./calendar";
import { INDEXES, SCHEMA_TABLES, loadSqlCards, sqlCard } from "../db/catalog";
import type { PriceInput, RangeInput } from "./engine";
import { HttpError } from "../http/errors";
import {
  annualizedVolatility,
  chooseInterval,
  compound,
  maxDrawdown,
  mean,
  meanOf,
  totalReturn,
} from "./math";
import type { MarketRepository } from "./repository";
import { downsampleStock, downsampleValues } from "./shape";

const { Pool } = pg;
pg.types.setTypeParser(1082, (value) => value);

const VOLUME_EXPLANATION =
  "Volume anomalies identify trading days where volume significantly exceeds the historical rolling average.";

const SORTS: Record<PriceInput["sort"], string> = {
  trading_date: "p.trading_date",
  ticker: "c.ticker",
  company: "c.company_name",
  open: "p.open",
  high: "p.high",
  low: "p.low",
  close: "p.close",
  volume: "p.volume",
};

function asNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

function asText(value: unknown): string {
  return typeof value === "string" ? value : String(value ?? "");
}

function likePattern(value: string | undefined): string | null {
  if (!value) return null;
  return `%${value.replace(/[\\%_]/g, "\\$&")}%`;
}

function scoreCompany(
  company: Pick<CompanySummary, "ticker" | "companyName" | "industry" | "sector">,
  query: string,
): number {
  const q = query.trim().toLowerCase();
  if (!q) return 1;
  const ticker = company.ticker.toLowerCase();
  const name = company.companyName.toLowerCase();
  if (ticker === q) return 100;
  if (ticker.startsWith(q)) return 80;
  if (name.startsWith(q)) return 60;
  if (name.includes(q)) return 40;
  if (ticker.includes(q)) return 30;
  if (company.industry.toLowerCase().includes(q)) return 20;
  if (company.sector.toLowerCase().includes(q)) return 10;
  return 0;
}

interface PerfRow {
  company_id: number;
  ticker: string;
  company_name: string;
  sector_name: string;
  sector_slug: string;
  industry_name: string;
  market_cap: number;
  first_close: number;
  last_close: number;
  prev_close: number | null;
  last_date: string;
  volatility: number | null;
  average_volume: number | null;
  daily_return: number | null;
  max_drawdown: number | null;
}

function toPerformance(row: PerfRow): CompanyPerformance {
  const previous = row.prev_close ?? row.last_close;
  return {
    companyId: Number(row.company_id),
    ticker: row.ticker,
    companyName: row.company_name,
    sector: row.sector_name,
    sectorSlug: row.sector_slug,
    industry: row.industry_name,
    marketCap: row.market_cap,
    lastPrice: row.last_close,
    lastDate: row.last_date,
    change: row.last_close - previous,
    changePercent: previous ? row.last_close / previous - 1 : 0,
    periodReturn: row.first_close ? row.last_close / row.first_close - 1 : 0,
    volatility: row.volatility ?? 0,
    averageVolume: row.average_volume ?? 0,
    maxDrawdown: row.max_drawdown ?? 0,
  };
}

export async function createPostgresRepository(connectionString: string): Promise<MarketRepository> {
  const pool = new Pool({ connectionString, max: 8 });
  await pool.query("SELECT 1");
  let calendarCache: Int32Array | null = null;

  async function calendar(): Promise<Int32Array> {
    if (calendarCache) return calendarCache;
    const result = await pool.query<{ d: string }>(
      "SELECT DISTINCT trading_date::text AS d FROM stock_prices ORDER BY d",
    );
    const dates = result.rows.map((row) => {
      const ymd = parseYmd(row.d);
      if (ymd === null) throw new HttpError(500, "PostgreSQL returned an invalid trading date.");
      return ymd;
    });
    calendarCache = Int32Array.from(dates);
    return calendarCache;
  }

  async function performances(from: string, to: string, sector?: string): Promise<CompanyPerformance[]> {
    const result = await pool.query<PerfRow>(
      `WITH sliced AS (
         SELECT
           c.company_id,
           c.ticker,
           c.company_name,
           s.sector_name,
           s.slug AS sector_slug,
           i.industry_name,
           c.market_cap::float8 AS market_cap,
           p.trading_date,
           p.adjusted_close::float8 AS adjusted_close,
           p.volume::float8 AS volume,
           p.adjusted_close::float8 / LAG(p.adjusted_close::float8) OVER (
             PARTITION BY c.company_id ORDER BY p.trading_date
           ) - 1 AS daily_return
         FROM stock_prices AS p
         JOIN companies AS c ON c.company_id = p.company_id
         JOIN sectors AS s ON s.sector_id = c.sector_id
         JOIN industries AS i ON i.industry_id = c.industry_id
         WHERE p.trading_date BETWEEN $1::date AND $2::date
           AND ($3::text IS NULL OR s.slug = $3)
       ),
       stats AS (
         SELECT
           company_id,
           ticker,
           company_name,
           sector_name,
           sector_slug,
           industry_name,
           market_cap,
           (ARRAY_AGG(adjusted_close ORDER BY trading_date ASC))[1] AS first_close,
           (ARRAY_AGG(adjusted_close ORDER BY trading_date DESC))[1] AS last_close,
           (ARRAY_AGG(adjusted_close ORDER BY trading_date DESC))[2] AS prev_close,
           (ARRAY_AGG(trading_date::text ORDER BY trading_date DESC))[1] AS last_date,
           STDDEV_SAMP(daily_return) * SQRT(252) AS volatility,
           AVG(volume) AS average_volume,
           (ARRAY_AGG(daily_return ORDER BY trading_date DESC))[1] AS daily_return
         FROM sliced
         GROUP BY company_id, ticker, company_name, sector_name, sector_slug, industry_name, market_cap
       ),
       peaks AS (
         SELECT
           company_id,
           adjusted_close / NULLIF(
             MAX(adjusted_close) OVER (
               PARTITION BY company_id ORDER BY trading_date ROWS UNBOUNDED PRECEDING
             ),
             0
           ) - 1 AS drawdown
         FROM sliced
       ),
       drawdowns AS (
         SELECT company_id, MIN(drawdown) AS max_drawdown
         FROM peaks
         GROUP BY company_id
       )
       SELECT
         stats.company_id,
         stats.ticker,
         stats.company_name,
         stats.sector_name,
         stats.sector_slug,
         stats.industry_name,
         stats.market_cap,
         stats.first_close,
         stats.last_close,
         stats.prev_close,
         stats.last_date,
         stats.volatility,
         stats.average_volume,
         stats.daily_return,
         drawdowns.max_drawdown
       FROM stats
       JOIN drawdowns ON drawdowns.company_id = stats.company_id`,
      [from, to, sector ?? null],
    );
    return result.rows.map((row) =>
      toPerformance({
        ...row,
        company_id: Number(row.company_id),
        market_cap: asNumber(row.market_cap) ?? 0,
        first_close: asNumber(row.first_close) ?? 0,
        last_close: asNumber(row.last_close) ?? 0,
        prev_close: asNumber(row.prev_close),
        volatility: asNumber(row.volatility),
        average_volume: asNumber(row.average_volume),
        daily_return: asNumber(row.daily_return),
        max_drawdown: asNumber(row.max_drawdown),
      }),
    );
  }

  async function equalWeight(from: string, to: string, sector?: string): Promise<{ date: string; value: number }[]> {
    const result = await pool.query<{ date: string; ew_return: number }>(
      `WITH sliced AS (
         SELECT
           p.trading_date,
           p.adjusted_close::float8 / LAG(p.adjusted_close::float8) OVER (
             PARTITION BY c.company_id ORDER BY p.trading_date
           ) - 1 AS daily_return
         FROM stock_prices AS p
         JOIN companies AS c ON c.company_id = p.company_id
         JOIN sectors AS s ON s.sector_id = c.sector_id
         WHERE p.trading_date BETWEEN $1::date AND $2::date
           AND ($3::text IS NULL OR s.slug = $3)
       )
       SELECT trading_date::text AS date, AVG(daily_return)::float8 AS ew_return
       FROM sliced
       WHERE daily_return IS NOT NULL
       GROUP BY trading_date
       ORDER BY trading_date`,
      [from, to, sector ?? null],
    );
    return result.rows.map((row) => ({ date: row.date, value: asNumber(row.ew_return) ?? 0 }));
  }

  async function alignReturns(input: RangeInput, sector?: string): Promise<{
    range: ReturnType<typeof resolveRange>;
    returns: number[];
    level: Float64Array;
    calendar: Int32Array;
  }> {
    const dates = await calendar();
    const range = resolveRange(dates, input);
    const rows = await equalWeight(range.from, range.to, sector);
    const byDate = new Map(rows.map((row) => [row.date, row.value]));
    const returns: number[] = [];
    const level = new Float64Array(dates.length);
    let indexLevel = 100;
    level[range.start] = 100;
    for (let i = range.start + 1; i <= range.end; i += 1) {
      const value = byDate.get(formatYmd(dates[i] ?? 0)) ?? 0;
      returns.push(value);
      indexLevel *= 1 + value;
      level[i] = indexLevel;
    }
    return { range, returns, level, calendar: dates };
  }

  const repo: MarketRepository = {
    source: "postgres",

    async meta() {
      const [counts, sectors, bounds] = await Promise.all([
        pool.query<{ companies: number; sectors: number; industries: number; prices: string; metrics: string }>(
          `SELECT
             (SELECT COUNT(*)::int FROM companies) AS companies,
             (SELECT COUNT(*)::int FROM sectors) AS sectors,
             (SELECT COUNT(*)::int FROM industries) AS industries,
             (SELECT COUNT(*)::bigint FROM stock_prices) AS prices,
             (SELECT COUNT(*)::bigint FROM daily_metrics) AS metrics`,
        ),
        pool.query<{ slug: string; name: string; company_count: number }>(
          `SELECT s.slug, s.sector_name AS name, COUNT(c.company_id)::int AS company_count
           FROM sectors AS s
           LEFT JOIN companies AS c ON c.sector_id = s.sector_id
           GROUP BY s.sector_id, s.slug, s.sector_name
           ORDER BY s.sector_id`,
        ),
        pool.query<{ start_date: string | null; end_date: string | null }>(
          "SELECT MIN(trading_date)::text AS start_date, MAX(trading_date)::text AS end_date FROM stock_prices",
        ),
      ]);
      const row = counts.rows[0];
      const bound = bounds.rows[0];
      const priceRecords = Number(row?.prices ?? 0);
      const dailyMetricRecords = Number(row?.metrics ?? 0);
      const companies = row?.companies ?? 0;
      const sectorCount = row?.sectors ?? 0;
      const industries = row?.industries ?? 0;
      return {
        source: "postgres",
        sourceLabel: "PostgreSQL",
        execution: "postgresql",
        disclaimer:
          "Analytics are computed in PostgreSQL from the loaded dataset. If that dataset was seeded by this project, prices are synthetic sample data, not official exchange history, and are not investment advice.",
        calendarNote: "Trading dates are the distinct sessions stored in stock_prices.",
        adjustmentNote: "adjusted_close is stored on every price row. The sample seed sets it equal to close.",
        startDate: bound?.start_date ?? "",
        endDate: bound?.end_date ?? "",
        counts: {
          companies,
          sectors: sectorCount,
          industries,
          priceRecords,
          dailyMetricRecords,
          totalRecords: priceRecords + dailyMetricRecords + companies + sectorCount + industries,
        },
        benchmark: benchmarkDisclosure(),
        sectors: sectors.rows.map((sector) => ({
          slug: sector.slug,
          name: sector.name,
          companyCount: sector.company_count,
        })),
        optimizationSteps: optimizationSteps(),
        startedAt: new Date().toISOString(),
      };
    },

    async listCompanies(q, sector, limit) {
      const result = await pool.query<{
        company_id: number;
        ticker: string;
        company_name: string;
        sector_name: string;
        slug: string;
        industry_name: string;
        market_cap: number;
        last_price: number;
        last_date: string;
        prev_close: number;
      }>(
        `SELECT
           c.company_id,
           c.ticker,
           c.company_name,
           s.sector_name,
           s.slug,
           i.industry_name,
           c.market_cap::float8 AS market_cap,
           last_bar.close::float8 AS last_price,
           last_bar.trading_date::text AS last_date,
           prev_bar.close::float8 AS prev_close
         FROM companies AS c
         JOIN sectors AS s ON s.sector_id = c.sector_id
         JOIN industries AS i ON i.industry_id = c.industry_id
         JOIN LATERAL (
           SELECT close, trading_date
           FROM stock_prices
           WHERE company_id = c.company_id
           ORDER BY trading_date DESC
           LIMIT 1
         ) AS last_bar ON true
         JOIN LATERAL (
           SELECT close
           FROM stock_prices
           WHERE company_id = c.company_id
           ORDER BY trading_date DESC
           OFFSET 1
           LIMIT 1
         ) AS prev_bar ON true
         WHERE ($1::text IS NULL OR s.slug = $1)`,
        [sector ?? null],
      );
      const companies: CompanySummary[] = result.rows.map((row) => {
        const lastPrice = asNumber(row.last_price) ?? 0;
        const previous = asNumber(row.prev_close) ?? lastPrice;
        return {
          companyId: Number(row.company_id),
          ticker: row.ticker,
          companyName: row.company_name,
          sector: row.sector_name,
          sectorSlug: row.slug,
          industry: row.industry_name,
          marketCap: asNumber(row.market_cap) ?? 0,
          lastPrice,
          lastDate: row.last_date,
          change: lastPrice - previous,
          changePercent: previous ? lastPrice / previous - 1 : 0,
        };
      });
      const ranked = companies
        .map((company) => ({ company, score: scoreCompany(company, q ?? "") }))
        .filter((item) => item.score > 0)
        .sort((a, b) => b.score - a.score || a.company.ticker.localeCompare(b.company.ticker));
      return (limit === undefined ? ranked : ranked.slice(0, limit)).map((item) => item.company);
    },

    async overview(input, sector) {
      const aligned = await alignReturns(input, sector);
      const [meta, constituents] = await Promise.all([
        repo.meta(),
        performances(aligned.range.from, aligned.range.to, sector),
      ]);
      const byReturn = [...constituents].sort((a, b) => b.periodReturn - a.periodReturn);
      const leaders = byReturn.slice(0, 5);
      const leaderTickers = new Set(leaders.map((item) => item.ticker));
      const laggards = [...byReturn].reverse().filter((item) => !leaderTickers.has(item.ticker)).slice(0, 5);
      const spark = downsampleValues(
        aligned.calendar,
        aligned.level,
        aligned.range.start,
        aligned.range.end,
        aligned.range.sessions > 48 ? "week" : "day",
      );
      const scope = meta.sectors.find((item) => item.slug === sector)?.name ?? "All sectors";
      return {
        range: aligned.range,
        sector: sector ?? null,
        kpis: {
          companiesTracked: constituents.length,
          recordsAnalyzed: meta.counts.totalRecords,
          priceRecords: meta.counts.priceRecords,
          priceRowsInView: constituents.length * aligned.range.sessions,
          averageDailyReturn: meanOf(aligned.returns),
          periodReturn: compound(aligned.returns),
          marketVolatility: annualizedVolatility(aligned.returns),
          scopeLabel: scope,
          averageDailyReturnNote: "Mean of the equal-weight daily return in the selected range.",
          marketVolatilityNote: "Annualized sample standard deviation of that equal-weight daily return.",
        },
        sparkline: spark,
        leaders,
        laggards,
        constituents: constituents.sort((a, b) => a.ticker.localeCompare(b.ticker)),
      };
    },

    async series(input, metric: ChartMetric, ticker?: string, sector?: string) {
      if (ticker) {
        const loaded = await loadTicker(ticker);
        const range = resolveRange(loaded.calendar, input);
        const interval = chooseInterval(range.sessions);
        const values = new Float64Array(loaded.calendar.length);
        const base = loaded.close[range.start] ?? 1;
        for (let i = range.start; i <= range.end; i += 1) {
          if (metric === "volume") values[i] = loaded.volume[i] ?? 0;
          else if (metric === "return") values[i] = ((loaded.close[i] ?? base) / base - 1) * 100;
          else values[i] = loaded.close[i] ?? 0;
        }
        const points =
          metric === "volume"
            ? downsampleStock(
                loaded.calendar,
                loaded.open,
                loaded.high,
                loaded.low,
                loaded.close,
                loaded.volume,
                loaded.ma20,
                loaded.ma50,
                loaded.ma200,
                range.start,
                range.end,
                interval,
              ).map((point) => ({ date: point.date, value: point.volume }))
            : downsampleValues(loaded.calendar, values, range.start, range.end, interval);
        return {
          range,
          metric,
          unit: metric === "return" ? "percent" : metric === "volume" ? "shares" : "usd",
          label: `${loaded.ticker} — ${loaded.companyName}`,
          ticker: loaded.ticker,
          interval,
          points,
        };
      }
      const dates = await calendar();
      const range = resolveRange(dates, input);
      const interval = chooseInterval(range.sessions);
      const aligned = await alignReturns(input, sector);
      const scope = sector ?? "market";
      let points;
      let unit: "percent" | "shares" | "index" = "index";
      if (metric === "volume") {
        const volumeResult = await pool.query<{ date: string; volume: number }>(
          `SELECT p.trading_date::text AS date, SUM(p.volume)::float8 AS volume
           FROM stock_prices AS p
           JOIN companies AS c ON c.company_id = p.company_id
           JOIN sectors AS s ON s.sector_id = c.sector_id
           WHERE p.trading_date BETWEEN $1::date AND $2::date
             AND ($3::text IS NULL OR s.slug = $3)
           GROUP BY p.trading_date
           ORDER BY p.trading_date`,
          [range.from, range.to, sector ?? null],
        );
        const volumes = new Float64Array(dates.length);
        const byDate = new Map(volumeResult.rows.map((row) => [row.date, asNumber(row.volume) ?? 0]));
        for (let i = range.start; i <= range.end; i += 1) volumes[i] = byDate.get(formatYmd(dates[i] ?? 0)) ?? 0;
        points = downsampleValues(dates, volumes, range.start, range.end, interval);
        unit = "shares";
      } else if (metric === "return") {
        const values = new Float64Array(dates.length);
        for (let i = range.start; i <= range.end; i += 1) values[i] = (aligned.level[i] ?? 100) - 100;
        points = downsampleValues(dates, values, range.start, range.end, interval);
        unit = "percent";
      } else {
        points = downsampleValues(dates, aligned.level, range.start, range.end, interval);
      }
      return {
        range,
        metric,
        unit,
        label: metric === "volume" ? `${scope} aggregate volume` : `Equal-weight ${scope} index`,
        ticker: null,
        interval,
        points,
      };
    },

    async stock(ticker, input) {
      const loaded = await loadTicker(ticker);
      const range = resolveRange(loaded.calendar, input);
      const interval = chooseInterval(range.sessions);
      let low = Number.POSITIVE_INFINITY;
      let high = Number.NEGATIVE_INFINITY;
      for (let i = range.start; i <= range.end; i += 1) {
        low = Math.min(low, loaded.low[i] ?? low);
        high = Math.max(high, loaded.high[i] ?? high);
      }
      const returns: number[] = [];
      for (let i = range.start + 1; i <= range.end; i += 1) {
        const value = loaded.dailyReturn[i];
        if (value !== undefined && Number.isFinite(value)) returns.push(value);
      }
      const last = loaded.close[range.end] ?? 0;
      const previous = range.end > 0 ? (loaded.close[range.end - 1] ?? last) : last;
      return {
        company: {
          companyId: loaded.companyId,
          ticker: loaded.ticker,
          companyName: loaded.companyName,
          sector: loaded.sector,
          sectorSlug: loaded.sectorSlug,
          industry: loaded.industry,
          marketCap: loaded.marketCap,
          lastPrice: last,
          lastDate: formatYmd(loaded.calendar[range.end] ?? 0),
          change: last - previous,
          changePercent: Number.isFinite(loaded.dailyReturn[range.end] ?? Number.NaN)
            ? (loaded.dailyReturn[range.end] as number)
            : 0,
        },
        range,
        metrics: {
          dailyReturn: Number.isFinite(loaded.dailyReturn[range.end] ?? Number.NaN)
            ? (loaded.dailyReturn[range.end] as number)
            : null,
          monthlyReturn: range.end >= 21 ? totalReturn(loaded.close, range.end - 21, range.end) : null,
          annualizedVolatility: annualizedVolatility(returns),
          averageTradingVolume: mean(loaded.volume, range.start, range.end),
          maxDrawdown: maxDrawdown(loaded.close, range.start, range.end),
          priceLow: Number.isFinite(low) ? low : null,
          priceHigh: Number.isFinite(high) ? high : null,
          periodReturn: totalReturn(loaded.close, range.start, range.end),
          ma20: Number.isFinite(loaded.ma20[range.end] ?? Number.NaN) ? (loaded.ma20[range.end] as number) : null,
          ma50: Number.isFinite(loaded.ma50[range.end] ?? Number.NaN) ? (loaded.ma50[range.end] as number) : null,
          ma200: Number.isFinite(loaded.ma200[range.end] ?? Number.NaN) ? (loaded.ma200[range.end] as number) : null,
        },
        chart: {
          interval,
          points: downsampleStock(
            loaded.calendar,
            loaded.open,
            loaded.high,
            loaded.low,
            loaded.close,
            loaded.volume,
            loaded.ma20,
            loaded.ma50,
            loaded.ma200,
            range.start,
            range.end,
            interval,
          ),
        },
      };
    },

    async volume(ticker, input, threshold, window) {
      if (!Number.isFinite(threshold) || threshold < 1.1 || threshold > 6) {
        throw new HttpError(400, "Threshold must be between 1.1 and 6.");
      }
      if (!Number.isInteger(window) || window < 5 || window > 120) {
        throw new HttpError(400, "Window must be an integer from 5 to 120 sessions.");
      }
      const loaded = await loadTicker(ticker);
      const range = resolveRange(loaded.calendar, input);
      let anomalyCount = 0;
      const daily = [];
      for (let i = range.start; i <= range.end; i += 1) {
        let average: number | null = null;
        if (window === 20) {
          average = Number.isFinite(loaded.avgVolume20[i] ?? Number.NaN) ? (loaded.avgVolume20[i] as number) : null;
        } else if (i >= window) {
          let sum = 0;
          for (let k = i - window; k < i; k += 1) sum += loaded.volume[k] ?? 0;
          average = sum / window;
        }
        const shares = loaded.volume[i] ?? 0;
        const anomaly = average !== null && shares > average * threshold;
        if (anomaly) anomalyCount += 1;
        daily.push({
          date: formatYmd(loaded.calendar[i] ?? 0),
          volume: Math.round(shares),
          average: average === null ? null : Math.round(average),
          anomaly,
        });
      }
      const truncated = daily.length > 504;
      const points = truncated ? daily.slice(daily.length - 504) : daily;
      return {
        ticker: loaded.ticker,
        companyName: loaded.companyName,
        range,
        threshold,
        window,
        interval: "day" as const,
        method: `Volume > rolling average × ${threshold}. The rolling average uses the prior ${window} sessions and excludes the current day.`,
        explanation: VOLUME_EXPLANATION,
        anomalyCount,
        sessions: range.sessions,
        truncated,
        chartFrom: points[0]?.date ?? range.from,
        chartTo: points[points.length - 1]?.date ?? range.to,
        points,
        execution: "postgresql" as const,
        query: sqlCard("volume-anomalies"),
      };
    },

    async sectors(input) {
      const dates = await calendar();
      const range = resolveRange(dates, input);
      const result = await pool.query<{ slug: string; sector_name: string; date: string; ew_return: number }>(
        `WITH sliced AS (
           SELECT
             s.slug,
             s.sector_name,
             p.trading_date,
             p.adjusted_close::float8 / LAG(p.adjusted_close::float8) OVER (
               PARTITION BY c.company_id ORDER BY p.trading_date
             ) - 1 AS daily_return
           FROM stock_prices AS p
           JOIN companies AS c ON c.company_id = p.company_id
           JOIN sectors AS s ON s.sector_id = c.sector_id
           WHERE p.trading_date BETWEEN $1::date AND $2::date
         ),
         daily AS (
           SELECT slug, sector_name, trading_date::text AS date, AVG(daily_return)::float8 AS ew_return
           FROM sliced
           WHERE daily_return IS NOT NULL
           GROUP BY slug, sector_name, trading_date
         )
         SELECT slug, sector_name, date, ew_return FROM daily ORDER BY slug, date`,
        [range.from, range.to],
      );
      const meta = await repo.meta();
      const grouped = new Map<string, number[]>();
      for (const row of result.rows) {
        const list = grouped.get(row.slug) ?? [];
        list.push(asNumber(row.ew_return) ?? 0);
        grouped.set(row.slug, list);
      }
      return {
        range,
        execution: "postgresql" as const,
        query: sqlCard("sector-performance"),
        sectors: meta.sectors.map((sector) => {
          const returns = grouped.get(sector.slug) ?? [];
          return {
            ...sector,
            averageReturn: compound(returns),
            volatility: annualizedVolatility(returns),
          };
        }),
      };
    },

    async sector(slug, input) {
      const list = await repo.sectors(input);
      const sector = list.sectors.find((item) => item.slug === slug);
      if (!sector) throw new HttpError(404, "Unknown sector.");
      const aligned = await alignReturns(input, slug);
      const interval = chooseInterval(aligned.range.sessions);
      const companies = (await performances(aligned.range.from, aligned.range.to, slug)).sort(
        (a, b) => b.periodReturn - a.periodReturn,
      );
      return {
        range: aligned.range,
        sector,
        series: downsampleValues(aligned.calendar, aligned.level, aligned.range.start, aligned.range.end, interval),
        interval,
        companies,
      };
    },

    async compare(tickers, input) {
      const unique = [...new Set(tickers.map((ticker) => ticker.toUpperCase()))];
      if (unique.length < 2 || unique.length > 4) throw new HttpError(400, "Select two to four companies to compare.");
      const loaded = await Promise.all(unique.map((ticker) => loadTicker(ticker)));
      const calendar = loaded[0]?.calendar;
      if (!calendar) throw new HttpError(400, "Select two to four companies to compare.");
      const range = resolveRange(calendar, input);
      const interval = chooseInterval(range.sessions);
      const stats = [];
      const series = [];
      for (const item of loaded) {
        const returns: number[] = [];
        for (let i = range.start + 1; i <= range.end; i += 1) {
          const value = item.dailyReturn[i];
          if (value !== undefined && Number.isFinite(value)) returns.push(value);
        }
        const base = item.close[range.start] ?? 1;
        const values = new Float64Array(item.calendar.length);
        for (let i = range.start; i <= range.end; i += 1) values[i] = ((item.close[i] ?? base) / base) * 100;
        stats.push({
          ticker: item.ticker,
          companyName: item.companyName,
          sector: item.sector,
          totalReturn: totalReturn(item.close, range.start, range.end),
          volatility: annualizedVolatility(returns),
          averageVolume: mean(item.volume, range.start, range.end),
          maxDrawdown: maxDrawdown(item.close, range.start, range.end),
          lastPrice: item.close[range.end] ?? 0,
        });
        series.push({
          ticker: item.ticker,
          companyName: item.companyName,
          points: downsampleValues(item.calendar, values, range.start, range.end, interval),
        });
      }
      return { range, interval, base: 100, series, stats };
    },

    async movingAverage(ticker, input) {
      const dates = await calendar();
      const range = resolveRange(dates, input);
      const company = await loadTicker(ticker);
      const result = await pool.query<{ trading_date: string; close: number; ma_20: number | null; ma_50: number | null; ma_200: number | null }>(
        sqlCard("moving-average").sql,
        [company.ticker, range.from, range.to],
      );
      const preview = result.rows.map((row) => ({
        date: asText(row.trading_date).slice(0, 10),
        close: asNumber(row.close) ?? 0,
        ma20: asNumber(row.ma_20),
        ma50: asNumber(row.ma_50),
        ma200: asNumber(row.ma_200),
      }));
      return {
        ticker: company.ticker,
        companyName: company.companyName,
        range,
        latest: preview[0] ?? null,
        preview,
        execution: "postgresql" as const,
        query: sqlCard("moving-average"),
      };
    },

    async volatility(ticker, input, window) {
      const company = await loadTicker(ticker);
      const range = resolveRange(company.calendar, input);
      const returns: number[] = [];
      for (let i = range.start + 1; i <= range.end; i += 1) {
        const value = company.dailyReturn[i];
        if (value !== undefined && Number.isFinite(value)) returns.push(value);
      }
      const sqlPreview = await pool.query<{ trading_date: string; daily_return: number | null; rolling_vol_20: number | null }>(
        sqlCard("volatility").sql,
        [company.ticker, range.from, range.to],
      );
      const preview =
        window === 20
          ? sqlPreview.rows.map((row) => ({
              date: asText(row.trading_date).slice(0, 10),
              volatility: asNumber(row.rolling_vol_20),
              dailyReturn: asNumber(row.daily_return),
            }))
          : buildRollingPreview(company, range.end, range.start, window);
      return {
        ticker: company.ticker,
        companyName: company.companyName,
        range,
        window,
        annualizedVolatility: annualizedVolatility(returns),
        preview,
        execution: "postgresql" as const,
        query: sqlCard("volatility"),
      };
    },

    async rankings(input, metric: RankingMetric, sector, limit) {
      const dates = await calendar();
      const range = resolveRange(dates, input);
      const rows = await performances(range.from, range.to, sector);
      rows.sort((a, b) => {
        if (metric === "volatility") return b.volatility - a.volatility;
        if (metric === "volume") return b.averageVolume - a.averageVolume;
        if (metric === "drawdown") return a.maxDrawdown - b.maxDrawdown;
        return b.periodReturn - a.periodReturn;
      });
      return {
        range,
        metric,
        rows: rows.slice(0, limit).map((row, index) => ({
          rank: index + 1,
          ticker: row.ticker,
          companyName: row.companyName,
          sector: row.sector,
          periodReturn: row.periodReturn,
          volatility: row.volatility,
          averageVolume: row.averageVolume,
          maxDrawdown: row.maxDrawdown,
          lastPrice: row.lastPrice,
        })),
        execution: "postgresql" as const,
        query: sqlCard("rankings"),
      };
    },

    async prices(input) {
      const direction = input.dir === "asc" ? "ASC" : "DESC";
      const column = SORTS[input.sort];
      const order =
        input.sort === "trading_date"
          ? `p.trading_date ${direction}, c.ticker ASC`
          : `${column} ${direction}, c.ticker ASC, p.trading_date DESC`;
      const filters = [
        input.from ?? null,
        input.to ?? null,
        input.ticker ?? null,
        input.sector ?? null,
        likePattern(input.q),
      ];
      const where = `WHERE ($1::date IS NULL OR p.trading_date >= $1)
           AND ($2::date IS NULL OR p.trading_date <= $2)
           AND ($3::text IS NULL OR c.ticker = $3)
           AND ($4::text IS NULL OR s.slug = $4)
           AND (
             $5::text IS NULL
             OR c.ticker ILIKE $5 ESCAPE '\\'
             OR c.company_name ILIKE $5 ESCAPE '\\'
           )`;
      const [count, page] = await Promise.all([
        pool.query<{ total: string }>(
          `SELECT COUNT(*)::bigint AS total
           FROM stock_prices AS p
           JOIN companies AS c ON c.company_id = p.company_id
           JOIN sectors AS s ON s.sector_id = c.sector_id
           ${where}`,
          filters,
        ),
        pool.query<{
          date: string;
          ticker: string;
          company_name: string;
          sector_name: string;
          open: number;
          high: number;
          low: number;
          close: number;
          volume: number;
        }>(
          `SELECT
             p.trading_date::text AS date,
             c.ticker,
             c.company_name,
             s.sector_name,
             p.open::float8 AS open,
             p.high::float8 AS high,
             p.low::float8 AS low,
             p.close::float8 AS close,
             p.volume::float8 AS volume
           FROM stock_prices AS p
           JOIN companies AS c ON c.company_id = p.company_id
           JOIN sectors AS s ON s.sector_id = c.sector_id
           ${where}
           ORDER BY ${order}
           LIMIT $6 OFFSET $7`,
          [...filters, input.pageSize, (input.page - 1) * input.pageSize],
        ),
      ]);
      const total = Number(count.rows[0]?.total ?? 0);
      return {
        page: input.page,
        pageSize: input.pageSize,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / input.pageSize),
        sort: input.sort,
        dir: input.dir,
        rows: page.rows.map((row) => ({
          date: row.date,
          ticker: row.ticker,
          companyName: row.company_name,
          sector: row.sector_name,
          open: asNumber(row.open) ?? 0,
          high: asNumber(row.high) ?? 0,
          low: asNumber(row.low) ?? 0,
          close: asNumber(row.close) ?? 0,
          volume: Math.round(asNumber(row.volume) ?? 0),
        })),
      };
    },

    async catalog() {
      return {
        engine: "Parameterized PostgreSQL. Windowed previews run against stock_prices; charts read indexed daily_metrics.",
        execution: "postgresql",
        queries: loadSqlCards(),
        benchmark: benchmarkDisclosure(),
        indexes: INDEXES,
        tables: SCHEMA_TABLES,
        optimizationSteps: optimizationSteps(),
      };
    },
  };

  interface LoadedTicker {
    companyId: number;
    ticker: string;
    companyName: string;
    sector: string;
    sectorSlug: string;
    industry: string;
    marketCap: number;
    calendar: Int32Array;
    open: Float64Array;
    high: Float64Array;
    low: Float64Array;
    close: Float64Array;
    volume: Float64Array;
    dailyReturn: Float64Array;
    ma20: Float64Array;
    ma50: Float64Array;
    ma200: Float64Array;
    vol20: Float64Array;
    avgVolume20: Float64Array;
  }

  const tickerCache = new Map<string, LoadedTicker>();

  async function loadTicker(ticker: string): Promise<LoadedTicker> {
    const key = ticker.toUpperCase();
    const cached = tickerCache.get(key);
    if (cached) return cached;
    const result = await pool.query<{
      company_id: number;
      ticker: string;
      company_name: string;
      sector_name: string;
      slug: string;
      industry_name: string;
      market_cap: number;
      trading_date: string;
      open: number;
      high: number;
      low: number;
      close: number;
      volume: number;
      daily_return: number | null;
      ma_20: number | null;
      ma_50: number | null;
      ma_200: number | null;
      rolling_vol_20: number | null;
      avg_volume_20: number | null;
    }>(
      `SELECT
         c.company_id,
         c.ticker,
         c.company_name,
         s.sector_name,
         s.slug,
         i.industry_name,
         c.market_cap::float8 AS market_cap,
         p.trading_date::text AS trading_date,
         p.open::float8 AS open,
         p.high::float8 AS high,
         p.low::float8 AS low,
         p.close::float8 AS close,
         p.volume::float8 AS volume,
         m.daily_return::float8 AS daily_return,
         m.ma_20::float8 AS ma_20,
         m.ma_50::float8 AS ma_50,
         m.ma_200::float8 AS ma_200,
         m.rolling_vol_20::float8 AS rolling_vol_20,
         m.avg_volume_20::float8 AS avg_volume_20
       FROM companies AS c
       JOIN sectors AS s ON s.sector_id = c.sector_id
       JOIN industries AS i ON i.industry_id = c.industry_id
       JOIN stock_prices AS p ON p.company_id = c.company_id
       JOIN daily_metrics AS m ON m.company_id = p.company_id AND m.trading_date = p.trading_date
       WHERE c.ticker = $1
       ORDER BY p.trading_date`,
      [key],
    );
    if (result.rows.length === 0) throw new HttpError(404, `No company found for ticker ${key}.`);
    const first = result.rows[0];
    if (!first) throw new HttpError(404, `No company found for ticker ${key}.`);
    const n = result.rows.length;
    const loaded: LoadedTicker = {
      companyId: Number(first.company_id),
      ticker: first.ticker,
      companyName: first.company_name,
      sector: first.sector_name,
      sectorSlug: first.slug,
      industry: first.industry_name,
      marketCap: asNumber(first.market_cap) ?? 0,
      calendar: new Int32Array(n),
      open: new Float64Array(n),
      high: new Float64Array(n),
      low: new Float64Array(n),
      close: new Float64Array(n),
      volume: new Float64Array(n),
      dailyReturn: new Float64Array(n),
      ma20: new Float64Array(n),
      ma50: new Float64Array(n),
      ma200: new Float64Array(n),
      vol20: new Float64Array(n),
      avgVolume20: new Float64Array(n),
    };
    const fill = (slot: Float64Array, value: number | null, index: number) => {
      slot[index] = value === null ? Number.NaN : value;
    };
    result.rows.forEach((row, index) => {
      const ymd = parseYmd(row.trading_date);
      if (ymd === null) throw new HttpError(500, "Invalid trading date on a price row.");
      loaded.calendar[index] = ymd;
      loaded.open[index] = asNumber(row.open) ?? 0;
      loaded.high[index] = asNumber(row.high) ?? 0;
      loaded.low[index] = asNumber(row.low) ?? 0;
      loaded.close[index] = asNumber(row.close) ?? 0;
      loaded.volume[index] = asNumber(row.volume) ?? 0;
      fill(loaded.dailyReturn, asNumber(row.daily_return), index);
      fill(loaded.ma20, asNumber(row.ma_20), index);
      fill(loaded.ma50, asNumber(row.ma_50), index);
      fill(loaded.ma200, asNumber(row.ma_200), index);
      fill(loaded.vol20, asNumber(row.rolling_vol_20), index);
      fill(loaded.avgVolume20, asNumber(row.avg_volume_20), index);
    });
    tickerCache.set(key, loaded);
    return loaded;
  }

  return repo;

  function buildRollingPreview(
    company: Awaited<ReturnType<typeof loadTicker>>,
    end: number,
    start: number,
    window: number,
  ) {
    const preview = [];
    for (let i = end; i >= start && preview.length < 12; i -= 1) {
      const slice: number[] = [];
      if (i >= window) {
        for (let k = i - window + 1; k <= i; k += 1) {
          const value = company.dailyReturn[k];
          if (value !== undefined && Number.isFinite(value)) slice.push(value);
        }
      }
      preview.push({
        date: formatYmd(company.calendar[i] ?? 0),
        volatility: slice.length === window ? annualizedVolatility(slice) : null,
        dailyReturn: Number.isFinite(company.dailyReturn[i] ?? Number.NaN) ? (company.dailyReturn[i] as number) : null,
      });
    }
    return preview;
  }
}
