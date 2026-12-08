import { withQuery } from "../api/client";
import { AnalyticsCard } from "../components/analytics/AnalyticsCard";
import { DatabaseDiagram } from "../components/analytics/DatabaseDiagram";
import { OptimizationFlow } from "../components/analytics/OptimizationFlow";
import { RiskReturnChart } from "../components/charts/RiskReturnChart";
import { CompanySelector } from "../components/controls/CompanySelector";
import { DateRangePicker } from "../components/controls/DateRangePicker";
import { PriceBrowser } from "../components/data/PriceBrowser";
import { ErrorState } from "../components/ui/ErrorState";
import { LoadingSkeleton } from "../components/ui/LoadingSkeleton";
import { PageHeader } from "../components/ui/PageHeader";
import { useMarket } from "../context/MarketContext";
import { formatPercent, formatPrice, toneClass } from "../format";
import { useApi } from "../hooks/useApi";
import { usePageTitle } from "../hooks/usePageTitle";
import { useRangeState } from "../hooks/useRangeState";
import { useSearchField } from "../hooks/useSearchState";
import type { MovingAverageResult, QueryCatalog, RankingsResult, SectorList, VolatilityResult, VolumeAnomalies } from "../types";

export default function AnalyticsPage() {
  usePageTitle("Analytics");
  const { companies, meta } = useMarket();
  const range = useRangeState("1Y");
  const [ticker, setTicker] = useSearchField("ticker", "AAPL");
  const moving = useApi<MovingAverageResult>(withQuery("/api/analytics/moving-average", { ticker, ...range.params }));
  const volatility = useApi<VolatilityResult>(withQuery("/api/analytics/volatility", { ticker, window: 20, ...range.params }));
  const anomalies = useApi<VolumeAnomalies>(withQuery("/api/analytics/volume-anomalies", { ticker, threshold: 2, window: 20, ...range.params }));
  const rankings = useApi<RankingsResult>(withQuery("/api/analytics/rankings", { ...range.params, metric: "return", limit: 63 }));
  const sectors = useApi<SectorList>(withQuery("/api/sectors", range.params));
  const catalog = useApi<QueryCatalog>("/api/analytics/queries");

  return (
    <div className="space-y-4">
      <PageHeader
        title="SQL analytics"
        subtitle="Window functions, sector aggregates, and rankings computed from the price history. SQL stays on the server."
      />
      <div className="grid gap-3 lg:grid-cols-[280px_1fr] lg:items-end">
        <CompanySelector companies={companies ?? []} ticker={ticker} onSelect={(company) => setTicker(company.ticker)} />
        <DateRangePicker
          preset={range.preset}
          from={range.from}
          to={range.to}
          min={meta?.startDate}
          max={meta?.endDate}
          resolved={moving.data?.range}
          onPreset={range.setPreset}
          onCustom={range.setCustom}
        />
      </div>

      {moving.data ? (
        <AnalyticsCard query={moving.data.query} execution={moving.data.execution}>
          <LatestRow latest={moving.data.latest} />
          <PreviewTable rows={moving.data.preview} />
        </AnalyticsCard>
      ) : moving.loading ? <LoadingSkeleton variant="table" /> : moving.error ? <ErrorState message={moving.error} /> : null}

      {volatility.data ? (
        <AnalyticsCard query={volatility.data.query} execution={volatility.data.execution}>
          <p className="text-sm text-ink">
            Range annualized volatility:{" "}
            <span className="num font-medium">
              {volatility.data.annualizedVolatility === null ? "—" : formatPercent(volatility.data.annualizedVolatility)}
            </span>
          </p>
          <p className="mt-1 text-xs text-muted">The table is the {volatility.data.window}-session rolling estimate, newest first.</p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-[0.06em] text-muted">
                  <th className="py-2 font-medium">Date</th>
                  <th className="py-2 text-right font-medium">Daily return</th>
                  <th className="py-2 text-right font-medium">Rolling volatility</th>
                </tr>
              </thead>
              <tbody>
                {volatility.data.preview.map((row) => (
                  <tr key={row.date} className="border-t border-line">
                    <td className="py-2">{row.date}</td>
                    <td className={`py-2 text-right num ${toneClass(row.dailyReturn)}`}>{row.dailyReturn === null ? "—" : formatPercent(row.dailyReturn)}</td>
                    <td className="py-2 text-right num">{row.volatility === null ? "—" : formatPercent(row.volatility)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AnalyticsCard>
      ) : volatility.loading ? <LoadingSkeleton variant="table" /> : volatility.error ? <ErrorState message={volatility.error} /> : null}

      {anomalies.data ? (
        <AnalyticsCard query={anomalies.data.query} execution={anomalies.data.execution}>
          <p className="text-sm leading-6 text-muted">{anomalies.data.explanation}</p>
          <p className="mt-2 text-sm text-ink">
            {anomalies.data.anomalyCount.toLocaleString("en-US")} sessions exceeded {anomalies.data.threshold.toFixed(1)}× the prior {anomalies.data.window}-session average.
          </p>
        </AnalyticsCard>
      ) : null}

      {sectors.data ? (
        <AnalyticsCard query={sectors.data.query} execution={sectors.data.execution}>
          <ul className="grid gap-2 sm:grid-cols-2">
            {sectors.data.sectors.map((sector) => (
              <li key={sector.slug} className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-sm">
                <span>{sector.name}</span>
                <span className={`num ${toneClass(sector.averageReturn)}`}>
                  {sector.averageReturn === null ? "—" : formatPercent(sector.averageReturn)}
                </span>
              </li>
            ))}
          </ul>
        </AnalyticsCard>
      ) : null}

      {rankings.data ? (
        <AnalyticsCard query={rankings.data.query} execution={rankings.data.execution}>
          <h3 className="text-sm font-semibold">Risk / return map</h3>
          <p className="mt-1 text-xs text-muted">Each point is a company. Horizontal position is annualized volatility. Vertical position is total return.</p>
          <RiskReturnChart rows={rankings.data.rows} />
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-[0.06em] text-muted">
                  <th className="py-2 font-medium">Rank</th>
                  <th className="py-2 font-medium">Ticker</th>
                  <th className="py-2 font-medium">Company</th>
                  <th className="py-2 text-right font-medium">Return</th>
                </tr>
              </thead>
              <tbody>
                {rankings.data.rows.slice(0, 10).map((row) => (
                  <tr key={row.ticker} className="border-t border-line">
                    <td className="py-2 num">{row.rank}</td>
                    <td className="py-2 num text-accent">{row.ticker}</td>
                    <td className="py-2">{row.companyName}</td>
                    <td className={`py-2 text-right num ${toneClass(row.periodReturn)}`}>{row.periodReturn === null ? "—" : formatPercent(row.periodReturn)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AnalyticsCard>
      ) : rankings.loading ? <LoadingSkeleton variant="chart" /> : rankings.error ? <ErrorState message={rankings.error} /> : null}

      {catalog.data ? (
        <>
          <section>
            <h2 className="mb-3 text-base font-semibold">Query performance</h2>
            <OptimizationFlow steps={catalog.data.optimizationSteps} benchmark={catalog.data.benchmark} />
            <p className="mt-3 text-xs leading-5 text-muted">{catalog.data.benchmark.note}</p>
          </section>
          <section>
            <h2 className="mb-1 text-base font-semibold">Database architecture</h2>
            <p className="mb-3 text-sm text-muted">
              PostgreSQL stores companies, sectors, industries, daily OHLCV, and materialized rolling metrics. Reads use the indexes below.
            </p>
            <DatabaseDiagram tables={catalog.data.tables} />
            <ul className="mt-4 grid gap-2 md:grid-cols-2">
              {catalog.data.indexes.map((index) => (
                <li key={index.definition} className="card p-4 text-sm">
                  <p className="num text-accent">{index.table}</p>
                  <p className="mt-1 num text-ink">{index.definition}</p>
                  <p className="mt-1 text-xs leading-5 text-muted">{index.purpose}</p>
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : null}

      <PriceBrowser ticker={ticker} />
    </div>
  );
}

function LatestRow({ latest }: { latest: MovingAverageResult["latest"] }) {
  if (!latest) return null;
  return (
    <dl className="mb-4 grid gap-3 sm:grid-cols-4">
      <Metric label="Close" value={formatPrice(latest.close)} />
      <Metric label="MA 20" value={latest.ma20 === null ? "—" : formatPrice(latest.ma20)} />
      <Metric label="MA 50" value={latest.ma50 === null ? "—" : formatPrice(latest.ma50)} />
      <Metric label="MA 200" value={latest.ma200 === null ? "—" : formatPrice(latest.ma200)} />
    </dl>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-1 num text-sm font-medium">{value}</dd>
    </div>
  );
}

function PreviewTable({ rows }: { rows: MovingAverageResult["preview"] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-[0.06em] text-muted">
            <th className="py-2 font-medium">Date</th>
            <th className="py-2 text-right font-medium">Close</th>
            <th className="py-2 text-right font-medium">MA 20</th>
            <th className="py-2 text-right font-medium">MA 50</th>
            <th className="py-2 text-right font-medium">MA 200</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.date} className="border-t border-line">
              <td className="py-2">{row.date}</td>
              <td className="py-2 text-right num">{formatPrice(row.close)}</td>
              <td className="py-2 text-right num">{row.ma20 === null ? "—" : formatPrice(row.ma20)}</td>
              <td className="py-2 text-right num">{row.ma50 === null ? "—" : formatPrice(row.ma50)}</td>
              <td className="py-2 text-right num">{row.ma200 === null ? "—" : formatPrice(row.ma200)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
