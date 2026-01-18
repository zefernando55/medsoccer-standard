import { es } from './es'
import { en } from './en'
import { fr } from './fr'
import { ru } from './ru'

export const dictionaries = {
    es,
    en,
    fr,
    ru,
}

export type Locale = keyof typeof dictionaries
export const locales: Locale[] = ['es', 'en', 'fr', 'ru']
