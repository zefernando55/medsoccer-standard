import React, { useState, useMemo, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts'
import { AlertTriangle, Printer, Download, Calendar, Activity, TrendingUp, TrendingDown, User, MapPin, Shield } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { useCurrentOrganization } from '@/hooks/useCurrentOrganization'

interface PhysioReportProps {
    treatments: any[]
    onClose: () => void
}

type Period = 'day' | 'week' | 'month' | 'custom'

export default function PhysioReport({ treatments, onClose }: PhysioReportProps) {
    const [period, setPeriod] = useState<Period>('week')
    const [customStart, setCustomStart] = useState<string>(format(new Date(), 'yyyy-MM-dd'))
    const [customEnd, setCustomEnd] = useState<string>(format(new Date(), 'yyyy-MM-dd'))
    const [isDetailed, setIsDetailed] = useState(false)
    const [mounted, setMounted] = useState(false)
    const { organization, loading: orgLoading } = useCurrentOrganization()

    useEffect(() => {
        setMounted(true)
        document.body.classList.add('printing-mode')

        return () => document.body.classList.remove('printing-mode')
    }, [])

    // --- Data Processing ---
    const { currentData, previousData, periodLabel } = useMemo(() => {
        const now = new Date()
        let start = new Date()
        let prevStart = new Date()
        let end = new Date()
        let label = ''

        // Set time ranges
        if (period === 'day') {
            start.setHours(0, 0, 0, 0)
            prevStart.setDate(start.getDate() - 1)
            prevStart.setHours(0, 0, 0, 0)
            end.setHours(23, 59, 59, 999)
            label = format(now, "d 'de' MMMM, yyyy", { locale: es })
        } else if (period === 'week') {
            const day = start.getDay()
            const diff = start.getDate() - day + (day === 0 ? -6 : 1) // Adjust when day is sunday
            start.setDate(diff)
            start.setHours(0, 0, 0, 0)
            prevStart = new Date(start)
            prevStart.setDate(prevStart.getDate() - 7)
            end = new Date(start)
            end.setDate(end.getDate() + 6)
            end.setHours(23, 59, 59, 999)
            label = `Semana del ${format(start, "d MMM", { locale: es })}`
        } else if (period === 'month') {
            start.setDate(1)
            start.setHours(0, 0, 0, 0)
            prevStart = new Date(start)
            prevStart.setMonth(prevStart.getMonth() - 1) // Correct way to go back one month
            end = new Date(start)
            end.setMonth(end.getMonth() + 1)
            end.setDate(0)
            end.setHours(23, 59, 59, 999)
            label = format(start, "MMMM yyyy", { locale: es })
        } else if (period === 'custom') {
            const s = new Date(customStart + 'T00:00:00')
            const e = new Date(customEnd + 'T23:59:59')
            start = s
            end = e
            const diff = end.getTime() - start.getTime()
            prevStart = new Date(start.getTime() - diff - 1)
            label = `${format(start, "d MMM", { locale: es })} - ${format(end, "d MMM yyyy", { locale: es })}`
        }

        const filterData = (data: any[], s: Date, e: Date) => {
            return data.filter(t => {
                const d = new Date(t.treatment_date)
                return d >= s && d <= e
            })
        }

        let prevEnd = new Date(start)
        prevEnd.setMilliseconds(-1)

        return {
            currentData: filterData(treatments, start, end),
            previousData: filterData(treatments, prevStart, prevEnd),
            periodLabel: label
        }
    }, [treatments, period, customStart, customEnd])

    // --- Statistics ---
    const totalTreatments = currentData.length
    const prevTotal = previousData.length
    const percentChange = prevTotal === 0 ? 100 : Math.round(((totalTreatments - prevTotal) / prevTotal) * 100)

    // Top Zones
    const zoneCounts = currentData.reduce((acc, t) => {
        acc[t.body_zone] = (acc[t.body_zone] || 0) + 1
        return acc
    }, {} as Record<string, number>)
    const topZones = Object.entries(zoneCounts)
        .sort(([, a], [, b]) => (b as number) - (a as number))
        .slice(0, 5)
        .map(([name, value]) => ({ name, value: value as number }))

    // Top Players (for alerts)
    const playerCounts = currentData.reduce((acc, t) => {
        const name = t.player?.name || 'Anon'
        acc[name] = (acc[name] || 0) + 1
        return acc
    }, {} as Record<string, number>)

    // Alerts Logic
    const alerts: { type: string, message: string }[] = []
    // 1. Player with high frequency
    Object.entries(playerCounts).forEach(([name, count]) => {
        const c = count as number
        if (c >= (period === 'day' ? 2 : 4)) {
            alerts.push({ type: 'warning', message: `${name} ha recibido ${c} tratamientos.` })
        }
    })
    // 2. High volume of specific injury type
    const topZone = topZones[0]
    if (topZone && topZone.value > totalTreatments * 0.4 && totalTreatments > 5) {
        alerts.push({ type: 'info', message: `El ${Math.round((topZone.value / totalTreatments) * 100)}% de tratamientos son en: ${topZone.name}.` })
    }

    const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6']

    const handlePrint = () => {
        window.print()
    }

    if (!mounted) return null

    return createPortal(
        <div className="report-portal-root fixed inset-0 z-[9999] bg-white/95 backdrop-blur-sm overflow-y-auto flex justify-center">
            <style jsx global>{`
                @media print {
                    @page { 
                        size: A4 portrait; 
                        margin: 12mm 10mm 12mm 10mm;
                    }
                    
                    /* Force color printing for all browsers */
                    * {
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                        color-adjust: exact !important;
                    }
                    
                    /* Hide everything that is NOT the report portal */
                    body > *:not(.report-portal-root) {
                        display: none !important;
                    }
                    
                    /* Ensure body/html allow scrolling/full height for printing */
                    html, body {
                        height: auto !important;
                        overflow: visible !important;
                        background: white !important;
                    }

                    /* Style the portal root to flow naturally */
                    .report-portal-root {
                        position: relative !important;
                        display: block !important;
                        width: 100% !important;
                        height: auto !important;
                        overflow: visible !important;
                        inset: auto !important;
                        background: white !important;
                        z-index: 9999 !important;
                    }

                    .no-print { display: none !important; }
                    .print-only { display: block !important; }
                    .page-break { page-break-before: always; }
                    .avoid-break { page-break-inside: avoid; }
                    
                    /* ===== RECHARTS PRINT FIXES ===== */
                    
                    /* Force all SVG elements to render with colors */
                    svg, svg * {
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                        color-adjust: exact !important;
                    }
                    
                    /* Ensure chart text labels are visible and properly sized */
                    .recharts-text, .recharts-label, .recharts-legend-item-text {
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                        fill: #334155 !important; /* slate-700 */
                        font-weight: 600 !important;
                    }
                    
                    /* Fix chart legend text colors */
                    .recharts-legend-item text,
                    .recharts-legend-item-text {
                        fill: #334155 !important;
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }
                    
                    /* Safari-specific fixes for chart containers */
                    .recharts-wrapper {
                        max-width: 100% !important;
                        overflow: visible !important;
                    }
                    
                    .recharts-surface {
                        overflow: visible !important;
                    }
                    
                    /* Safari: Prevent chart overflow from cards */
                    .recharts-responsive-container {
                        max-width: 100% !important;
                        overflow: hidden !important;
                    }
                    
                    /* Safari: Fix font sizes in charts */
                    @supports (-webkit-appearance:none) {
                        /* Safari-only */
                        .recharts-text {
                            font-size: 11px !important;
                        }
                        
                        .recharts-label {
                            font-size: 10px !important;
                        }
                        
                        /* Reduce padding in legend items for Safari */
                        .recharts-legend-wrapper {
                            padding: 0 !important;
                        }
                    }
                    
                    /* Force colored pie chart segments */
                    .recharts-pie-sector {
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }
                    
                    /* Force colored bar chart bars */
                    .recharts-bar-rectangle {
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }
                    
                    /* Ensure tooltip doesn't show during print */
                    .recharts-tooltip-wrapper {
                        display: none !important;
                    }
                    
                    /* ===== CHROME-SPECIFIC SVG RENDERING FIXES ===== */
                    
                    /* Force SVG visibility in Chrome print */
                    svg {
                        display: block !important;
                        visibility: visible !important;
                        opacity: 1 !important;
                    }
                    
                    .recharts-surface {
                        display: block !important;
                        visibility: visible !important;
                        opacity: 1 !important;
                    }
                    
                    /* Force all chart paths/shapes to render */
                    .recharts-pie-sector,
                    .recharts-sector,
                    path[class*="recharts"] {
                        display: block !important;
                        visibility: visible !important;
                        opacity: 1 !important;
                    }
                    
                    /* Explicit display for all recharts elements */
                    [class*="recharts"] {
                        visibility: visible !important;
                    }
                    
                    
                    /* ===== SAFARI-SPECIFIC LAYOUT FIXES ===== */
                    @supports (-webkit-appearance:none) {
                        /* Fix page container width */
                        .report-container {
                            max-width: 190mm !important;
                            width: 190mm !important;
                            margin: 0 auto !important;
                            padding: 6mm !important;
                        }
                        
                        /* Constrain all grids */
                        .grid {
                            max-width: 100% !important;
                            width: 100% !important;
                        }
                        
                        .grid > div {
                            box-sizing: border-box !important;
                            overflow: hidden !important;
                            max-width: 100% !important;
                        }
                        
                        .flex {
                            max-width: 100% !important;
                            box-sizing: border-box !important;
                        }
                        
                        /* Reduce font sizes globally */
                        .text-5xl { font-size: 2rem !important; line-height: 1 !important; }
                        .text-3xl { font-size: 1.4rem !important; }
                        .text-2xl { font-size: 1.1rem !important; }
                        .text-xl { font-size: 0.95rem !important; }
                        .text-base { font-size: 0.85rem !important; }
                        .text-sm { font-size: 0.75rem !important; }
                        .text-xs { font-size: 0.65rem !important; }
                        
                        /* Reduce padding */
                        .p-6 { padding: 1rem !important; }
                        .p-5 { padding: 0.875rem !important; }
                        .p-4 { padding: 0.75rem !important; }
                        
                        /* Fix charts - Force rendering and constrain */
                        .recharts-wrapper {
                            max-width: 100% !important;
                            position: relative !important;
                        }
                        
                        .recharts-responsive-container {
                            max-width: 100% !important;
                            position: relative !important;
                        }
                        
                        .recharts-surface {
                            max-width: 100% !important;
                        }
                        
                        /* Specific fixes for print rendering */
                        svg.recharts-surface {
                            width: 100% !important;
                            height: 100% !important;
                            max-width: 100% !important;
                        }
                        
                        /* Height constraints */
                        .h-80 { height: 250px !important; max-height: 250px !important; }
                        
                        /* Spacing */
                        .gap-8 { gap: 1rem !important; }
                        .gap-6 { gap: 0.75rem !important; }
                        .mb-10 { margin-bottom: 1.5rem !important; }
                        .mb-6 { margin-bottom: 1rem !important; }
                    }
                    
                    /* ===== COLOR INDICATORS & BACKGROUNDS ===== */
                    
                    /* Force background colors on all elements with inline styles */
                    [style*="background-color"],
                    [style*="backgroundColor"] {
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                        color-adjust: exact !important;
                    }
                    
                    /* Specific utility classes that use colors */
                    .bg-primary/5, .bg-blue-100, .bg-primary, .bg-indigo-700,
                    .bg-emerald-50, .bg-emerald-100, .bg-amber-50, .bg-amber-100,
                    .bg-slate-50, .bg-slate-100, .bg-slate-200, .bg-white,
                    .text-primary, .text-primary, .text-emerald-500, .text-amber-700, .text-amber-900,
                    .text-red-600, .text-slate-500, .text-slate-600, .text-slate-700, .text-slate-900,
                    .border-blue-100, .border-blue-200, .border-emerald-100, .border-amber-100,
                    .border-slate-100, .border-slate-200,
                    .shadow-sm, .rounded-full {
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                        color-adjust: exact !important;
                    }
                    
                }
            `}</style>

            <div className="report-container w-full max-w-5xl min-h-screen bg-white shadow-2xl print:shadow-none print:w-full print:max-w-none print:h-auto animate-fade-in-up">

                {/* Controls - No Print */}
                <div className="no-print p-4 border-b border-gray-100 flex justify-between items-center sticky top-0 bg-white/90 backdrop-blur z-10 w-full">
                    <div className="flex gap-2">
                        <div className="flex items-center gap-2 bg-gray-100 p-1 rounded-lg">
                            {(['day', 'week', 'month', 'custom'] as Period[]).map((p) => (
                                <button
                                    key={p}
                                    onClick={() => setPeriod(p)}
                                    className={`px-3 py-1.5 rounded-md text-[10px] uppercase font-black tracking-widest transition-all ${period === p ? 'bg-white shadow text-primary' : 'text-gray-500 hover:text-gray-900'}`}
                                >
                                    {p === 'day' ? 'Diario' : p === 'week' ? 'Semana' : p === 'month' ? 'Mes' : 'Rango'}
                                </button>
                            ))}
                        </div>

                        {period === 'custom' && (
                            <div className="flex items-center gap-2 bg-gray-100 p-1.5 rounded-lg border border-gray-200 animate-in slide-in-from-left-2 duration-300">
                                <div className="flex items-center gap-2 px-2 border-r border-gray-200">
                                    <Calendar size={14} className="text-slate-400" />
                                </div>
                                <input
                                    type="date"
                                    value={customStart}
                                    onChange={(e) => setCustomStart(e.target.value)}
                                    className="bg-transparent border-none text-[10px] font-black uppercase text-slate-700 focus:ring-0 p-0 w-28"
                                />
                                <span className="text-slate-300 font-bold">-</span>
                                <input
                                    type="date"
                                    value={customEnd}
                                    onChange={(e) => setCustomEnd(e.target.value)}
                                    className="bg-transparent border-none text-[10px] font-black uppercase text-slate-700 focus:ring-0 p-0 w-28"
                                />
                            </div>
                        )}
                        <label className="flex items-center gap-2 px-3 py-1.5 bg-gray-50 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors border border-transparent hover:border-gray-200">
                            <input
                                type="checkbox"
                                checked={isDetailed}
                                onChange={(e) => setIsDetailed(e.target.checked)}
                                className="w-4 h-4 rounded text-primary focus:ring-primary/50 border-gray-300"
                            />
                            <span className="text-sm font-medium text-gray-700">Informe Detallado</span>
                        </label>
                    </div>
                    <div className="flex gap-3">
                        <button onClick={handlePrint} className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary font-medium shadow-sm active:transform active:scale-95 transition-all">
                            <Printer size={18} /> Imprimir / PDF
                        </button>
                        <button onClick={onClose} className="px-4 py-2 text-gray-500 hover:bg-gray-100 rounded-lg transition-colors">
                            Cerrar
                        </button>
                    </div>
                </div>

                {/* Report Content - A4 Optimized */}
                <div className="p-10 print:p-0">

                    {/* Header */}
                    <div className="flex justify-between items-start mb-10 border-b border-gray-100 pb-6 print:mb-6 print:pb-4">
                        <div className="flex items-center gap-5">
                            {organization?.logo_url ? (
                                <img src={organization.logo_url} alt={organization.name} className="h-12 w-12 object-contain print:h-10" />
                            ) : (
                                <div className="h-12 w-12 rounded-xl bg-primary flex items-center justify-center text-white font-black text-xl print:h-10 print:w-10">
                                    {organization?.name?.charAt(0).toUpperCase() || 'M'}
                                </div>
                            )}
                            <div>
                                <h1 className="text-3xl font-black text-slate-900 uppercase tracking-tight leading-none print:text-xl">Reporte de Fisioterapia</h1>
                                <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px] mt-2 print:text-[9px]">Departamento Médico • {organization?.name || 'MedSoccer Pro'}</p>
                            </div>
                        </div>
                        <div className="flex flex-col items-end">
                            <div className="flex items-center gap-2 mb-3 print:mb-2">
                                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest print:text-[10px]">{organization?.name}</span>
                                {organization?.logo_url ? (
                                    <img src={organization.logo_url} alt="Org Logo" className="h-8 w-8 object-contain" />
                                ) : (
                                    <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center border border-slate-100">
                                        <Shield className="w-4 h-4 text-slate-300" />
                                    </div>
                                )}
                            </div>
                            <div className="text-2xl font-black text-primary capitalize tracking-tight leading-none">{periodLabel}</div>
                            <p className="text-slate-400 text-[10px] mt-2 font-mono uppercase tracking-tighter">Generado el {format(new Date(), "d MMM yyyy, HH:mm", { locale: es })}</p>
                        </div>
                    </div>

                    {/* KPI Grid */}
                    <div className="grid grid-cols-4 gap-6 mb-10 print:mb-8 print:gap-4 avoid-break">
                        <div className="col-span-1 bg-slate-50 p-6 rounded-2xl border border-slate-100 print:p-4 print:border-slate-200">
                            <div className="flex items-center gap-3 mb-2 text-slate-500">
                                <Activity size={18} />
                                <span className="text-xs font-bold uppercase tracking-wider">Tratamientos</span>
                            </div>
                            <div className="text-5xl font-black text-slate-900 tracking-tight">{totalTreatments}</div>
                            <div className={`flex items-center gap-1 text-sm font-bold mt-3 ${percentChange >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                                {percentChange >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                                {Math.abs(percentChange)}% vs anterior
                            </div>
                        </div>

                        <div className="col-span-3 grid grid-cols-2 gap-4">
                            {/* Alerts / Insights Panel */}
                            {alerts.length > 0 ? (
                                <div className="bg-amber-50 border border-amber-100 rounded-2xl p-6 col-span-2 print:p-4 print:border-amber-200">
                                    <div className="flex items-center gap-2 mb-4 text-amber-700 font-bold uppercase text-xs tracking-wider">
                                        <AlertTriangle size={16} /> Insight Relevante
                                    </div>
                                    <div className="space-y-3">
                                        {alerts.map((alert, i) => (
                                            <div key={i} className="flex items-start gap-3 text-amber-900 text-sm font-medium">
                                                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                                                {alert.message}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-5 col-span-2 flex items-center justify-center text-emerald-700 font-medium">
                                    <TrendingUp className="mr-2" size={20} /> Sin alertas inusuales en este periodo.
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Visuals Row 1 */}
                    <div className="grid grid-cols-3 gap-8 mb-10 h-80 print:h-64 print:gap-6 print:mb-8 avoid-break">
                        <div className="col-span-2 bg-white rounded-2xl border border-slate-100 p-6 shadow-sm print:shadow-none print:border print:p-4 print:border-slate-200">
                            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-6 flex items-center gap-2">
                                <MapPin size={14} className="text-primary/50" /> Distribución por Zonas
                            </h3>
                            <div className="flex h-full pb-8">
                                <div className="w-1/3 flex flex-col justify-center space-y-4">
                                    {topZones.map((z, i) => (
                                        <div key={i} className="flex justify-between items-center text-sm">
                                            <div className="flex items-center gap-2">
                                                <span
                                                    className="w-3 h-3 rounded-full shadow-sm"
                                                    style={{
                                                        backgroundColor: COLORS[i % COLORS.length],
                                                        WebkitPrintColorAdjust: 'exact',
                                                        printColorAdjust: 'exact'
                                                    }}
                                                />
                                                <span className="text-slate-600 font-medium truncate w-32">{z.name}</span>
                                            </div>
                                            <span className="font-bold text-slate-900">{z.value}</span>
                                        </div>
                                    ))}
                                </div>
                                <div className="w-2/3 h-full print:h-[220px]">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={topZones}
                                                cx="50%"
                                                cy="50%"
                                                innerRadius="35%"
                                                outerRadius="65%"
                                                paddingAngle={4}
                                                dataKey="value"
                                            >
                                                {topZones.map((entry, index) => (
                                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} stroke="white" strokeWidth={2} />
                                                ))}
                                            </Pie>
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        </div>

                        <div className="col-span-1 bg-gradient-to-br from-primary to-indigo-700 rounded-2xl p-6 text-white print:bg-none print:bg-slate-50 print:text-slate-900 print:border print:border-slate-200 print:p-4">
                            <h3 className="text-xs font-bold opacity-80 uppercase tracking-wide mb-6 flex items-center gap-2">
                                <User size={14} /> Top Jugadores
                            </h3>
                            <div className="space-y-4">
                                {Object.entries(playerCounts)
                                    .sort(([, a], [, b]) => (b as number) - (a as number))
                                    .slice(0, 5)
                                    .map(([name, count], i) => (
                                        <div key={i} className="flex items-center justify-between text-base">
                                            <div className="flex items-center gap-3">
                                                <span className="w-6 h-6 rounded-full bg-white/20 print:bg-slate-200 flex items-center justify-center text-xs font-bold">
                                                    {i + 1}
                                                </span>
                                                <span className="font-bold truncate max-w-[140px]">{name}</span>
                                            </div>
                                            <span className="font-black text-xl opacity-90">{count as number}</span>
                                        </div>
                                    ))
                                }
                            </div>
                        </div>
                    </div>

                    {/* Footer - Only Print */}
                    <div className="hidden print:flex justify-between items-end mt-auto pt-8 border-t border-slate-200">
                        <div className="text-[10px] text-slate-400 max-w-[200px]">
                            Documento confidencial. Uso exclusivo del cuerpo médico y técnico. Generado por MedSoccer Pro.
                        </div>
                        <div className="text-[10px] font-bold text-slate-900">
                            Resumen Ejecutivo • Página 1
                        </div>
                    </div>

                    {/* Detailed Report Page (Conditional) */}
                    {isDetailed && (
                        <>
                            <div className="page-break" />
                            <div className="pt-8">
                                <div className="flex justify-between items-center mb-6">
                                    <h2 className="text-xl font-black text-slate-900 uppercase">Detalle de Tratamientos</h2>
                                    <span className="text-sm font-bold text-slate-500 bg-slate-100 px-3 py-1 rounded-full">{currentData.length} registros</span>
                                </div>
                                <table className="w-full text-sm border-collapse">
                                    <thead className="text-xs uppercase bg-slate-50 text-slate-500 border-y border-slate-200">
                                        <tr>
                                            <th className="px-4 py-3 text-left font-bold w-16">#</th>
                                            <th className="px-4 py-3 text-left font-bold">Fecha</th>
                                            <th className="px-4 py-3 text-left font-bold">Jugador</th>
                                            <th className="px-4 py-3 text-left font-bold">Zona</th>
                                            <th className="px-4 py-3 text-left font-bold">Técnica/Tratamiento</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {currentData.map((t, i) => (
                                            <tr key={i} className="break-inside-avoid">
                                                <td className="px-4 py-3 text-slate-400 font-mono text-xs">{i + 1}</td>
                                                <td className="px-4 py-3 font-medium text-slate-600 whitespace-nowrap">
                                                    {format(new Date(t.treatment_date), "d MMM, HH:mm", { locale: es })}
                                                </td>
                                                <td className="px-4 py-3 font-bold text-slate-900">{t.player?.name}</td>
                                                <td className="px-4 py-3 text-slate-600">
                                                    <span className="inline-block px-2 py-0.5 rounded text-xs font-semibold bg-primary/5 text-primary">
                                                        {t.body_zone}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-slate-600">{t.technique || 'Terapia Manual'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}

                </div>
            </div>
        </div>,
        document.body
    )
}
