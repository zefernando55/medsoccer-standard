'use client'

import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from 'recharts'
import { useI18n } from '@/lib/i18n/I18nContext'

interface LoadEvolutionChartProps {
    data: any[]
}

export default function LoadEvolutionChart({ data }: LoadEvolutionChartProps) {
    const { t } = useI18n()
    if (!data || data.length === 0) {
        return <div className="h-[300px] flex items-center justify-center text-slate-400 text-sm">{t('load.no_data')}</div>
    }

    return (
        <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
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
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                    />
                    <Tooltip
                        cursor={{ fill: 'rgba(59, 130, 246, 0.1)' }}
                        contentStyle={{ borderRadius: '12px', border: '1px solid hsl(var(--border))', backgroundColor: 'white', color: '#0f172a', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', padding: '12px' }}
                        itemStyle={{ color: '#0f172a' }}
                        labelStyle={{ color: '#0f172a', fontWeight: 'bold', marginBottom: '4px' }}
                        formatter={(value: number, name: string) => [Number(value || 0).toFixed(2), name]}
                    />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />

                    {/* Bars: Daily Load */}
                    <Bar dataKey="dailyLoad" name={t('load.daily_load')} fill="#60a5fa" radius={[4, 4, 0, 0]} barSize={8} />

                    {/* Lines: Acute & Chronic (EWMA or Classic) */}
                    <Line
                        type="monotone"
                        dataKey="acuteLoad"
                        name={t('load.acute_load')}
                        stroke="#fbbf24"
                        strokeWidth={2}
                        dot={false}
                    />
                    <Line
                        type="monotone"
                        dataKey="chronicLoad"
                        name={t('load.chronic_load')}
                        stroke="#a78bfa"
                        strokeWidth={2}
                        strokeDasharray="5 5"
                        dot={false}
                    />
                </ComposedChart>
            </ResponsiveContainer>
        </div>
    )
}
