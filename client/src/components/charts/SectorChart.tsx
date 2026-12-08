import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ChartUnit } from "../../types";
import { formatChartValue, formatInteger } from "../../format";
import { axisTick, ChartTooltip, downColor, gridStroke, seriesColor } from "./chartTheme";

export function SectorChart({
  data,
  unit,
  onSelect,
  height = 280,
}: {
  data: { slug: string; name: string; value: number }[];
  unit: ChartUnit | "count";
  onSelect?: (slug: string) => void;
  height?: number;
}) {
  return (
    <div style={{ height }} className="w-full" role="img" aria-label="Sector comparison chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
          <CartesianGrid stroke={gridStroke} horizontal={false} />
          <XAxis
            type="number"
            tick={axisTick}
            tickFormatter={(value: number) => (unit === "count" ? formatInteger(value) : formatChartValue(value, unit))}
            tickLine={false}
            axisLine={false}
          />
          <YAxis type="category" dataKey="name" width={150} tick={axisTick} tickLine={false} axisLine={false} />
          <Tooltip
            content={(props) => (
              <ChartTooltip
                active={props.active}
                payload={props.payload}
                label={props.label}
                unit={unit === "count" ? "index" : unit}
              />
            )}
          />
          <Bar
            dataKey="value"
            name={unit === "percent" ? "Return" : unit === "count" ? "Companies" : "Volatility"}
            radius={[0, 4, 4, 0]}
            barSize={16}
            isAnimationActive={false}
            cursor={onSelect ? "pointer" : "default"}
            onClick={(bar) => {
              const payload = bar as { slug?: string; payload?: { slug?: string } };
              const slug = payload.slug ?? payload.payload?.slug;
              if (slug && onSelect) onSelect(slug);
            }}
          >
            {data.map((item) => (
              <Cell key={item.slug} fill={unit === "percent" && item.value < 0 ? downColor : seriesColor} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
