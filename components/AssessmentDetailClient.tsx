'use client'

import { ClipboardCheck, Calendar, User, Edit2, ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'

import { usePermissions } from '@/hooks/usePermissions'

export default function AssessmentDetailClient({ assessment }: { assessment: any }) {
    const router = useRouter()
    const { players: player } = assessment
    const { can } = usePermissions()
    const canUpdate = can('assessments', 'update')

    return (
        <div className="space-y-8 animate-fade-in pb-20 max-w-7xl mx-auto px-4 md:px-0">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => router.back()}
                        className="p-2 hover:bg-gray-100 rounded-full transition-all"
                    >
                        <ArrowLeft className="w-6 h-6 text-gray-400" />
                    </button>
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
                            Detalle de Valoración
                        </h1>
                        <p className="text-gray-500 font-medium tracking-wide">
                            Registrada el {new Date(assessment.assessment_date).toLocaleDateString('es-ES', { day: '2-digit', month: 'long', year: 'numeric' })}
                        </p>
                    </div>
                </div>
                {canUpdate && (
                    <Link
                        href={`/assessments/${assessment.id}/edit`}
                        className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3.5 rounded-2xl transition-all shadow-lg hover:shadow-xl hover:scale-105 font-bold flex items-center justify-center gap-2"
                    >
                        <Edit2 className="w-5 h-5" /> Editar Valoración
                    </Link>
                )}
            </div>

            {/* Player Card Summary */}
            <div className="bg-card p-6 rounded-[2.5rem] border border-border shadow-xl flex items-center gap-6">
                <div className="w-20 h-20 rounded-full overflow-hidden bg-muted border-2 border-primary/20 relative">
                    {player?.photo_url ? (
                        <Image src={player.photo_url} alt={player.name} fill className="object-cover" />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center text-primary/30">
                            <User className="w-10 h-10" />
                        </div>
                    )}
                </div>
                <div>
                    <div className="flex items-center gap-3">
                        <span className="text-primary font-black text-xl tracking-tighter">#{player?.number || '-'}</span>
                        <h2 className="text-2xl font-black text-foreground uppercase tracking-tight">{player?.name}</h2>
                    </div>
                    <div className="flex items-center gap-4 mt-1">
                        <span className="flex items-center gap-1.5 text-sm text-muted-foreground font-bold bg-muted px-3 py-1 rounded-full">
                            <Calendar className="w-4 h-4" />
                            {new Date(assessment.assessment_date).toDateString()}
                        </span>
                    </div>
                </div>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">

                {/* 1. PRUEBAS DE CAMPO */}
                <DetailCard title="PRUEBAS DE CAMPO" color="bg-yellow-400">
                    <MetricRow label="10m" value={assessment.field_10m} unit="s" />
                    <MetricRow label="30m" value={assessment.field_30m} unit="s" />
                    <MetricRow label="30:15 IFT (v. final)" value={assessment.field_30_15_ift_speed} unit="km/h" highlight />
                    <MetricRow label="30:15 IFT (VO2 max)" value={assessment.field_30_15_ift_vo2max} unit="ml/kg/min" highlight />
                </DetailCard>

                {/* 2. CMJump */}
                <DetailCard title="CMJump" color="bg-green-500">
                    <MetricRow label="Altura" value={assessment.cmj_height} unit="cm" />
                    <MetricRow label="Contraction time" value={assessment.cmj_contraction_time} unit="ms" />
                    <MetricRow label="RSI-mod" value={assessment.cmj_rsi_mod} />
                    <MetricRow label="FT:CT" value={assessment.cmj_ft_ct} />
                    <MetricRow label="Peak power" value={assessment.cmj_peak_power} unit="W" />
                </DetailCard>

                {/* 3. FUERZA GENERAL */}
                <DetailCard title="FUERZA GENERAL" color="bg-green-500">
                    <MetricRow label="RM SQ" value={assessment.fgen_rm_sq} />
                    <MetricRow label="RM BP" value={assessment.fgen_rm_bp} />
                    <MetricRow label="RM PD" value={assessment.fgen_rm_pd} />
                    <BilateralMetric label="Hip Extensors" left={assessment.fgen_hip_extensors_l} right={assessment.fgen_hip_extensors_r} />
                    <BilateralMetric label="Knee extensors" left={assessment.fgen_knee_extensors_l} right={assessment.fgen_knee_extensors_r} />
                </DetailCard>

                {/* 4. ASPECTOS POSTURALES */}
                <DetailCard title="ASPECTOS POSTURALES" color="bg-yellow-400">
                    <StatusMetric label="Anterior glide" value={assessment.post_anterior_glide} />
                    <StatusMetric label="Anteversión pélvica" value={assessment.post_anteversion_pelvica} />
                    <StatusMetric label="Retroversión pélvica" value={assessment.post_retroversion_pelvica} />
                    <StatusMetric label="Hiperextensión rodillas" value={assessment.post_hiperextension_rodillas} />
                </DetailCard>

                {/* 5. ASPECTOS CINEMÁTICOS */}
                <DetailCard title="ASPECTOS CINEMÁTICOS" color="bg-orange-400">
                    <BilateralStatusMetric label="Lateral Swift SDT" left={assessment.cin_lat_swift_sdt_l} right={assessment.cin_lat_swift_sdt_r} />
                    <BilateralStatusMetric label="Drop pélvico SDT" left={assessment.cin_drop_pelvico_sdt_l} right={assessment.cin_drop_pelvico_sdt_r} />
                    <BilateralStatusMetric label="Valgo rodilla SDT" left={assessment.cin_valgo_rodilla_sdt_l} right={assessment.cin_valgo_rodilla_sdt_r} />
                    <MetricRow label="Trunk inclination SQ" value={assessment.cin_trunk_inclination_sq} />
                    <StatusMetric label="Toe touch" value={assessment.cin_toe_touch} type="ok" />
                </DetailCard>

                {/* 6. CINEMÁTICA DEL SPRINT */}
                <DetailCard title="CINEMÁTICA DEL SPRINT" color="bg-yellow-400">
                    <BilateralMetric label="Butt Kicking" left={assessment.sprint_butt_kicking_l} right={assessment.sprint_butt_kicking_r} />
                    <BilateralMetric label="Cadera recobro" left={assessment.sprint_cadera_recobro_l} right={assessment.sprint_cadera_recobro_r} />
                    <BilateralMetric label="α tandem" left={assessment.sprint_alpha_tandem_l} right={assessment.sprint_alpha_tandem_r} />
                    <BilateralStatusMetric label="Talón si/no" left={assessment.sprint_talon_l} right={assessment.sprint_talon_r} />
                </DetailCard>

                {/* 7. MOVILIDAD DE CADERAS */}
                <DetailCard title="MOVILIDAD DE CADERAS" color="bg-red-500">
                    <BilateralMetric label="Flexión" left={assessment.hip_flexion_l} right={assessment.hip_flexion_r} />
                    <BilateralMetric label="RI 90 / RE 90" left={assessment.hip_ri_90_l} right={assessment.hip_re_90_r} subLabels={['RI', 'RE']} />
                    <BilateralMetric label="Total 90" left={assessment.hip_total_90_l} right={assessment.hip_total_90_r} />
                    <BilateralMetric label="KFOT" left={assessment.hip_kfot_l} right={assessment.hip_kfot_r} />
                </DetailCard>

                {/* 8. OTRAS MOVILIDADES */}
                <DetailCard title="OTRAS MOVILIDADES" color="bg-yellow-400">
                    <BilateralMetric label="AKE test" left={assessment.mov_ake_test_l} right={assessment.mov_ake_test_r} />
                    <BilateralMetric label="Lunge test" left={assessment.mov_lunge_test_l} right={assessment.mov_lunge_test_r} />
                    <BilateralMetric label="Ankle SDT" left={assessment.mov_ankle_sdt_l} right={assessment.mov_ankle_sdt_r} />
                </DetailCard>

                {/* 9. FUERZA ESPECÍFICA */}
                <DetailCard title="FUERZA ESPECÍFICA" color="bg-yellow-400">
                    <BilateralMetric label="Quads" left={assessment.fesp_quads_l} right={assessment.fesp_quads_r} unit="N/kg" />
                    <BilateralMetric label="Isquios" left={assessment.fesp_isquios_l} right={assessment.fesp_isquios_r} unit="N/kg" />
                    <BilateralMetric label="Ratio H:Q" left={assessment.fesp_ratio_hq_l} right={assessment.fesp_ratio_hq_r} />
                    <BilateralMetric label="Sóleo" left={assessment.fesp_soleo_l} right={assessment.fesp_soleo_r} unit="N/kg" />
                </DetailCard>

            </div>
        </div>
    )
}

