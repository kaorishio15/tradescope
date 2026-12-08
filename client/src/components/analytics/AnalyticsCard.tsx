import { useState, type ReactNode } from "react";
import type { SqlCard } from "../../types";

export function AnalyticsCard({
  query,
  execution,
  children,
}: {
  query: SqlCard;
  execution?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <section className="card">
      <header className="flex flex-wrap items-start justify-between gap-3 p-5 pb-3">
        <div>
          <p className="eyebrow">{query.technique}</p>
          <h3 className="mt-1 text-base font-semibold text-ink">{query.title}</h3>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-muted">{query.summary}</p>
        </div>
        <button type="button" className="btn" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
          {open ? "Hide SQL" : "View SQL"}
        </button>
      </header>
      <div className="px-5 pb-5">{children}</div>
      {open ? (
        <div className="mx-5 mb-5">
          {execution ? (
            <p className="mb-2 text-xs text-muted">
              {execution === "postgresql"
                ? "This preview was executed on PostgreSQL."
                : "This preview was computed in-process with the same definitions as the SQL below."}
            </p>
          ) : null}
          <pre className="overflow-x-auto rounded-lg border border-line bg-canvas p-4 text-[12px] leading-relaxed text-ink">
            <code>{query.sql}</code>
          </pre>
        </div>
      ) : null}
    </section>
  );
}
