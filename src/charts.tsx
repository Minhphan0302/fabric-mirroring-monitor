import type { ReactNode } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState, ChartTooltip, Panel } from "./components";
import { palette, formatCompact } from "./calculations";
import type { ChartRow } from "./types";

const axisProps = {
  tick: { fill: "#8290a8", fontSize: 11 },
  axisLine: false,
  tickLine: false,
};

function ChartFrame({
  title,
  subtitle,
  children,
  empty,
  className,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  empty: boolean;
  className?: string;
}) {
  return (
    <Panel title={title} subtitle={subtitle} className={className}>
      {empty ? <EmptyState /> : <div className="chart-frame">{children}</div>}
    </Panel>
  );
}

export function StatusDonut({
  title,
  subtitle,
  data,
  onSelect,
  centerLabel = "records",
  className = "",
}: {
  title: string;
  subtitle: string;
  data: Array<{ name: string; value: number; color: string }>;
  onSelect?: (name: string) => void;
  centerLabel?: string;
  className?: string;
}) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  return (
    <ChartFrame title={title} subtitle={subtitle} empty={!data.length} className={className}>
      <div className="donut-wrap">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={62}
              outerRadius={84}
              paddingAngle={3}
              stroke="none"
              onClick={(entry) => onSelect?.(String(entry.name))}
              cursor={onSelect ? "pointer" : undefined}
            >
              {data.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
            <Legend verticalAlign="bottom" height={28} iconType="circle" wrapperStyle={{ fontSize: 11 }} />
          </PieChart>
        </ResponsiveContainer>
        <div className="donut-center"><strong>{formatCompact(total)}</strong><span>{centerLabel}</span></div>
      </div>
    </ChartFrame>
  );
}

