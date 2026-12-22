import type { SectorRef } from "../../../shared/types";
import { COMPANIES, SECTOR_ORDER } from "./companies";
import { parseYmd } from "./calendar";
import type { CompanyRecord, Dataset, MetricSeries, PriceSeries } from "./generate";
import { fillPriorAverage, fillRollingVolatility, fillSma } from "./math";
import type { DailyBar } from "./yahoo";

function emptySeries(length: number): PriceSeries {
  return {
    open: new Float64Array(length).fill(Number.NaN),
    high: new Float64Array(length).fill(Number.NaN),
    low: new Float64Array(length).fill(Number.NaN),
    close: new Float64Array(length).fill(Number.NaN),
    volume: new Float64Array(length).fill(Number.NaN),
  };
}

function metricsFromListed(series: PriceSeries): MetricSeries {
  const listed: number[] = [];
  for (let i = 0; i < series.close.length; i += 1) {
    if (Number.isFinite(series.close[i])) listed.push(i);
  }
  const close = Float64Array.from(listed.map((index) => series.close[index] ?? Number.NaN));
  const volume = Float64Array.from(listed.map((index) => series.volume[index] ?? Number.NaN));
  const dailyReturn = new Float64Array(close.length);
  dailyReturn[0] = Number.NaN;
  for (let i = 1; i < close.length; i += 1) {
    const previous = close[i - 1] ?? 0;
    const current = close[i] ?? 0;
    dailyReturn[i] = previous > 0 ? current / previous - 1 : Number.NaN;
  }
  const ma20 = new Float64Array(close.length);
  const ma50 = new Float64Array(close.length);
  const ma200 = new Float64Array(close.length);
  const vol20 = new Float64Array(close.length);
  const avgVolume20 = new Float64Array(close.length);
  fillSma(close, ma20, 20);
  fillSma(close, ma50, 50);
  fillSma(close, ma200, 200);
  fillRollingVolatility(dailyReturn, vol20, 20);
  fillPriorAverage(volume, avgVolume20, 20);

  const metrics: MetricSeries = {
    dailyReturn: new Float64Array(series.close.length).fill(Number.NaN),
    ma20: new Float64Array(series.close.length).fill(Number.NaN),
    ma50: new Float64Array(series.close.length).fill(Number.NaN),
    ma200: new Float64Array(series.close.length).fill(Number.NaN),
    vol20: new Float64Array(series.close.length).fill(Number.NaN),
    avgVolume20: new Float64Array(series.close.length).fill(Number.NaN),
  };
  listed.forEach((calendarIndex, listedIndex) => {
    metrics.dailyReturn[calendarIndex] = dailyReturn[listedIndex] ?? Number.NaN;
    metrics.ma20[calendarIndex] = ma20[listedIndex] ?? Number.NaN;
    metrics.ma50[calendarIndex] = ma50[listedIndex] ?? Number.NaN;
    metrics.ma200[calendarIndex] = ma200[listedIndex] ?? Number.NaN;
    metrics.vol20[calendarIndex] = vol20[listedIndex] ?? Number.NaN;
    metrics.avgVolume20[calendarIndex] = avgVolume20[listedIndex] ?? Number.NaN;
  });
  return metrics;
}

export function buildMarketDataset(barsByTicker: Map<string, DailyBar[]>, completedThrough: string): Dataset {
  const dates = new Set<string>();
  for (const bars of barsByTicker.values()) {
    for (const bar of bars) {
      if (bar.date >= "2007-01-03" && bar.date <= completedThrough) dates.add(bar.date);
    }
  }
  let ordered = [...dates].sort();
  if (ordered.length < 2) throw new Error("Market history is too short to analyze.");
  while (ordered.length >= 2) {
    const lastDate = ordered[ordered.length - 1];
    const complete = COMPANIES.every((company) =>
      (barsByTicker.get(company.ticker) ?? []).some((bar) => bar.date === lastDate),
    );
    if (complete) break;
    ordered = ordered.slice(0, -1);
  }
  if (ordered.length < 2) throw new Error("Market history is too short to analyze.");
  const calendar = Int32Array.from(ordered.map((date) => {
    const ymd = parseYmd(date);
    if (ymd === null) throw new Error(`Invalid session date ${date}`);
    return ymd;
  }));
  const indexByDate = new Map(ordered.map((date, index) => [date, index]));

  const companies: CompanyRecord[] = COMPANIES.map((company, index) => ({
    ...company,
    companyId: index + 1,
    index,
  }));

  let priceRecords = 0;
  const series = companies.map((company) => {
    const bars = barsByTicker.get(company.ticker);
    if (!bars || bars.length === 0) throw new Error(`Missing market history for ${company.ticker}.`);
    const prices = emptySeries(calendar.length);
    for (const bar of bars) {
      if (bar.date > completedThrough) continue;
      const index = indexByDate.get(bar.date);
      if (index === undefined) continue;
      prices.open[index] = bar.open;
      prices.high[index] = bar.high;
      prices.low[index] = bar.low;
      prices.close[index] = bar.close;
      prices.volume[index] = bar.volume;
      priceRecords += 1;
    }
    if (!Number.isFinite(prices.close[calendar.length - 1])) {
      throw new Error(`${company.ticker} has no completed bar on ${ordered[ordered.length - 1]}.`);
    }
    return prices;
  });

  const metrics = series.map((item) => metricsFromListed(item));
  const industries = new Set(companies.map((company) => `${company.sectorSlug}:${company.industry}`));
  const sectors: SectorRef[] = SECTOR_ORDER.map((sector) => ({
    ...sector,
    companyCount: companies.filter((company) => company.sectorSlug === sector.slug).length,
  }));

  return {
    kind: "market",
    calendar,
    companies,
    series,
    metrics,
    byTicker: new Map(companies.map((company) => [company.ticker, company.index])),
    sectors,
    industryCount: industries.size,
    priceRecords,
    dailyMetricRecords: priceRecords,
    totalRecords: priceRecords * 2 + companies.length + sectors.length + industries.size,
    startedAt: new Date().toISOString(),
  };
}
