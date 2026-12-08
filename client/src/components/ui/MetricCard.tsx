import { toneClass } from "../../format";
import { downColor, seriesColor, upColor } from "../charts/chartTheme";

export function MetricCard({
  label,
  value,
  hint,
  indicator,
  tone,
  sparkline,
}: {
  label: string;
  value: string;
  hint: string;
  indicator?: string;
  tone?: number | null;
  sparkline?: number[];
}) {
  return (
    <article className="card flex items-start justify-between gap-3 p-4">
      <div className="min-w-0">
        <h2 className="eyebrow">{label}</h2>
        <p className={`mt-2 text-[1.65rem] font-semibold leading-none num ${toneClass(tone)}`}>{value}</p>
        <p className="mt-2 text-xs leading-5 text-muted">{hint}</p>
        {indicator ? <p className={`mt-1 text-xs font-medium ${toneClass(tone)}`}>{indicator}</p> : null}
      </div>
      {sparkline && sparkline.length > 1 ? <Sparkline values={sparkline} positive={tone} /> : null}
    </article>
  );
}

function Sparkline({ values, positive }: { values: number[]; positive?: number | null }) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const path = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * 72;
      const y = 26 - ((value - min) / span) * 22;
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
  const color = positive === undefined || positive === null ? seriesColor : positive >= 0 ? upColor : downColor;
  return (
    <svg width="72" height="28" viewBox="0 0 72 28" aria-hidden="true" className="mt-6 shrink-0">
      <path d={path} fill="none" stroke={color} strokeWidth="1.5" />
    </svg>
  );
}
