import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import type { CompanySummary } from "../../types";

export function CompanySelector({
  companies,
  ticker,
  onSelect,
  placeholder = "Search companies or tickers...",
}: {
  companies: CompanySummary[];
  ticker?: string | null;
  onSelect: (company: CompanySummary) => void;
  placeholder?: string;
}) {
  const selected = companies.find((company) => company.ticker === ticker) ?? null;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const debounced = useDebouncedValue(query, 180);
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);

  const results = useMemo(() => {
    const q = debounced.trim().toLowerCase();
    const matched = q
      ? companies.filter((company) =>
          [company.ticker, company.companyName, company.sector, company.industry].some((value) =>
            value.toLowerCase().includes(q),
          ),
        )
      : [...companies].sort((a, b) => b.marketCap - a.marketCap);
    return matched.slice(0, 8);
  }, [companies, debounced]);

  useEffect(() => setActive(0), [debounced]);

  useEffect(() => {
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    window.addEventListener("mousedown", onPointer);
    return () => window.removeEventListener("mousedown", onPointer);
  }, []);

  const display = open ? query : selected ? `${selected.ticker} — ${selected.companyName}` : "";

  function choose(company: CompanySummary) {
    onSelect(company);
    setQuery("");
    setOpen(false);
  }

  return (
    <div ref={rootRef} className="relative">
      <label className="sr-only" htmlFor={`${listId}-input`}>
        {placeholder}
      </label>
      <input
        id={`${listId}-input`}
        className="field"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        placeholder={placeholder}
        value={display}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
            setActive((current) => Math.min(current + 1, Math.max(results.length - 1, 0)));
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActive((current) => Math.max(current - 1, 0));
          } else if (event.key === "Enter" && open && results[active]) {
            event.preventDefault();
            choose(results[active]);
          } else if (event.key === "Escape") {
            setOpen(false);
          }
        }}
      />
      {open ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-80 w-full overflow-auto rounded-xl border border-line bg-surface p-1 shadow-card"
        >
          {results.length === 0 ? (
            <li className="px-3 py-6 text-center text-sm text-muted">No companies match that search.</li>
          ) : (
            results.map((company, index) => (
              <li key={company.ticker} role="option" aria-selected={index === active}>
                <button
                  type="button"
                  className={`w-full rounded-lg px-3 py-2 text-left ${index === active ? "bg-accent/15" : "hover:bg-white/5"}`}
                  onMouseEnter={() => setActive(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(company)}
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-sm font-medium text-ink">{company.companyName}</span>
                    <span className="num text-xs text-accent">{company.ticker}</span>
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">
                    {company.sector} · {company.industry}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
