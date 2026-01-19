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
            <div className="bg-white p-3 border border-gray-100 shadow-lg rounded-lg">
                <p className="text-sm font-semibold mb-2">{label}</p>
                <div className="space-y-1">
                    <p className="text-sm text-success">
                        {t('nav.charts.wellness_label' as any)}: <span className="font-bold">{payload[0].value}</span>
                    </p>
                    <p className="text-sm text-primary">
                        {t('nav.charts.load_label' as any)}: <span className="font-bold">{payload[1]?.value}</span>
                    </p>
                </div>
            </div>
        )
    }
    return null
}

export default function WellnessChart({ data, footerText }: WellnessChartProps) {
    const { t } = useI18n()
    return (
        <div className="h-full w-full min-h-[300px] flex flex-col">
            <div className="flex-1">
                <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                        data={data}
                        margin={{
                            top: 20,
                            right: 20,
                            bottom: 20,
                            left: 0,
                        }}
                    >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                        <XAxis
                            dataKey="date"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: '#64748B', fontSize: 12 }}
                            dy={10}
                        />
                        <YAxis
                            yAxisId="left"
                            orientation="left"
                            domain={[0, 5]}
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: '#64748B', fontSize: 12 }}
                        />
                        <YAxis
                            yAxisId="right"
                            orientation="right"
                            domain={[0, 5000]} // Load scale
                            hide={true} // Hide load axis to keep clean, or show if asked
                        />
                        <Tooltip content={<CustomTooltip />} />
                        <Legend wrapperStyle={{ paddingTop: '20px' }} />

                        {/* Wellness Line */}
                        <Line
                            yAxisId="left"
                            type="monotone"
                            dataKey="wellness"
                            stroke="#10B981"
                            strokeWidth={3}
                            dot={{ r: 4, fill: '#10B981', strokeWidth: 2, stroke: '#fff' }}
                            activeDot={{ r: 6 }}
                            name={t('nav.charts.wellness_avg' as any)}
                        />

                        {/* Load Area/Bar */}
                        <Area
                            yAxisId="right"
                            type="monotone"
                            dataKey="load"
                            fill="#3B82F6"
                            stroke="#3B82F6"
                            fillOpacity={0.1}
                            name={t('nav.charts.load_chronic' as any)}
                        />
                    </ComposedChart>
                </ResponsiveContainer>
            </div>
            {footerText && (
                <div className="mt-4 pt-4 border-t border-border flex items-center justify-center">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{footerText}</p>
                </div>
            )}
        </div>
    )
}
