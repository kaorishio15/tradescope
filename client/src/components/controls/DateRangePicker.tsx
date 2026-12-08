import type { DateRange } from "../../types";
import { formatDisplayDate } from "../../format";

const PRESETS = [
  { id: "1M", label: "1M" },
  { id: "3M", label: "3M" },
  { id: "6M", label: "6M" },
  { id: "YTD", label: "YTD" },
  { id: "1Y", label: "1Y" },
  { id: "5Y", label: "5Y" },
  { id: "ALL", label: "All" },
];

export function DateRangePicker({
  preset,
  from,
  to,
  min,
  max,
  resolved,
  onPreset,
  onCustom,
}: {
  preset: string;
  from: string;
  to: string;
  min?: string;
  max?: string;
  resolved?: DateRange | null;
  onPreset: (preset: string) => void;
  onCustom: (from: string, to: string) => void;
}) {
  const fromValue = preset === "custom" ? from : (resolved?.from ?? "");
  const toValue = preset === "custom" ? to : (resolved?.to ?? "");
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-1" role="group" aria-label="Date range">
        {PRESETS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`btn h-8 px-2.5 ${preset === item.id ? "btn-on" : ""}`}
            aria-pressed={preset === item.id}
            onClick={() => onPreset(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-xs text-muted" htmlFor="range-from">
          From
        </label>
        <input
          id="range-from"
          className="field w-[148px]"
          type="date"
          min={min}
          max={toValue || max}
          value={fromValue}
          onChange={(event) => onCustom(event.target.value, toValue || max || event.target.value)}
        />
        <label className="text-xs text-muted" htmlFor="range-to">
          To
        </label>
        <input
          id="range-to"
          className="field w-[148px]"
          type="date"
          min={fromValue || min}
          max={max}
          value={toValue}
          onChange={(event) => onCustom(fromValue || min || event.target.value, event.target.value)}
        />
      </div>
      {resolved ? (
        <p className="text-xs text-muted">
          {formatDisplayDate(resolved.from)} – {formatDisplayDate(resolved.to)} · {resolved.sessions.toLocaleString("en-US")} sessions
        </p>
      ) : null}
    </div>
  );
}
