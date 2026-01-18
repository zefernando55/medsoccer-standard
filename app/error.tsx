'use client'

import { useEffect } from 'react'

export default function Error({
    error,
    reset,
}: {
    error: Error & { digest?: string }
    reset: () => void
}) {
    useEffect(() => {
        console.error(error)
    }, [error])

    return (
        <div className="flex flex-col items-center justify-center min-h-screen space-y-4 text-center p-8 bg-white text-black">
            <h2 className="text-2xl font-bold">Algo salió mal</h2>
            <p className="max-w-md text-gray-600">
                {error.message || 'Error inesperado en la aplicación.'}
            </p>
            <button
                onClick={() => reset()}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition"
            >
                Intentar de nuevo
            </button>
        </div>
    )
}
