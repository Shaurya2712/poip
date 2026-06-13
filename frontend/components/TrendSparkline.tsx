// STATUS: COMPLETE
'use client'

import { LineChart, Line, ResponsiveContainer } from 'recharts'

interface TrendSparklineProps {
  data: number[]
}

export default function TrendSparkline({ data }: TrendSparklineProps) {
  const chartData = data.map((value, index) => ({ index, value }))
  const growing = data.length >= 2 && data[data.length - 1] >= data[0]
  const color = growing ? '#15803d' : '#dc2626'

  if (data.length === 0) {
    return <div className="h-10 w-[120px] rounded bg-slate-100" />
  }

  return (
    <div className="h-10 w-[120px]">
      <ResponsiveContainer width={120} height={40}>
        <LineChart data={chartData}>
          <Line
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
