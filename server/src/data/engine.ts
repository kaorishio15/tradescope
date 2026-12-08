import type {
  ChartMetric,
  CompanyPerformance,
  CompanySummary,
  ComparisonResult,
  DatasetMeta,
  MarketOverview,
  MarketSeries,
  MovingAverageResult,
  MovingAverageRow,
  PricePage,
  PriceSort,
  QueryCatalog,
  RankingMetric,
  RankingsResult,
  SectorDetail,
  SectorList,
  StockDetail,
  VolatilityResult,
  VolumeAnomalies,
} from "../../../shared/types";
import { benchmarkDisclosure, optimizationSteps } from "./benchmark";
import { formatYmd, resolveRange, type ResolvedRange } from "./calendar";
import { INDEXES, SCHEMA_TABLES, sqlCard } from "../db/catalog";
import { dateAt, type CompanyRecord, type Dataset } from "./generate";
import { HttpError } from "../http/errors";
import {
  annualizedVolatility,
  chooseInterval,
  compound,
  finiteOrNull,
  maxDrawdown,
  mean,
  meanOf,
  totalReturn,
} from "./math";
import { downsampleStock, downsampleValues } from "./shape";

export interface RangeInput {
  preset?: string;
  from?: string;
  to?: string;
}

export interface PriceInput {
  page: number;
  pageSize: number;
  sort: PriceSort;
  dir: "asc" | "desc";
  q?: string;
  ticker?: string;
  sector?: string;
  from?: string;
  to?: string;
}

const VOLUME_EXPLANATION =
  "Volume anomalies identify trading days where volume significantly exceeds the historical rolling average.";

function quote(dataset: Dataset, company: CompanyRecord, index: number): CompanySummary {
  const series = dataset.series[company.index];
  const metrics = dataset.metrics[company.index];
  if (!series || !metrics) throw new HttpError(500, "Missing price series");
  const lastPrice = series.close[index] ?? 0;
  const previous = index > 0 ? (series.close[index - 1] ?? lastPrice) : lastPrice;
  return {
    companyId: company.companyId,
    ticker: company.ticker,
    companyName: company.companyName,
    sector: company.sector,
    sectorSlug: company.sectorSlug,
    industry: company.industry,
    marketCap: company.marketCap,
    lastPrice,
    lastDate: dateAt(dataset, index),
    change: lastPrice - previous,
    changePercent: finiteOrNull(metrics.dailyReturn[index]) ?? 0,
  };
}

function companyByTicker(dataset: Dataset, ticker: string): CompanyRecord {
  const index = dataset.byTicker.get(ticker.toUpperCase());
  const company = index === undefined ? undefined : dataset.companies[index];
  if (!company) throw new HttpError(404, `No company found for ticker ${ticker.toUpperCase()}.`);
  return company;
}

function sectorIndexes(dataset: Dataset, sector?: string): number[] {
  if (!sector) return dataset.companies.map((company) => company.index);
  const known = dataset.sectors.find((item) => item.slug === sector);
  if (!known) throw new HttpError(400, "Unknown sector.");
  return dataset.companies.filter((company) => company.sectorSlug === sector).map((company) => company.index);
}

function returnsBetween(dataset: Dataset, index: number, start: number, end: number): number[] {
  const metrics = dataset.metrics[index];
  if (!metrics) return [];
  const values: number[] = [];
  for (let i = start + 1; i <= end; i += 1) {
    const value = metrics.dailyReturn[i];
    if (value !== undefined && Number.isFinite(value)) values.push(value);
  }
  return values;
}

function performance(dataset: Dataset, company: CompanyRecord, range: ResolvedRange): CompanyPerformance {
  const series = dataset.series[company.index];
  if (!series) throw new HttpError(500, "Missing price series");
  const daily = returnsBetween(dataset, company.index, range.start, range.end);
  return {
    ...quote(dataset, company, range.end),
    periodReturn: totalReturn(series.close, range.start, range.end) ?? 0,
    volatility: annualizedVolatility(daily) ?? 0,
    averageVolume: mean(series.volume, range.start, range.end) ?? 0,
    maxDrawdown: maxDrawdown(series.close, range.start, range.end) ?? 0,
  };
}

