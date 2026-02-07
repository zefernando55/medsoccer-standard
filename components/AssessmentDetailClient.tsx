'use client'

import { ClipboardCheck, Calendar, User, Edit2, ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'

import { usePermissions } from '@/hooks/usePermissions'
import { useI18n } from '@/lib/i18n/I18nContext'

export default function AssessmentDetailClient({ assessment }: { assessment: any }) {
    const router = useRouter()
    const { players: player } = assessment
    const { can } = usePermissions()
    const { t } = useI18n()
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
                            {t('assessments.detail.page_title')}
                        </h1>
                        <p className="text-gray-500 font-medium tracking-wide">
                            {t('assessments.detail.registered_on')} {new Date(assessment.assessment_date).toLocaleDateString(t('common.locale_date'), { day: '2-digit', month: 'long', year: 'numeric' })}
                        </p>
                    </div>
                </div>
                {canUpdate && (
                    <Link
                        href={`/assessments/${assessment.id}/edit`}
                        className="bg-primary hover:bg-primary text-white px-8 py-3.5 rounded-2xl transition-all shadow-lg hover:shadow-xl hover:scale-105 font-bold flex items-center justify-center gap-2"
                    >
                        <Edit2 className="w-5 h-5" /> {t('assessments.detail.edit_btn')}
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
                <DetailCard title={t('assessments.detail.sections.field_tests')} color="bg-yellow-400">
                    <MetricRow label="10m" value={assessment.field_10m} unit="s" />
                    <MetricRow label="30m" value={assessment.field_30m} unit="s" />
                    <MetricRow label={t('assessments.detail.metrics.ift_30_15_speed')} value={assessment.field_30_15_ift_speed} unit="km/h" highlight />
                    <MetricRow label={t('assessments.detail.metrics.ift_30_15_vo2max')} value={assessment.field_30_15_ift_vo2max} unit="ml/kg/min" highlight />
                </DetailCard>

                {/* 2. CMJump */}
                <DetailCard title={t('assessments.detail.sections.cmjump')} color="bg-green-500">
                    <MetricRow label={t('assessments.detail.metrics.height')} value={assessment.cmj_height} unit="cm" />
                    <MetricRow label={t('assessments.detail.metrics.contraction_time')} value={assessment.cmj_contraction_time} unit="ms" />
                    <MetricRow label={t('assessments.detail.metrics.rsi_mod')} value={assessment.cmj_rsi_mod} />
                    <MetricRow label={t('assessments.detail.metrics.ft_ct')} value={assessment.cmj_ft_ct} />
                    <MetricRow label={t('assessments.detail.metrics.peak_power')} value={assessment.cmj_peak_power} unit="W" />
                </DetailCard>

                {/* 3. FUERZA GENERAL */}
                <DetailCard title={t('assessments.detail.sections.general_strength')} color="bg-green-500">
                    <MetricRow label={t('assessments.detail.metrics.rm_sq')} value={assessment.fgen_rm_sq} />
                    <MetricRow label={t('assessments.detail.metrics.rm_bp')} value={assessment.fgen_rm_bp} />
                    <MetricRow label={t('assessments.detail.metrics.rm_pd')} value={assessment.fgen_rm_pd} />
                    <BilateralMetric label={t('assessments.detail.metrics.hip_extensors')} left={assessment.fgen_hip_extensors_l} right={assessment.fgen_hip_extensors_r} />
                    <BilateralMetric label={t('assessments.detail.metrics.knee_extensors')} left={assessment.fgen_knee_extensors_l} right={assessment.fgen_knee_extensors_r} />
                </DetailCard>

                {/* 4. ASPECTOS POSTURALES */}
                <DetailCard title={t('assessments.detail.sections.postural_aspects')} color="bg-yellow-400">
                    <StatusMetric label={t('assessments.detail.metrics.anterior_glide')} value={assessment.post_anterior_glide} />
                    <StatusMetric label={t('assessments.detail.metrics.pelvic_anteversion')} value={assessment.post_anteversion_pelvica} />
                    <StatusMetric label={t('assessments.detail.metrics.pelvic_retroversion')} value={assessment.post_retroversion_pelvica} />
                    <StatusMetric label={t('assessments.detail.metrics.knee_hyperextension')} value={assessment.post_hiperextension_rodillas} />
                </DetailCard>

                {/* 5. ASPECTOS CINEMÁTICOS */}
                <DetailCard title={t('assessments.detail.sections.kinematic_aspects')} color="bg-orange-400">
                    <BilateralStatusMetric label={t('assessments.detail.metrics.lateral_swift_sdt')} left={assessment.cin_lat_swift_sdt_l} right={assessment.cin_lat_swift_sdt_r} />
                    <BilateralStatusMetric label={t('assessments.detail.metrics.pelvic_drop_sdt')} left={assessment.cin_drop_pelvico_sdt_l} right={assessment.cin_drop_pelvico_sdt_r} />
                    <BilateralStatusMetric label={t('assessments.detail.metrics.knee_valgus_sdt')} left={assessment.cin_valgo_rodilla_sdt_l} right={assessment.cin_valgo_rodilla_sdt_r} />
                    <MetricRow label={t('assessments.detail.metrics.trunk_inclination_sq')} value={assessment.cin_trunk_inclination_sq} />
                    <StatusMetric label={t('assessments.detail.metrics.toe_touch')} value={assessment.cin_toe_touch} type="ok" />
                </DetailCard>

                {/* 6. CINEMÁTICA DEL SPRINT */}
                <DetailCard title={t('assessments.detail.sections.sprint_kinematics')} color="bg-yellow-400">
                    <BilateralMetric label={t('assessments.detail.metrics.butt_kicking')} left={assessment.sprint_butt_kicking_l} right={assessment.sprint_butt_kicking_r} />
                    <BilateralMetric label={t('assessments.detail.metrics.hip_recovery')} left={assessment.sprint_cadera_recobro_l} right={assessment.sprint_cadera_recobro_r} />
                    <BilateralMetric label={t('assessments.detail.metrics.alpha_tandem')} left={assessment.sprint_alpha_tandem_l} right={assessment.sprint_alpha_tandem_r} />
                    <BilateralStatusMetric label={t('assessments.detail.metrics.heel_strike')} left={assessment.sprint_talon_l} right={assessment.sprint_talon_r} />
                </DetailCard>

                {/* 7. MOVILIDAD DE CADERAS */}
                <DetailCard title={t('assessments.detail.sections.hip_mobility')} color="bg-red-500">
                    <BilateralMetric label={t('assessments.detail.metrics.flexion')} left={assessment.hip_flexion_l} right={assessment.hip_flexion_r} />
                    <BilateralMetric label={t('assessments.detail.metrics.ri_re_90')} left={assessment.hip_ri_90_l} right={assessment.hip_re_90_r} subLabels={[t('assessments.detail.labels.ri'), t('assessments.detail.labels.re')]} />
                    <BilateralMetric label={t('assessments.detail.metrics.total_90')} left={assessment.hip_total_90_l} right={assessment.hip_total_90_r} />
                    <BilateralMetric label={t('assessments.detail.metrics.kfot')} left={assessment.hip_kfot_l} right={assessment.hip_kfot_r} />
                </DetailCard>

                {/* 8. OTRAS MOVILIDADES */}
                <DetailCard title={t('assessments.detail.sections.other_mobility')} color="bg-yellow-400">
                    <BilateralMetric label={t('assessments.detail.metrics.ake_test')} left={assessment.mov_ake_test_l} right={assessment.mov_ake_test_r} />
                    <BilateralMetric label={t('assessments.detail.metrics.lunge_test')} left={assessment.mov_lunge_test_l} right={assessment.mov_lunge_test_r} />
                    <BilateralMetric label={t('assessments.detail.metrics.ankle_sdt')} left={assessment.mov_ankle_sdt_l} right={assessment.mov_ankle_sdt_r} />
                </DetailCard>

                {/* 9. FUERZA ESPECÍFICA */}
                <DetailCard title={t('assessments.detail.sections.specific_strength')} color="bg-yellow-400">
                    <BilateralMetric label={t('assessments.detail.metrics.quads')} left={assessment.fesp_quads_l} right={assessment.fesp_quads_r} unit="N/kg" />
                    <BilateralMetric label={t('assessments.detail.metrics.hamstrings')} left={assessment.fesp_isquios_l} right={assessment.fesp_isquios_r} unit="N/kg" />
                    <BilateralMetric label={t('assessments.detail.metrics.ratio_hq')} left={assessment.fesp_ratio_hq_l} right={assessment.fesp_ratio_hq_r} />
                    <BilateralMetric label={t('assessments.detail.metrics.soleus')} left={assessment.fesp_soleo_l} right={assessment.fesp_soleo_r} unit="N/kg" />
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