function DetailCard({ title, color, children }: any) {
    return (
        <div className="bg-card rounded-[2.5rem] border border-border shadow-xl overflow-hidden flex flex-col h-full">
            <div className="flex items-center justify-between p-6 border-b border-border bg-muted/40">
                <h3 className="font-black text-foreground tracking-tight uppercase text-sm leading-none">{title}</h3>
                <div className={`w-12 h-6 ${color} rounded-lg border border-black/10 shadow-sm`} />
            </div>
            <div className="p-6 space-y-3 flex-1">
                {children}
            </div>
        </div>
    )
}

function MetricRow({ label, value, unit, highlight = false }: any) {
    if (!value && value !== 0) return null;
    return (
        <div className="flex items-center justify-between p-3 rounded-2xl bg-muted/40 border border-border group hover:border-primary/30 transition-all">
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{label}</span>
            <div className="flex items-baseline gap-1">
                <span className={`text-lg font-black tracking-tight ${highlight ? 'text-primary' : 'text-foreground'}`}>
                    {value}
                </span>
                {unit && <span className="text-[10px] font-bold text-muted-foreground">{unit}</span>}
            </div>
        </div>
    )
}

function BilateralMetric({ label, left, right, unit, subLabels = ['L', 'R'] }: any) {
    if (!left && !right) return null;
    return (
        <div className="p-3 rounded-2xl bg-muted/40 border border-border space-y-2">
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">{label}</span>
            <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col items-center p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                    <span className="text-[9px] font-black text-emerald-600 dark:text-emerald-400 uppercase mb-0.5">{subLabels[0]}</span>
                    <span className="text-sm font-black text-foreground">{left || '-'} <span className="text-[8px] text-muted-foreground">{unit}</span></span>
                </div>
                <div className="flex flex-col items-center p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                    <span className="text-[9px] font-black text-emerald-600 dark:text-emerald-400 uppercase mb-0.5">{subLabels[1]}</span>
                    <span className="text-sm font-black text-foreground">{right || '-'} <span className="text-[8px] text-muted-foreground">{unit}</span></span>
                </div>
            </div>
        </div>
    )
}

