import { Link, useParams } from "react-router-dom";
import { withQuery } from "../api/client";
import { seriesColor } from "../components/charts/chartTheme";
import { StockChart } from "../components/charts/StockChart";
import { PerformanceTable } from "../components/data/PerformanceTable";
import { DateRangePicker } from "../components/controls/DateRangePicker";
import { ErrorState } from "../components/ui/ErrorState";
import { LoadingSkeleton } from "../components/ui/LoadingSkeleton";
import { useMarket } from "../context/MarketContext";
import { formatPercent } from "../format";
import { useApi } from "../hooks/useApi";
import { usePageTitle } from "../hooks/usePageTitle";
import { useRangeState } from "../hooks/useRangeState";
import type { SectorDetail } from "../types";

export default function SectorDetailPage() {
  const { slug = "" } = useParams();
  const { meta } = useMarket();
  const range = useRangeState("1Y");
  const query = useApi<SectorDetail>(slug ? withQuery(`/api/sectors/${slug}`, range.params) : null);
  usePageTitle(query.data?.sector.name ?? "Sector");

  return (
    <div className="space-y-4">
      <Link to="/sectors" className="text-sm text-accent hover:underline">Sectors</Link>
      {query.loading ? <LoadingSkeleton variant="page" /> : null}
      {query.error ? <ErrorState message={query.error} /> : null}
      {query.data ? (
        <>
          <header>
            <h1 className="text-[1.75rem] font-semibold tracking-tight">{query.data.sector.name}</h1>
            <p className="mt-1 text-sm text-muted">
              {query.data.sector.companyCount} companies · return {query.data.sector.averageReturn === null ? "—" : formatPercent(query.data.sector.averageReturn)} · volatility {query.data.sector.volatility === null ? "—" : formatPercent(query.data.sector.volatility)}
            </p>
          </header>
          <DateRangePicker
            preset={range.preset}
            from={range.from}
            to={range.to}
            min={meta?.startDate}
            max={meta?.endDate}
            resolved={query.data.range}
            onPreset={range.setPreset}
            onCustom={range.setCustom}
          />
          <section className="card p-5">
            <h2 className="text-base font-semibold">Equal-weight sector index</h2>
            <p className="mt-1 text-xs text-muted">Starts at 100 on the first session of the range.</p>
            <StockChart
              data={query.data.series.map((point) => ({ date: point.date, value: point.value }))}
              lines={[{ key: "value", name: query.data.sector.name, color: seriesColor }]}
              unit="index"
            />
          </section>
          <section className="card">
            <div className="border-b border-line px-5 py-4">
              <h2 className="text-base font-semibold">Companies</h2>
            </div>
            <PerformanceTable rows={query.data.companies} />
          </section>
        </>
      ) : null}
    </div>
  );
}
