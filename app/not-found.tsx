import Link from 'next/link'

export default function NotFound() {
    return (
        <div className="min-h-screen flex items-center justify-center bg-surface">
            <div className="text-center">
                <h1 className="text-6xl font-bold text-gradient mb-4">404</h1>
                <p className="text-xl text-text-secondary mb-8">Página no encontrada</p>
                <Link href="/" className="btn btn-primary">
                    Volver al Dashboard
                </Link>
            </div>
        </div>
    )
}
