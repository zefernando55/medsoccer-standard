
import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { useColorScheme } from 'nativewind';
import { getData, saveData, STORAGE_KEYS } from '../utils/storage';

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
    const { setColorScheme } = useColorScheme();
    const [theme, setAppTheme] = useState<Theme>('system');

    // Cargar tema inicial una sola vez
    useEffect(() => {
        const init = async () => {
            const saved = await getData<Theme>(STORAGE_KEYS.APP_THEME);
            if (saved) {
                setAppTheme(saved);
                // Aplicar a NativeWind sin disparar re-renderizado
                if (saved === 'system') setColorScheme('system');
                else setColorScheme(saved as 'light' | 'dark');
            }
        };
        init();
    }, []);

    const setTheme = (newTheme: Theme) => {
        // Actualizamos estado local para que los botones respondan
        setAppTheme(newTheme);
        saveData(STORAGE_KEYS.APP_THEME, newTheme);

        // Aplicamos a NativeWind de forma asíncrona para no bloquear React
        setTimeout(() => {
            if (newTheme === 'system') setColorScheme('system');
            else setColorScheme(newTheme as 'light' | 'dark');
        }, 0);
    };

    const contextValue = useMemo(() => ({
        theme,
        setTheme
    }), [theme]);

    // Devolvemos children DIRECTAMENTE. Al no memoizar 'children' aquí, 
    // pero al no tener dependencias pesadas en componentes superiores,
    // mantenemos la estabilidad de la navegación.
    return (
        <ThemeContext.Provider value={contextValue}>
            {children}
        </ThemeContext.Provider>
    );
}
