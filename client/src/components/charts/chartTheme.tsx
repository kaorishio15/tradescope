import type { ChartUnit } from "../../types";
import { formatAxisDate, formatChartValue } from "../../format";

export const seriesColor = "#7CBAFF";
export const upColor = "#3DDC97";
export const downColor = "#FF5D73";
export const gridStroke = "#243044";
export const guideStroke = "#3A4C66";
export const SERIES_COLORS = ["#7CBAFF", "#3DDC97", "#F5C16C", "#C4B5FD"];
export const legendStyle = { fontSize: 12, color: "#8EA0B8" };

export const axisTick = { fill: "#8EA0B8", fontSize: 11, fontFamily: "IBM Plex Sans, sans-serif" };

export function ChartTooltip({
  active,
  payload,
  label,
  unit,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ name?: string | number; value?: unknown; color?: string }>;
  label?: string | number;
  unit: ChartUnit;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 shadow-card">
      <p className="text-xs text-muted">{typeof label === "string" ? formatAxisDate(label) : label}</p>
      <ul className="mt-1 space-y-1">
        {payload.map((item) => (
          <li key={`${String(item.name)}-${item.color}`} className="flex items-center justify-between gap-4 text-xs">
            <span className="text-ink">{item.name}</span>
            <span className="num text-ink">
              {typeof item.value === "number" ? formatChartValue(item.value, unit) : String(item.value ?? "")}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
