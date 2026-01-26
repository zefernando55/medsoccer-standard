import { Metadata } from 'next'
import SecuritySettingsClient from '@/components/SecuritySettingsClient'

export const metadata: Metadata = {
    title: 'Configuración de Seguridad | Medsoccer Pro',
    description: 'Gestiona la seguridad de tu cuenta con 2FA, auditoría de accesos y cumplimiento GDPR'
}

export default function SecuritySettingsPage() {
    return <SecuritySettingsClient />
}
