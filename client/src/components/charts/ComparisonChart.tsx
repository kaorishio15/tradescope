import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatAxisDate } from "../../format";
import { SERIES_COLORS, axisTick, ChartTooltip, gridStroke, guideStroke, legendStyle } from "./chartTheme";

export function ComparisonChart({
  series,
  height = 360,
}: {
  series: { ticker: string; points: { date: string; value: number }[] }[];
  height?: number;
}) {
  const rows = new Map<string, Record<string, string | number>>();
  for (const line of series) {
    for (const point of line.points) {
      const row = rows.get(point.date) ?? { date: point.date };
      row[line.ticker] = point.value;
      rows.set(point.date, row);
    }
  }
  const data = [...rows.values()];
  return (
    <div style={{ height }} className="w-full" role="img" aria-label="Normalized performance comparison">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={gridStroke} vertical={false} />
          <XAxis dataKey="date" tick={axisTick} tickFormatter={formatAxisDate} minTickGap={32} tickLine={false} axisLine={false} />
          <YAxis tick={axisTick} width={48} tickLine={false} axisLine={false} domain={["auto", "auto"]} />
          <ReferenceLine y={100} stroke={guideStroke} />
          <Tooltip content={(props) => <ChartTooltip active={props.active} payload={props.payload} label={props.label} unit="index" />} />
          <Legend wrapperStyle={legendStyle} />
          {series.map((line, index) => (
            <Line
              key={line.ticker}
              type="monotone"
              dataKey={line.ticker}
              name={line.ticker}
              stroke={SERIES_COLORS[index % SERIES_COLORS.length]}
              strokeWidth={1.75}
              dot={false}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
