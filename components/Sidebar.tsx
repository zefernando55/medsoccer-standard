'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
    LayoutDashboard,
    Users,
    Activity,
    Stethoscope,
    Dumbbell,
    Calendar,
    LogOut,
    Settings,
    BookOpen,
    UploadCloud,
    ClipboardCheck,
    TrendingUp,
    Bell,
    Utensils,
    ShieldCheck,
    Lock,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import OrganizationSwitcher from '@/components/OrganizationSwitcher'
import { useTheme } from 'next-themes'
import { useState, useEffect } from 'react'
import { Sun, Moon } from 'lucide-react'
import { usePermissions } from '@/hooks/usePermissions'
import { useCurrentOrganization } from '@/hooks/useCurrentOrganization'
import { usePlan } from '@/hooks/usePlan'
import TeamSelector from '@/components/TeamSelector'
import type { Resource } from '@/lib/permissions'
import type { PlanFeature } from '@/lib/plans'
import { PLAN_DISPLAY_NAMES } from '@/lib/plans'
import Image from 'next/image'
import { useI18n } from '@/lib/i18n/I18nContext'
import { useTeamSelection } from '@/hooks/useTeamSelection'

interface NavItem {
    name: string
    href: string
    icon: any
    resource: Resource
    /** If set, this item requires the given plan feature. Shown with lock if not available. */
    requiredFeature?: PlanFeature
    /** Which plan name to show in the lock tooltip */
    requiredPlan?: string
}

interface SidebarProps {
    onItemClick?: () => void
    /** Active team filter — used to pass down to pages via URL param or context */
    onTeamChange?: (teamId: string | null) => void
}

