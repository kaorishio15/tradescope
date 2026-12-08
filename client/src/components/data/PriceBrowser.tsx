import { useState } from "react";
import { withQuery } from "../../api/client";
import { useMarket } from "../../context/MarketContext";
import { downloadCsv } from "../../csv";
import { formatInteger, formatPrice, formatDisplayDate } from "../../format";
import { useApi } from "../../hooks/useApi";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import type { PricePage, PriceRow } from "../../types";
import { EmptyState } from "../ui/EmptyState";
import { ErrorState } from "../ui/ErrorState";
import { LoadingSkeleton } from "../ui/LoadingSkeleton";
import { DataTable, type Column } from "./DataTable";

const COLUMNS: Column<PriceRow>[] = [
  { key: "date", header: "Date", sortKey: "trading_date", render: (row) => formatDisplayDate(row.date) },
  { key: "ticker", header: "Ticker", sortKey: "ticker", render: (row) => <span className="num text-accent">{row.ticker}</span> },
  { key: "company", header: "Company", sortKey: "company", render: (row) => row.companyName },
  { key: "open", header: "Open", align: "right", sortKey: "open", render: (row) => formatPrice(row.open) },
  { key: "high", header: "High", align: "right", sortKey: "high", render: (row) => formatPrice(row.high) },
  { key: "low", header: "Low", align: "right", sortKey: "low", render: (row) => formatPrice(row.low) },
  { key: "close", header: "Close", align: "right", sortKey: "close", render: (row) => formatPrice(row.close) },
  {
    key: "volume",
    header: "Volume",
    align: "right",
    sortKey: "volume",
    render: (row) => formatInteger(row.volume),
  },
];

export function PriceBrowser({ ticker }: { ticker?: string }) {
  const { meta } = useMarket();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [sort, setSort] = useState("trading_date");
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const [q, setQ] = useState("");
  const [sector, setSector] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const debounced = useDebouncedValue(q, 250);
  const path = withQuery("/api/prices", {
    page,
    pageSize,
    sort,
    dir,
    q: debounced,
    sector,
    from,
    to,
    ticker,
  });
  const query = useApi<PricePage>(path);

  function update(next: () => void) {
    next();
    setPage(1);
  }

  function onSort(key: string) {
    if (sort === key) setDir((current) => (current === "asc" ? "desc" : "asc"));
    else {
      setSort(key);
      setDir(key === "trading_date" || key === "ticker" || key === "company" ? "asc" : "desc");
    }
    setPage(1);
  }

  const start = query.data && query.data.total > 0 ? (query.data.page - 1) * query.data.pageSize + 1 : 0;
  const end = query.data ? Math.min(query.data.total, start + query.data.rows.length - 1) : 0;

  return (
    <section className="card">
      <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="text-base font-semibold text-ink">Price history</h2>
          <p className="mt-1 text-xs leading-5 text-muted">
            Sorted and filtered on the server. The browser requests one page at a time.
          </p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <input
            className="field lg:col-span-2"
            value={q}
            onChange={(event) => update(() => setQ(event.target.value))}
            placeholder="Search companies or tickers..."
            aria-label="Search price rows"
          />
          <select
            className="field"
            value={sector}
            onChange={(event) => update(() => setSector(event.target.value))}
            aria-label="Filter by sector"
            disabled={Boolean(ticker)}
          >
            <option value="">All sectors</option>
            {meta?.sectors.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
          <select
            className="field"
            value={pageSize}
            aria-label="Rows per page"
            onChange={(event) => update(() => setPageSize(Number(event.target.value)))}
          >
            {[25, 50, 100].map((size) => (
              <option key={size} value={size}>
                {size} rows
              </option>
            ))}
          </select>
          <input
            className="field"
            type="date"
            value={from}
            min={meta?.startDate}
            max={to || meta?.endDate}
            aria-label="Price table from date"
            onChange={(event) => update(() => setFrom(event.target.value))}
          />
          <input
            className="field"
            type="date"
            value={to}
            min={from || meta?.startDate}
            max={meta?.endDate}
            aria-label="Price table to date"
            onChange={(event) => update(() => setTo(event.target.value))}
          />
        </div>
      </div>
      {query.loading ? <div className="p-4"><LoadingSkeleton variant="table" /></div> : null}
      {query.error ? <div className="p-4"><ErrorState message={query.error} /></div> : null}
      {query.data && query.data.rows.length === 0 ? (
        <div className="p-4">
          <EmptyState title="No rows in this filter" detail="Widen the dates or clear the search to see price history." />
        </div>
      ) : null}
      {query.data && query.data.rows.length > 0 ? (
        <>
          <DataTable columns={COLUMNS} rows={query.data.rows} rowKey={(row) => `${row.date}-${row.ticker}`} sort={sort} dir={dir} onSort={onSort} />
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs text-muted">
            <p>
              Showing {formatInteger(start)}–{formatInteger(end)} of {formatInteger(query.data.total)}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn h-8"
                onClick={() =>
                  downloadCsv(
                    `prices-page-${query.data?.page ?? page}.csv`,
                    (query.data?.rows ?? []).map((row) => ({
                      date: row.date,
                      ticker: row.ticker,
                      company: row.companyName,
                      sector: row.sector,
                      open: row.open,
                      high: row.high,
                      low: row.low,
                      close: row.close,
                      volume: row.volume,
                    })),
                  )
                }
              >
                Export page
              </button>
              <button type="button" className="btn h-8" disabled={page <= 1} onClick={() => setPage(1)}>
                First
              </button>
              <button type="button" className="btn h-8" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>
                Previous
              </button>
              <span className="flex items-center px-1">
                Page {query.data.page} of {Math.max(query.data.totalPages, 1)}
              </span>
              <button
                type="button"
                className="btn h-8"
                disabled={page >= query.data.totalPages}
                onClick={() => setPage((current) => current + 1)}
              >
                Next
              </button>
              <button
                type="button"
                className="btn h-8"
                disabled={page >= query.data.totalPages}
                onClick={() => setPage(query.data?.totalPages ?? 1)}
              >
                Last
              </button>
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
}
