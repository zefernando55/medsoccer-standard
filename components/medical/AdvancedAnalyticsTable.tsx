'use client'

import React, { useState, useEffect, useMemo } from 'react'
import {
    Plus,
    Download,
    Upload,
    Settings,
    Eye,
    EyeOff,
    Save,
    Loader2,
    AlertCircle,
    CheckCircle2,
    Trash2,
    Filter,
    Search,
    ChevronDown,
    ChevronUp,
    MoreHorizontal,
    FileText,
    Check,
    X,
    ChevronLeft,
    ChevronRight,
    ArrowLeftRight
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useOrganizationId } from '@/hooks/useOrganizationId'
import { cn } from '@/lib/utils'
import * as XLSX from 'xlsx'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useRouter } from 'next/navigation'

interface Parameter {
    id: string
    name: string
    unit: string
    min_green: number | null
    max_green: number | null
    min_yellow: number | null
    max_yellow: number | null
    is_visible: boolean
}

interface Player {
    id: string
    name: string
    number?: number
}

interface AnalyticRecord {
    id: string
    player_id: string
    test_date: string
    values: Record<string, number | null> // parameter_id -> value
}

interface AdvancedAnalyticsTableProps {
    players: Player[]
    readOnly?: boolean
    onClose?: () => void
    initialRecordId?: string
    category?: string
}

