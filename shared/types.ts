export type DataSource = "sample" | "market" | "postgres";

export type QueryExecution = "sample-engine" | "postgresql";

export interface DateRange {
  preset: string;
  from: string;
  to: string;
  sessions: number;
}

export interface DatasetCounts {
  companies: number;
  sectors: number;
  industries: number;
  priceRecords: number;
  dailyMetricRecords: number;
  totalRecords: number;
}

export interface BenchmarkDisclosure {
  latencyReductionPct: number;
  beforeMs: null;
  afterMs: null;
  relativeBefore: number;
  relativeAfter: number;
  note: string;
}

export interface SectorRef {
  slug: string;
  name: string;
  companyCount: number;
}

export interface DatasetMeta {
  source: DataSource;
  sourceLabel: string;
  execution: QueryExecution;
  disclaimer: string;
  calendarNote: string;
  adjustmentNote: string;
  startDate: string;
  endDate: string;
  counts: DatasetCounts;
  benchmark: BenchmarkDisclosure;
  sectors: SectorRef[];
  optimizationSteps: OptimizationStep[];
  startedAt: string;
}

export interface OptimizationStep {
  id: string;
  title: string;
  detail: string;
}

export interface CompanySummary {
  companyId: number;
  ticker: string;
  companyName: string;
  sector: string;
  sectorSlug: string;
  industry: string;
  marketCap: number;
  lastPrice: number;
  lastDate: string;
  change: number;
  changePercent: number;
}

export interface CompanyPerformance extends CompanySummary {
  periodReturn: number;
  volatility: number;
  averageVolume: number;
  maxDrawdown: number;
}

export interface MarketKpis {
  companiesTracked: number;
  recordsAnalyzed: number;
  priceRecords: number;
  priceRowsInView: number;
  averageDailyReturn: number | null;
  periodReturn: number | null;
  marketVolatility: number | null;
  scopeLabel: string;
  averageDailyReturnNote: string;
  marketVolatilityNote: string;
}

export interface SparkPoint {
  date: string;
  value: number;
}

export interface MarketOverview {
  range: DateRange;
  sector: string | null;
  kpis: MarketKpis;
  sparkline: SparkPoint[];
  leaders: CompanyPerformance[];
  laggards: CompanyPerformance[];
  constituents: CompanyPerformance[];
}

export type ChartMetric = "price" | "return" | "volume";

export type ChartUnit = "usd" | "percent" | "shares" | "index";

export interface ChartPoint {
  date: string;
  value: number;
}

export interface MarketSeries {
  range: DateRange;
  metric: ChartMetric;
  unit: ChartUnit;
  label: string;
  ticker: string | null;
  interval: "day" | "week" | "month";
  points: ChartPoint[];
}

export interface StockChartPoint {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  ma20: number | null;
  ma50: number | null;
  ma200: number | null;
  volume: number;
}

export interface PerformanceMetrics {
  dailyReturn: number | null;
  monthlyReturn: number | null;
  annualizedVolatility: number | null;
  averageTradingVolume: number | null;
  maxDrawdown: number | null;
  priceLow: number | null;
  priceHigh: number | null;
  periodReturn: number | null;
  ma20: number | null;
  ma50: number | null;
  ma200: number | null;
}

export interface StockDetail {
  company: CompanySummary;
  range: DateRange;
  metrics: PerformanceMetrics;
  chart: {
    interval: "day" | "week" | "month";
    points: StockChartPoint[];
  };
}

export interface VolumePoint {
  date: string;
  volume: number;
  average: number | null;
  anomaly: boolean;
}

export interface VolumeAnomalies {
  ticker: string;
  companyName: string;
  range: DateRange;
  threshold: number;
  window: number;
  interval: "day" | "week";
  method: string;
  explanation: string;
  anomalyCount: number;
  sessions: number;
  truncated: boolean;
  chartFrom: string;
  chartTo: string;
  points: VolumePoint[];
  execution: QueryExecution;
  query: SqlCard;
}

export interface SectorPerformance {
  slug: string;
  name: string;
  companyCount: number;
  averageReturn: number | null;
  volatility: number | null;
}

export interface SectorList {
  range: DateRange;
  sectors: SectorPerformance[];
  execution: QueryExecution;
  query: SqlCard;
}

export interface SectorDetail {
  range: DateRange;
  sector: SectorPerformance;
  series: ChartPoint[];
  interval: "day" | "week" | "month";
  companies: CompanyPerformance[];
}

export interface ComparisonStat {
  ticker: string;
  companyName: string;
  sector: string;
  totalReturn: number | null;
  volatility: number | null;
  averageVolume: number | null;
  maxDrawdown: number | null;
  lastPrice: number;
}

export interface ComparisonSeries {
  ticker: string;
  companyName: string;
  points: ChartPoint[];
}

export interface ComparisonResult {
  range: DateRange;
  interval: "day" | "week" | "month";
  base: number;
  series: ComparisonSeries[];
  stats: ComparisonStat[];
}

export interface SqlCard {
  id: string;
  title: string;
  summary: string;
  technique: string;
  sql: string;
}

export interface MovingAverageRow {
  date: string;
  close: number;
  ma20: number | null;
  ma50: number | null;
  ma200: number | null;
}

export interface MovingAverageResult {
  ticker: string;
  companyName: string;
  range: DateRange;
  latest: MovingAverageRow | null;
  preview: MovingAverageRow[];
  execution: QueryExecution;
  query: SqlCard;
}

export interface VolatilityPoint {
  date: string;
  volatility: number | null;
  dailyReturn: number | null;
}

export interface VolatilityResult {
  ticker: string;
  companyName: string;
  range: DateRange;
  window: number;
  annualizedVolatility: number | null;
  preview: VolatilityPoint[];
  execution: QueryExecution;
  query: SqlCard;
}

export type RankingMetric = "return" | "volatility" | "drawdown" | "volume";

export interface RankingRow {
  rank: number;
  ticker: string;
  companyName: string;
  sector: string;
  periodReturn: number | null;
  volatility: number | null;
  averageVolume: number | null;
  maxDrawdown: number | null;
  lastPrice: number;
}

export interface RankingsResult {
  range: DateRange;
  metric: RankingMetric;
  rows: RankingRow[];
  execution: QueryExecution;
  query: SqlCard;
}

export interface PriceRow {
  date: string;
  ticker: string;
  companyName: string;
  sector: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface PricePage {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  sort: string;
  dir: "asc" | "desc";
  rows: PriceRow[];
}

export interface TableField {
  name: string;
  type: string;
  note?: string;
}

export interface SchemaTable {
  name: string;
  description: string;
  fields: TableField[];
}

export interface IndexNote {
  table: string;
  definition: string;
  purpose: string;
}

export interface QueryCatalog {
  engine: string;
  execution: QueryExecution;
  queries: SqlCard[];
  benchmark: BenchmarkDisclosure;
  indexes: IndexNote[];
  tables: SchemaTable[];
  optimizationSteps: OptimizationStep[];
}

export type PriceSort =
  | "trading_date"
  | "ticker"
  | "company"
  | "open"
  | "high"
  | "low"
  | "close"
  | "volume";
