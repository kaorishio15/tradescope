import { withQuery } from "../api/client";
import { seriesColor } from "../components/charts/chartTheme";
import { StockChart } from "../components/charts/StockChart";
import { VolumeChart } from "../components/charts/VolumeChart";
import { DateRangePicker } from "../components/controls/DateRangePicker";
import { PerformanceTable } from "../components/data/PerformanceTable";
import { PriceBrowser } from "../components/data/PriceBrowser";
import { ErrorState } from "../components/ui/ErrorState";
import { LoadingSkeleton } from "../components/ui/LoadingSkeleton";
import { CopyLinkButton } from "../components/ui/CopyLinkButton";
import { PageHeader } from "../components/ui/PageHeader";
import { useMarket } from "../context/MarketContext";
import { useApi } from "../hooks/useApi";
import { usePageTitle } from "../hooks/usePageTitle";
import { useRangeState } from "../hooks/useRangeState";
import { useSearchChoice, useSearchField } from "../hooks/useSearchState";
import type { ChartMetric, MarketOverview, MarketSeries } from "../types";

export default function MarketPage() {
  usePageTitle("Market Overview");
  const { meta, companies } = useMarket();
  const range = useRangeState("1Y");
  const [sector, setSector] = useSearchField("sector");
  const [ticker, setTicker] = useSearchField("ticker");
  const [metric, setMetric] = useSearchChoice<ChartMetric>("metric", "return", ["price", "return", "volume"]);
  const overview = useApi<MarketOverview>(withQuery("/api/market/overview", { ...range.params, sector: sector || undefined }));
  const series = useApi<MarketSeries>(
    withQuery("/api/market/series", {
      ...range.params,
      metric,
      ticker: ticker || undefined,
      sector: sector || undefined,
    }),
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Market Overview"
        subtitle="Cross-sectional returns, volatility, and a server-paged price tape."
        actions={
          <>
          <CopyLinkButton />
          <select className="field w-56" aria-label="Sector" value={sector} onChange={(event) => setSector(event.target.value)}>
            <option value="">All sectors</option>
            {meta?.sectors.map((item) => (
              <option key={item.slug} value={item.slug}>{item.name}</option>
            ))}
          </select>
          </>
        }
      />
      <DateRangePicker
        preset={range.preset}
        from={range.from}
        to={range.to}
        min={meta?.startDate}
        max={meta?.endDate}
        resolved={overview.data?.range}
        onPreset={range.setPreset}
        onCustom={range.setCustom}
      />
      <section className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold">{series.data?.label ?? "Market series"}</h2>
          <div className="flex flex-wrap gap-2">
            <select className="field w-56" aria-label="Series" value={ticker} onChange={(event) => setTicker(event.target.value)}>
              <option value="">Equal-weight index</option>
              {(companies ?? []).filter((company) => !sector || company.sectorSlug === sector).map((company) => (
                <option key={company.ticker} value={company.ticker}>{company.ticker} — {company.companyName}</option>
              ))}
            </select>
            {(["return", "price", "volume"] as ChartMetric[]).map((item) => (
              <button key={item} type="button" className={`btn capitalize ${metric === item ? "btn-on" : ""}`} onClick={() => setMetric(item)}>
                {item === "return" ? "Percentage return" : item}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4">
          {series.loading ? <LoadingSkeleton variant="chart" /> : null}
          {series.error ? <ErrorState message={series.error} /> : null}
          {series.data && metric === "volume" ? (
            <VolumeChart data={series.data.points.map((point) => ({ date: point.date, volume: point.value }))} />
          ) : null}
          {series.data && metric !== "volume" ? (
            <StockChart
              data={series.data.points.map((point) => ({ date: point.date, value: point.value }))}
              lines={[{ key: "value", name: series.data.label, color: seriesColor }]}
              unit={series.data.unit}
            />
          ) : null}
        </div>
      </section>
      <section className="card">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-base font-semibold">Constituents</h2>
          <p className="mt-1 text-xs text-muted">Return, volatility, and drawdown for the selected range. Click a row to open the company.</p>
        </div>
        {overview.loading ? <div className="p-4"><LoadingSkeleton variant="table" /></div> : null}
        {overview.error ? <div className="p-4"><ErrorState message={overview.error} /></div> : null}
        {overview.data ? <PerformanceTable rows={overview.data.constituents} /> : null}
      </section>
      <PriceBrowser />
    </div>
  );
}