function equalWeightReturns(dataset: Dataset, indexes: number[], range: ResolvedRange): number[] {
  const values: number[] = [];
  for (let i = range.start + 1; i <= range.end; i += 1) {
    let sum = 0;
    let count = 0;
    for (const index of indexes) {
      const value = dataset.metrics[index]?.dailyReturn[i];
      if (value !== undefined && Number.isFinite(value)) {
        sum += value;
        count += 1;
      }
    }
    values.push(count === 0 ? 0 : sum / count);
  }
  return values;
}

function metricsAt(dataset: Dataset, company: CompanyRecord, range: ResolvedRange) {
  const series = dataset.series[company.index];
  const metrics = dataset.metrics[company.index];
  if (!series || !metrics) throw new HttpError(500, "Missing price series");
  let priceLow = Number.POSITIVE_INFINITY;
  let priceHigh = Number.NEGATIVE_INFINITY;
  for (let i = range.start; i <= range.end; i += 1) {
    priceLow = Math.min(priceLow, series.low[i] ?? priceLow);
    priceHigh = Math.max(priceHigh, series.high[i] ?? priceHigh);
  }
  const monthly =
    range.end >= 21 ? totalReturn(series.close, range.end - 21, range.end) : null;
  return {
    dailyReturn: finiteOrNull(metrics.dailyReturn[range.end]),
    monthlyReturn: monthly,
    annualizedVolatility: annualizedVolatility(returnsBetween(dataset, company.index, range.start, range.end)),
    averageTradingVolume: mean(series.volume, range.start, range.end),
    maxDrawdown: maxDrawdown(series.close, range.start, range.end),
    priceLow: Number.isFinite(priceLow) ? priceLow : null,
    priceHigh: Number.isFinite(priceHigh) ? priceHigh : null,
    periodReturn: totalReturn(series.close, range.start, range.end),
    ma20: finiteOrNull(metrics.ma20[range.end]),
    ma50: finiteOrNull(metrics.ma50[range.end]),
    ma200: finiteOrNull(metrics.ma200[range.end]),
  };
}

function priorAverage(volume: Float64Array, index: number, window: number): number | null {
  if (index < window) return null;
  let sum = 0;
  for (let i = index - window; i < index; i += 1) sum += volume[i] ?? 0;
  return sum / window;
}

function searchScore(company: CompanyRecord, query: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 1;
  const ticker = company.ticker.toLowerCase();
  const name = company.companyName.toLowerCase();
  if (ticker === q) return 100;
  if (ticker.startsWith(q)) return 80;
  if (name.toLowerCase().startsWith(q)) return 60;
  if (name.includes(q)) return 40;
  if (ticker.includes(q)) return 30;
  if (company.industry.toLowerCase().includes(q)) return 20;
  if (company.sector.toLowerCase().includes(q)) return 10;
  return 0;
}

