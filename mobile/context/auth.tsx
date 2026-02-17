import { useRouter, useSegments, router } from 'expo-router';
import React, { useEffect, useState, createContext, useContext } from 'react';
import { supabase } from '../lib/supabase';
import { Session, User } from '@supabase/supabase-js';
import { saveData, getData, removeData, STORAGE_KEYS, clearAllAppStorage } from '../utils/storage';

const AuthContext = createContext<{
    user: User | null;
    session: Session | null;
    profile: any | null;
    player: any | null;
    initialized: boolean;
    unreadCount: number;
    refreshUnread: () => Promise<void>;
    signOut: () => Promise<void>;
}>({
    user: null,
    session: null,
    profile: null,
    player: null,
    initialized: false,
    unreadCount: 0,
    refreshUnread: async () => { },
    signOut: async () => { },
});

export function useAuth() {
    return useContext(AuthContext);
}

export function AuthGuard({ children }: { children: React.ReactNode }) {
    const { user, profile, initialized } = useAuth();
    const segments = useSegments();

    useEffect(() => {
        console.log('AuthGuard State:', { initialized, hasUser: !!user, hasProfile: !!profile, role: profile?.role, segments });
        if (!initialized) return;

        const inTabs = segments[0] === '(tabs)';
        const isLogin = segments[0] === 'login';

        if (!user && inTabs) {
            console.log('No user, redirecting to /login');
            router.replace('/login');
        } else if (user && isLogin) {
            console.log('User logged in, redirecting to home');

            // Redirect immediately to home
            router.replace('/(tabs)/home');

            // Check role after redirect (non-blocking)
            if (profile && profile.role !== 'jugador') {
                console.log('Non-player role detected:', profile.role);
                setTimeout(() => {
                    alert('Esta app es exclusiva para jugadores. Usa la versión web para acceder como staff.');
                    supabase.auth.signOut();
                }, 500);
            }
        }
    }, [user, profile, segments, initialized]);

    return <>{children}</>;
}

export function Provider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [session, setSession] = useState<Session | null>(null);
    const [profile, setProfile] = useState<any | null>(null);
    const [player, setPlayer] = useState<any | null>(null);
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

            // 1. Try to load from cache first
            const cachedProfile = await getData(STORAGE_KEYS.USER_PROFILE);
            const cachedPlayer = await getData(STORAGE_KEYS.PLAYER_DATA);

            if (cachedProfile) {
                console.log('Loaded profile from cache');
                setProfile(cachedProfile);
            }
            if (cachedPlayer) {
                console.log('Loaded player from cache');
                setPlayer(cachedPlayer);
            }

            try {
                // Timeout de 10s para el perfil
                const profilePromise = supabase.from('profiles').select('*').eq('id', id).maybeSingle();
                const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject('timeout'), 10000));

                const result = await Promise.race([profilePromise, timeoutPromise]) as any;
                if (result === 'timeout') throw new Error('Timeout fetching profile');

                console.log('Profile fetched:', !!result.data);
                if (result.data) {
                    setProfile(result.data);
                    saveData(STORAGE_KEYS.USER_PROFILE, result.data);

                    // Fetch player if it's a jugador
                    if (result.data.role === 'jugador') {
                        const { data: playerData } = await supabase
                            .from('players')
                            .select('*')
                            .or(`user_id.eq.${id},id.eq.${id}`)
                            .is('deleted_at', null)
                            .maybeSingle();

                        console.log('Player fetched:', !!playerData);
                        setPlayer(playerData);
                        saveData(STORAGE_KEYS.PLAYER_DATA, playerData);
                    } else {
                        setPlayer(null);
                        removeData(STORAGE_KEYS.PLAYER_DATA);
                    }
                }
            } catch (e) {
                console.warn('Error fetching profile (using cache if available):', e);
                // Si falla la red, mantenemos los datos cacheados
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
                setPlayer(null);
                // No limpiamos storage aquí automáticamente para permitir "Remember Me" logic si se quiere, 
                // pero por seguridad limpiaremos en signOut explícito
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
        await clearAllAppStorage();
        await supabase.auth.signOut();
    };

    return (
        <AuthContext.Provider value={{ user, session, profile, player, initialized, unreadCount, refreshUnread, signOut }}>
            {children}
        </AuthContext.Provider>
    );
}
