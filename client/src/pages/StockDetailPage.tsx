import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { withQuery } from "../api/client";
import { CandleChart } from "../components/charts/CandleChart";
import { VolumeChart } from "../components/charts/VolumeChart";
import { DateRangePicker } from "../components/controls/DateRangePicker";
import { CopyLinkButton } from "../components/ui/CopyLinkButton";
import { ErrorState } from "../components/ui/ErrorState";
import { LoadingSkeleton } from "../components/ui/LoadingSkeleton";
import { useMarket } from "../context/MarketContext";
import { downloadCsv } from "../csv";
import { formatCompact, formatPercent, formatPrice, toneClass } from "../format";
import { useApi } from "../hooks/useApi";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { usePageTitle } from "../hooks/usePageTitle";
import { useRangeState } from "../hooks/useRangeState";
import { useWatchlist } from "../hooks/useWatchlist";
import type { PerformanceMetrics, StockDetail, VolumeAnomalies } from "../types";

const EXPLAIN: { key: keyof PerformanceMetrics; label: string; note: string; kind: "percent" | "volume" | "price" }[] = [
  { key: "dailyReturn", label: "Daily return", note: "Latest session close versus the prior session.", kind: "percent" },
  { key: "monthlyReturn", label: "Monthly return", note: "Close versus the close 21 sessions earlier.", kind: "percent" },
  { key: "annualizedVolatility", label: "Annualized volatility", note: "Sample standard deviation of daily returns in the range, scaled by √252.", kind: "percent" },
  { key: "averageTradingVolume", label: "Average trading volume", note: "Mean reported volume across sessions in the range.", kind: "volume" },
  { key: "maxDrawdown", label: "Maximum drawdown", note: "Largest peak-to-trough decline in close over the range.", kind: "percent" },
];

const PANELS = [
  { id: "price", label: "Price" },
  { id: "metrics", label: "Metrics" },
  { id: "volume", label: "Volume alerts" },
] as const;

type Panel = (typeof PANELS)[number]["id"];

