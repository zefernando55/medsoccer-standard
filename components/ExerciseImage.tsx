'use client'

import React from 'react'
import { Dumbbell } from 'lucide-react'

interface ExerciseImageProps {
    src: string | null
    name: string
    className?: string
    isPrint?: boolean
}

export default function ExerciseImage({ src, name, className = "w-full h-full object-cover", isPrint = false }: ExerciseImageProps) {
    const [hasError, setHasError] = React.useState(false)

    if (!src || hasError) {
        return (
            <div className="flex flex-col items-center justify-center bg-slate-50 w-full h-full p-2">
                <Dumbbell className="w-6 h-6 text-slate-300" />
            </div>
        )
    }

    return (
        <img
            src={src}
            className={className}
            alt={name}
            onError={() => setHasError(true)}
            loading={isPrint ? "eager" : "lazy"}
        />
    )
}
