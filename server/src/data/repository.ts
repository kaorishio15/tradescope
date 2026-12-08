import type {
  ChartMetric,
  ComparisonResult,
  DatasetMeta,
  MarketOverview,
  MarketSeries,
  MovingAverageResult,
  PricePage,
  QueryCatalog,
  RankingsResult,
  SectorDetail,
  SectorList,
  StockDetail,
  VolatilityResult,
  VolumeAnomalies,
  DataSource,
  RankingMetric,
  CompanySummary,
} from "../../../shared/types";
import type { PriceInput, RangeInput } from "./engine";

export interface MarketRepository {
  readonly source: DataSource;
  meta(): Promise<DatasetMeta>;
  listCompanies(q?: string, sector?: string, limit?: number): Promise<CompanySummary[]>;
  overview(input: RangeInput, sector?: string): Promise<MarketOverview>;
  series(input: RangeInput, metric: ChartMetric, ticker?: string, sector?: string): Promise<MarketSeries>;
  stock(ticker: string, input: RangeInput): Promise<StockDetail>;
  volume(ticker: string, input: RangeInput, threshold: number, window: number): Promise<VolumeAnomalies>;
  sectors(input: RangeInput): Promise<SectorList>;
  sector(slug: string, input: RangeInput): Promise<SectorDetail>;
  compare(tickers: string[], input: RangeInput): Promise<ComparisonResult>;
  movingAverage(ticker: string, input: RangeInput): Promise<MovingAverageResult>;
  volatility(ticker: string, input: RangeInput, window: number): Promise<VolatilityResult>;
  rankings(input: RangeInput, metric: RankingMetric, sector: string | undefined, limit: number): Promise<RankingsResult>;
  prices(input: PriceInput): Promise<PricePage>;
  catalog(): Promise<QueryCatalog>;
}
