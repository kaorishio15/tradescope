import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { withQuery } from "../api/client";
import { seriesColor } from "../components/charts/chartTheme";
import { StockChart } from "../components/charts/StockChart";
import { VolumeChart } from "../components/charts/VolumeChart";
import { CompanySelector } from "../components/controls/CompanySelector";
import { DateRangePicker } from "../components/controls/DateRangePicker";
import { ErrorState } from "../components/ui/ErrorState";
import { LoadingSkeleton } from "../components/ui/LoadingSkeleton";
import { MetricCard } from "../components/ui/MetricCard";
import { CopyLinkButton } from "../components/ui/CopyLinkButton";
import { PageHeader } from "../components/ui/PageHeader";
import { useMarket } from "../context/MarketContext";
import { formatCompact, formatInteger, formatPercent, formatPrice, toneClass } from "../format";
import { useApi } from "../hooks/useApi";
import { usePageTitle } from "../hooks/usePageTitle";
import { useRangeState } from "../hooks/useRangeState";
import { useSearchChoice, useSearchField, useTickerParam } from "../hooks/useSearchState";
import { useWatchlist } from "../hooks/useWatchlist";
import type { ChartMetric, CompanySummary, MarketOverview, MarketSeries } from "../types";

const METRICS: { id: ChartMetric; label: string }[] = [
  { id: "price", label: "Price" },
  { id: "return", label: "Percentage Return" },
  { id: "volume", label: "Volume" },
];

