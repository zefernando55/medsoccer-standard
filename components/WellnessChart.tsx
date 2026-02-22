'use client'

import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ComposedChart, Bar, Area } from 'recharts'

import { useI18n } from '@/lib/i18n/I18nContext'

interface WellnessChartProps {
    data: {
        date: string
        wellness: number
        load: number
    }[]
    footerText?: string
}

const CustomTooltip = ({ active, payload, label }: any) => {
    const { t } = useI18n()
    if (active && payload && payload.length) {
        return (
            <div className="bg-background/90 backdrop-blur-2xl border border-white/20 p-5 shadow-[0_20px_50px_rgba(0,0,0,0.2)] rounded-[2rem] min-w-[180px] animate-in zoom-in duration-300">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/60 mb-3">{label}</p>
                <div className="space-y-3">
                    {payload.map((entry: any, index: number) => (
                        <div key={index} className="flex items-center justify-between gap-4">
                            <div className="flex items-center gap-2.5">
                                <div className="w-2.5 h-2.5 rounded-full shadow-sm" style={{ backgroundColor: entry.color }} />
                                <span className="text-[11px] font-black uppercase tracking-tight text-foreground/80">{entry.name}</span>
                            </div>
                            <span className="text-sm font-black" style={{ color: entry.color }}>
                                {entry.value}
                            </span>
                        </div>
                    ))}
                </div>
            </div>
        )
    }
    return null
}

export default function WellnessChart({ data, footerText }: WellnessChartProps) {
    const { t } = useI18n()
    return (
        <div className="h-full w-full min-h-[300px] flex flex-col p-2 group">
            <div className="flex-1">
                <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                        data={data}
                        margin={{ top: 20, right: 10, bottom: 20, left: -20 }}
                    >
                        <defs>
                            <linearGradient id="wellnessGradient" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#10B981" stopOpacity={0.25} />
                                <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                            </linearGradient>
                            <linearGradient id="loadGradient" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.15} />
                                <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                            </linearGradient>
                        </defs>

                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--muted))" opacity={0.2} />

                        <XAxis
                            dataKey="date"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10, fontWeight: 800 }}
                            dy={10}
                        />
                        <YAxis
                            yAxisId="left"
                            domain={[0, 5]}
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10, fontWeight: 800 }}
                        />
                        <YAxis
                            yAxisId="right"
                            orientation="right"
                            domain={[0, 'auto']}
                            hide={true}
                        />

                        <Tooltip
                            content={<CustomTooltip />}
                            cursor={{ stroke: '#3b82f6', strokeWidth: 2, strokeDasharray: '5 5', opacity: 0.3 }}
                        />

                        <Area
                            yAxisId="left"
                            type="monotone"
                            dataKey="wellness"
                            stroke="#10B981"
                            strokeWidth={4}
                            fill="url(#wellnessGradient)"
                            activeDot={{ r: 7, strokeWidth: 0, fill: '#10B981' }}
                            name={t('charts.wellness_avg' as any)}
                            animationDuration={2000}
                        />

                        <Area
                            yAxisId="right"
                            type="monotone"
                            dataKey="load"
                            stroke="#3B82F6"
                            strokeWidth={3}
                            fill="url(#loadGradient)"
                            strokeDasharray="8 8"
                            name={t('charts.load_chronic' as any)}
                            animationDuration={2500}
                        />
                    </ComposedChart>
                </ResponsiveContainer>
            </div>
            {footerText && (
                <div className="mt-6 pt-6 border-t border-border/50 flex items-center justify-center transition-opacity duration-500 group-hover:opacity-100 opacity-60">
                    <p className="text-[9px] font-black text-muted-foreground uppercase tracking-[0.3em] italic">{footerText}</p>
                </div>
            )}
        </div>
    )
}
