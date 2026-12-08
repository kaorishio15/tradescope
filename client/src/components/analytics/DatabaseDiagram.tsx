import type { SchemaTable } from "../../types";

const FLOW = ["sectors", "industries", "companies", "stock_prices", "daily_metrics"];

export function DatabaseDiagram({ tables }: { tables: SchemaTable[] }) {
  const ordered = FLOW.map((name) => tables.find((table) => table.name === name)).filter(
    (table): table is SchemaTable => Boolean(table),
  );
  return (
    <div className="grid gap-3 lg:grid-cols-5">
      {ordered.map((table, index) => (
        <div key={table.name} className="relative">
          <article className="card h-full p-4">
            <h3 className="num text-sm font-medium text-accent">{table.name}</h3>
            <p className="mt-1 text-xs leading-5 text-muted">{table.description}</p>
            <ul className="mt-3 space-y-1">
              {table.fields.map((field) => (
                <li key={field.name} className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="text-ink">{field.name}</span>
                  <span className="num text-muted">{field.type}</span>
                </li>
              ))}
            </ul>
          </article>
          {index < ordered.length - 1 ? (
            <span className="absolute -right-2 top-8 hidden text-muted lg:block" aria-hidden="true">
              →
            </span>
          ) : null}
        </div>
      ))}
    </div>
  );
}