export default function Sidebar({ onItemClick, onTeamChange }: SidebarProps) {
    const pathname = usePathname()
    const router = useRouter()
    const supabase = createClient()
    const { canRead, isAdmin, isSuperAdmin, loading: permissionsLoading } = usePermissions()
    const { organization, loading: orgLoading } = useCurrentOrganization()
    const { hasFeature, canAccess, plan } = usePlan()
    const { t } = useI18n()
    const { theme, setTheme } = useTheme()
    const [mounted, setMounted] = useState(false)
    const [unreadCount, setUnreadCount] = useState(0)
    const [userEmail, setUserEmail] = useState<string | null>(null)
    const [userRole, setUserRole] = useState<string | null>(null)
    const [lockedTooltip, setLockedTooltip] = useState<string | null>(null)
    const { selectedTeamId, setSelectedTeamId } = useTeamSelection()

    useEffect(() => {
        setMounted(true)
        supabase.auth.getUser().then(async ({ data: { user } }) => {
            if (user?.email) {
                setUserEmail(user.email)
                const { data: profile } = await supabase
                    .from('profiles')
                    .select('role')
                    .eq('id', user.id)
                    .single()
                if (profile?.role) setUserRole(profile.role)
            }
        })
    }, [])

    // Fetch unread notifications count
    useEffect(() => {
        const fetchUnreadCount = async () => {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            const { count, error } = await supabase
                .from('notifications')
                .select('*', { count: 'exact', head: true })
                .eq('recipient_id', user.id)
                .is('read_at', null)
                .is('deleted_at', null)

            if (error) {
                console.warn('[Sidebar] Could not fetch unread count:', error.message)
                return
            }
            setUnreadCount(count || 0)
        }

        fetchUnreadCount()
        const interval = setInterval(fetchUnreadCount, 10000)
        const handleRefresh = () => fetchUnreadCount()
        window.addEventListener('refresh-unread-count', handleRefresh)
        window.addEventListener('focus', handleRefresh)

        const channel = supabase
            .channel('sidebar_notifications')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, fetchUnreadCount)
            .subscribe()

        return () => {
            clearInterval(interval)
            window.removeEventListener('refresh-unread-count', handleRefresh)
            window.removeEventListener('focus', handleRefresh)
            supabase.removeChannel(channel)
        }
    }, [])

    if (!mounted || permissionsLoading || orgLoading) {
        return null
    }

    const handleLogout = async () => {
        await supabase.auth.signOut()
        document.cookie = '2fa_verified=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax'
        sessionStorage.clear()
        router.push('/login')
        router.refresh()
    }

    const handleTeamChange = (teamId: string | null) => {
        setSelectedTeamId(teamId)
        onTeamChange?.(teamId)
    }

    const navigation: NavItem[] = [
        { name: t('nav.dashboard'), href: '/', icon: LayoutDashboard, resource: 'dashboard' },
        { name: t('nav.players'), href: '/players', icon: Users, resource: 'players' },
        { name: t('nav.injuries'), href: '/injuries', icon: Activity, resource: 'injuries' },
        { name: t('nav.treatments'), href: '/treatments', icon: Stethoscope, resource: 'treatments' },
        { name: t('nav.techniques'), href: '/physio-techniques', icon: BookOpen, resource: 'treatments' },
        { name: t('nav.sessions'), href: '/sessions', icon: Dumbbell, resource: 'sessions_readaptation' },
        {
            name: t('nav.nutrition'),
            href: '/nutrition',
            icon: Utensils,
            resource: 'nutrition',
            requiredFeature: 'nutrition',
            requiredPlan: PLAN_DISPLAY_NAMES['profesional'],
        },
        { name: t('nav.load_control'), href: '/load', icon: TrendingUp, resource: 'load' },
        {
            name: t('nav.assessments'),
            href: '/assessments',
            icon: ClipboardCheck,
            resource: 'assessments',
            requiredFeature: 'assessments_manual',
            requiredPlan: PLAN_DISPLAY_NAMES['avanzado']
        },
        { name: t('nav.exercises'), href: '/library', icon: BookOpen, resource: 'exercises' },
        { name: t('nav.calendar'), href: '/calendar', icon: Calendar, resource: 'calendar' },
        {
            name: t('nav.notifications'),
            href: '/notifications',
            icon: Bell,
            resource: 'dashboard',
            requiredFeature: 'notifications',
            requiredPlan: PLAN_DISPLAY_NAMES['avanzado']
        },
        { name: t('nav.settings'), href: '/settings', icon: Settings, resource: 'settings' },
        { name: t('nav.security'), href: '/security', icon: ShieldCheck, resource: 'dashboard' },
    ]

    // Medical Dashboard for doctors, owners, and superadmins
    if (userRole === 'medico' || userRole === 'owner' || userRole === 'superadmin' || isSuperAdmin) {
        navigation.splice(3, 0, {
            name: t('nav.medical_dashboard'),
            href: '/medical',
            icon: Stethoscope,
            resource: 'injuries'
        })
    }

    // Super Admin Link
    if (isSuperAdmin || userEmail === 'zefernando55@gmail.com' || userEmail === 'zefernando55@icloud.com') {
        navigation.push({
            name: t('nav.super_admin'),
            href: '/admin/organizations',
            icon: ShieldCheck,
            resource: 'dashboard'
        })
    }

    return (
        <aside className="fixed left-0 top-0 z-40 h-screen w-64 bg-sidebar border-r border-sidebar-border shadow-soft">
            <div className="flex h-full flex-col">
                {/* Logo Section */}
                <div className="p-6 pb-4">
                    <Link href={selectedTeamId ? `/?teamId=${selectedTeamId}` : "/"} className="flex items-center gap-3 group">
                        <div className="w-10 h-10 relative flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
                            <Image src="/logo.png" alt="MedSoccer Pro" fill className="object-contain" priority />
                        </div>
                        <div className="flex flex-col">
                            <h1 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tighter leading-none">
                                MedSoccer
                            </h1>
                            <span className="text-[10px] font-bold text-primary tracking-[0.2em] uppercase">Pro Platform</span>
                        </div>
                    </Link>

                    {/* Plan badge */}
                    {!isSuperAdmin && (
                        <div className="mt-3 px-2 py-1 rounded-lg bg-primary/10 inline-flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                            <span className="text-[9px] font-black text-primary uppercase tracking-widest">
                                {PLAN_DISPLAY_NAMES[plan]}
                            </span>
                        </div>
                    )}
                </div>

                {/* Team Selector (Avanzado/Profesional only) */}
                <div className="px-4 pb-2">
                    <TeamSelector
                        selectedTeamId={selectedTeamId}
                        onTeamChange={handleTeamChange}
                        className="w-full"
                    />
                </div>

                <div className="border-b border-sidebar-border mx-4 mb-2" />

                {/* Navigation */}
                <nav className="flex-1 space-y-0.5 p-3 overflow-y-auto no-scrollbar">
                    {navigation
                        .filter(item => {
                            // Superadmin bypass
                            if (isSuperAdmin || userEmail === 'zefernando55@gmail.com' || userEmail === 'zefernando55@icloud.com') return true

                            // Security & Settings: Only Admin/Owner
                            if (item.href === '/settings' || item.href === '/security') {
                                return userRole === 'owner' || userRole === 'admin'
                            }

                            // Nutrition: role check (plan check handled via lock icon)
                            if (item.href === '/nutrition') {
                                return userRole === 'nutricionista' || userRole === 'medico' || userRole === 'owner' || userRole === 'admin'
                            }

                            // Techniques: Only Fisio, Medico, Owner/Admin
                            if (item.href === '/physio-techniques') {
                                return userRole === 'fisio' || userRole === 'medico' || userRole === 'owner' || userRole === 'admin' || isSuperAdmin
                            }

                            return canRead(item.resource)
                        })
                        .map((item) => {
                            const isActive = pathname === item.href || (item.href !== '/' && pathname?.startsWith(item.href))
                            const isSettingsActive = item.href === '/settings' && pathname?.startsWith('/settings')
                            const active = isActive || isSettingsActive

                            // Plan feature lock indicator (hasFeature = plan check, no bypass)
                            const isLocked = !!(item.requiredFeature && !hasFeature(item.requiredFeature))
                            // Whether superadmin can still click through
                            const isBlocked = !!(item.requiredFeature && !canAccess(item.requiredFeature))
                            const Icon = item.icon

                            if (isLocked && isBlocked) {
                                return (
                                    <div
                                        key={item.href}
                                        className="relative"
                                        onMouseEnter={() => setLockedTooltip(item.href)}
                                        onMouseLeave={() => setLockedTooltip(null)}
                                    >
                                        <div className="group flex items-center gap-3 px-4 py-2.5 text-sm font-medium rounded-lg cursor-not-allowed opacity-50">
                                            <Icon className="h-5 w-5 text-muted-foreground" />
                                            <span className="flex-1 text-muted-foreground">{item.name}</span>
                                            <Lock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                        </div>
                                        {/* Tooltip */}
                                        {lockedTooltip === item.href && (
                                            <div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 z-50 bg-slate-900 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg whitespace-nowrap shadow-xl">
                                                {t('plans.feature_locked').replace('{plan}', item.requiredPlan ?? '')}
                                                <div className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-slate-900" />
                                            </div>
                                        )}
                                    </div>
                                )
                            }

                            // Superadmin: show lock icon but allow navigation
                            const activeClass = active
                                ? 'bg-primary text-white shadow-md'
                                : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'

                            const href = selectedTeamId ? `${item.href}${item.href.includes('?') ? '&' : '?'}teamId=${selectedTeamId}` : item.href

                            return (
                                <Link
                                    key={item.href}
                                    href={href}
                                    onClick={onItemClick}
                                    className={`group flex items-center gap-3 px-4 py-2.5 text-sm font-medium rounded-lg transition-all relative ${activeClass}`}
                                >
                                    <Icon className={`h-5 w-5 ${active ? 'text-white' : 'text-muted-foreground group-hover:text-foreground'}`} />
                                    {item.name}
                                    {/* Lock indicator for superadmin: visible but can still access */}
                                    {isLocked && !isBlocked && (
                                        <span title={t('plans.feature_locked').replace('{plan}', item.requiredPlan ?? '')}>
                                            <Lock className="h-3 w-3 text-amber-400 shrink-0 ml-auto" />
                                        </span>
                                    )}

                                    {item.href === '/notifications' && unreadCount > 0 && (
                                        <span className="ml-auto flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">
                                            {unreadCount > 99 ? '99+' : unreadCount}
                                        </span>
                                    )}
                                </Link>
                            )
                        })}
                </nav>

                {/* Footer Actions */}
                <div className="border-t border-sidebar-border p-4 space-y-2 bg-sidebar-footer/50">
                    <button
                        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                        className="group flex w-full items-center gap-3 px-4 py-3 text-sm font-medium text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground rounded-lg transition-all"
                    >
                        {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                        {theme === 'dark' ? t('light_mode') : t('dark_mode')}
                    </button>

                    <button
                        onClick={handleLogout}
                        className="group flex w-full items-center gap-3 px-4 py-3 text-sm font-medium text-sidebar-foreground/70 hover:bg-destructive/10 hover:text-destructive rounded-lg transition-all"
                    >
                        <LogOut className="h-5 w-5" />
                        {t('nav.logout')}
                    </button>
                </div>
            </div>
        </aside>
    )
}
