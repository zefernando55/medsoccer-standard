'use client'

import React from 'react'
import { ResponsiveContainer, ComposedChart, Line, XAxis, YAxis, Tooltip, ReferenceArea, ReferenceLine, Area } from 'recharts'
import { useI18n } from '@/lib/i18n/I18nContext'

interface ACWRChartProps {
    data: any[]
}

const CustomTooltip = ({ active, payload, label }: any) => {
    const { t } = useI18n()
    if (active && payload && payload.length) {
        return (
            <div className="bg-background/80 backdrop-blur-xl border border-white/20 dark:border-zinc-800/50 p-4 shadow-2xl rounded-2xl min-w-[150px]">
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-2">{label}</p>
                <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-blue-500" />
                        <span className="text-xs font-bold text-foreground opacity-80">{t('load.acwr_ratio')}</span>
                    </div>
                    <span className="text-sm font-black text-blue-500">
                        {Number(payload[0].value || 0).toFixed(2)}
                    </span>
                </div>
            </div>
        )
    }
    return null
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
                        <linearGradient id="acwrGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                        </linearGradient>
                        <filter id="lineShadow" height="200%">
                            <feGaussianBlur in="SourceAlpha" stdDeviation="3" />
                            <feOffset dx="0" dy="4" result="offsetblur" />
                            <feComponentTransfer>
                                <feFuncA type="linear" slope="0.3" />
                            </feComponentTransfer>
                            <feMerge>
                                <feMergeNode />
                                <feMergeNode in="SourceGraphic" />
                            </feMerge>
                        </filter>
                    </defs>

                    <ReferenceArea y1={0.8} y2={1.3} fill="#10b981" fillOpacity={0.05} strokeOpacity={0} />

                    <XAxis
                        dataKey="dateFormatted"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))', fontWeight: 600 }}
                        interval="preserveStartEnd"
                        minTickGap={30}
                        dy={10}
                    />
                    <YAxis
                        domain={[0, 2.5]}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))', fontWeight: 600 }}
                        allowDataOverflow={false}
                    />

                    <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#9ca3af', strokeWidth: 1, strokeDasharray: '4 4' }} />

                    <ReferenceLine y={1.5} stroke="#ef4444" strokeDasharray="4 4" strokeOpacity={0.4} />
                    <ReferenceLine y={0.8} stroke="#10b981" strokeDasharray="4 4" strokeOpacity={0.4} />
                    <ReferenceLine y={1.3} stroke="#10b981" strokeDasharray="4 4" strokeOpacity={0.4} />

                    <Area
                        type="monotone"
                        dataKey="acwr"
                        fill="url(#acwrGradient)"
                        stroke="none"
                        animationDuration={2000}
                    />

                    <Line
                        type="monotone"
                        dataKey="acwr"
                        name={t('load.acwr_ratio')}
                        stroke="#3b82f6"
                        strokeWidth={4}
                        dot={{ r: 4, fill: '#3b82f6', strokeWidth: 2, stroke: '#fff' }}
                        activeDot={{ r: 6, strokeWidth: 0, fill: '#2563eb' }}
                        style={{ filter: 'url(#lineShadow)' }}
                        animationDuration={1500}
                    />
                </ComposedChart>
            </ResponsiveContainer>
        </div>
    )
}
