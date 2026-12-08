import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { formatCompact, formatPercent, formatPrice, toneClass } from "../../format";
import type { CompanyPerformance } from "../../types";
import { DataTable, type Column } from "./DataTable";

type SortKey = "ticker" | "company" | "sector" | "close" | "return" | "volatility" | "volume" | "drawdown";

export function PerformanceTable({ rows }: { rows: CompanyPerformance[] }) {
  const navigate = useNavigate();
  const [sort, setSort] = useState<SortKey>("return");
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const sorted = useMemo(() => {
    const copy = [...rows];
    const sign = dir === "asc" ? 1 : -1;
    copy.sort((a, b) => {
      const value = (key: SortKey) => {
        if (key === "ticker") return a.ticker.localeCompare(b.ticker);
        if (key === "company") return a.companyName.localeCompare(b.companyName);
        if (key === "sector") return a.sector.localeCompare(b.sector);
        if (key === "close") return a.lastPrice - b.lastPrice;
        if (key === "volatility") return a.volatility - b.volatility;
        if (key === "volume") return a.averageVolume - b.averageVolume;
        if (key === "drawdown") return a.maxDrawdown - b.maxDrawdown;
        return a.periodReturn - b.periodReturn;
      };
      return value(sort) * sign;
    });
    return copy;
  }, [rows, sort, dir]);

  const columns: Column<CompanyPerformance>[] = [
    { key: "ticker", header: "Ticker", sortKey: "ticker", render: (row) => <span className="num text-accent">{row.ticker}</span> },
    { key: "company", header: "Company", sortKey: "company", render: (row) => row.companyName },
    { key: "sector", header: "Sector", sortKey: "sector", render: (row) => row.sector },
    { key: "close", header: "Close", align: "right", sortKey: "close", render: (row) => formatPrice(row.lastPrice) },
    {
      key: "return",
      header: "Return",
      align: "right",
      sortKey: "return",
      render: (row) => <span className={toneClass(row.periodReturn)}>{formatPercent(row.periodReturn)}</span>,
    },
    { key: "volatility", header: "Volatility", align: "right", sortKey: "volatility", render: (row) => formatPercent(row.volatility) },
    { key: "volume", header: "Avg volume", align: "right", sortKey: "volume", render: (row) => formatCompact(row.averageVolume) },
    {
      key: "drawdown",
      header: "Max drawdown",
      align: "right",
      sortKey: "drawdown",
      render: (row) => <span className={toneClass(row.maxDrawdown)}>{formatPercent(row.maxDrawdown)}</span>,
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={sorted}
      rowKey={(row) => row.ticker}
      sort={sort}
      dir={dir}
      onSort={(key) => {
        const next = key as SortKey;
        if (sort === next) setDir((current) => (current === "asc" ? "desc" : "asc"));
        else {
          setSort(next);
          setDir(next === "ticker" || next === "company" || next === "sector" ? "asc" : "desc");
        }
      }}
      onRow={(row) => navigate(`/stocks/${row.ticker}`)}
    />
  );
}
