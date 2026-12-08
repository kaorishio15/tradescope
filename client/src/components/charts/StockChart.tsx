import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ChartUnit } from "../../types";
import { formatAxisDate, formatChartValue } from "../../format";
import { ChartTooltip, axisTick, gridStroke, guideStroke, legendStyle } from "./chartTheme";

export function StockChart({
  data,
  lines,
  unit,
  height = 340,
}: {
  data: Array<Record<string, string | number | null>>;
  lines: { key: string; name: string; color: string }[];
  unit: ChartUnit;
  height?: number;
}) {
  return (
    <div style={{ height }} className="w-full" role="img" aria-label="Historical price chart">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={gridStroke} vertical={false} />
          <XAxis dataKey="date" tick={axisTick} tickFormatter={formatAxisDate} minTickGap={32} tickLine={false} axisLine={false} />
          <YAxis
            tick={axisTick}
            tickFormatter={(value: number) => formatChartValue(value, unit)}
            width={72}
            tickLine={false}
            axisLine={false}
            domain={["auto", "auto"]}
          />
          {unit === "percent" ? <ReferenceLine y={0} stroke={guideStroke} /> : null}
          <Tooltip content={(props) => <ChartTooltip active={props.active} payload={props.payload} label={props.label} unit={unit} />} />
          {lines.length > 1 ? <Legend wrapperStyle={legendStyle} /> : null}
          {lines.map((line) => (
            <Line
              key={line.key}
              type="monotone"
              dataKey={line.key}
              name={line.name}
              stroke={line.color}
              strokeWidth={1.75}
              dot={false}
              connectNulls={false}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
