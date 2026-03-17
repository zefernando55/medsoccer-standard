import DashboardClientLayout from '@/components/DashboardClientLayout'

export default async function DashboardLayout({
    children,
}: {
    children: React.ReactNode
}) {
    // 🛑 MODO SUPER EMERGENCIA: Desactivamos TODO contacto con Supabase
    // Esto permitirá que la estructura de la app cargue sin esperar a la DB bloqueada.
    
    /*
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    // ... rest of logic
    */

    return (
        <DashboardClientLayout>
            {children}
        </DashboardClientLayout>
    )
}
