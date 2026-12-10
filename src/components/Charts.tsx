import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts';
import { BarChart3 } from 'lucide-react';

const AXIS = { stroke: 'rgb(var(--muted))', fontSize: 11, tickLine: false, axisLine: false } as const;

function Tip({ active, payload, label, unit, name }: TooltipProps<number, string> & { unit?: string; name: string }) {
  if (!active || !payload?.length) return null;
  const v = payload[0].value as number;
  return (
    <div className="rounded-xl border border-line bg-surface2 px-3 py-2 text-xs shadow-xl">
      <div className="text-muted">{label}</div>
      <div className="mt-0.5 font-semibold text-fg">
        {name}: {typeof v === 'number' ? v.toLocaleString(undefined, { maximumFractionDigits: 1 }) : v}
        {unit ? ` ${unit}` : ''}
      </div>
    </div>
  );
}

function Empty({ height, text }: { height: number; text: string }) {
  return (
    <div className="grid place-items-center rounded-xl border border-dashed border-line text-center text-sm text-muted" style={{ height }}>
      <div className="flex flex-col items-center gap-2">
        <BarChart3 className="h-6 w-6" />
        {text}
      </div>
    </div>
  );
}

/** Single-series trend line with a soft area fill. */
export function TrendChart<T extends Record<string, unknown>>({ data, x, y, name, unit, height = 220, emptyText = 'No data yet', domainPad = 1 }: { data: T[]; x: keyof T & string; y: keyof T & string; name: string; unit?: string; height?: number; emptyText?: string; domainPad?: number }) {
  if (!data.length) return <Empty height={height} text={emptyText} />;
  const gid = `g-${y}-${name.replace(/\W/g, '')}`;
  return (
    <div style={{ height }} role="img" aria-label={`${name} trend chart`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgb(var(--lime))" stopOpacity={0.28} />
              <stop offset="100%" stopColor="rgb(var(--lime))" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="3 4" />
          <XAxis dataKey={x} {...AXIS} minTickGap={24} />
          <YAxis {...AXIS} width={44} domain={[(min: number) => Math.floor(min - domainPad), (max: number) => Math.ceil(max + domainPad)]} allowDecimals={false} />
          <Tooltip content={<Tip name={name} unit={unit} />} cursor={{ stroke: 'rgb(var(--muted))', strokeDasharray: '3 3' }} />
          <Area type="monotone" dataKey={y} stroke="rgb(var(--lime))" strokeWidth={2} fill={`url(#${gid})`} dot={data.length < 25 ? { r: 4, fill: 'rgb(var(--lime))', stroke: 'rgb(var(--surface))', strokeWidth: 2 } : false} activeDot={{ r: 5, stroke: 'rgb(var(--surface))', strokeWidth: 2 }} connectNulls />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Single-series bar chart. */
export function BarSeries<T extends Record<string, unknown>>({ data, x, y, name, unit, height = 220, emptyText = 'No activity yet', highlightLast = false }: { data: T[]; x: keyof T & string; y: keyof T & string; name: string; unit?: string; height?: number; emptyText?: string; highlightLast?: boolean }) {
  if (!data.length || data.every((d) => !d[y])) return <Empty height={height} text={emptyText} />;
  return (
    <div style={{ height }} role="img" aria-label={`${name} bar chart`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 4" />
          <XAxis dataKey={x} {...AXIS} minTickGap={8} />
          <YAxis {...AXIS} width={44} allowDecimals={false} />
          <Tooltip content={<Tip name={name} unit={unit} />} cursor={{ fill: 'rgb(var(--surface2))' }} />
          <Bar
            dataKey={y}
            radius={[4, 4, 0, 0]}
            maxBarSize={34}
            fill="rgb(var(--lime))"
            shape={(props: unknown) => {
              const p = props as { x: number; y: number; width: number; height: number; index: number };
              const last = highlightLast && p.index === data.length - 1;
              const r = Math.min(4, p.height);
              return (
                <path
                  d={`M${p.x},${p.y + p.height} V${p.y + r} Q${p.x},${p.y} ${p.x + r},${p.y} H${p.x + p.width - r} Q${p.x + p.width},${p.y} ${p.x + p.width},${p.y + r} V${p.y + p.height} Z`}
                  fill={highlightLast && !last ? 'rgb(var(--lime) / 0.45)' : 'rgb(var(--lime))'}
                />
              );
            }}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
