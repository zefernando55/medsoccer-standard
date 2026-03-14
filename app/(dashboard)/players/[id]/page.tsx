export const dynamic = 'force-dynamic'

import { createClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'
import Image from 'next/image'
import { User } from 'lucide-react'
import PlayerDetailClient from '@/components/PlayerDetailClient'
import PlayerHeaderActions from '@/components/PlayerHeaderActions'
import PlayerMetricsCards from '@/components/PlayerMetricsCards'
import PlayerActionButtons from '@/components/PlayerActionButtons'
import PlayerWeeklyCalendar from '@/components/PlayerWeeklyCalendar'

export default async function PlayerPage(props: any) {
    const params = await props.params
    const { id } = params
    const supabase = await createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) redirect('/login')

    // 0. Get user profile and organization
    const { data: profile } = await supabase
        .from('profiles')
        .select('role, current_organization_id')
        .eq('id', user.id)
        .single()

    let organizationId = profile?.current_organization_id

    // Superadmin fallback
    if (!organizationId && (profile?.role === 'superadmin' || user.email === 'zefernando55@gmail.com')) {
        const { data: firstOrg } = await supabase
            .from('organizations')
            .select('id')
            .limit(1)
            .single()
        organizationId = firstOrg?.id
    }

    if (!organizationId) {
        return <div className="p-8 text-center text-muted-foreground">No se ha seleccionado ninguna organización.</div>
    }

    // 1. Fetch Player
    const { data: player } = await supabase
        .from('players')
        .select('*')
        .eq('id', id)
        .eq('organization_id', organizationId)
        .is('deleted_at', null)
        .single()

    if (!player) notFound()

    // Restriction: Player can only see their own profile
    if (profile?.role === 'jugador' && player.user_id !== user.id) {
        redirect('/players')
    }

    // 2. Fetch Injuries
    const { data: injuries } = await supabase
        .from('injuries')
        .select('*')
        .eq('player_id', id)
        .eq('organization_id', organizationId)
        .order('injury_date', { ascending: false })

    // 3. Fetch Treatments (include staff info)
    const { data: treatments } = await supabase
        .from('treatments')
        .select(`
            *,
            profiles(full_name),
            staff(first_name, last_name)
        `)
        .eq('player_id', id)
        .eq('organization_id', organizationId)
        .is('deleted_at', null)
        .order('treatment_date', { ascending: false })

    // 4. Fetch Sessions (include staff info)
    const { data: sessions } = await supabase
        .from('sessions')
        .select(`
            *,
            staff(first_name, last_name)
        `)
        .eq('player_id', id)
        .eq('organization_id', organizationId)
        .is('deleted_at', null)
        .order('session_date', { ascending: false })

    // 5. Fetch Wellness & RPE Logs for Load Metrics
    const { data: wellnessLogs } = await supabase
        .from('wellness_logs')
        .select('*')
        .eq('player_id', id)
        .eq('organization_id', organizationId)
        .order('log_date', { ascending: false })
        .limit(90)

    const { data: rpeLogs } = await supabase
        .from('rpe_logs')
        .select(`
            *,
            calendar_events (
                duration,
                event_time,
                event_date,
                title
            )
        `)
        .eq('player_id', id)
        .eq('organization_id', organizationId)
        .order('created_at', { ascending: false })
        .limit(90)

    // 6. Fetch External Load (GPS)
    const { data: externalLoad } = await supabase
        .from('external_load')
        .select('*')
        .eq('player_id', id)
        .eq('organization_id', organizationId)
        .order('date', { ascending: false })
        .limit(30)

    // 7. Fetch VALD Tests (ForceFrame, DynaMo)
    const { data: valdTests } = await supabase
        .from('vald_tests')
        .select('*')
        .eq('player_id', id)
        .eq('organization_id', organizationId)
        .order('test_date', { ascending: false })
        .limit(50)

    // 8. Fetch Medical Consultations
    let consultations: any[] = []
    const isDoctor = profile?.role === 'medico'
    const isStaffAdmin = profile?.role === 'admin' || profile?.role === 'owner' || profile?.role === 'superadmin'
    const isOwnProfile = profile?.role === 'jugador' && player.user_id === user.id

    if (isDoctor || isStaffAdmin || isOwnProfile) {
        const { data } = await supabase
            .from('medical_consultations')
            .select('*')
            .eq('player_id', id)
            .eq('organization_id', organizationId)
            .order('consultation_date', { ascending: false })
        consultations = data || []
    }

    // 9. Fetch Blood Analytics
    const { data: analytics } = await supabase
        .from('blood_analytics')
        .select('*')
        .eq('player_id', id)
        .eq('organization_id', organizationId)
        .order('test_date', { ascending: false })

    // 10. Fetch CPK Controls
    const { data: cpkData } = await supabase
        .from('cpk_controls')
        .select('*')
        .eq('player_id', id)
        .eq('organization_id', organizationId)
        .order('test_date', { ascending: false })

    // 10b. Fetch Calendar Events
    const { data: calendarEvents } = await supabase
        .from('calendar_events')
        .select('*')
        .eq('player_id', id)
        .eq('organization_id', organizationId)
        .is('deleted_at', null)
        .order('event_date', { ascending: false })

    // 11. Fetch Nutrition Data
    const { data: supplements } = await supabase
        .from('nutrition_supplements')
        .select('*')
        .eq('player_id', id)
        .eq('organization_id', organizationId)
        .order('time_of_day')

    // Fetch latest active menu
    const { data: latestMenu } = await supabase
        .from('weekly_menus')
        .select('*')
        .eq('status', 'sent')
        .eq('organization_id', organizationId)
        .order('week_start_date', { ascending: false })
        .limit(1)
        .maybeSingle()

    let menuData = null
    if (latestMenu) {
        const { data: selections } = await supabase
            .from('player_menu_selections')
            .select('*')
            .eq('weekly_menu_id', latestMenu.id)
            .eq('player_id', id)

        const { data: options } = await supabase
            .from('daily_menu_options')
            .select('*')
            .eq('weekly_menu_id', latestMenu.id)

        menuData = {
            menu: latestMenu,
            selections: selections || [],
            options: options || []
        }
    }

    // --- Metrics Calculation ---
    const latestLog = wellnessLogs?.[0]
    const wellnessScore = latestLog
        ? ((latestLog.sleep_quality + (6 - latestLog.stress_level) + (6 - latestLog.fatigue_level) + (6 - latestLog.pain_level) + (latestLog.mood_level || 3)) / 5)
        : 0

    const now = new Date()
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
    const { count: sessionCount, data: monthlySessionsData } = await supabase
        .from('sessions')
        .select('*', { count: 'exact' })
        .eq('player_id', id)
        .eq('organization_id', organizationId)
        .gte('session_date', firstDay)

    const totalGymVolume = monthlySessionsData?.reduce((sum, s) => sum + (Number(s.gym_volume) || 0), 0) || 0

    const mockRatio = 0.8 + (player.id.charCodeAt(0) % 50) / 100

    return (
        <div className="space-y-6 animate-fade-in pb-12">
            <div className="bg-card rounded-2xl p-6 shadow-soft flex flex-col md:flex-row gap-6 md:gap-8 items-start relative box-border border border-border">
                <div className="absolute top-4 right-4">
                    <PlayerHeaderActions playerId={player.id} userId={player.user_id} userRole={profile?.role} />
                </div>

                <div className="w-28 h-28 md:w-32 md:h-32 rounded-full overflow-hidden bg-muted border-4 border-card shadow-md flex-shrink-0 flex items-center justify-center">
                    {player.photo_url ? (
                        <Image src={player.photo_url} alt={player.name} width={128} height={128} className="object-cover w-full h-full" />
                    ) : (
                        <User className="w-12 h-12 text-muted-foreground" />
                    )}
                </div>

                <div className="flex-1 space-y-4 pt-1">
                    <div>
                        <h1 className="text-3xl font-bold text-foreground pr-20">{player.name}</h1>
                        <div className="flex items-center gap-2 mt-1 text-muted-foreground">
                            <span className="font-semibold text-primary">#{player.number || '-'}</span>
                            <span>•</span>
                            <span className="capitalize">{player.position}</span>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-3">
                        <div className={`px-4 py-1.5 rounded-full text-sm font-semibold flex items-center gap-2
                             ${['disponible', 'return_to_play', 'return_to_performance', 'alta_competitiva'].includes(player.status) ? 'bg-success/10 text-success' :
                                ['lesionado', 'rehabilitacion'].includes(player.status) ? 'bg-danger/10 text-danger' : 'bg-warning/10 text-warning'}
                        `}>
                            <div className={`w-2 h-2 rounded-full 
                                ${['disponible', 'return_to_play', 'return_to_performance', 'alta_competitiva'].includes(player.status) ? 'bg-success' :
                                    ['lesionado', 'rehabilitacion'].includes(player.status) ? 'bg-danger' : 'bg-warning'}
                            `} />
                            {player.status.replace(/_/g, ' ').toUpperCase()}
                        </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2">
                        <div className="p-3 bg-muted/50 rounded-xl">
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold">Altura</p>
                            <p className="font-semibold text-sm text-foreground">{player.height ? `${player.height} cm` : '-'}</p>
                        </div>
                        <div className="p-3 bg-muted/50 rounded-xl">
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold">Peso</p>
                            <p className="font-semibold text-sm text-foreground">{player.weight ? `${player.weight} kg` : '-'}</p>
                        </div>
                        <div className="p-3 bg-muted/50 rounded-xl">
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold">Edad</p>
                            <p className="font-semibold text-sm text-foreground">{player.date_of_birth ? `${new Date().getFullYear() - new Date(player.date_of_birth).getFullYear()} años` : '-'}</p>
                        </div>
                        <div className="p-3 bg-muted/50 rounded-xl">
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold">Última baja</p>
                            <p className="font-semibold text-sm">
                                {injuries && injuries.length > 0 ? new Date(injuries[0].injury_date).toLocaleDateString() : '-'}
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            <PlayerMetricsCards
                wellness={wellnessScore}
                acuteChronicRatio={mockRatio}
                monthlySessions={sessionCount || 0}
                gymVolume={totalGymVolume}
            />

            <PlayerActionButtons playerId={player.id} />

            <PlayerWeeklyCalendar
                playerId={player.id}
                sessions={sessions || []}
                treatments={treatments || []}
                calendarEvents={calendarEvents || []}
                rpeLogs={rpeLogs || []}
                userRole={profile?.role}
            />

            <PlayerDetailClient
                injuries={injuries || []}
                treatments={treatments || []}
                sessions={sessions || []}
                wellnessLogs={wellnessLogs || []}
                rpeLogs={rpeLogs || []}
                externalLoad={externalLoad || []}
                valdTests={valdTests || []}
                consultations={consultations}
                analytics={analytics || []}
                cpkData={cpkData || []}
                supplements={supplements || []}
                menuData={menuData}
                userRole={profile?.role || 'jugador'}
                currentUserId={user.id}
                playerUserId={player.user_id}
                player={player}
            />
        </div>
    )
}
