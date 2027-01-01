import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatNumber, formatShortDate } from '../format/format'

export const INK = 'var(--ink)'
const GRID = 'var(--soft)'
const MUTE = 'var(--mute)'
const SURFACE = 'var(--card)'

/**
 * Category series, in fixed order and never cycled: slots 1-7 of the validated reference palette of the dataviz skill
 * (checked on a white surface: lightness band, chroma floor, colour-blind and normal-vision separation all pass).
 * Four of the seven are under 3:1 on white, so the legend, the tooltip and the table under the chart carry the names.
 * Red and green are left to the status of the signals: red only ever means "look at this".
 */
export const SERIES_COLORS = [
  'var(--series-1)',
  'var(--series-2)',
  'var(--series-3)',
  'var(--series-4)',
  'var(--series-5)',
  'var(--series-6)',
  'var(--series-7)',
]
/** Everything past the seventh series is folded into one grey "other" series, never a generated hue. */
export const OTHER_COLOR = 'var(--other)'
export const OTHER_KEY = '__other'

const axis = { stroke: MUTE, fontSize: 12, tickLine: false, axisLine: { stroke: GRID } } as const
const tooltipStyle = {
  border: `1px solid ${GRID}`,
  borderRadius: 12,
  boxShadow: 'none',
  fontSize: 13,
  background: 'var(--card)',
  color: INK,
}
const tooltipItemStyle = { color: INK }

export interface SeriesPoint {
  label: string
  value: number | null
}

export function WeeklyBars({ data, unit }: { data: SeriesPoint[]; unit: string }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="label" {...axis} />
        <YAxis {...axis} width={48} />
        <Tooltip
          cursor={{ fill: 'var(--hover)' }}
          contentStyle={tooltipStyle}
          formatter={(value) => [`${formatNumber(Number(value))} ${unit}`.trim(), '']}
          separator=""
        />
        <Bar dataKey="value" fill={SERIES_COLORS[0]} radius={[4, 4, 0, 0]} />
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
        <Tooltip
          contentStyle={tooltipStyle}
          formatter={(value) => [`${formatNumber(Number(value))} ${unit}`.trim(), '']}
          separator=""
        />
        <Line
          type="monotone"
          dataKey="value"
          stroke={SERIES_COLORS[0]}
          strokeWidth={3}
          dot={{ r: 5, fill: SERIES_COLORS[0], stroke: SURFACE, strokeWidth: 2 }}
          connectNulls
          activeDot={{ r: 7, fill: SERIES_COLORS[0], stroke: SURFACE, strokeWidth: 2 }}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}

export function StackedBars({
  data,
  keys,
  labelOf,
  unit,
}: {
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
        <Tooltip
          cursor={{ fill: 'var(--hover)' }}
          contentStyle={tooltipStyle}
          itemStyle={tooltipItemStyle}
          formatter={(value, name) => [`${formatNumber(Number(value))} ${unit}`.trim(), labelOf(String(name))]}
        />
        <Legend
          formatter={(name) => <span style={{ color: INK }}>{labelOf(String(name))}</span>}
          iconType="circle"
          wrapperStyle={{ fontSize: 12 }}
        />
        {keys.map((key, index) => (
          <Bar
            key={key}
            dataKey={key}
            stackId="muscle"
            fill={key === OTHER_KEY ? OTHER_COLOR : SERIES_COLORS[index]}
            stroke={SURFACE}
            strokeWidth={2}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Week label for a chart axis: the Monday of the week, "2 nov". */
export const weekLabel = (weekStart: string): string => formatShortDate(weekStart)
