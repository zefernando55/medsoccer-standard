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
    ShieldCheck
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import OrganizationSwitcher from '@/components/OrganizationSwitcher'
import { useTheme } from 'next-themes'
import { useState, useEffect } from 'react'
import { Sun, Moon } from 'lucide-react'
import { usePermissions } from '@/hooks/usePermissions'
import { useCurrentOrganization } from '@/hooks/useCurrentOrganization'
import type { Resource } from '@/lib/permissions'
import Image from 'next/image'
import { useI18n } from '@/lib/i18n/I18nContext'

interface NavItem {
    name: string
    href: string
    icon: any
    resource: Resource
}


interface SidebarProps {
    onItemClick?: () => void
}

export default function Sidebar({ onItemClick }: SidebarProps) {
    const pathname = usePathname()
    const router = useRouter()
    const supabase = createClient()
    const { canRead, isAdmin, isSuperAdmin, loading: permissionsLoading } = usePermissions()
    const { organization, loading: orgLoading } = useCurrentOrganization()
    const { t } = useI18n()
    const { theme, setTheme } = useTheme()
    const [mounted, setMounted] = useState(false)
    const [unreadCount, setUnreadCount] = useState(0)
    const [userEmail, setUserEmail] = useState<string | null>(null)
    const [userRole, setUserRole] = useState<string | null>(null)

    useEffect(() => {
        setMounted(true)
        supabase.auth.getUser().then(async ({ data: { user } }) => {
            if (user?.email) {
                setUserEmail(user.email)
                // Get user role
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
                console.error('Error fetching unread count:', error)
                return
            }

            console.log(`[Sidebar] Unread count: ${count} for user: ${user.id}`)
            setUnreadCount(count || 0)
        }

        fetchUnreadCount()

        // 1. Polling de seguridad (Cada 10 segundos)
        const interval = setInterval(fetchUnreadCount, 10000)

        // 2. Escuchar evento personalizado (Para cambios en la misma pestaña)
        const handleRefresh = () => fetchUnreadCount()
        window.addEventListener('refresh-unread-count', handleRefresh)

        // 3. Sincronizar al volver a la pestaña
        window.addEventListener('focus', handleRefresh)

        // 4. Subscribe to Realtime
        const channel = supabase
            .channel('sidebar_notifications')
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'notifications'
            }, fetchUnreadCount)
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
        // Clear Supabase session
        await supabase.auth.signOut()

        // Clear our custom 2FA cookie
        document.cookie = '2fa_verified=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax'

        // Clear session storage
        sessionStorage.clear()

        router.push('/login')
        router.refresh()
    }

    const navigation: NavItem[] = [
        { name: t('nav.dashboard'), href: '/', icon: LayoutDashboard, resource: 'dashboard' },
        { name: t('nav.players'), href: '/players', icon: Users, resource: 'players' },
        { name: t('nav.injuries'), href: '/injuries', icon: Activity, resource: 'injuries' },
        { name: t('nav.treatments'), href: '/treatments', icon: Stethoscope, resource: 'treatments' },
        { name: t('nav.techniques'), href: '/physio-techniques', icon: BookOpen, resource: 'treatments' },
        { name: t('nav.sessions'), href: '/sessions', icon: Dumbbell, resource: 'sessions_readaptation' },
        { name: t('nav.nutrition'), href: '/nutrition', icon: Utensils, resource: 'nutrition' },
        { name: t('nav.load_control'), href: '/load', icon: TrendingUp, resource: 'load' },
        { name: t('nav.assessments'), href: '/assessments', icon: ClipboardCheck, resource: 'assessments' },
        { name: t('nav.exercises'), href: '/library', icon: BookOpen, resource: 'exercises' },
        { name: t('nav.calendar'), href: '/calendar', icon: Calendar, resource: 'calendar' },
        { name: t('nav.notifications'), href: '/notifications', icon: Bell, resource: 'dashboard' },
        { name: t('nav.settings'), href: '/settings', icon: Settings, resource: 'settings' },
        { name: t('nav.security'), href: '/security', icon: ShieldCheck, resource: 'dashboard' },
    ]

    // Medical Dashboard for doctors, owners, and superadmins
    if (userRole === 'medico' || userRole === 'owner' || userRole === 'superadmin' || isSuperAdmin) {
        // Insert after injuries (index 3)
        navigation.splice(3, 0, {
            name: t('nav.medical_dashboard'),
            href: '/medical',
            icon: Stethoscope,
            resource: 'injuries'
        })
    }

    // Super Admin Link Injection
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
                {/* Logo Section - Brand Identity */}
                <div className="p-6">
                    <Link href="/" className="flex items-center gap-3 group">
                        <div className="w-10 h-10 relative flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
                            <Image
                                src="/logo.png"
                                alt="MedSoccer Pro"
                                fill
                                className="object-contain"
                                priority
                            />
                        </div>
                        <div className="flex flex-col">
                            <h1 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-tighter leading-none">
                                MedSoccer
                            </h1>
                            <span className="text-[10px] font-bold text-primary tracking-[0.2em] uppercase">Pro Platform</span>
                        </div>
                    </Link>
                </div>

                <div className="border-b border-sidebar-border mx-4 mb-4" />

                {/* Navigation */}
                <nav className="flex-1 space-y-1 p-4 overflow-y-auto no-scrollbar">
                    {navigation
                        .filter(item => {
                            // Superadmin bypass
                            if (isSuperAdmin || userEmail === 'zefernando55@gmail.com' || userEmail === 'zefernando55@icloud.com') return true;

                            // Security & Settings: Only Admin/Owner
                            if (item.href === '/settings' || item.href === '/security') {
                                return userRole === 'owner' || userRole === 'admin';
                            }

                            // Nutrition: Only Nutricionista and Medico (and Admins handled above)
                            if (item.href === '/nutrition') {
                                return userRole === 'nutricionista' || userRole === 'medico' || userRole === 'owner' || userRole === 'admin';
                            }

                            // Techniques: Only Fisio, Medico, Superadmin/Owner
                            if (item.href === '/physio-techniques') {
                                return userRole === 'fisio' || userRole === 'medico' || userRole === 'owner' || userRole === 'admin' || isSuperAdmin;
                            }

                            // General canRead check for other roles
                            return canRead(item.resource);
                        })
                        .map((item) => {
                            const isActive = pathname === item.href || (item.href !== '/' && pathname?.startsWith(item.href))

                            const isSettingsActive = item.href === '/settings' && pathname?.startsWith('/settings')

                            const activeClass = isActive || isSettingsActive
                                ? 'bg-primary text-white shadow-md'
                                : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground group-hover:text-foreground'

                            const Icon = item.icon

                            return (
                                <Link
                                    key={item.href} // Changed to href for uniqueness if names change
                                    href={item.href}
                                    onClick={onItemClick}
                                    className={`
                                        group flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-lg transition-all relative
                                        ${activeClass}
                                    `}
                                >
                                    <Icon className={`h-5 w-5 ${isActive || isSettingsActive ? 'text-white' : 'text-muted-foreground group-hover:text-foreground'}`} />
                                    {item.name}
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
