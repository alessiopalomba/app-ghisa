import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatNumber, formatShortDate } from '../lib/format'

export const INK = '#111111'
export const RED = '#d30005'
const GRID = '#e5e5e5'
const MUTE = '#707072'

/** Ten tints for category series: black first, then the restrained accents of the style. */
export const SERIES_COLORS = ['#111111', '#1151ff', '#007d48', '#ed1aa0', '#0a7281', '#d30005', '#beaffd', '#9e9ea0', '#ffb0dd', '#4b4b4d']

const axis = { stroke: MUTE, fontSize: 12, tickLine: false, axisLine: { stroke: GRID } } as const
const tooltipStyle = { border: `1px solid ${GRID}`, borderRadius: 12, boxShadow: 'none', fontSize: 13 }
const tooltipItemStyle = { color: INK }

export interface SeriesPoint { label: string; value: number | null }

export function WeeklyBars({ data, unit }: { data: SeriesPoint[]; unit: string }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="label" {...axis} />
        <YAxis {...axis} width={48} />
        <Tooltip cursor={{ fill: '#f5f5f5' }} contentStyle={tooltipStyle}
          formatter={(value) => [`${formatNumber(Number(value))} ${unit}`.trim(), '']} separator="" />
        <Bar dataKey="value" fill={INK} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function TrendLine({ data, unit }: { data: SeriesPoint[]; unit: string }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="label" {...axis} />
        <YAxis {...axis} width={48} domain={['auto', 'auto']} />
        <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${formatNumber(Number(value))} ${unit}`.trim(), '']}
          separator="" />
        <Line type="monotone" dataKey="value" stroke={INK} strokeWidth={3} dot={{ r: 5, fill: INK }} connectNulls
          activeDot={{ r: 7, fill: RED, stroke: RED }} />
      </LineChart>
    </ResponsiveContainer>
  )
}

export function StackedBars({ data, keys, labelOf, unit }: {
  data: Record<string, number | string>[]
  keys: string[]
  labelOf: (key: string) => string
  unit: string
}) {
  return (
    <ResponsiveContainer width="100%" height={340}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="label" {...axis} />
        <YAxis {...axis} width={48} />
        <Tooltip cursor={{ fill: '#f5f5f5' }} contentStyle={tooltipStyle} itemStyle={tooltipItemStyle}
          formatter={(value, name) => [`${formatNumber(Number(value))} ${unit}`.trim(), labelOf(String(name))]} />
        <Legend formatter={(name) => <span style={{ color: INK }}>{labelOf(String(name))}</span>} iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        {keys.map((key, index) => (
          <Bar key={key} dataKey={key} stackId="muscle" fill={SERIES_COLORS[index % SERIES_COLORS.length]} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Week label for a chart axis: the Monday of the week, "2 nov". */
export const weekLabel = (weekStart: string): string => formatShortDate(weekStart)