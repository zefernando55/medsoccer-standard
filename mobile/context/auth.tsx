import { useRouter, useSegments, router } from 'expo-router';
import React, { useEffect, useState, createContext, useContext } from 'react';
import { supabase } from '../lib/supabase';
import { Session, User } from '@supabase/supabase-js';
import { saveData, getData, removeData, STORAGE_KEYS, clearAllAppStorage } from '../utils/storage';
import { registerForPushNotifications } from '../lib/notifications';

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
            // Un pequeño delay para asegurar que el token de sesión esté propagado en los headers
            // sobre todo justo tras el login.
            await new Promise(resolve => setTimeout(resolve, 500));

            const { count, error, status, statusText } = await supabase
                .from('notifications')
                .select('id', { count: 'exact', head: true }) // Mínimo de columnas
                .eq('recipient_id', user.id)
                .is('read_at', null)
                .is('deleted_at', null);

            if (error) {
                console.warn('Supabase Error Details [refreshUnread]:', {
                    message: error.message,
                    details: error.details,
                    hint: error.hint,
                    code: error.code,
                    status,
                    statusText
                });
                throw error;
            }
            setUnreadCount(count || 0);
        } catch (e: any) {
            console.error('Error refreshing unread count:', e?.message || e);
        }
    };

    useEffect(() => {
        const fetchProfile = async (id: string) => {
            console.log('Fetching profile for:', id);

            // 1. Try to load from cache first
            const cachedProfile = await getData<any>(STORAGE_KEYS.USER_PROFILE);
            const cachedPlayer = await getData<any>(STORAGE_KEYS.PLAYER_DATA);

            // ONLY use cache if it belongs to the current user
            if (cachedProfile && cachedProfile.id === id) {
                console.log('Loaded valid profile from cache');
                setProfile(cachedProfile);
                if (cachedPlayer && (cachedPlayer.user_id === id || cachedPlayer.id === id)) {
                    console.log('Loaded valid player from cache');
                    setPlayer(cachedPlayer);
                }
            } else {
                console.log('Cache missing or belongs to another user. Clearing local state.');
                setProfile(null);
                setPlayer(null);
            }

            try {
                console.log('[Auth] Querying profile for user:', id);
                const { data, error, status, statusText } = await (supabase.from('profiles').select('*').eq('id', id).maybeSingle() as any);
                if (error) {
                    console.warn('[Auth] Supabase Error [fetchProfile]:', { message: error.message, code: error.code, status, statusText });
                    throw error;
                }

                if (data) {
                    console.log('[Auth] Profile fetched:', data.full_name, 'Role:', data.role);
                    setProfile(data);
                    saveData(STORAGE_KEYS.USER_PROFILE, data);

                    if (data.role === 'jugador') {
                        console.log('[Auth] Role is jugador, fetching player details...');
                        const { data: playerData, error: playerError } = await supabase
                            .from('players')
                            .select('*')
                            .or(`user_id.eq.${id},id.eq.${id}`)
                            .is('deleted_at', null)
                            .maybeSingle();

                        if (playerData) {
                            console.log('[Auth] Player record found:', playerData.name, 'Position:', playerData.position, 'Number:', playerData.number);
                            setPlayer(playerData);
                            saveData(STORAGE_KEYS.PLAYER_DATA, playerData);
                        } else {
                            if (playerError) console.warn('[Auth] Player Fetch Error:', playerError);
                            console.log('[Auth] No player record found for user_id:', id);
                            setPlayer(null);
                            removeData(STORAGE_KEYS.PLAYER_DATA);
                        }
                    } else {
                        console.log('[Auth] Role is not jugador, skipping player fetch');
                        setPlayer(null);
                        removeData(STORAGE_KEYS.PLAYER_DATA);
                    }
                } else {
                    console.log('[Auth] No profile record found for id:', id);
                }
            } catch (e: any) {
                console.warn('[Auth] Network or Logic error in fetchProfile:', e?.message || e);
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
                } else {
                    // Si no hay sesión, aseguramos que el storage esté limpio
                    // para evitar datos de sesiones previas (ej: Diego)
                    await clearAllAppStorage();
                }
            } catch (e: any) {
                console.error('Initialization error:', e);
                // Si el refresh token falla (ej: expirado), limpiamos todo
                if (e.message?.includes('Refresh Token') || e.status === 400) {
                    await signOut();
                }
            } finally {
                setInitialized(true);
            }
        };

        initialize();

        const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
            console.log('AuthStateChanged:', event, !!session);
            setSession(session);
            setUser(session?.user ?? null);

            if (event === 'SIGNED_IN' || (event === 'INITIAL_SESSION' && session)) {
                if (session?.user) {
                    await fetchProfile(session.user.id);
                    // Register push token on every sign-in/app start
                    // This ensures the correct device token is always stored
                    registerForPushNotifications(session.user.id)
                        .then(token => console.log('Push token registered on auth:', token ? 'success' : 'skipped'))
                        .catch(err => console.warn('Push registration error:', err));
                }
            } else if (event === 'SIGNED_OUT') {
                setProfile(null);
                setPlayer(null);
                await clearAllAppStorage();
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
        console.log('[Auth] Initiating sign out...');
        try {
            await clearAllAppStorage();
            await supabase.auth.signOut();
            
            // Explicitly clear local state
            setUser(null);
            setSession(null);
            setProfile(null);
            setPlayer(null);
            
            console.log('[Auth] Sign out completed, redirecting to login...');
            // In iOS, the Guard sometimes doesn't catch the change immediately if 
            // the component is unmounting or navigating. Force direct navigation.
            router.replace('/login');
        } catch (e: any) {
            console.error('[Auth] Logout error:', e?.message || e);
            // Fallback clear and redirect
            setUser(null);
            setSession(null);
            setProfile(null);
            setPlayer(null);
            router.replace('/login');
        }
    };

    return (
        <AuthContext.Provider value={{ user, session, profile, player, initialized, unreadCount, refreshUnread, signOut }}>
            {children}
        </AuthContext.Provider>
    );
}
