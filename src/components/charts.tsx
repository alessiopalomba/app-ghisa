import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatNumber, formatShortDate } from '../lib/format'

export const INK = '#111111'
const GRID = '#e5e5e5'
const MUTE = '#707072'
const SURFACE = '#ffffff'

/**
 * Category series, in fixed order and never cycled: slots 1-7 of the validated reference palette of the dataviz skill
 * (checked on a white surface: lightness band, chroma floor, colour-blind and normal-vision separation all pass).
 * Four of the seven are under 3:1 on white, so the legend, the tooltip and the table under the chart carry the names.
 * Red and green are left to the status of the signals: red only ever means "look at this".
 */
export const SERIES_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2']
/** Everything past the seventh series is folded into one grey "other" series, never a generated hue. */
export const OTHER_COLOR = '#9e9ea0'
export const OTHER_KEY = '__other'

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
          activeDot={{ r: 7, fill: INK, stroke: SURFACE, strokeWidth: 2 }} />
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
          <Bar key={key} dataKey={key} stackId="muscle" fill={key === OTHER_KEY ? OTHER_COLOR : SERIES_COLORS[index]} stroke={SURFACE} strokeWidth={2} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Week label for a chart axis: the Monday of the week, "2 nov". */
export const weekLabel = (weekStart: string): string => formatShortDate(weekStart)