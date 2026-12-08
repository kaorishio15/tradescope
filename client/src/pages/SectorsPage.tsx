import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { withQuery } from "../api/client";
import { SectorChart } from "../components/charts/SectorChart";
import { DateRangePicker } from "../components/controls/DateRangePicker";
import { ErrorState } from "../components/ui/ErrorState";
import { LoadingSkeleton } from "../components/ui/LoadingSkeleton";
import { PageHeader } from "../components/ui/PageHeader";
import { useMarket } from "../context/MarketContext";
import { formatPercent, toneClass } from "../format";
import { useApi } from "../hooks/useApi";
import { usePageTitle } from "../hooks/usePageTitle";
import { useRangeState } from "../hooks/useRangeState";
import type { SectorList } from "../types";

export default function SectorsPage() {
  usePageTitle("Sectors");
  const navigate = useNavigate();
  const { meta } = useMarket();
  const range = useRangeState("1Y");
  const query = useApi<SectorList>(withQuery("/api/sectors", range.params));
  const sectors = query.data?.sectors ?? [];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Sectors"
        subtitle="Equal-weight compounded return and annualized volatility. Select a sector to see its companies."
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
      {query.loading ? <LoadingSkeleton variant="chart" /> : null}
      {query.error ? <ErrorState message={query.error} /> : null}
      {query.data ? (
        <>
          <div className="grid gap-4 xl:grid-cols-3">
            <ChartCard title="Sector performance" note="Equal-weight compounded return">
              <SectorChart
                unit="percent"
                onSelect={(slug) => navigate(`/sectors/${slug}`)}
                data={sectors.map((sector) => ({ slug: sector.slug, name: sector.name, value: (sector.averageReturn ?? 0) * 100 }))}
              />
            </ChartCard>
            <ChartCard title="Sector volatility" note="Annualized equal-weight volatility">
              <SectorChart
                unit="percent"
                onSelect={(slug) => navigate(`/sectors/${slug}`)}
                data={sectors.map((sector) => ({ slug: sector.slug, name: sector.name, value: (sector.volatility ?? 0) * 100 }))}
              />
            </ChartCard>
            <ChartCard title="Companies per sector" note="Coverage count">
              <SectorChart
                unit="count"
                onSelect={(slug) => navigate(`/sectors/${slug}`)}
                data={sectors.map((sector) => ({ slug: sector.slug, name: sector.name, value: sector.companyCount }))}
              />
            </ChartCard>
          </div>
          <section className="card overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-[11px] uppercase tracking-[0.06em] text-muted">
                  <th className="px-4 py-3 font-medium">Sector</th>
                  <th className="px-4 py-3 text-right font-medium">Companies</th>
                  <th className="px-4 py-3 text-right font-medium">Average return</th>
                  <th className="px-4 py-3 text-right font-medium">Volatility</th>
                </tr>
              </thead>
              <tbody>
                {sectors.map((sector) => (
                  <tr key={sector.slug} className="cursor-pointer border-b border-line/80 hover:bg-white/5" onClick={() => navigate(`/sectors/${sector.slug}`)}>
                    <td className="px-4 py-3 font-medium">{sector.name}</td>
                    <td className="px-4 py-3 text-right num">{sector.companyCount}</td>
                    <td className={`px-4 py-3 text-right num ${toneClass(sector.averageReturn)}`}>
                      {sector.averageReturn === null ? "—" : formatPercent(sector.averageReturn)}
                    </td>
                    <td className="px-4 py-3 text-right num">{sector.volatility === null ? "—" : formatPercent(sector.volatility)}</td>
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

function ChartCard({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section className="card p-4">
      <h2 className="text-sm font-semibold">{title}</h2>
      <p className="mt-1 text-xs text-muted">{note}</p>
      <div className="mt-2">{children}</div>
    </section>
  );
}
