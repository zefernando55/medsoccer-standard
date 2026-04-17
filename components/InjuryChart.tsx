'use client'

import dynamic from 'next/dynamic'

const ResponsiveContainer = dynamic(() => import('recharts').then(mod => mod.ResponsiveContainer), { ssr: false })
const PieChart = dynamic(() => import('recharts').then(mod => mod.PieChart), { ssr: false })
const Pie = dynamic(() => import('recharts').then(mod => mod.Pie), { ssr: false })
const Cell = dynamic(() => import('recharts').then(mod => mod.Cell), { ssr: false })
const Tooltip = dynamic(() => import('recharts').then(mod => mod.Tooltip), { ssr: false })

interface InjuryChartProps {
    data: {
        name: string
        value: number
        color: string
    }[]
}

const RADIAN = Math.PI / 180
const renderCustomizedLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }: any) => {
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5
    const x = cx + radius * Math.cos(-midAngle * RADIAN)
    const y = cy + radius * Math.sin(-midAngle * RADIAN)

    return (
        <text x={x} y={y} fill="white" textAnchor={x > cx ? 'start' : 'end'} dominantBaseline="central">
            {`${(percent * 100).toFixed(0)}%`}
        </text>
    )
}

import { useI18n } from '@/lib/i18n/I18nContext'

export default function InjuryChart({ data }: InjuryChartProps) {
    const { t } = useI18n()
    if (!data || data.length === 0) {
        return (
            <div className="h-[300px] flex items-center justify-center text-muted-foreground text-[10px] font-black uppercase tracking-widest opacity-40">
                {t('common.no_data' as any) || 'SIN DATOS'}
            </div>
        )
    }

    const totalValue = data.reduce((acc, curr) => acc + curr.value, 0)

    return (
        <div className="h-full w-full relative group flex flex-col">
            <div className="flex-1 min-h-0 relative">
                <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                        <defs>
                            {data.map((entry, index) => (
                                <linearGradient key={`gradient-${index}`} id={`gradient-${index}`} x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor={entry.color} stopOpacity={1} />
                                    <stop offset="100%" stopColor={entry.color} stopOpacity={0.6} />
                                </linearGradient>
                            ))}
                        </defs>
                        <Pie
                            data={data}
                            cx="50%"
                            cy="50%"
                            innerRadius="70%"
                            outerRadius="95%"
                            paddingAngle={6}
                            cornerRadius={12}
                            dataKey="value"
                            animationBegin={0}
                            animationDuration={1500}
                            stroke="none"
                            className="outline-none"
                        >
                            {data.map((entry, index) => (
                                <Cell
                                    key={`cell-${index}`}
                                    fill={`url(#gradient-${index})`}
                                    className="hover:opacity-80 transition-all duration-300 outline-none"
                                />
                            ))}
                        </Pie>
                        <Tooltip
                            content={({ active, payload }) => {
                                if (active && payload && payload.length) {
                                    return (
                                        <div className="bg-background/90 backdrop-blur-2xl border border-white/20 p-4 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.2)] animate-in zoom-in duration-300">
                                            <p className="text-[10px] font-black text-muted-foreground uppercase mb-2 tracking-[0.2em]">
                                                {payload[0].name}
                                            </p>
                                            <div className="flex items-center gap-3">
                                                <div
                                                    className="w-3 h-3 rounded-full animate-pulse shadow-lg"
                                                    style={{ backgroundColor: payload[0].payload.color, boxShadow: `0 0 10px ${payload[0].payload.color}80` }}
                                                />
                                                <p className="text-xl font-black tracking-tight">
                                                    {payload[0].value} <span className="text-[10px] uppercase text-muted-foreground">{t('common.player' as any)}</span>
                                                </p>
                                            </div>
                                        </div>
                                    )
                                }
                                return null
                            }}
                        />
                    </PieChart>
                </ResponsiveContainer>
                {/* Central Label */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none transition-transform duration-500 group-hover:scale-110">
                    <span className="block text-4xl font-black text-foreground tracking-tighter leading-none">{totalValue}</span>
                    <span className="block text-[9px] font-black text-muted-foreground/40 uppercase tracking-[0.3em] mt-2 italic leading-none">
                        {t('common.player' as any) || 'JUGADORES'}
                    </span>
                </div>
            </div>

            {/* Compact Legend */}
            <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 mt-4 max-h-24 overflow-y-auto pb-2">
                {data.map((entry, index) => (
                    <div key={`item-${index}`} className="flex items-center gap-2 group cursor-default">
                        <div
                            className="w-2 h-2 rounded-full transition-transform duration-300 group-hover:scale-125 shadow-sm"
                            style={{ backgroundColor: entry.color }}
                        />
                        <span className="text-[9px] font-black text-muted-foreground/60 uppercase tracking-[0.15em] group-hover:text-foreground transition-colors duration-300">
                            {entry.name}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    )
}