export default function DashboardPage() {
  usePageTitle("Dashboard");
  const navigate = useNavigate();
  const { meta, companies } = useMarket();
  const range = useRangeState("1Y");
  const [sector, setSector] = useSearchField("sector");
  const [ticker, setTicker] = useTickerParam("AAPL");
  const [metric, setMetric] = useSearchChoice<ChartMetric>("metric", "price", ["price", "return", "volume"]);
  const watchlist = useWatchlist();

  useEffect(() => {
    if (!sector || !companies || !ticker) return;
    const match = companies.find((company) => company.ticker === ticker);
    if (match && match.sectorSlug !== sector) setTicker("");
  }, [sector, companies, ticker]);

  const overview = useApi<MarketOverview>(
    withQuery("/api/market/overview", { ...range.params, sector: sector || undefined }),
  );
  const series = useApi<MarketSeries>(
    withQuery("/api/market/series", {
      ...range.params,
      metric,
      ticker: ticker || undefined,
      sector: ticker ? undefined : sector || undefined,
    }),
  );

  const visibleCompanies = (companies ?? []).filter((company) => !sector || company.sectorSlug === sector);

  const tape = [...visibleCompanies].sort((a, b) => b.changePercent - a.changePercent).slice(0, 7);

  return (
    <div className="grid gap-3 lg:grid-cols-12">
      <div className="lg:col-span-12">
        <PageHeader
          title="Workspace"
          subtitle="Price action, movers, and the names in view."
          actions={
            <>
              <CopyLinkButton />
              <select className="field w-56" value={sector} aria-label="Sector filter" onChange={(event) => setSector(event.target.value)}>
                <option value="">All sectors</option>
                {meta?.sectors.map((item) => (
                  <option key={item.slug} value={item.slug}>
                    {item.name}
                  </option>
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
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:col-span-12 xl:grid-cols-4">
        {overview.loading && !overview.data ? (
          <div className="xl:col-span-5">
            <LoadingSkeleton variant="cards" />
          </div>
        ) : null}
        {overview.data ? (
          <>
            <MetricCard
              label="Companies tracked"
              value={formatInteger(overview.data.kpis.companiesTracked)}
              hint={overview.data.kpis.scopeLabel}
              indicator="In the current sector filter"
            />
            <MetricCard
              label="Records analyzed"
              value={formatCompact(overview.data.kpis.recordsAnalyzed)}
              hint={`${formatInteger(overview.data.kpis.priceRecords)} price rows loaded`}
              indicator={`${formatInteger(overview.data.kpis.priceRowsInView)} price rows in view`}
            />
            <MetricCard
              label="Average daily return"
              value={overview.data.kpis.averageDailyReturn === null ? "—" : formatPercent(overview.data.kpis.averageDailyReturn)}
              hint={overview.data.kpis.averageDailyReturnNote}
              indicator={
                overview.data.kpis.periodReturn === null
                  ? undefined
                  : `Period total ${formatPercent(overview.data.kpis.periodReturn)}`
              }
              tone={overview.data.kpis.averageDailyReturn}
              sparkline={overview.data.sparkline.map((point) => point.value)}
            />
            <MetricCard
              label="Market volatility"
              value={overview.data.kpis.marketVolatility === null ? "—" : formatPercent(overview.data.kpis.marketVolatility)}
              hint={overview.data.kpis.marketVolatilityNote}
              indicator="Equal-weight portfolio"
            />
          </>
        ) : null}
      </div>
      {overview.error ? <div className="lg:col-span-12"><ErrorState message={overview.error} /></div> : null}

      <section className="card p-4 lg:col-span-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink">Historical market performance</h2>
            <p className="mt-1 text-sm text-muted">
              {series.data?.label ?? "Select a company or the equal-weight index."}
              {series.data ? ` · ${series.data.interval === "day" ? "daily" : series.data.interval === "week" ? "weekly" : "monthly"}` : ""}
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select className="field w-full sm:w-64" aria-label="Company" value={ticker} onChange={(event) => setTicker(event.target.value)}>
              <option value="">Equal-weight index</option>
              {visibleCompanies.map((company) => (
                <option key={company.ticker} value={company.ticker}>
                  {company.ticker} — {company.companyName}
                </option>
              ))}
            </select>
            <div className="flex flex-wrap gap-1" role="group" aria-label="Chart metric">
              {METRICS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`btn h-9 ${metric === item.id ? "btn-on" : ""}`}
                  aria-pressed={metric === item.id}
                  onClick={() => setMetric(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-4">
          {series.loading ? <LoadingSkeleton variant="chart" /> : null}
          {series.error ? <ErrorState message={series.error} /> : null}
          {series.data && metric === "volume" ? (
            <VolumeChart data={series.data.points.map((point) => ({ date: point.date, volume: point.value }))} height={360} />
          ) : null}
          {series.data && metric !== "volume" ? (
            <StockChart
              data={series.data.points.map((point) => ({ date: point.date, value: point.value }))}
              lines={[{ key: "value", name: series.data.ticker ?? "Index", color: seriesColor }]}
              unit={series.data.unit}
              height={360}
            />
          ) : null}
        </div>
      </section>

      <WatchlistCard
        companies={companies ?? []}
        saved={watchlist.tickers}
        fallback={tape}
        onOpen={(symbol) => navigate(`/stocks/${symbol}`)}
        onRemove={watchlist.remove}
      />

      {overview.data ? (
        <>
          <MoverList title="Leaders" rows={overview.data.leaders} onOpen={(symbol) => navigate(`/stocks/${symbol}`)} />
          <MoverList title="Laggards" rows={overview.data.laggards} onOpen={(symbol) => navigate(`/stocks/${symbol}`)} />
        </>
      ) : null}
    </div>
  );
}

function WatchlistCard({
  companies,
  saved,
  fallback,
  onOpen,
  onRemove,
}: {
  companies: CompanySummary[];
  saved: string[];
  fallback: CompanySummary[];
  onOpen: (ticker: string) => void;
  onRemove: (ticker: string) => void;
}) {
  const byTicker = new Map(companies.map((company) => [company.ticker, company]));
  const rows = saved.map((ticker) => byTicker.get(ticker)).filter((company): company is CompanySummary => Boolean(company));
  const showingSaved = rows.length > 0;
  const visible = showingSaved ? rows : fallback;
  return (
    <section className="card flex flex-col p-4 lg:col-span-4">
      <h2 className="text-base font-semibold text-ink">{showingSaved ? "Watchlist" : "Session movers"}</h2>
      <p className="mt-1 text-xs text-muted">
        {showingSaved ? "Saved in this browser. Open a name to add or remove it." : "Save a name from its stock page. These are the largest session moves until then."}
      </p>
      <div className="mt-3">
        <CompanySelector companies={companies} placeholder="Search companies or tickers..." onSelect={(company) => onOpen(company.ticker)} />
      </div>
      <ul className="mt-3 divide-y divide-line">
        {visible.map((company) => (
          <li key={company.ticker} className="flex items-center gap-2">
            <button type="button" className="flex min-w-0 flex-1 items-center justify-between gap-3 py-2 text-left hover:text-accent" onClick={() => onOpen(company.ticker)}>
              <span className="min-w-0">
                <span className="num text-xs text-accent">{company.ticker}</span>
                <span className="mt-0.5 block truncate text-sm text-ink">{company.companyName}</span>
              </span>
              <span className="text-right">
                <span className="num block text-sm text-ink">{formatPrice(company.lastPrice)}</span>
                <span className={`num text-xs ${toneClass(company.changePercent)}`}>{formatPercent(company.changePercent)}</span>
              </span>
            </button>
            {showingSaved ? (
              <button type="button" className="text-xs text-muted hover:text-ink" onClick={() => onRemove(company.ticker)}>
                Remove
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function MoverList({
  title,
  rows,
  onOpen,
}: {
  title: string;
  rows: MarketOverview["leaders"];
  onOpen: (ticker: string) => void;
}) {
  return (
    <section className="card p-4 lg:col-span-6">
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      <p className="mt-1 text-xs text-muted">Equal-weight window, ranked by total return.</p>
      <ul className="mt-3 divide-y divide-line">
        {rows.map((row) => (
          <li key={row.ticker}>
            <button type="button" className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:text-accent" onClick={() => onOpen(row.ticker)}>
              <span>
                <span className="num text-xs text-accent">{row.ticker}</span>
                <span className="mt-0.5 block text-sm text-ink">{row.companyName}</span>
              </span>
              <span className={`num text-sm ${toneClass(row.periodReturn)}`}>{formatPercent(row.periodReturn)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