export function createSampleEngine(dataset: Dataset) {
  const last = dataset.calendar.length - 1;

  function rangeOf(input: RangeInput): ResolvedRange {
    return resolveRange(dataset.calendar, input);
  }

  function meta(): DatasetMeta {
    return {
      source: "sample",
      sourceLabel: "Synthetic sample dataset",
      execution: "sample-engine",
      disclaimer:
        "Prices, volumes, and market caps in this dataset are synthetic. They are shaped like daily OHLCV so the analytics can run without a market-data vendor. They are not official exchange history and are not investment advice.",
      calendarNote: `Weekday sessions from ${formatYmd(dataset.calendar[0] ?? 0)} through ${formatYmd(dataset.calendar[last] ?? 0)}. Exchange holidays are not removed.`,
      adjustmentNote: "The sample is generated already split-adjusted, so adjusted close equals close.",
      startDate: formatYmd(dataset.calendar[0] ?? 0),
      endDate: formatYmd(dataset.calendar[last] ?? 0),
      counts: {
        companies: dataset.companies.length,
        sectors: dataset.sectors.length,
        industries: dataset.industryCount,
        priceRecords: dataset.priceRecords,
        dailyMetricRecords: dataset.dailyMetricRecords,
        totalRecords: dataset.totalRecords,
      },
      benchmark: benchmarkDisclosure(),
      sectors: dataset.sectors,
      optimizationSteps: optimizationSteps(),
      startedAt: dataset.startedAt,
    };
  }

  function listCompanies(q?: string, sector?: string, limit?: number): CompanySummary[] {
    const allowed = new Set(sectorIndexes(dataset, sector));
    const ranked = dataset.companies
      .filter((company) => allowed.has(company.index))
      .map((company) => ({ company, score: searchScore(company, q ?? "") }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || a.company.ticker.localeCompare(b.company.ticker));
    const sliced = limit === undefined ? ranked : ranked.slice(0, limit);
    return sliced.map((item) => quote(dataset, item.company, last));
  }

  function overview(input: RangeInput, sector?: string): MarketOverview {
    const range = rangeOf(input);
    const indexes = sectorIndexes(dataset, sector);
    const sectorName = sector ? dataset.sectors.find((item) => item.slug === sector)?.name ?? sector : null;
    const ew = equalWeightReturns(dataset, indexes, range);
    const constituents = dataset.companies
      .filter((company) => indexes.includes(company.index))
      .map((company) => performance(dataset, company, range))
      .sort((a, b) => a.ticker.localeCompare(b.ticker));
    const byReturn = [...constituents].sort((a, b) => b.periodReturn - a.periodReturn);
    const leaders = byReturn.slice(0, 5);
    const leaderTickers = new Set(leaders.map((item) => item.ticker));
    const laggards = [...byReturn]
      .reverse()
      .filter((item) => !leaderTickers.has(item.ticker))
      .slice(0, 5);

    let level = 100;
    const spark = [{ date: range.from, value: 100 }];
    for (let i = 0; i < ew.length; i += 1) {
      level *= 1 + (ew[i] ?? 0);
      spark.push({ date: dateAt(dataset, range.start + 1 + i), value: Math.round(level * 100) / 100 });
    }
    const sparkline = spark.filter((_, index) => {
      if (spark.length <= 48) return true;
      const step = Math.ceil(spark.length / 48);
      return index === 0 || index === spark.length - 1 || index % step === 0;
    });

    return {
      range,
      sector: sector ?? null,
      kpis: {
        companiesTracked: indexes.length,
        recordsAnalyzed: dataset.totalRecords,
        priceRecords: dataset.priceRecords,
        priceRowsInView: indexes.length * range.sessions,
        averageDailyReturn: meanOf(ew),
        periodReturn: compound(ew),
        marketVolatility: annualizedVolatility(ew),
        scopeLabel: sectorName ?? "All sectors",
        averageDailyReturnNote: "Mean of the equal-weight daily return in the selected range.",
        marketVolatilityNote: "Annualized sample standard deviation of that equal-weight daily return.",
      },
      sparkline,
      leaders,
      laggards,
      constituents,
    };
  }

  function series(input: RangeInput, metric: ChartMetric, ticker?: string, sector?: string): MarketSeries {
    const range = rangeOf(input);
    const interval = chooseInterval(range.sessions);
    if (ticker) {
      const company = companyByTicker(dataset, ticker);
      const priceSeries = dataset.series[company.index];
      if (!priceSeries) throw new HttpError(500, "Missing price series");
      const base = priceSeries.close[range.start] ?? 1;
      const values = new Float64Array(dataset.calendar.length);
      if (metric === "volume") {
        for (let i = range.start; i <= range.end; i += 1) values[i] = priceSeries.volume[i] ?? 0;
      } else if (metric === "return") {
        for (let i = range.start; i <= range.end; i += 1) {
          values[i] = ((priceSeries.close[i] ?? base) / base - 1) * 100;
        }
      } else {
        for (let i = range.start; i <= range.end; i += 1) values[i] = priceSeries.close[i] ?? 0;
      }
      const points =
        metric === "volume"
          ? downsampleStock(
              dataset.calendar,
              priceSeries.open,
              priceSeries.high,
              priceSeries.low,
              priceSeries.close,
              priceSeries.volume,
              dataset.metrics[company.index]?.ma20 ?? values,
              dataset.metrics[company.index]?.ma50 ?? values,
              dataset.metrics[company.index]?.ma200 ?? values,
              range.start,
              range.end,
              interval,
            ).map((point) => ({ date: point.date, value: point.volume }))
          : downsampleValues(dataset.calendar, values, range.start, range.end, interval);
      return {
        range,
        metric,
        unit: metric === "return" ? "percent" : metric === "volume" ? "shares" : "usd",
        label: `${company.ticker} — ${company.companyName}`,
        ticker: company.ticker,
        interval,
        points,
      };
    }

    const indexes = sectorIndexes(dataset, sector);
    const scope = sector ? (dataset.sectors.find((item) => item.slug === sector)?.name ?? "Sector") : "Market";
    const values = new Float64Array(dataset.calendar.length);
    const volumes = new Float64Array(dataset.calendar.length);
    let level = 100;
    values[range.start] = metric === "return" ? 0 : 100;
    const ew = equalWeightReturns(dataset, indexes, range);
    for (let offset = 0; offset < ew.length; offset += 1) {
      level *= 1 + (ew[offset] ?? 0);
      const index = range.start + 1 + offset;
      values[index] = metric === "return" ? (level - 100) : level;
    }
    for (let i = range.start; i <= range.end; i += 1) {
      let volume = 0;
      for (const index of indexes) volume += dataset.series[index]?.volume[i] ?? 0;
      volumes[i] = volume;
    }
    const points =
      metric === "volume"
        ? downsampleValues(dataset.calendar, volumes, range.start, range.end, interval)
        : downsampleValues(dataset.calendar, values, range.start, range.end, interval);
    return {
      range,
      metric,
      unit: metric === "volume" ? "shares" : metric === "return" ? "percent" : "index",
      label: metric === "volume" ? `${scope} aggregate volume` : `Equal-weight ${scope.toLowerCase()} index`,
      ticker: null,
      interval,
      points,
    };
  }

  function stock(ticker: string, input: RangeInput): StockDetail {
    const company = companyByTicker(dataset, ticker);
    const range = rangeOf(input);
    const seriesBars = dataset.series[company.index];
    const metricBars = dataset.metrics[company.index];
    if (!seriesBars || !metricBars) throw new HttpError(500, "Missing price series");
    const interval = chooseInterval(range.sessions);
    return {
      company: quote(dataset, company, range.end),
      range,
      metrics: metricsAt(dataset, company, range),
      chart: {
        interval,
        points: downsampleStock(
          dataset.calendar,
          seriesBars.open,
          seriesBars.high,
          seriesBars.low,
          seriesBars.close,
          seriesBars.volume,
          metricBars.ma20,
          metricBars.ma50,
          metricBars.ma200,
          range.start,
          range.end,
          interval,
        ),
      },
    };
  }

  function volume(ticker: string, input: RangeInput, threshold: number, window: number): VolumeAnomalies {
    if (!Number.isFinite(threshold) || threshold < 1.1 || threshold > 6) {
      throw new HttpError(400, "Threshold must be between 1.1 and 6.");
    }
    if (!Number.isInteger(window) || window < 5 || window > 120) {
      throw new HttpError(400, "Window must be an integer from 5 to 120 sessions.");
    }
    const company = companyByTicker(dataset, ticker);
    const range = rangeOf(input);
    const seriesBars = dataset.series[company.index];
    const metricBars = dataset.metrics[company.index];
    if (!seriesBars || !metricBars) throw new HttpError(500, "Missing price series");
    let anomalyCount = 0;
    const daily: VolumeAnomalies["points"] = [];
    for (let i = range.start; i <= range.end; i += 1) {
      const average =
        window === 20 ? finiteOrNull(metricBars.avgVolume20[i]) : priorAverage(seriesBars.volume, i, window);
      const shares = seriesBars.volume[i] ?? 0;
      const anomaly = average !== null && shares > average * threshold;
      if (anomaly) anomalyCount += 1;
      daily.push({
        date: dateAt(dataset, i),
        volume: Math.round(shares),
        average: average === null ? null : Math.round(average),
        anomaly,
      });
    }
    const cap = 504;
    const truncated = daily.length > cap;
    const points = truncated ? daily.slice(daily.length - cap) : daily;
    return {
      ticker: company.ticker,
      companyName: company.companyName,
      range,
      threshold,
      window,
      interval: "day",
      method: `Volume > rolling average × ${threshold}. The rolling average uses the prior ${window} sessions and excludes the current day.`,
      explanation: VOLUME_EXPLANATION,
      anomalyCount,
      sessions: range.sessions,
      truncated,
      chartFrom: points[0]?.date ?? range.from,
      chartTo: points[points.length - 1]?.date ?? range.to,
      points,
      execution: "sample-engine",
      query: sqlCard("volume-anomalies"),
    };
  }

  function sectors(input: RangeInput): SectorList {
    const range = rangeOf(input);
    return {
      range,
      execution: "sample-engine",
      query: sqlCard("sector-performance"),
      sectors: dataset.sectors.map((sector) => {
        const indexes = sectorIndexes(dataset, sector.slug);
        const ew = equalWeightReturns(dataset, indexes, range);
        return {
          slug: sector.slug,
          name: sector.name,
          companyCount: sector.companyCount,
          averageReturn: compound(ew),
          volatility: annualizedVolatility(ew),
        };
      }),
    };
  }

  function sector(slug: string, input: RangeInput): SectorDetail {
    const range = rangeOf(input);
    const ref = dataset.sectors.find((item) => item.slug === slug);
    if (!ref) throw new HttpError(404, "Unknown sector.");
    const indexes = sectorIndexes(dataset, slug);
    const ew = equalWeightReturns(dataset, indexes, range);
    const values = new Float64Array(dataset.calendar.length);
    values[range.start] = 100;
    let level = 100;
    for (let offset = 0; offset < ew.length; offset += 1) {
      level *= 1 + (ew[offset] ?? 0);
      values[range.start + 1 + offset] = level;
    }
    const interval = chooseInterval(range.sessions);
    const companies = dataset.companies
      .filter((company) => company.sectorSlug === slug)
      .map((company) => performance(dataset, company, range))
      .sort((a, b) => b.periodReturn - a.periodReturn);
    return {
      range,
      sector: {
        ...ref,
        averageReturn: compound(ew),
        volatility: annualizedVolatility(ew),
      },
      series: downsampleValues(dataset.calendar, values, range.start, range.end, interval),
      interval,
      companies,
    };
  }

  function compare(tickers: string[], input: RangeInput): ComparisonResult {
    const unique = [...new Set(tickers.map((ticker) => ticker.toUpperCase()))];
    if (unique.length < 2 || unique.length > 4) {
      throw new HttpError(400, "Select two to four companies to compare.");
    }
    const range = rangeOf(input);
    const interval = chooseInterval(range.sessions);
    const companies = unique.map((ticker) => companyByTicker(dataset, ticker));
    const stats = companies.map((company) => {
      const item = performance(dataset, company, range);
      return {
        ticker: item.ticker,
        companyName: item.companyName,
        sector: item.sector,
        totalReturn: item.periodReturn,
        volatility: item.volatility,
        averageVolume: item.averageVolume,
        maxDrawdown: item.maxDrawdown,
        lastPrice: item.lastPrice,
      };
    });
    const series = companies.map((company) => {
      const bars = dataset.series[company.index];
      if (!bars) throw new HttpError(500, "Missing price series");
      const base = bars.close[range.start] ?? 1;
      const values = new Float64Array(dataset.calendar.length);
      for (let i = range.start; i <= range.end; i += 1) {
        values[i] = ((bars.close[i] ?? base) / base) * 100;
      }
      return {
        ticker: company.ticker,
        companyName: company.companyName,
        points: downsampleValues(dataset.calendar, values, range.start, range.end, interval),
      };
    });
    return { range, interval, base: 100, series, stats };
  }

  function movingAverage(ticker: string, input: RangeInput): MovingAverageResult {
    const company = companyByTicker(dataset, ticker);
    const range = rangeOf(input);
    const bars = dataset.series[company.index];
    const metrics = dataset.metrics[company.index];
    if (!bars || !metrics) throw new HttpError(500, "Missing price series");
    const preview: MovingAverageRow[] = [];
    for (let i = range.end; i >= range.start && preview.length < 12; i -= 1) {
      preview.push({
        date: dateAt(dataset, i),
        close: bars.close[i] ?? 0,
        ma20: finiteOrNull(metrics.ma20[i]),
        ma50: finiteOrNull(metrics.ma50[i]),
        ma200: finiteOrNull(metrics.ma200[i]),
      });
    }
    return {
      ticker: company.ticker,
      companyName: company.companyName,
      range,
      latest: preview[0] ?? null,
      preview,
      execution: "sample-engine",
      query: sqlCard("moving-average"),
    };
  }

  function volatility(ticker: string, input: RangeInput, window: number): VolatilityResult {
    if (!Number.isInteger(window) || window < 5 || window > 120) {
      throw new HttpError(400, "Window must be an integer from 5 to 120 sessions.");
    }
    const company = companyByTicker(dataset, ticker);
    const range = rangeOf(input);
    const metrics = dataset.metrics[company.index];
    if (!metrics) throw new HttpError(500, "Missing price series");
    const preview = [];
    for (let i = range.end; i >= range.start && preview.length < 12; i -= 1) {
      let rolling: number | null = null;
      if (window === 20) rolling = finiteOrNull(metrics.vol20[i]);
      else if (i >= window) {
        const slice: number[] = [];
        for (let k = i - window + 1; k <= i; k += 1) {
          const value = metrics.dailyReturn[k];
          if (value !== undefined && Number.isFinite(value)) slice.push(value);
        }
        rolling = slice.length === window ? annualizedVolatility(slice) : null;
      }
      preview.push({
        date: dateAt(dataset, i),
        volatility: rolling,
        dailyReturn: finiteOrNull(metrics.dailyReturn[i]),
      });
    }
    return {
      ticker: company.ticker,
      companyName: company.companyName,
      range,
      window,
      annualizedVolatility: annualizedVolatility(returnsBetween(dataset, company.index, range.start, range.end)),
      preview,
      execution: "sample-engine",
      query: sqlCard("volatility"),
    };
  }

  function rankings(input: RangeInput, metric: RankingMetric, sector: string | undefined, limit: number): RankingsResult {
    const range = rangeOf(input);
    const indexes = new Set(sectorIndexes(dataset, sector));
    const rows = dataset.companies
      .filter((company) => indexes.has(company.index))
      .map((company) => {
        const item = performance(dataset, company, range);
        return {
          rank: 0,
          ticker: item.ticker,
          companyName: item.companyName,
          sector: item.sector,
          periodReturn: item.periodReturn,
          volatility: item.volatility,
          averageVolume: item.averageVolume,
          maxDrawdown: item.maxDrawdown,
          lastPrice: item.lastPrice,
        };
      });
    rows.sort((a, b) => {
      if (metric === "volatility") return (b.volatility ?? 0) - (a.volatility ?? 0);
      if (metric === "volume") return (b.averageVolume ?? 0) - (a.averageVolume ?? 0);
      if (metric === "drawdown") return (a.maxDrawdown ?? 0) - (b.maxDrawdown ?? 0);
      return (b.periodReturn ?? 0) - (a.periodReturn ?? 0);
    });
    const limited = rows.slice(0, limit).map((row, index) => ({ ...row, rank: index + 1 }));
    return {
      range,
      metric,
      rows: limited,
      execution: "sample-engine",
      query: sqlCard("rankings"),
    };
  }

  function prices(input: PriceInput): PricePage {
    const text = input.q?.trim().toLowerCase();
    const companies = dataset.companies.filter((company) => {
      if (input.sector && company.sectorSlug !== input.sector) return false;
      if (input.ticker && company.ticker !== input.ticker.toUpperCase()) return false;
      if (!text) return true;
      return (
        company.ticker.toLowerCase().includes(text) || company.companyName.toLowerCase().includes(text)
      );
    });
    if (input.sector) sectorIndexes(dataset, input.sector);
    if (input.ticker) companyByTicker(dataset, input.ticker);

    let start = 0;
    let end = last;
    if (input.from || input.to) {
      const resolved = resolveRange(dataset.calendar, { from: input.from, to: input.to });
      start = resolved.start;
      end = resolved.end;
    }
    const days = end - start + 1;
    const total = companies.length * days;
    const offset = (input.page - 1) * input.pageSize;
    const rows = [];

    const numeric = input.sort === "open" || input.sort === "high" || input.sort === "low" || input.sort === "close" || input.sort === "volume";
    if (!numeric && total > 0 && offset < total) {
      const byName = input.sort === "company";
      const grouped = input.sort === "ticker" || byName;
      const ordered = [...companies].sort((a, b) => {
        const base = byName ? a.companyName.localeCompare(b.companyName) : a.ticker.localeCompare(b.ticker);
        return input.dir === "asc" ? base : -base;
      });
      if (!grouped) {
        ordered.sort((a, b) => a.ticker.localeCompare(b.ticker));
      }
      const take = Math.min(input.pageSize, total - offset);
      for (let position = offset; position < offset + take; position += 1) {
        let company: CompanyRecord | undefined;
        let bar = 0;
        if (grouped) {
          const owner = ordered[Math.floor(position / days)];
          company = owner;
          bar = input.dir === "asc" && input.sort === "trading_date" ? start + (position % days) : end - (position % days);
          if (input.sort !== "trading_date") bar = end - (position % days);
        } else if (input.dir === "asc") {
          company = ordered[position % ordered.length];
          bar = start + Math.floor(position / ordered.length);
        } else {
          company = ordered[position % ordered.length];
          bar = end - Math.floor(position / ordered.length);
        }
        if (company) rows.push(priceRow(dataset, company, bar));
      }
    } else if (numeric && total > 0) {
      const sign = input.dir === "asc" ? 1 : -1;
      const comp = new Int16Array(total);
      const bar = new Int32Array(total);
      const val = new Float64Array(total);
      let cursor = 0;
      for (const company of companies) {
        const series = dataset.series[company.index];
        if (!series) continue;
        for (let i = start; i <= end; i += 1) {
          comp[cursor] = company.index;
          bar[cursor] = i;
          if (input.sort === "open") val[cursor] = series.open[i] ?? 0;
          else if (input.sort === "high") val[cursor] = series.high[i] ?? 0;
          else if (input.sort === "low") val[cursor] = series.low[i] ?? 0;
          else if (input.sort === "volume") val[cursor] = series.volume[i] ?? 0;
          else val[cursor] = series.close[i] ?? 0;
          cursor += 1;
        }
      }
      const order = Array.from({ length: cursor }, (_, index) => index);
      order.sort((a, b) => {
        const delta = ((val[a] ?? 0) - (val[b] ?? 0)) * sign;
        if (delta !== 0) return delta;
        const left = dataset.companies[comp[a] ?? 0]?.ticker ?? "";
        const right = dataset.companies[comp[b] ?? 0]?.ticker ?? "";
        if (left !== right) return left < right ? -1 : 1;
        return (bar[b] ?? 0) - (bar[a] ?? 0);
      });
      const take = Math.min(input.pageSize, Math.max(0, cursor - offset));
      for (let i = 0; i < take; i += 1) {
        const pointer = order[offset + i];
        if (pointer === undefined) continue;
        const company = dataset.companies[comp[pointer] ?? -1];
        if (!company) continue;
        rows.push(priceRow(dataset, company, bar[pointer] ?? 0));
      }
    }

    return {
      page: input.page,
      pageSize: input.pageSize,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / input.pageSize),
      sort: input.sort,
      dir: input.dir,
      rows,
    };
  }

  function catalog(): QueryCatalog {
    return {
      engine:
        "Queries are defined as parameterized PostgreSQL. This process executes the same definitions in memory on the synthetic sample.",
      execution: "sample-engine",
      queries: [
        sqlCard("moving-average"),
        sqlCard("volatility"),
        sqlCard("volume-anomalies"),
        sqlCard("sector-performance"),
        sqlCard("rankings"),
        sqlCard("price-page"),
      ],
      benchmark: benchmarkDisclosure(),
      indexes: INDEXES,
      tables: SCHEMA_TABLES,
      optimizationSteps: optimizationSteps(),
    };
  }

  return {
    dataset,
    meta,
    listCompanies,
    overview,
    series,
    stock,
    volume,
    sectors,
    sector,
    compare,
    movingAverage,
    volatility,
    rankings,
    prices,
    catalog,
  };
}

function priceRow(dataset: Dataset, company: CompanyRecord, bar: number) {
  const series = dataset.series[company.index];
  return {
    date: dateAt(dataset, bar),
    ticker: company.ticker,
    companyName: company.companyName,
    sector: company.sector,
    open: series?.open[bar] ?? 0,
    high: series?.high[bar] ?? 0,
    low: series?.low[bar] ?? 0,
    close: series?.close[bar] ?? 0,
    volume: Math.round(series?.volume[bar] ?? 0),
  };
}

export type SampleEngine = ReturnType<typeof createSampleEngine>;
