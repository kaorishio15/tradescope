import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from "recharts";
import { formatAxisDate, formatCompact } from "../../format";
import { axisTick, ChartTooltip, downColor, gridStroke, legendStyle, seriesColor, upColor } from "./chartTheme";

export interface VolumeDatum {
  date: string;
  volume: number;
  average?: number | null;
  anomaly?: boolean;
}

export function VolumeChart({
  data,
  height = 300,
  showAverage = false,
}: {
  data: VolumeDatum[];
  height?: number;
  showAverage?: boolean;
}) {
  return (
    <div style={{ height }} className="w-full" role="img" aria-label="Trading volume chart">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={gridStroke} vertical={false} />
          <XAxis dataKey="date" tick={axisTick} tickFormatter={formatAxisDate} minTickGap={32} tickLine={false} axisLine={false} />
          <YAxis tick={axisTick} tickFormatter={(value: number) => formatCompact(value)} width={64} tickLine={false} axisLine={false} />
          <Tooltip content={(props) => <ChartTooltip active={props.active} payload={props.payload} label={props.label} unit="shares" />} />
          {showAverage ? <Legend wrapperStyle={legendStyle} /> : null}
          <Bar dataKey="volume" name="Volume" isAnimationActive={false}>
            {data.map((point) => (
              <Cell
                key={point.date}
                fill={point.anomaly ? downColor : seriesColor}
                fillOpacity={point.anomaly ? 0.95 : 0.45}
              />
            ))}
          </Bar>
          {showAverage ? (
            <Line
              type="monotone"
              dataKey="average"
              name="Rolling average"
              stroke={upColor}
              strokeWidth={1.5}
              dot={false}
              connectNulls={false}
              isAnimationActive={false}
            />
          ) : null}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
