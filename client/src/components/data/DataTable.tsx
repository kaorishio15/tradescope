import type { ReactNode } from "react";

export interface Column<T> {
  key: string;
  header: string;
  align?: "left" | "right";
  sortKey?: string;
  render: (row: T) => ReactNode;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  sort,
  dir,
  onSort,
  onRow,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  sort?: string;
  dir?: "asc" | "desc";
  onSort?: (key: string) => void;
  onRow?: (row: T) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line text-left">
            {columns.map((column) => {
              const active = sort === column.sortKey;
              const ariaSort = active ? (dir === "asc" ? "ascending" : "descending") : "none";
              return (
                <th
                  key={column.key}
                  aria-sort={column.sortKey ? ariaSort : undefined}
                  className={`px-3 py-2 text-[11px] font-medium uppercase tracking-[0.06em] text-muted ${
                    column.align === "right" ? "text-right" : "text-left"
                  }`}
                >
                  {column.sortKey && onSort ? (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 uppercase tracking-[0.06em] hover:text-ink"
                      onClick={() => onSort(column.sortKey ?? column.key)}
                    >
                      {column.header}
                      <span aria-hidden="true">{active ? (dir === "asc" ? "↑" : "↓") : ""}</span>
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              className={`border-b border-line/80 ${onRow ? "cursor-pointer hover:bg-white/5" : ""}`}
              onClick={onRow ? () => onRow(row) : undefined}
            >
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={`px-3 py-2.5 text-ink ${column.align === "right" ? "text-right num" : ""}`}
                >
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
