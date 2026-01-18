'use client'

import React, { useRef, useState, useEffect } from 'react'

interface BodyMapProps {
    selectedPoint?: string | null // format: "x,y" (percentage)
    onPointSelect?: (point: string) => void
    readOnly?: boolean
}

export default function BodyMap({ selectedPoint, onPointSelect, readOnly = false }: BodyMapProps) {
    const containerRef = useRef<HTMLDivElement>(null)
    const [point, setPoint] = useState<{ x: number, y: number } | null>(null)

    // Sync input prop to local state
    useEffect(() => {
        if (selectedPoint) {
            const [x, y] = selectedPoint.split(',').map(Number)
            if (!isNaN(x) && !isNaN(y)) {
                setPoint({ x, y })
            }
        } else {
            setPoint(null)
        }
    }, [selectedPoint])

    const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
        if (readOnly || !onPointSelect || !containerRef.current) return

        const rect = containerRef.current.getBoundingClientRect()
        const x = ((e.clientX - rect.left) / rect.width) * 100
        const y = ((e.clientY - rect.top) / rect.height) * 100

        // Limit to 0-100
        const clampedX = Math.max(0, Math.min(100, x))
        const clampedY = Math.max(0, Math.min(100, y))

        const newPoint = `${clampedX.toFixed(2)},${clampedY.toFixed(2)}`

        onPointSelect(newPoint)
    }

    return (
        <div
            ref={containerRef}
            className={`relative w-full h-full min-h-[400px] select-none ${!readOnly ? 'cursor-crosshair' : ''}`}
            onClick={handleClick}
        >
            {/* Background Image */}
            <img
                src="/images/body_map_full.png"
                alt="Body Map"
                className="w-full h-full object-contain pointer-events-none"
            />

            {/* Red Dot Marker */}
            {point && (
                <div
                    className="absolute w-4 h-4 bg-red-600 rounded-full border-2 border-white shadow-md transform -translate-x-1/2 -translate-y-1/2 animate-bounce-in"
                    style={{ left: `${point.x}%`, top: `${point.y}%` }}
                >
                    <div className="absolute inset-0 bg-red-500 rounded-full animate-ping opacity-20"></div>
                </div>
            )}

            {!point && !readOnly && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <span className="bg-black/50 text-white px-3 py-1 rounded-full text-xs font-bold backdrop-blur-sm">
                        Haz clic para marcar la zona
                    </span>
                </div>
            )}
        </div>
    )
}
