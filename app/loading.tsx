export default function Loading() {
    return (
        <div className="min-h-screen flex items-center justify-center bg-surface">
            <div className="text-center">
                <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent mb-4"></div>
                <p className="text-text-secondary">Cargando...</p>
            </div>
        </div>
    )
}
