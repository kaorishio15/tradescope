import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { withQuery } from "../api/client";
import { ComparisonChart } from "../components/charts/ComparisonChart";
import { CompanySelector } from "../components/controls/CompanySelector";
import { DateRangePicker } from "../components/controls/DateRangePicker";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorState } from "../components/ui/ErrorState";
import { LoadingSkeleton } from "../components/ui/LoadingSkeleton";
import { PageHeader } from "../components/ui/PageHeader";
import { useMarket } from "../context/MarketContext";
import { formatCompact, formatPercent, formatPrice, toneClass } from "../format";
import { useApi } from "../hooks/useApi";
import { usePageTitle } from "../hooks/usePageTitle";
import { useRangeState } from "../hooks/useRangeState";
import type { ComparisonResult } from "../types";

export default function ComparePage() {
  usePageTitle("Compare");
  const { companies, meta } = useMarket();
  const [params, setParams] = useSearchParams();
  const initial = (params.get("tickers") ?? "AAPL,MSFT,NVDA").split(",").map((item) => item.trim().toUpperCase()).filter(Boolean).slice(0, 4);
  const [tickers, setTickers] = useState<string[]>(initial.length >= 2 ? initial : ["AAPL", "MSFT", "NVDA"]);
  const range = useRangeState("1Y");
  const path = useMemo(
    () => (tickers.length >= 2 ? withQuery("/api/compare", { tickers: tickers.join(","), ...range.params }) : null),
    [tickers, range.params],
  );
  const query = useApi<ComparisonResult>(path);

  function update(next: string[]) {
    const unique = [...new Set(next)].slice(0, 4);
    setTickers(unique);
    setParams(unique.length ? { tickers: unique.join(",") } : {});
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Compare"
        subtitle="Normalized price performance starts each company at 100 so different share prices can be compared."
      />
      <DateRangePicker
        preset={range.preset}
        from={range.from}
        to={range.to}
        min={meta?.startDate}
        max={meta?.endDate}
        resolved={query.data?.range}
        onPreset={range.setPreset}
        onCustom={range.setCustom}
      />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {tickers.map((ticker, index) => (
          <div key={`${ticker}-${index}`} className="card p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs text-muted">Company {index + 1}</span>
              {tickers.length > 2 ? (
                <button type="button" className="text-xs text-muted hover:text-ink" onClick={() => update(tickers.filter((_, item) => item !== index))}>
                  Remove
                </button>
              ) : null}
            </div>
            <CompanySelector
              companies={companies ?? []}
              ticker={ticker}
              onSelect={(company) => update(tickers.map((item, itemIndex) => (itemIndex === index ? company.ticker : item)))}
            />
          </div>
        ))}
      </div>
      {tickers.length < 4 ? (
        <CompanySelector
          companies={(companies ?? []).filter((company) => !tickers.includes(company.ticker))}
          placeholder="Add a company..."
          onSelect={(company) => update([...tickers, company.ticker])}
        />
      ) : null}
      {tickers.length < 2 ? (
        <EmptyState title="Select at least two companies" detail="Comparison needs two to four tickers." />
      ) : null}
      {query.loading ? <LoadingSkeleton variant="chart" /> : null}
      {query.error ? <ErrorState message={query.error} /> : null}
      {query.data ? (
        <>
          <section className="card p-5">
            <h2 className="text-base font-semibold">Normalized performance</h2>
            <p className="mt-1 text-xs text-muted">Base {query.data.base} on {query.data.range.from}. Interval: {query.data.interval}.</p>
            <div className="mt-3">
              <ComparisonChart series={query.data.series} />
            </div>
          </section>
          <section className="card overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-[11px] uppercase tracking-[0.06em] text-muted">
                  <th className="px-4 py-3 font-medium">Company</th>
                  <th className="px-4 py-3 text-right font-medium">Last</th>
                  <th className="px-4 py-3 text-right font-medium">Total return</th>
                  <th className="px-4 py-3 text-right font-medium">Volatility</th>
                  <th className="px-4 py-3 text-right font-medium">Avg volume</th>
                  <th className="px-4 py-3 text-right font-medium">Max drawdown</th>
                </tr>
              </thead>
              <tbody>
                {query.data.stats.map((stat) => (
                  <tr key={stat.ticker} className="border-b border-line/80">
                    <td className="px-4 py-3">
                      <span className="num text-accent">{stat.ticker}</span>
                      <span className="mt-0.5 block text-ink">{stat.companyName}</span>
                    </td>
                    <td className="px-4 py-3 text-right num">{formatPrice(stat.lastPrice)}</td>
                    <td className={`px-4 py-3 text-right num ${toneClass(stat.totalReturn)}`}>{stat.totalReturn === null ? "—" : formatPercent(stat.totalReturn)}</td>
                    <td className="px-4 py-3 text-right num">{stat.volatility === null ? "—" : formatPercent(stat.volatility)}</td>
                    <td className="px-4 py-3 text-right num">{stat.averageVolume === null ? "—" : formatCompact(stat.averageVolume)}</td>
                    <td className={`px-4 py-3 text-right num ${toneClass(stat.maxDrawdown)}`}>{stat.maxDrawdown === null ? "—" : formatPercent(stat.maxDrawdown)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      ) : null}
    </div>
  );
}