export function TrendArea({
  title,
  subtitle,
  data,
  series,
  className = "",
}: {
  title: string;
  subtitle: string;
  data: ChartRow[];
  series: Array<{ key: string; label: string; color: string }>;
  className?: string;
}) {
  return (
    <ChartFrame title={title} subtitle={subtitle} empty={!data.length} className={className}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
          <defs>
            {series.map((item) => (
              <linearGradient key={item.key} id={`fill-${item.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={item.color} stopOpacity={0.22} />
                <stop offset="100%" stopColor={item.color} stopOpacity={0.01} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid stroke={palette.grid} vertical={false} />
          <XAxis dataKey="name" {...axisProps} />
          <YAxis tickFormatter={formatCompact} {...axisProps} />
          <Tooltip content={<ChartTooltip />} />
          <Legend verticalAlign="top" height={32} iconType="circle" wrapperStyle={{ fontSize: 11 }} />
          {series.map((item) => (
            <Area
              key={item.key}
              type="monotone"
              dataKey={item.key}
              name={item.label}
              stroke={item.color}
              strokeWidth={2}
              fill={`url(#fill-${item.key})`}
              connectNulls={false}
              isAnimationActive={false}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function TrendLines({
  title,
  subtitle,
  data,
  series,
  className = "",
}: {
  title: string;
  subtitle: string;
  data: ChartRow[];
  series: Array<{ key: string; label: string; color: string }>;
  className?: string;
}) {
  return (
    <ChartFrame title={title} subtitle={subtitle} empty={!data.length} className={className}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
          <CartesianGrid stroke={palette.grid} vertical={false} />
          <XAxis dataKey="name" {...axisProps} />
          <YAxis tickFormatter={formatCompact} {...axisProps} />
          <Tooltip content={<ChartTooltip />} />
          <Legend verticalAlign="top" height={32} iconType="circle" wrapperStyle={{ fontSize: 11 }} />
          {series.map((item) => (
            <Line
              key={item.key}
              type="monotone"
              dataKey={item.key}
              name={item.label}
              stroke={item.color}
              strokeWidth={2.5}
              dot={{ r: 3, strokeWidth: 1 }}
              activeDot={{ r: 5 }}
              connectNulls={false}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function Bars({
  title,
  subtitle,
  data,
  series,
  horizontal = false,
  onSelect,
  stacked = false,
  className,
}: {
  title: string;
  subtitle: string;
  data: ChartRow[];
  series: Array<{ key: string; label: string; color: string }>;
  horizontal?: boolean;
  onSelect?: (row: ChartRow) => void;
  stacked?: boolean;
  className?: string;
}) {
  const common = {
    margin: horizontal ? { top: 5, right: 15, left: 16, bottom: 0 } : { top: 8, right: 12, left: -10, bottom: 0 },
    data,
  };
  return (
    <ChartFrame title={title} subtitle={subtitle} empty={!data.length} className={className}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart {...common} layout={horizontal ? "vertical" : "horizontal"} barCategoryGap={horizontal ? "28%" : "30%"}>
          <CartesianGrid stroke={palette.grid} horizontal={!horizontal} vertical={horizontal} />
          {horizontal ? (
            <>
              <XAxis type="number" tickFormatter={formatCompact} {...axisProps} />
              <YAxis type="category" dataKey="name" width={108} {...axisProps} />
            </>
          ) : (
            <>
              <XAxis dataKey="name" {...axisProps} />
              <YAxis tickFormatter={formatCompact} {...axisProps} />
            </>
          )}
          <Tooltip content={<ChartTooltip />} cursor={{ fill: "#f5f7fb" }} />
          {series.length > 1 && <Legend verticalAlign="top" height={28} iconType="circle" wrapperStyle={{ fontSize: 11 }} />}
          {series.map((item) => (
            <Bar
              key={item.key}
              dataKey={item.key}
              name={item.label}
              fill={item.color}
              radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]}
              stackId={stacked ? "stack" : undefined}
              onClick={(row: ChartRow) => onSelect?.(row)}
              cursor={onSelect ? "pointer" : undefined}
              isAnimationActive={false}
            >
              {series.length === 1 && data.length <= 8 && (
                <LabelList
                  dataKey={item.key}
                  position={horizontal ? "right" : "top"}
                  formatter={(value: number | null) => value === null ? "" : formatCompact(value)}
                  fill="#556276"
                  fontSize={10}
                />
              )}
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function MixedChart({
  title,
  subtitle,
  data,
  className = "",
}: {
  title: string;
  subtitle: string;
  data: ChartRow[];
  className?: string;
}) {
  return (
    <ChartFrame title={title} subtitle={subtitle} empty={!data.length} className={className}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid stroke={palette.grid} vertical={false} />
          <XAxis dataKey="name" {...axisProps} />
          <YAxis yAxisId="left" tickFormatter={formatCompact} {...axisProps} />
          <YAxis yAxisId="right" orientation="right" tickFormatter={formatCompact} {...axisProps} />
          <Tooltip content={<ChartTooltip />} />
          <Legend verticalAlign="top" height={30} iconType="circle" wrapperStyle={{ fontSize: 11 }} />
          <Bar yAxisId="left" dataKey="rows" name="Rows replicated" fill={palette.blue} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          <Line yAxisId="right" type="monotone" dataKey="failed" name="Failed tables" stroke={palette.red} strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function StatusMatrix({
  title,
  subtitle,
  data,
  onSelect,
}: {
  title: string;
  subtitle: string;
  data: Array<{ name: string; dbId: string; Failed: number; Replicating: number }>;
  onSelect: (databaseId: string, status: string) => void;
}) {
  return (
    <ChartFrame title={title} subtitle={subtitle} empty={!data.length} className="span-8">
      <div className="status-matrix">
        <div className="matrix-header">
          <span>Source database</span><span>Replicating</span><span>Failed</span><span>Health</span>
        </div>
        {data.map((row) => {
          const total = row.Failed + row.Replicating;
          const health = total ? (row.Replicating / total) * 100 : null;
          return (
            <div className="matrix-row" key={row.dbId}>
              <span className="matrix-db" title={row.name}>{row.name}</span>
              <button type="button" className="matrix-count matrix-good" onClick={() => onSelect(row.dbId, "Replicating")}>{formatCompact(row.Replicating)}</button>
              <button type="button" className={`matrix-count ${row.Failed ? "matrix-bad" : "matrix-zero"}`} onClick={() => onSelect(row.dbId, "Failed")}>{formatCompact(row.Failed)}</button>
              <span className="matrix-health">
                <i><b className={health !== null && health < 95 ? "health-warn" : ""} style={{ width: `${health ?? 0}%` }} /></i>
                <small>{health === null ? "—" : `${health.toFixed(0)}%`}</small>
              </span>
            </div>
          );
        })}
      </div>
    </ChartFrame>
  );
}
