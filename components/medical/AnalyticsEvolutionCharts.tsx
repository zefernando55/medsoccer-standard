"use client"

import React, { useMemo, useRef, useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import {
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    Legend,
    ReferenceArea
} from 'recharts'
import { AlertCircle, TrendingUp, Info, Printer, Loader2 } from 'lucide-react'

interface Parameter {
    id: string
    name: string
    unit: string
    min_green: number | null
    max_green: number | null
    min_yellow: number | null
    max_yellow: number | null
}

interface AnalyticRecord {
    id: string
    test_date: string
    values: Record<string, number | null>
}

interface Props {
    records: AnalyticRecord[]
    parameters: Parameter[]
    playerName?: string
}

export default function AnalyticsEvolutionCharts({ records, parameters, playerName }: Props) {
    const chartsRef = useRef<HTMLDivElement>(null)
    const [isPreparingPrint, setIsPreparingPrint] = useState(false)
    const [isGenerating, setIsGenerating] = useState(false)
    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
    }, [])

    // 1. Identificar parámetros con alertas (valores fuera de rango verde en el último registro)
    const latestRecord = useMemo(() => {
        if (records.length === 0) return null
        return [...records].sort((a, b) => new Date(b.test_date).getTime() - new Date(a.test_date).getTime())[0]
    }, [records])

    const alertParameters = useMemo(() => {
        if (!latestRecord) return []

        return parameters.filter(param => {
            const val = latestRecord.values[param.id]
            if (val === null || val === undefined) return false

            const isNormal = (param.min_green === null || val >= param.min_green) &&
                (param.max_green === null || val <= param.max_green)

            return !isNormal
        })
    }, [latestRecord, parameters])

    // 2. Preparar datos para las gráficas (ordenados cronológicamente)
    const chartData = useMemo(() => {
        return [...records]
            .sort((a, b) => new Date(a.test_date).getTime() - new Date(b.test_date).getTime())
            .map(r => ({
                date: new Date(r.test_date).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' }),
                fullDate: r.test_date,
                ...r.values
            }))
    }, [records])

    const handlePrint = () => {
        setIsPreparingPrint(true)
        setTimeout(() => {
            window.print()
            setTimeout(() => setIsPreparingPrint(false), 2000)
        }, 800)
    }

    if (records.length < 2) {
        return (
            <div className="bg-slate-50 rounded-[2rem] p-8 border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-center">
                <Info className="w-8 h-8 text-slate-400 mb-3" />
                <p className="text-sm font-bold text-slate-500 uppercase tracking-widest">Se necesitan al menos 2 registros para mostrar evolución</p>
            </div>
        )
    }

    // Si no hay parámetros en alerta, mostrar los dos primeros parámetros visibles
    const paramsToShow = alertParameters.length > 0
        ? alertParameters.slice(0, 4) // Mostrar hasta 4 si hay alertas
        : parameters.slice(0, 2)

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center border border-purple-500/20">
                        <TrendingUp className="w-5 h-5 text-purple-600" />
                    </div>
                    <h3 className="font-black text-slate-800 uppercase tracking-tight">Análisis de Tendencias</h3>
                </div>
                <button
                    onClick={handlePrint}
                    className="flex items-center gap-2 h-10 px-5 bg-indigo-600 border border-indigo-700 text-white rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200"
                >
                    <Printer className="w-3.5 h-3.5" />
                    Imprimir Informe de Evolución
                </button>
            </div>

            <div id="analytics-charts-print" ref={chartsRef} className="grid grid-cols-1 lg:grid-cols-2 gap-8 bg-white p-4 rounded-[2.5rem]">
                {paramsToShow.map(param => (
                    <div key={param.id} className="bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-xl shadow-slate-200/50 flex flex-col h-[400px]">
                        <div className="flex items-center justify-between mb-6">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h4 className="font-black text-lg text-slate-800 uppercase tracking-tight">{param.name}</h4>
                                    {alertParameters.find(p => p.id === param.id) && (
                                        <AlertCircle className="w-5 h-5 text-red-500 animate-pulse" />
                                    )}
                                </div>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Evolución Temporal ({param.unit || '-'})</p>
                            </div>
                            <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center border border-slate-100">
                                <TrendingUp className="w-6 h-6 text-primary" />
                            </div>
                        </div>

                        <div className="flex-1 w-full min-h-0">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={chartData} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                    <XAxis
                                        dataKey="date"
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fontSize: 10, fontWeight: 800, fill: '#94a3b8' }}
                                        dy={10}
                                    />
                                    <YAxis
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fontSize: 10, fontWeight: 800, fill: '#94a3b8' }}
                                        domain={['auto', 'auto']}
                                    />
                                    <Tooltip
                                        contentStyle={{
                                            borderRadius: '20px',
                                            border: 'none',
                                            boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                                            fontSize: '12px',
                                            fontWeight: '800'
                                        }}
                                    />
                                    <Legend
                                        verticalAlign="top"
                                        align="right"
                                        iconType="circle"
                                        content={() => null} // No necesitamos leyenda para una sola línea
                                    />

                                    {/* Área de Rango Normal (Verde) */}
                                    {param.min_green !== null && param.max_green !== null && (
                                        <ReferenceArea
                                            y1={param.min_green}
                                            y2={param.max_green}
                                            fill="#10b981"
                                            fillOpacity={0.05}
                                            stroke="none"
                                        />
                                    )}

                                    <Line
                                        type="monotone"
                                        dataKey={param.id}
                                        name={param.name}
                                        stroke="#6366f1"
                                        strokeWidth={4}
                                        dot={{ r: 6, fill: '#6366f1', strokeWidth: 3, stroke: '#fff' }}
                                        activeDot={{ r: 8, strokeWidth: 0 }}
                                        animationDuration={1500}
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>

                        <div className="mt-4 pt-4 border-t border-slate-50 flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-slate-400">
                            <span>Min: {param.min_green || '-'}</span>
                            <div className="flex items-center gap-2">
                                <div className="w-3 h-3 rounded-full bg-emerald-500/10 border border-emerald-500/20" />
                                <span>Rango Óptimo</span>
                            </div>
                            <span>Max: {param.max_green || '-'}</span>
                        </div>
                    </div>
                ))}
            </div>
            {/* Hidden portal for reliable printing - Mounted only when needed */}
            {mounted && isPreparingPrint && createPortal(
                <div id="analytics-charts-print" className="printing-portal-root">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 bg-white p-4">
                        {paramsToShow.map(param => (
                            <div key={`print-${param.id}`} className="bg-white p-8 border border-slate-100 flex flex-col h-[400px]">
                                <h4 className="font-black text-lg text-slate-800 uppercase tracking-tight">{param.name}</h4>
                                <div className="flex-1 w-full min-h-0">
                                    <ResponsiveContainer width="100%" height="300">
                                        <LineChart data={chartData}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                            <XAxis dataKey="date" />
                                            <YAxis />
                                            <Line type="monotone" dataKey={param.id} stroke="#6366f1" strokeWidth={4} dot={false} />
                                        </LineChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>,
                document.body
            )}

            <style jsx global>{`
                @media print {
                    @page { 
                        size: landscape; 
                        margin: 10mm;
                    }
                    
                    /* Hide everything except our portal */
                    body > *:not(.printing-portal-root) {
                        display: none !important;
                    }

                    .printing-portal-root {
                        display: block !important;
                        position: absolute !important;
                        left: 0 !important;
                        top: 0 !important;
                        width: 100% !important;
                        background: white !important;
                        z-index: 999999 !important;
                    }

                    .recharts-wrapper,
                    .recharts-responsive-container {
                        width: 100% !important;
                        height: 300px !important;
                        display: block !important;
                    }
                }

                @media screen {
                    .printing-portal-root {
                        display: none !important;
                    }
                }
            `}</style>
        </div>
    )
}
