import { useRouter, useSegments } from 'expo-router';
import React, { useEffect, useState, createContext, useContext } from 'react';
import { supabase } from '../lib/supabase';
import { Session, User } from '@supabase/supabase-js';

const AuthContext = createContext<{
    user: User | null;
    session: Session | null;
    profile: any | null;
    initialized: boolean;
    unreadCount: number;
    refreshUnread: () => Promise<void>;
    signOut: () => Promise<void>;
}>({
    user: null,
    session: null,
    profile: null,
    initialized: false,
    unreadCount: 0,
    refreshUnread: async () => { },
    signOut: async () => { },
});

export function useAuth() {
    return useContext(AuthContext);
}

function AuthGuard({ children }: { children: React.ReactNode }) {
    const { user, profile, initialized } = useAuth();
    const segments = useSegments();
    const router = useRouter();

    useEffect(() => {
        console.log('AuthGuard State:', { initialized, hasUser: !!user, segments });
        if (!initialized) return;

        const inTabs = segments[0] === '(tabs)';
        const isLogin = segments[0] === 'login';

        if (!user && inTabs) {
            console.log('Redirecting to /login');
            router.replace('/login');
        } else if (user && isLogin) {
            console.log('Checking profile for /login redirect:', profile?.role);
            // Check role only if profile is loaded
            if (profile && profile.role !== 'jugador') {
                alert('Esta app es exclusiva para jugadores. Usa la versión web para acceder como staff.');
                supabase.auth.signOut();
                return;
            }
            console.log('Redirecting to home');
            router.replace('/(tabs)/home');
        }
    }, [user, profile, segments, initialized]);

    return <>{children}</>;
}

export function Provider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [session, setSession] = useState<Session | null>(null);
    const [profile, setProfile] = useState<any | null>(null);
    const [initialized, setInitialized] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);

    const refreshUnread = async () => {
        if (!user) return;
        try {
            const { count, error } = await supabase
                .from('notifications')
                .select('*', { count: 'exact', head: true })
                .eq('recipient_id', user.id)
                .is('read_at', null)
                .is('deleted_at', null);

            if (error) throw error;
            setUnreadCount(count || 0);
        } catch (e) {
            console.error('Error refreshing unread count:', e);
        }
    };

    useEffect(() => {
        const fetchProfile = async (id: string) => {
            console.log('Fetching profile for:', id);
            try {
                // Timeout de 10s para el perfil
                const profilePromise = supabase.from('profiles').select('*').eq('id', id).maybeSingle();
                const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject('timeout'), 10000));

                const result = await Promise.race([profilePromise, timeoutPromise]) as any;
                if (result === 'timeout') throw new Error('Timeout fetching profile');

                console.log('Profile fetched:', !!result.data);
                setProfile(result.data);
            } catch (e) {
                console.warn('Error fetching profile:', e);
                setProfile(null);
            }
        };

        const initialize = async () => {
            console.log('Initializing auth session...');
            try {
                const { data: { session }, error } = await supabase.auth.getSession();
                if (error) throw error;

                setSession(session);
                setUser(session?.user ?? null);
                if (session?.user) {
                    await fetchProfile(session.user.id);
                }
            } catch (e) {
                console.error('Initialization error:', e);
            } finally {
                console.log('Initialization complete');
                setInitialized(true);
            }
        };

        initialize();

        const { data: authListener } = supabase.auth.onAuthStateChange(async (_event, session) => {
            setSession(session);
            setUser(session?.user ?? null);
            if (session?.user) {
                await fetchProfile(session.user.id);
            } else {
                setProfile(null);
            }
            setInitialized(true);
        });

        return () => {
            authListener?.subscription?.unsubscribe();
        };
    }, []);

    useEffect(() => {
        if (!user) return;
        refreshUnread();

        const channel = supabase
            .channel('notifications_changes')
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'notifications',
                filter: `recipient_id=eq.${user.id}`
            }, () => {
                refreshUnread();
            })
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [user]);

    const signOut = async () => {
        await supabase.auth.signOut();
    };

    return (
        <AuthContext.Provider value={{ user, session, profile, initialized, unreadCount, refreshUnread, signOut }}>
            <AuthGuard>{children}</AuthGuard>
        </AuthContext.Provider>
    );
}
