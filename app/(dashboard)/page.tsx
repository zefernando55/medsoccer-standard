export const dynamic = 'force-dynamic'

export default function DashboardPage() {
    return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] p-8 text-center">
            <h1 className="text-2xl font-bold mb-4">Medsoccer Pro - Modo de Recuperación</h1>
            <p className="text-muted-foreground max-w-md">
                Estamos optimizando la base de datos para habilitar el nuevo sistema de equipos. 
                La aplicación volverá a estar disponible en unos minutos.
            </p>
            <div className="mt-8 animate-pulse text-primary font-medium">
                Sincronizando datos...
            </div>
        </div>
    )
}