export default function AdvancedAnalyticsTable({
    players,
    readOnly: initialReadOnly,
    onClose,
    initialRecordId,
    category = 'blood'
}: AdvancedAnalyticsTableProps) {
    const supabase = createClient()
    const { organizationId } = useOrganizationId()
    const { t: strictT } = useI18n()
    const t = strictT as any
    const router = useRouter()

    const [isReadOnly, setIsReadOnly] = useState(initialReadOnly || false)

    const [parameters, setParameters] = useState<Parameter[]>([])
    const [records, setRecords] = useState<AnalyticRecord[]>([])
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)

    const [isParamModalOpen, setIsParamModalOpen] = useState(false)
    const [editingParam, setEditingParam] = useState<Partial<Parameter> | null>(null)

    const [searchTerm, setSearchTerm] = useState('')
    const [statusFilter, setStatusFilter] = useState<'all' | 'alert' | 'normal'>('all')

    useEffect(() => {
        if (organizationId) {
            fetchData()
        }
    }, [organizationId])

    const fetchData = async () => {
        if (!organizationId) {
            console.warn('AdvancedAnalyticsTable: No organizationId found yet.')
            return
        }
        setLoading(true)
        try {
            // 1. Fetch parameters for this category
            const { data: paramsData, error: paramsError } = await supabase
                .from('medical_parameters')
                .select('*')
                .eq('organization_id', organizationId)
                .eq('category', category)
                .order('name')

            if (paramsError) {
                console.error('Error fetching parameters:', JSON.stringify(paramsError, null, 2))
                throw paramsError
            }
            setParameters(paramsData || [])

            // 2. Fetch records and values
            const { data: recordsData, error: recordsError } = await supabase
                .from('medical_analytic_records')
                .select(`
                    id, 
                    player_id, 
                    test_date,
                    medical_parameter_values (
                        parameter_id,
                        value
                    )
                `)
                .eq('organization_id', organizationId)
                .eq('category', category)
                .order('test_date', { ascending: false })
                .order('created_at', { ascending: false })

            if (recordsError) {
                console.error('Error fetching records:', JSON.stringify(recordsError, null, 2))
                throw recordsError
            }

            const transformedRecords = (recordsData || []).map((r: any) => ({
                id: r.id,
                player_id: r.player_id,
                test_date: r.test_date,
                values: (r.medical_parameter_values || []).reduce((acc: any, v: any) => {
                    acc[v.parameter_id] = v.value
                    return acc
                }, {})
            }))

            setRecords(transformedRecords)
        } catch (error: any) {
            console.error('Error fetching analytics data:', error.message || error)
        } finally {
            setLoading(false)
        }
    }

    const handleSaveParameter = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!editingParam?.name || !organizationId) return

        setSaving(true)
        try {
            const payload = {
                ...editingParam,
                organization_id: organizationId,
                category: category
            }

            let error
            if (editingParam.id) {
                const { error: err } = await supabase
                    .from('medical_parameters')
                    .update(payload)
                    .eq('id', editingParam.id)
                error = err
            } else {
                const { error: err } = await supabase
                    .from('medical_parameters')
                    .insert([payload])
                error = err
            }

            if (error) throw error
            setIsParamModalOpen(false)
            setEditingParam(null)
            fetchData()
        } catch (error) {
            console.error('Error saving parameter:', error)
            alert(t('medical.analytics_table.parameter_modal.error_save'))
        } finally {
            setSaving(false)
        }
    }

    const getStatusColor = (value: number | null, param: Parameter) => {
        if (value === null || value === undefined) return 'bg-transparent'

        const { min_green, max_green, min_yellow, max_yellow } = param

        // Green logic
        if (min_green !== null && max_green !== null) {
            if (value >= min_green && value <= max_green) return 'bg-emerald-50 text-emerald-700 border-emerald-100'
        }

        // Yellow logic
        if (min_yellow !== null && max_yellow !== null) {
            if (value >= min_yellow && value <= max_yellow) return 'bg-amber-50 text-amber-700 border-amber-100'
        }

        // If outside green and defined, it's red
        if (min_green !== null || max_green !== null) {
            return 'bg-rose-50 text-rose-700 border-rose-100'
        }

        return 'bg-slate-50 text-slate-700 border-slate-100'
    }

    const moveParameter = async (paramId: string, direction: 'left' | 'right') => {
        const visibleParams = parameters.filter(p => p.is_visible)
        const idx = visibleParams.findIndex(p => p.id === paramId)
        if (idx === -1) return
        if (direction === 'left' && idx === 0) return
        if (direction === 'right' && idx === visibleParams.length - 1) return

        const newParams = [...parameters]
        const targetIdx = direction === 'left' ? idx - 1 : idx + 1

        // Simplemente intercambiamos en el estado local para feedback instantáneo
        // En una implementación real con persistencia persistiríamos un 'display_order'
        const paramA = visibleParams[idx]
        const paramB = visibleParams[targetIdx]

        setParameters(prev => {
            const result = [...prev]
            const fullIdxA = result.findIndex(p => p.id === paramA.id)
            const fullIdxB = result.findIndex(p => p.id === paramB.id)
            const temp = result[fullIdxA]
            result[fullIdxA] = result[fullIdxB]
            result[fullIdxB] = temp
            return result
        })
    }

    const updateCellValue = async (recordId: string, parameterId: string, newValue: string) => {
        const val = newValue === '' ? null : parseFloat(newValue)
        if (isNaN(val as any) && newValue !== '') return

        // Optimistic update
        setRecords(prev => prev.map(r =>
            r.id === recordId
                ? { ...r, values: { ...r.values, [parameterId]: val } }
                : r
        ))

        try {
            const { error } = await supabase
                .from('medical_parameter_values')
                .upsert({
                    record_id: recordId,
                    parameter_id: parameterId,
                    value: val
                }, { onConflict: 'record_id,parameter_id' })

            if (error) throw error
        } catch (error) {
            console.error('Error updating value:', error)
        }
    }

    const addNewRow = async () => {
        if (!organizationId || players.length === 0) return

        const test_date = new Date().toISOString().split('T')[0]

        // Find first player without a record today for this category
        const playersWithRecordsToday = new Set(records.filter(r => r.test_date === test_date).map(r => r.player_id))
        const nextPlayer = players.find(p => !playersWithRecordsToday.has(p.id)) || players[0]

        try {
            const { data, error } = await supabase
                .from('medical_analytic_records')
                .upsert({
                    player_id: nextPlayer.id,
                    organization_id: organizationId,
                    test_date,
                    category: category
                }, { onConflict: 'player_id, test_date, category' })
                .select()
                .single()

            if (error) throw error
            fetchData()
        } catch (error: any) {
            console.error('Error adding row:', JSON.stringify(error, null, 2))
            alert(t('medical.analytics_table.duplicate_error'))
        }
    }

    const handleImportCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file || !organizationId) return

        const reader = new FileReader()
        const isExcel = file.name.toLowerCase().endsWith('.xlsx') || file.name.toLowerCase().endsWith('.xls')
        console.log('Importing file:', file.name, 'isExcel:', isExcel)

        reader.onload = async (event) => {
            let lines: string[][] = []

            if (isExcel) {
                try {
                    const data = new Uint8Array(event.target?.result as ArrayBuffer)
                    const workbook = XLSX.read(data, { type: 'array' })
                    const firstSheet = workbook.Sheets[workbook.SheetNames[0]]
                    // Convertir a matriz de strings (filas x celdas)
                    const jsonData: any[][] = XLSX.utils.sheet_to_json(firstSheet, { header: 1 })
                    lines = jsonData.map(row => row.map(cell => cell?.toString() || ''))
                } catch (err) {
                    return alert(t('medical.analytics_table.import_error'))
                }
            } else {
                const content = event.target?.result as string
                if (!content) return
                const firstLine = content.split('\n')[0]
                const separator = firstLine.includes(';') ? ';' : ','
                lines = content.split(/\r?\n/).filter(l => l.trim()).map(l => l.split(separator).map(c => c.trim()))
            }

            if (lines.length < 2) return alert(t('medical.analytics_table.import_error'))

            setSaving(true)
            try {
                // Header normalizado (primera fila)
                const header = lines[0].map(h => h.trim().replace(/^[\uFEFF\u200B]+/, ''))
                const dataRows = lines.slice(1)

                let importedCount = 0
                let errorCount = 0
                const failedPlayers: string[] = []
                const rowErrors: string[] = []

                const normalize = (str: string) => str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
                const playersMap = new Map(players.map(p => [normalize(p.name), p.id]))
                const paramsMap = new Map(parameters.map(p => [normalize(p.name), p.id]))

                for (let idx = 0; idx < dataRows.length; idx++) {
                    const cells = dataRows[idx]
                    if (!cells || cells.length < 2) continue

                    const playerName = cells[0]
                    let testDate = cells[1]

                    if (!playerName || !testDate) continue

                    // Normalización de fecha Excel vs CSV texto
                    if (testDate.includes('/')) {
                        const parts = testDate.split('/')
                        if (parts.length === 3) {
                            const day = parts[0].padStart(2, '0')
                            const month = parts[1].padStart(2, '0')
                            const year = parts[2].length === 2 ? `20${parts[2]}` : parts[2]
                            testDate = `${year}-${month}-${day}`
                        }
                    } else if (!isNaN(Number(testDate)) && isExcel) {
                        // Fecha serial de Excel
                        const date = new Date(Date.UTC(1899, 11, 30 + Number(testDate)))
                        testDate = date.toISOString().split('T')[0]
                    }

                    const playerId = playersMap.get(normalize(playerName))
                    if (!playerId) {
                        if (!failedPlayers.includes(playerName)) failedPlayers.push(playerName)
                        errorCount++
                        continue
                    }

                    const { data: record, error: recordError } = await supabase
                        .from('medical_analytic_records')
                        .upsert({
                            player_id: playerId,
                            organization_id: organizationId,
                            test_date: testDate,
                            category: category
                        }, { onConflict: 'player_id, test_date, category' })
                        .select()
                        .single()

                    if (recordError) {
                        rowErrors.push(`${playerName} (${testDate}): ${recordError.message}`)
                        errorCount++
                        continue
                    }

                    const valueInserts = []
                    for (let i = 2; i < header.length; i++) {
                        const cellValue = cells[i]
                        if (!cellValue) continue
                        const numericValue = parseFloat(cellValue.toString().replace(',', '.'))
                        if (isNaN(numericValue)) continue

                        const cleanHeaderParam = normalize(header[i].split(' (')[0])
                        const paramId = paramsMap.get(cleanHeaderParam)
                        if (paramId) {
                            valueInserts.push({ record_id: record.id, parameter_id: paramId, value: numericValue })
                        }
                    }

                    if (valueInserts.length > 0) {
                        const { error: valuesError } = await supabase
                            .from('medical_parameter_values')
                            .upsert(valueInserts, { onConflict: 'record_id, parameter_id' })
                        if (valuesError) errorCount++
                        else importedCount++
                    } else {
                        importedCount++
                    }
                }

                if (errorCount > 0) {
                    alert(t('medical.analytics_table.import_partial')
                        .replace('{success}', importedCount.toString())
                        .replace('{error}', errorCount.toString())
                        .replace('{players}', failedPlayers.slice(0, 10).join('\n- ') + (failedPlayers.length > 10 ? '...' : ''))
                    )
                } else {
                    alert(t('medical.analytics_table.import_success').replace('{count}', importedCount.toString()))
                }
                fetchData()
            } catch (error: any) {
                alert(t('medical.analytics_table.critical_error').replace('{message}', error.message || ''))
            } finally {
                setSaving(false)
                e.target.value = ''
            }
        }

        if (isExcel) reader.readAsArrayBuffer(file)
        else reader.readAsText(file)
    }

    const exportToCSV = () => {
        const headers = [t('medical.analytics_table.player_header'), t('medical.analytics_table.date_header'), ...visibleParameters.map(p => `${p.name} (${p.unit})`)]
        const csvRows = records.map(r => {
            const player = players.find(p => p.id === r.player_id)
            return [
                player?.name || t('medical.player_selection.default_name'),
                r.test_date,
                ...visibleParameters.map(p => r.values[p.id] ?? '')
            ].join(',')
        })

        const csvContent = [headers.join(','), ...csvRows].join('\n')
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
        const link = document.createElement('a')
        link.href = URL.createObjectURL(blob)
        link.download = `${category}_${new Date().toISOString().split('T')[0]}.csv`
        link.click()
    }

    const downloadTemplate = () => {
        const headers = [t('medical.analytics_table.player_header'), t('medical.analytics_table.date_header'), ...visibleParameters.map(p => p.name)]
        const csvContent = headers.join(',')
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
        const link = document.createElement('a')
        link.href = URL.createObjectURL(blob)
        link.download = `plantilla_${category}.csv`
        link.click()
    }

    const visibleParameters = useMemo(() => parameters.filter(p => p.is_visible), [parameters])

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center p-20 space-y-4">
                <Loader2 className="w-10 h-10 text-primary animate-spin" />
                <p className="text-sm font-bold text-muted-foreground uppercase tracking-widest">{t('medical.analytics_table.loading')}</p>
            </div>
        )
    }

    return (
        <div className="space-y-6 animate-in fade-in duration-700">
            {/* Header Tools */}
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-white p-6 rounded-[2.5rem] border-2 border-slate-100 shadow-sm transition-all hover:shadow-md">
                <div className="flex items-center gap-4">
                    <div className="relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input
                            type="text"
                            placeholder={t('medical.analytics_table.search_placeholder')}
                            className="h-12 pl-12 pr-6 bg-slate-50 border-none rounded-2xl text-sm font-bold focus:ring-4 focus:ring-primary/10 transition-all w-64"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    {isReadOnly ? (
                        <button
                            onClick={() => setIsReadOnly(false)}
                            className="h-14 px-8 bg-amber-500 hover:bg-amber-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest transition-all hover:scale-105 active:scale-95 shadow-lg shadow-amber-500/20 flex items-center gap-3"
                        >
                            <Settings className="w-4 h-4" /> {t('medical.analytics_table.edit_btn')}
                        </button>
                    ) : (
                        <button
                            onClick={addNewRow}
                            disabled={players.length === 0}
                            className="h-14 px-8 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest transition-all hover:scale-105 active:scale-95 shadow-lg shadow-emerald-500/20 flex items-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <Plus className="w-4 h-4" /> {t('medical.analytics_table.new_row')}
                        </button>
                    )}

                    {!isReadOnly && (
                        <button
                            onClick={() => {
                                setEditingParam({ is_visible: true })
                                setIsParamModalOpen(true)
                            }}
                            className="h-14 w-14 bg-white border-2 border-slate-100 hover:border-primary text-slate-400 hover:text-primary rounded-2xl transition-all hover:rotate-90 flex items-center justify-center shadow-sm"
                        >
                            <Settings className="w-5 h-5" />
                        </button>
                    )}

                    <div className="h-14 w-[2px] bg-slate-100 mx-1" />

                    <button
                        onClick={downloadTemplate}
                        className="h-14 w-14 bg-white border-2 border-slate-100 hover:border-blue-500 text-slate-400 hover:text-blue-500 rounded-2xl transition-all flex items-center justify-center shadow-sm"
                        title={t('medical.analytics_table.download_template')}
                    >
                        <Download className="w-5 h-5" />
                    </button>
                    <label className="h-14 w-14 bg-white border-2 border-slate-100 hover:border-emerald-500 text-slate-400 hover:text-emerald-500 rounded-2xl transition-all flex items-center justify-center shadow-sm cursor-pointer" title={t('medical.analytics_table.import_data')}>
                        <Upload className="w-5 h-5" />
                        <input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleImportCSV} />
                    </label>
                    <button
                        onClick={exportToCSV}
                        className="h-14 w-14 bg-white border-2 border-slate-100 hover:border-purple-500 text-slate-400 hover:text-purple-500 rounded-2xl transition-all flex items-center justify-center shadow-sm"
                        title={t('medical.analytics_table.export_csv')}
                    >
                        <FileText className="w-5 h-5" />
                    </button>

                    <div className="h-14 w-[2px] bg-slate-100 mx-1" />

                    {!isReadOnly && (
                        <button
                            onClick={onClose}
                            className="h-14 px-8 bg-primary hover:bg-primary/90 text-white rounded-2xl font-black text-xs uppercase tracking-widest transition-all hover:scale-105 active:scale-95 shadow-lg shadow-primary/20 flex items-center gap-3"
                        >
                            <Save className="w-4 h-4" /> {t('medical.analytics_table.save_all')}
                        </button>
                    )}
                </div>
            </div>

            {/* Excel Table Area */}
            <div className="bg-white rounded-[2.5rem] border-2 border-slate-100 shadow-xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 border-b border-slate-100">
                                <th className="p-6 text-[10px] font-black uppercase tracking-widest text-slate-400 sticky left-0 bg-slate-50 z-30 w-80 max-w-[320px] border-r border-slate-100 shadow-[2px_0_5px_rgba(0,0,0,0.05)]">{t('medical.analytics_table.player_header')}</th>
                                <th className="p-6 text-[10px] font-black uppercase tracking-widest text-slate-400 sticky left-80 bg-slate-50 z-30 w-44 border-r border-slate-200 shadow-[2px_0_5px_rgba(0,0,0,0.05)]">{t('medical.analytics_table.date_header')}</th>
                                {visibleParameters.map((param, pIdx) => (
                                    <th
                                        key={param.id}
                                        className="p-6 text-[10px] font-black uppercase tracking-widest text-slate-400 min-w-[140px] text-center group relative border-r border-slate-100"
                                    >
                                        {!isReadOnly && (
                                            <div className="absolute top-2 left-0 right-0 flex justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); moveParameter(param.id, 'left'); }}
                                                    className="p-1 hover:bg-white rounded shadow-sm text-primary"
                                                >
                                                    <ChevronLeft className="w-3 h-3" />
                                                </button>
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); moveParameter(param.id, 'right'); }}
                                                    className="p-1 hover:bg-white rounded shadow-sm text-primary"
                                                >
                                                    <ChevronRight className="w-3 h-3" />
                                                </button>
                                            </div>
                                        )}
                                        <div
                                            className="flex flex-col items-center gap-1 cursor-pointer hover:text-primary transition-colors"
                                            onClick={() => {
                                                if (isReadOnly) return
                                                setEditingParam(param)
                                                setIsParamModalOpen(true)
                                            }}
                                        >
                                            <span>{param.name}</span>
                                            <span className="text-[8px] opacity-40 font-bold">{param.unit || '-'}</span>
                                        </div>
                                        {!isReadOnly && <div className="absolute inset-x-0 bottom-0 h-1 bg-primary/0 group-hover:bg-primary/20 transition-all" />}
                                    </th>
                                ))}
                                {!isReadOnly && (
                                    <th
                                        className="p-6 w-16 text-center cursor-pointer hover:bg-slate-100 transition-colors group border-r border-slate-100"
                                        onClick={() => {
                                            setEditingParam({ is_visible: true })
                                            setIsParamModalOpen(true)
                                        }}
                                        title="Añadir nuevo parámetro"
                                    >
                                        <Plus className="w-4 h-4 text-slate-300 group-hover:text-primary mx-auto" />
                                    </th>
                                )}
                                <th className="p-6 w-20"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {records
                                .filter(r => {
                                    const player = players.find(p => p.id === r.player_id)
                                    return player?.name.toLowerCase().includes(searchTerm.toLowerCase())
                                })
                                .map(record => {
                                    const player = players.find(p => p.id === record.player_id)
                                    return (
                                        <tr
                                            key={record.id}
                                            className={cn(
                                                "hover:bg-slate-50/50 transition-colors group",
                                                initialRecordId && record.id !== initialRecordId && "hidden"
                                            )}
                                        >
                                            <td className="p-4 sticky left-0 bg-white group-hover:bg-slate-50 z-20 w-80 max-w-[320px] border-r border-slate-100 shadow-[2px_0_5px_rgba(0,0,0,0.05)]">
                                                <select
                                                    disabled={isReadOnly}
                                                    className="w-full h-10 bg-transparent font-bold text-slate-700 outline-none cursor-pointer disabled:cursor-default"
                                                    value={record.player_id}
                                                    onChange={async (e) => {
                                                        const pId = e.target.value
                                                        const exists = records.some(r => r.player_id === pId && r.test_date === record.test_date && r.id !== record.id)
                                                        if (exists) {
                                                            alert(t('medical.analytics_table.duplicate_error'))
                                                            return
                                                        }

                                                        setRecords(prev => prev.map(r => r.id === record.id ? { ...r, player_id: pId } : r))
                                                        const { error } = await supabase
                                                            .from('medical_analytic_records')
                                                            .update({ player_id: pId })
                                                            .eq('id', record.id)

                                                        if (error) {
                                                            console.error('Error updating player:', error)
                                                            alert(t('medical.analytics_table.update_error'))
                                                            fetchData()
                                                        }
                                                    }}
                                                >
                                                    {players.map(p => (
                                                        <option key={p.id} value={p.id}>{p.name}</option>
                                                    ))}
                                                </select>
                                            </td>
                                            <td className="p-4 sticky left-80 bg-white group-hover:bg-slate-50 z-20 border-r-2 border-slate-100 shadow-[4px_0_8px_-4px_rgba(0,0,0,0.05)]">
                                                <input
                                                    type="date"
                                                    disabled={isReadOnly}
                                                    className="w-full h-10 bg-transparent font-bold text-slate-400 text-sm outline-none disabled:text-slate-500"
                                                    value={record.test_date}
                                                    onChange={async (e) => {
                                                        const date = e.target.value
                                                        const exists = records.some(r => r.player_id === record.player_id && r.test_date === date && r.id !== record.id)
                                                        if (exists) {
                                                            alert(t('medical.analytics_table.duplicate_date_error'))
                                                            return
                                                        }

                                                        setRecords(prev => prev.map(r => r.id === record.id ? { ...r, test_date: date } : r))
                                                        const { error } = await supabase
                                                            .from('medical_analytic_records')
                                                            .update({ test_date: date })
                                                            .eq('id', record.id)

                                                        if (error) {
                                                            console.error('Error updating date:', error)
                                                            alert(t('medical.analytics_table.update_error'))
                                                            fetchData()
                                                        }
                                                    }}
                                                />
                                            </td>
                                            {visibleParameters.map(param => {
                                                const value = record.values[param.id]
                                                const statusColor = getStatusColor(value, param)
                                                return (
                                                    <td key={param.id} className="p-2">
                                                        <input
                                                            type="text"
                                                            readOnly={isReadOnly}
                                                            className={cn(
                                                                "w-full h-12 text-center font-black rounded-xl border-2 border-transparent transition-all outline-none focus:ring-4 focus:ring-primary/10 disabled:opacity-80",
                                                                statusColor
                                                            )}
                                                            defaultValue={value === null || value === undefined ? '' : value}
                                                            onBlur={(e) => updateCellValue(record.id, param.id, e.target.value)}
                                                            placeholder="-"
                                                        />
                                                    </td>
                                                )
                                            })}
                                            <td className="p-4 text-right">
                                                <button
                                                    onClick={async () => {
                                                        if (confirm(t('medical.analytics_table.delete_confirm'))) {
                                                            await supabase.from('medical_analytic_records').delete().eq('id', record.id)
                                                            fetchData()
                                                        }
                                                    }}
                                                    className="p-2 text-slate-300 hover:text-rose-500 transition-colors opacity-0 group-hover:opacity-100"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </td>
                                        </tr>
                                    )
                                })}
                        </tbody>
                    </table>
                </div>
                {records.length === 0 && (
                    <div className="p-20 text-center space-y-4">
                        <div className="w-20 h-20 bg-slate-50 rounded-[2rem] flex items-center justify-center mx-auto">
                            <Filter className="w-10 h-10 text-slate-200" />
                        </div>
                        <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">{t('medical.analytics_table.no_records')}</p>
                        <button onClick={addNewRow} className="text-primary font-black text-xs uppercase tracking-widest hover:underline">{t('medical.analytics_table.begin_registry')}</button>
                    </div>
                )}
            </div>

            {/* Parameter Modal */}
            {isParamModalOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md animate-in fade-in" onClick={() => setIsParamModalOpen(false)} />
                    <div className="relative w-full max-w-lg bg-white rounded-[3rem] shadow-2xl overflow-hidden animate-in zoom-in slide-in-from-bottom-8">
                        <div className="p-8 bg-gradient-to-br from-slate-800 to-slate-900 text-white">
                            <h3 className="text-2xl font-black uppercase tracking-tight">{t('medical.analytics_table.parameter_modal.title')}</h3>
                            <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] mt-1">{t('medical.analytics_table.parameter_modal.subtitle')}</p>
                        </div>

                        <form onSubmit={handleSaveParameter} className="p-10 space-y-6">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest pl-1">{t('medical.analytics_table.parameter_modal.name')}</label>
                                    <input
                                        className="w-full h-14 bg-slate-50 border-none rounded-2xl px-4 font-bold outline-none ring-primary/20 focus:ring-4 transition-all"
                                        value={editingParam?.name || ''}
                                        onChange={(e) => setEditingParam(prev => ({ ...prev, name: e.target.value }))}
                                        placeholder={t('medical.analytics_table.parameter_modal.name_placeholder')}
                                        required
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest pl-1">{t('medical.analytics_table.parameter_modal.unit')}</label>
                                    <input
                                        className="w-full h-14 bg-slate-50 border-none rounded-2xl px-4 font-bold outline-none ring-primary/20 focus:ring-4 transition-all"
                                        value={editingParam?.unit || ''}
                                        onChange={(e) => setEditingParam(prev => ({ ...prev, unit: e.target.value }))}
                                        placeholder={t('medical.analytics_table.parameter_modal.unit_placeholder')}
                                    />
                                </div>
                            </div>

                            <div className="p-6 bg-emerald-50/50 rounded-3xl border border-emerald-100 space-y-4">
                                <h4 className="flex items-center gap-2 text-[10px] font-black text-emerald-700 uppercase tracking-widest">
                                    <div className="w-2 h-2 rounded-full bg-emerald-500" /> {t('medical.analytics_table.parameter_modal.optimal_range')}
                                </h4>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-[9px] font-bold text-emerald-600/60 uppercase">{t('medical.analytics_table.parameter_modal.min')}</label>
                                        <input
                                            type="number" step="0.001"
                                            className="w-full h-12 bg-white border-2 border-emerald-100 rounded-xl px-4 font-black outline-none"
                                            value={editingParam?.min_green ?? ''}
                                            onChange={(e) => setEditingParam(prev => ({ ...prev, min_green: e.target.value === '' ? null : parseFloat(e.target.value) }))}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-[9px] font-bold text-emerald-600/60 uppercase">{t('medical.analytics_table.parameter_modal.max')}</label>
                                        <input
                                            type="number" step="0.001"
                                            className="w-full h-12 bg-white border-2 border-emerald-100 rounded-xl px-4 font-black outline-none"
                                            value={editingParam?.max_green ?? ''}
                                            onChange={(e) => setEditingParam(prev => ({ ...prev, max_green: e.target.value === '' ? null : parseFloat(e.target.value) }))}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="p-6 bg-amber-50/50 rounded-3xl border border-amber-100 space-y-4">
                                <h4 className="flex items-center gap-2 text-[10px] font-black text-amber-700 uppercase tracking-widest">
                                    <div className="w-2 h-2 rounded-full bg-amber-500" /> {t('medical.analytics_table.parameter_modal.warning_range')}
                                </h4>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-[9px] font-bold text-amber-600/60 uppercase">{t('medical.analytics_table.parameter_modal.min')}</label>
                                        <input
                                            type="number" step="0.001"
                                            className="w-full h-12 bg-white border-2 border-amber-100 rounded-xl px-4 font-black outline-none"
                                            value={editingParam?.min_yellow ?? ''}
                                            onChange={(e) => setEditingParam(prev => ({ ...prev, min_yellow: e.target.value === '' ? null : parseFloat(e.target.value) }))}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-[9px] font-bold text-amber-600/60 uppercase">{t('medical.analytics_table.parameter_modal.max')}</label>
                                        <input
                                            type="number" step="0.001"
                                            className="w-full h-12 bg-white border-2 border-amber-100 rounded-xl px-4 font-black outline-none"
                                            value={editingParam?.max_yellow ?? ''}
                                            onChange={(e) => setEditingParam(prev => ({ ...prev, max_yellow: e.target.value === '' ? null : parseFloat(e.target.value) }))}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 bg-slate-50 p-4 rounded-xl">
                                <input
                                    type="checkbox"
                                    id="is_visible"
                                    className="w-5 h-5 accent-primary"
                                    checked={editingParam?.is_visible ?? true}
                                    onChange={(e) => setEditingParam(prev => ({ ...prev, is_visible: e.target.checked }))}
                                />
                                <label htmlFor="is_visible" className="text-xs font-bold text-slate-500 cursor-pointer">{t('medical.analytics_table.parameter_modal.visibility')}</label>
                            </div>

                            <div className="flex gap-4 pt-4">
                                {editingParam?.id && (
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            if (confirm(t('medical.analytics_table.parameter_modal.delete_confirm'))) {
                                                await supabase.from('medical_parameters').delete().eq('id', editingParam.id)
                                                setIsParamModalOpen(false)
                                                fetchData()
                                            }
                                        }}
                                        className="h-14 w-14 flex items-center justify-center bg-rose-50 text-rose-500 rounded-2xl hover:bg-rose-100 transition-all"
                                    >
                                        <Trash2 className="w-5 h-5" />
                                    </button>
                                )}
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="flex-1 h-14 bg-primary text-white rounded-2xl font-black uppercase tracking-widest shadow-xl shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
                                >
                                    {saving ? t('medical.analytics_table.parameter_modal.saving') : t('medical.analytics_table.parameter_modal.save')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}
