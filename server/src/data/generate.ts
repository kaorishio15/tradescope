import type { SectorRef } from "../../../shared/types";
import { COMPANIES, SECTOR_ORDER, type CompanySeed } from "./companies";
import { DATA_END, DATA_START, buildCalendar, formatYmd } from "./calendar";
import { fillPriorAverage, fillRollingVolatility, fillSma } from "./math";

export interface CompanyRecord extends CompanySeed {
  companyId: number;
  index: number;
}

export interface PriceSeries {
  open: Float64Array;
  high: Float64Array;
  low: Float64Array;
  close: Float64Array;
  volume: Float64Array;
}

export interface MetricSeries {
  dailyReturn: Float64Array;
  ma20: Float64Array;
  ma50: Float64Array;
  ma200: Float64Array;
  vol20: Float64Array;
  avgVolume20: Float64Array;
}

export interface Dataset {
  kind: "sample" | "market";
  calendar: Int32Array;
  companies: CompanyRecord[];
  series: PriceSeries[];
  metrics: MetricSeries[];
  byTicker: Map<string, number>;
  sectors: SectorRef[];
  industryCount: number;
  priceRecords: number;
  dailyMetricRecords: number;
  totalRecords: number;
  startedAt: string;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function gaussian(rng: () => number): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function roundPrice(value: number): number {
  const digits = value >= 1 ? 100 : 10000;
  return Math.round(value * digits) / digits;
}

function marketReturn(ymd: number, rng: () => number): number {
  let drift = 0.00035;
  let vol = 0.009;
  if (ymd >= 20080902 && ymd <= 20090309) {
    drift = -0.0045;
    vol = 0.028;
  } else if (ymd >= 20090310 && ymd <= 20090630) {
    drift = 0.0035;
    vol = 0.018;
  } else if (ymd >= 20200220 && ymd <= 20200323) {
    drift = -0.011;
    vol = 0.03;
  } else if (ymd >= 20200324 && ymd <= 20200608) {
    drift = 0.0055;
    vol = 0.018;
  } else if (ymd >= 20220104 && ymd <= 20221014) {
    drift = -0.00115;
    vol = 0.014;
  }
  return clamp(drift + vol * gaussian(rng), -0.1, 0.1);
}

function buildSeries(company: CompanySeed, calendar: Int32Array, market: Float64Array): PriceSeries {
  const rng = mulberry32(hashString(company.ticker) ^ 0x9e3779b9);
  const n = calendar.length;
  const rawClose = new Float64Array(n);
  const rawOpen = new Float64Array(n);
  const rawHigh = new Float64Array(n);
  const rawLow = new Float64Array(n);
  const volume = new Float64Array(n);
  let level = 1;

  for (let i = 0; i < n; i += 1) {
    const idiosyncratic = (company.idioVol / Math.sqrt(252)) * gaussian(rng);
    const ret = clamp(company.alpha / 252 + company.beta * (market[i] ?? 0) + idiosyncratic, -0.12, 0.12);
    const previous = level;
    level = previous * Math.exp(ret);
    const gap = (rng() - 0.5) * 0.006;
    const open = previous * (1 + gap);
    const spread = Math.abs(gaussian(rng)) * 0.004 * previous;
    const high = Math.max(open, level) + spread;
    const low = Math.max(0.01, Math.min(open, level) - spread * (0.7 + rng()));
    rawOpen[i] = open;
    rawHigh[i] = high;
    rawLow[i] = low;
    rawClose[i] = level;

    let shares = company.baseVolume * Math.exp(Math.abs(ret) * 14) * Math.exp((rng() - 0.5) * 0.4);
    if (rng() < 0.015) shares *= 2.2 + rng() * 3;
    volume[i] = Math.max(10_000, Math.round(shares));
  }

  const lastRaw = rawClose[n - 1] ?? 1;
  const scale = company.targetPrice / lastRaw;
  const open = new Float64Array(n);
  const high = new Float64Array(n);
  const low = new Float64Array(n);
  const close = new Float64Array(n);

  for (let i = 0; i < n; i += 1) {
    let o = roundPrice((rawOpen[i] ?? 1) * scale);
    let h = roundPrice((rawHigh[i] ?? 1) * scale);
    let l = roundPrice((rawLow[i] ?? 1) * scale);
    let c = roundPrice((rawClose[i] ?? 1) * scale);
    if (o <= 0) o = 0.01;
    if (c <= 0) c = 0.01;
    h = Math.max(h, o, c);
    l = Math.min(l, o, c);
    if (l <= 0) l = Math.min(o, c);
    open[i] = o;
    high[i] = h;
    low[i] = l;
    close[i] = c;
  }

  return { open, high, low, close, volume };
}

function buildMetrics(series: PriceSeries): MetricSeries {
  const n = series.close.length;
  const dailyReturn = new Float64Array(n);
  dailyReturn[0] = Number.NaN;
  for (let i = 1; i < n; i += 1) {
    const previous = series.close[i - 1] ?? 0;
    const current = series.close[i] ?? 0;
    dailyReturn[i] = previous > 0 ? current / previous - 1 : Number.NaN;
  }
  const ma20 = new Float64Array(n);
  const ma50 = new Float64Array(n);
  const ma200 = new Float64Array(n);
  const vol20 = new Float64Array(n);
  const avgVolume20 = new Float64Array(n);
  fillSma(series.close, ma20, 20);
  fillSma(series.close, ma50, 50);
  fillSma(series.close, ma200, 200);
  fillRollingVolatility(dailyReturn, vol20, 20);
  fillPriorAverage(series.volume, avgVolume20, 20);
  return { dailyReturn, ma20, ma50, ma200, vol20, avgVolume20 };
}

export function buildDataset(): Dataset {
  const calendar = buildCalendar(DATA_START, DATA_END);
  const marketRng = mulberry32(20261002);
  const market = new Float64Array(calendar.length);
  for (let i = 0; i < calendar.length; i += 1) {
    market[i] = marketReturn(calendar[i] ?? 0, marketRng);
  }

  const companies: CompanyRecord[] = COMPANIES.map((company, index) => ({
    ...company,
    companyId: index + 1,
    index,
  }));
  const series = companies.map((company) => buildSeries(company, calendar, market));
  const metrics = series.map((item) => buildMetrics(item));
  const byTicker = new Map(companies.map((company) => [company.ticker, company.index]));
  const industries = new Set(companies.map((company) => `${company.sectorSlug}:${company.industry}`));
  const sectors: SectorRef[] = SECTOR_ORDER.map((sector) => ({
    ...sector,
    companyCount: companies.filter((company) => company.sectorSlug === sector.slug).length,
  }));
  const priceRecords = companies.length * calendar.length;
  const dailyMetricRecords = priceRecords;
  const totalRecords = priceRecords + dailyMetricRecords + companies.length + sectors.length + industries.size;

  return {
    kind: "sample",
    calendar,
    companies,
    series,
    metrics,
    byTicker,
    sectors,
    industryCount: industries.size,
    priceRecords,
    dailyMetricRecords,
    totalRecords,
    startedAt: new Date().toISOString(),
  };
}

export function dateAt(dataset: Dataset, index: number): string {
  return formatYmd(dataset.calendar[index] ?? 0);
}
