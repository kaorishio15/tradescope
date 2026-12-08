import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { withQuery } from "../api/client";
import { ErrorState } from "../components/ui/ErrorState";
import { LoadingSkeleton } from "../components/ui/LoadingSkeleton";
import { PageHeader } from "../components/ui/PageHeader";
import { useMarket } from "../context/MarketContext";
import { formatMarketCap, formatPercent, formatPrice, toneClass } from "../format";
import { useApi } from "../hooks/useApi";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { usePageTitle } from "../hooks/usePageTitle";
import type { CompanySummary } from "../types";

export default function StocksPage() {
  usePageTitle("Stocks");
  const navigate = useNavigate();
  const { meta } = useMarket();
  const [q, setQ] = useState("");
  const [sector, setSector] = useState("");
  const debounced = useDebouncedValue(q, 200);
  const query = useApi<CompanySummary[]>(withQuery("/api/companies", { q: debounced, sector: sector || undefined }));

  return (
    <div>
      <PageHeader title="Stocks" subtitle="Search the coverage universe and open a company analytics page." />
      <div className="mb-4 grid gap-3 md:grid-cols-[1fr_220px]">
        <input
          className="field h-11"
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder="Search companies or tickers..."
          aria-label="Search companies or tickers"
        />
        <select className="field h-11" aria-label="Sector" value={sector} onChange={(event) => setSector(event.target.value)}>
          <option value="">All sectors</option>
          {meta?.sectors.map((item) => (
            <option key={item.slug} value={item.slug}>{item.name}</option>
          ))}
        </select>
      </div>
      {query.loading ? <LoadingSkeleton variant="table" /> : null}
      {query.error ? <ErrorState message={query.error} /> : null}
      {query.data && query.data.length === 0 ? (
        <p className="card px-5 py-10 text-center text-sm text-muted">No companies match that search.</p>
      ) : null}
      {query.data && query.data.length > 0 ? (
        <div className="card overflow-hidden">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-[11px] uppercase tracking-[0.06em] text-muted">
                <th className="px-4 py-3 font-medium">Ticker</th>
                <th className="px-4 py-3 font-medium">Company</th>
                <th className="px-4 py-3 font-medium">Sector</th>
                <th className="px-4 py-3 font-medium">Industry</th>
                <th className="px-4 py-3 text-right font-medium">Last</th>
                <th className="px-4 py-3 text-right font-medium">Day</th>
                <th className="px-4 py-3 text-right font-medium">Market cap</th>
              </tr>
            </thead>
            <tbody>
              {query.data.map((company) => (
                <tr
                  key={company.ticker}
                  className="cursor-pointer border-b border-line/80 hover:bg-white/5"
                  onClick={() => navigate(`/stocks/${company.ticker}`)}
                >
                  <td className="px-4 py-3 num text-accent">{company.ticker}</td>
                  <td className="px-4 py-3 font-medium">{company.companyName}</td>
                  <td className="px-4 py-3 text-muted">{company.sector}</td>
                  <td className="px-4 py-3 text-muted">{company.industry}</td>
                  <td className="px-4 py-3 text-right num">{formatPrice(company.lastPrice)}</td>
                  <td className={`px-4 py-3 text-right num ${toneClass(company.changePercent)}`}>{formatPercent(company.changePercent)}</td>
                  <td className="px-4 py-3 text-right num">{formatMarketCap(company.marketCap)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
