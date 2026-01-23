
import React, { createContext, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'nativewind';
import { getData, saveData, STORAGE_KEYS } from '../utils/storage';
import { useAuth } from './auth';

type Theme = 'light' | 'dark' | 'system';

interface ThemeContextType {
    theme: Theme;
    setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType>({
    theme: 'system',
    setTheme: () => { },
});

export const useTheme = () => useContext(ThemeContext);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
    const { colorScheme, setColorScheme } = useColorScheme();
    const [theme, setAppTheme] = useState<Theme>('system');
    const { profile } = useAuth();

    useEffect(() => {
        loadTheme();
    }, []);

    // Sincronizar con el perfil si cambia externamente o al login, 
    // pero idealmente confiamos en el estado local o el último guardado.
    // Si queremos que el perfil "mande" al login:
    useEffect(() => {
        if (profile?.theme) {
            setTheme(profile.theme as Theme);
        }
    }, [profile?.theme]);


    const loadTheme = async () => {
        const savedTheme = await getData<Theme>(STORAGE_KEYS.APP_THEME);
        if (savedTheme) {
            setAppTheme(savedTheme);
            updateNativeWind(savedTheme);
        }
    };

    const setTheme = (newTheme: Theme) => {
        setAppTheme(newTheme);
        saveData(STORAGE_KEYS.APP_THEME, newTheme);
        updateNativeWind(newTheme);
    };

    const updateNativeWind = (t: Theme) => {
        // NOTE: Dark mode styles are not yet implemented in the app components.
        // We disable this call to prevent the "Unable to manually set color scheme" error
        // since we removed darkMode="class" from config.
        /*
        if (t === 'system') {
            setColorScheme('system');
        } else {
            setColorScheme(t);
        }
        */
        console.log('Main Theme Updated (Visual change requires dark mode styles):', t);
    };

    return (
        <ThemeContext.Provider value={{ theme, setTheme }}>
            {children}
        </ThemeContext.Provider>
    );
}