function StatusMetric({ label, value, type = 'si_no' }: any) {
    if (!value) return null;
    const isPositive = value === 'SÍ' || value === 'OK';
    const bgColor = isPositive ? 'bg-emerald-500' : 'bg-destructive';

    return (
        <div className="flex items-center justify-between p-3 rounded-2xl bg-muted/40 border border-border">
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{label}</span>
            <span className={`${bgColor} text-white px-3 py-1 rounded-full text-[10px] font-black tracking-widest`}>
                {value}
            </span>
        </div>
    )
}

function BilateralStatusMetric({ label, left, right }: any) {
    if (!left && !right) return null;
    return (
        <div className="p-3 rounded-2xl bg-muted/40 border border-border space-y-2">
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">{label}</span>
            <div className="grid grid-cols-2 gap-3">
                <div className={`p-2 rounded-xl text-center text-[10px] font-black tracking-widest ${left === 'SÍ' || left === 'OK' ? 'bg-emerald-500 text-white' : left ? 'bg-destructive text-white' : 'bg-muted text-muted-foreground'}`}>
                    L: {left || '-'}
                </div>
                <div className={`p-2 rounded-xl text-center text-[10px] font-black tracking-widest ${right === 'SÍ' || right === 'OK' ? 'bg-emerald-500 text-white' : right ? 'bg-destructive text-white' : 'bg-muted text-muted-foreground'}`}>
                    R: {right || '-'}
                </div>
            </div>
        </div>
    )
}
