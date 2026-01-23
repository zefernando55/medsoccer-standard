
import AsyncStorage from '@react-native-async-storage/async-storage';

export const STORAGE_KEYS = {
    USER_PROFILE: 'user_profile',
    PLAYER_DATA: 'player_data',
    TODAY_EVENTS: 'today_events',
    LAST_SYNC_DATE: 'last_sync_date',
    APP_THEME: 'app_theme',
};

/**
 * Guarda datos en AsyncStorage
 * @param key Clave de almacenamiento
 * @param data Datos a guardar (se serializarán a JSON)
 */
export const saveData = async (key: string, data: any): Promise<void> => {
    try {
        const jsonValue = JSON.stringify(data);
        await AsyncStorage.setItem(key, jsonValue);
    } catch (e) {
        console.error(`Error saving data for key ${key}:`, e);
    }
};

/**
 * Recupera datos de AsyncStorage
 * @param key Clave de almacenamiento
 * @returns Datos parseados o null si no existen o hay error
 */
export const getData = async <T>(key: string): Promise<T | null> => {
    try {
        const jsonValue = await AsyncStorage.getItem(key);
        return jsonValue != null ? JSON.parse(jsonValue) : null;
    } catch (e) {
        console.error(`Error reading data for key ${key}:`, e);
        return null;
    }
};

/**
 * Elimina datos de AsyncStorage
 * @param key Clave de almacenamiento
 */
export const removeData = async (key: string): Promise<void> => {
    try {
        await AsyncStorage.removeItem(key);
    } catch (e) {
        console.error(`Error removing data for key ${key}:`, e);
    }
};

/**
 * Limpia todas las claves definidas en STORAGE_KEYS
 * Útil para cerrar sesión
 */
export const clearAllAppStorage = async (): Promise<void> => {
    try {
        const keys = Object.values(STORAGE_KEYS);
        await AsyncStorage.multiRemove(keys);
    } catch (e) {
        console.error('Error clearing app storage:', e);
    }
};
