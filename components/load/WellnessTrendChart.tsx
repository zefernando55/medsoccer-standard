'use client'

import { useMemo } from 'react'
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import { format } from 'date-fns'
import { useI18n } from '@/lib/i18n/I18nContext'

interface WellnessTrendChartProps {
    data: any[]
}

export default function WellnessTrendChart({ data }: WellnessTrendChartProps) {
    const { t } = useI18n()

    // Group by date and calculate average wellness per day
    const uniqueData = useMemo(() => {
        if (!data || data.length === 0) return []

        const dateGroups: Record<string, { sum: number, count: number }> = {}

        data.forEach(item => {
            if (!item.date) return
            try {
                // Parse date safely to YYYY-MM-DD to group by local calendar day
                const d = new Date(item.date)
                if (isNaN(d.getTime())) return

                const dateKey = format(d, 'yyyy-MM-dd')

                if (!dateGroups[dateKey]) {
                    dateGroups[dateKey] = { sum: 0, count: 0 }
                }

                // Only include non-zero scores in the average to avoid dragging it down with empty records
                const score = Number(item.wellnessScore)
                if (!isNaN(score) && score > 0) {
                    dateGroups[dateKey].sum += score
                    dateGroups[dateKey].count += 1
                }

            } catch (e) {
                console.warn('Invalid date in wellness data', item)
            }
        })

        // Convert back to array, calculating averages
        return Object.keys(dateGroups)
            .map(dateKey => {
                const group = dateGroups[dateKey]
                // If count > 0, calculate average. If 0 (only empty records), return null (not 0) to avoid false drops
                const avgScore = group.count > 0
                    ? Number((group.sum / group.count).toFixed(1))
                    : null

                // Create a clean object for the chart
                // Regenerate dateFormatted to ensure consistency
                return {
                    date: dateKey,
                    dateFormatted: format(new Date(dateKey), 'd/M'),
                    wellnessScore: avgScore
                }
            })
            // IMPORTANT: If we want to connect lines over missing days, keep nulls. Recharts handles nulls by breaking the line or connecting if connectNulls=true.
            // If we filter them out, the x-axis will skip days. It's usually better to keep the days but have null values.
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

    }, [data])

    if (!uniqueData || uniqueData.length === 0) {
        return <div className="h-[200px] flex items-center justify-center text-slate-400 text-sm">{t('load.no_data')}</div>
    }

    return (
        <div className="h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={uniqueData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                        <linearGradient id="colorWellness" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.4} />
                    <XAxis
                        dataKey="dateFormatted"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        interval="preserveStartEnd"
                        minTickGap={30}
                    />
                    <YAxis
                        domain={[0, 100]}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                    />
                    <Tooltip
                        contentStyle={{ borderRadius: '12px', border: '1px solid hsl(var(--border))', backgroundColor: 'white', color: '#0f172a', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', padding: '12px' }}
                        itemStyle={{ color: '#0f172a' }}
                        labelStyle={{ color: '#0f172a', fontWeight: 'bold', marginBottom: '4px' }}
                        formatter={(value: number) => [
                            value !== null ? `${Number(value).toFixed(2)}%` : 'Sin datos',
                            t('load.wellness_score')
                        ]}
                    />

                    <Area
                        type="monotone"
                        dataKey="wellnessScore"
                        name={t('load.wellness_score')}
                        stroke="#10b981"
                        strokeWidth={2}
                        fillOpacity={1}
                        fill="url(#colorWellness)"
                        connectNulls={true}
                    />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    )
}
