'use client'

import { ResponsiveContainer, ComposedChart, Line, XAxis, YAxis, Tooltip, ReferenceArea, ReferenceLine, Area } from 'recharts'
import { useI18n } from '@/lib/i18n/I18nContext'

interface ACWRChartProps {
    data: any[]
}

export default function ACWRChart({ data }: ACWRChartProps) {
    const { t } = useI18n()
    if (!data || data.length === 0) {
        return <div className="h-[300px] flex items-center justify-center text-slate-400 text-sm">{t('load.no_data')}</div>
    }

    return (
        <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                        <linearGradient id="colorAcwr" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                        </linearGradient>
                    </defs>

                    {/* Green Safe Zone */}
                    <ReferenceArea y1={0.8} y2={1.3} fill="#10b981" fillOpacity={0.3} strokeOpacity={0} />

                    <XAxis
                        dataKey="dateFormatted"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        interval="preserveStartEnd"
                        minTickGap={30}
                    />
                    <YAxis
                        domain={[0, 2.5]}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        allowDataOverflow={false}
                    />
                    <Tooltip
                        contentStyle={{ borderRadius: '12px', border: '1px solid hsl(var(--border))', backgroundColor: 'white', color: '#0f172a', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', padding: '12px' }}
                        itemStyle={{ color: '#0f172a' }}
                        labelStyle={{ color: '#0f172a', fontWeight: 'bold', marginBottom: '4px' }}
                        formatter={(value: number) => [Number(value || 0).toFixed(2), t('load.acwr_ratio')]}
                    />

                    <ReferenceLine y={1.5} stroke="#ef4444" strokeDasharray="3 3" strokeOpacity={0.5} label={{ value: t('load.status_risk'), position: 'insideTopRight', fill: '#ef4444', fontSize: 10 }} />
                    <ReferenceLine y={0.8} stroke="#10b981" strokeDasharray="3 3" strokeOpacity={0.5} />
                    <ReferenceLine y={1.3} stroke="#10b981" strokeDasharray="3 3" strokeOpacity={0.5} label={{ value: t('load.status_optimal'), position: 'insideTopRight', fill: '#10b981', fontSize: 10 }} />

                    <Line
                        type="monotone"
                        dataKey="acwr"
                        name={t('load.acwr_ratio')}
                        stroke="#3b82f6"
                        strokeWidth={3}
                        dot={{ r: 3, fill: '#3b82f6', strokeWidth: 0 }}
                        activeDot={{ r: 6, fill: '#60a5fa' }}
                    />
                </ComposedChart>
            </ResponsiveContainer>
        </div>
    )
}