export default function StockDetailPage() {
  const params = useParams();
  const ticker = (params.ticker ?? "").toUpperCase();
  usePageTitle(ticker || "Stock");
  const { meta } = useMarket();
  const range = useRangeState("1Y");
  const watchlist = useWatchlist();
  const [panel, setPanel] = useState<Panel>("price");
  const [ma20On, setMa20On] = useState(true);
  const [ma50On, setMa50On] = useState(false);
  const [threshold, setThreshold] = useState(2);
  const debouncedThreshold = useDebouncedValue(threshold, 150);
  const detail = useApi<StockDetail>(ticker ? withQuery(`/api/stocks/${ticker}`, range.params) : null);
  const anomalies = useApi<VolumeAnomalies>(
    ticker ? withQuery(`/api/stocks/${ticker}/volume-anomalies`, { ...range.params, threshold: debouncedThreshold, window: 20 }) : null,
  );

  const watching = watchlist.has(ticker);
  const intervalLabel = detail.data?.chart.interval === "month" ? "Monthly" : detail.data?.chart.interval === "week" ? "Weekly" : "Daily";

  return (
    <div className="space-y-3">
      <Link to="/stocks" className="text-sm text-accent hover:underline">Stocks</Link>
      {detail.loading ? <LoadingSkeleton variant="page" /> : null}
      {detail.error ? <ErrorState message={detail.error} /> : null}
      {detail.data ? (
        <>
          <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="eyebrow">{detail.data.company.sector} · {detail.data.company.industry}</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight">
                {detail.data.company.companyName} <span className="num text-accent">{detail.data.company.ticker}</span>
              </h1>
              <p className="mt-2 text-sm text-muted">
                Close on {detail.data.company.lastDate}: <span className="num text-ink">{formatPrice(detail.data.company.lastPrice)}</span>{" "}
                <span className={`num ${toneClass(detail.data.company.changePercent)}`}>{formatPercent(detail.data.company.changePercent)}</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className={`btn ${watching ? "btn-on" : ""}`} onClick={() => watchlist.toggle(ticker)}>
                {watching ? "In watchlist" : "Add to watchlist"}
              </button>
              <CopyLinkButton />
            </div>
            <DateRangePicker
              preset={range.preset}
              from={range.from}
              to={range.to}
              min={meta?.startDate}
              max={meta?.endDate}
              resolved={detail.data.range}
              onPreset={range.setPreset}
              onCustom={range.setCustom}
            />
          </header>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Latest close" value={formatPrice(detail.data.company.lastPrice)} note="Last session in the selected range" />
            <Stat label="Historical return" value={formatPercent(detail.data.metrics.periodReturn ?? 0)} note="Close to close across the range" tone={detail.data.metrics.periodReturn} />
            <Stat label="Session change" value={formatPercent(detail.data.company.changePercent)} note="Latest close versus the prior session" tone={detail.data.company.changePercent} />
          </div>
          <div className="flex flex-wrap gap-1" role="tablist" aria-label="Stock detail">
            {PANELS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                className={`btn ${panel === item.id ? "btn-on" : ""}`}
                aria-selected={panel === item.id}
                onClick={() => setPanel(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          {panel === "price" ? (
            <section className="card p-4" role="tabpanel">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">{intervalLabel} OHLC</h2>
                  <p className="mt-1 text-xs text-muted">Open is the first session in each bar. Close is the last. High and low are the extremes.</p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <Toggle label="20-day moving average" checked={ma20On} onChange={setMa20On} />
                  <Toggle label="50-day moving average" checked={ma50On} onChange={setMa50On} />
                  <button
                    type="button"
                    className="btn"
                    onClick={() =>
                      downloadCsv(
                        `${ticker}-${detail.data?.chart.interval ?? "bars"}.csv`,
                        detail.data?.chart.points.map((point) => ({
                          date: point.date,
                          open: point.open,
                          high: point.high,
                          low: point.low,
                          close: point.close,
                          volume: point.volume,
                          ma20: point.ma20,
                          ma50: point.ma50,
                          ma200: point.ma200,
                        })) ?? [],
                      )
                    }
                  >
                    Export CSV
                  </button>
                </div>
              </div>
              <div className="mt-3">
                <CandleChart points={detail.data.chart.points} showMa20={ma20On} showMa50={ma50On} />
              </div>
            </section>
          ) : null}
          {panel === "metrics" ? (
            <section role="tabpanel">
              <h2 className="mb-3 text-base font-semibold">Performance metrics</h2>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {EXPLAIN.map((item) => {
                  const value = detail.data?.metrics[item.key];
                  const text = value === null || value === undefined
                    ? "—"
                    : item.kind === "volume"
                      ? formatCompact(value)
                      : formatPercent(value);
                  const signed = item.key === "dailyReturn" || item.key === "monthlyReturn" || item.key === "maxDrawdown";
                  return <Stat key={item.key} label={item.label} value={text} note={item.note} tone={signed ? value : undefined} />;
                })}
                <Stat
                  label="Price range"
                  value={
                    detail.data.metrics.priceLow === null || detail.data.metrics.priceHigh === null
                      ? "—"
                      : `${formatPrice(detail.data.metrics.priceLow)} – ${formatPrice(detail.data.metrics.priceHigh)}`
                  }
                  note="Lowest low and highest high in the range."
                />
                <Stat label="20-day moving average" value={detail.data.metrics.ma20 === null ? "—" : formatPrice(detail.data.metrics.ma20)} note="Simple average of adjusted close" />
                <Stat label="50-day moving average" value={detail.data.metrics.ma50 === null ? "—" : formatPrice(detail.data.metrics.ma50)} note="Simple average of adjusted close" />
              </div>
            </section>
          ) : null}
        </>
      ) : null}

      {panel === "volume" ? (
        <section className="card p-4" role="tabpanel">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">Trading volume anomalies</h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-muted">
                Sessions where volume significantly exceeds the historical rolling average.
              </p>
            </div>
            <label className="text-xs text-muted">
              Threshold {threshold.toFixed(1)}×
              <input
                className="mt-1 block w-44 accent-accent"
                type="range"
                min={1.5}
                max={4}
                step={0.1}
                value={threshold}
                onChange={(event) => setThreshold(Number(event.target.value))}
              />
            </label>
          </div>
          {anomalies.loading ? <div className="mt-4"><LoadingSkeleton variant="chart" /></div> : null}
          {anomalies.error ? <div className="mt-4"><ErrorState message={anomalies.error} /></div> : null}
          {anomalies.data ? (
            <>
              <p className="mt-3 text-xs leading-5 text-muted">
                {anomalies.data.anomalyCount.toLocaleString("en-US")} anomalous sessions in range. {anomalies.data.method}
                {anomalies.data.truncated ? ` Chart shows ${anomalies.data.chartFrom} to ${anomalies.data.chartTo}.` : ""}
              </p>
              <div className="mt-3">
                <VolumeChart
                  showAverage
                  data={anomalies.data.points.map((point) => ({
                    date: point.date,
                    volume: point.volume,
                    average: point.average,
                    anomaly: point.anomaly,
                  }))}
                />
              </div>
            </>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

function Stat({ label, value, note, tone }: { label: string; value: string; note: string; tone?: number | null }) {
  return (
    <article className="card p-4">
      <h3 className="eyebrow">{label}</h3>
      <p className={`mt-2 text-xl font-semibold num ${tone === undefined ? "text-ink" : toneClass(tone)}`}>{value}</p>
      <p className="mt-1 text-xs leading-5 text-muted">{note}</p>
    </article>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="inline-flex items-center gap-2">
      <input type="checkbox" className="accent-accent" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}
