import React from 'react'
import { Skeleton } from "@/components/ui/skeleton"
import { Dumbbell, PieChart as PieChartIcon, BarChart as BarChartIcon } from 'lucide-react'

export default function LibraryLoading() {
    return (
        <div className="p-4 md:p-8 space-y-8 animate-in fade-in duration-500">
            {/* Header Skeleton */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-2">
                    <Skeleton className="h-10 w-48" />
                    <Skeleton className="h-4 w-64" />
                </div>
                <Skeleton className="h-10 w-40 rounded-full" />
            </div>

            {/* Stats Skeletons */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[1, 2, 3].map((i) => (
                    <div key={i} className="bg-card border rounded-2xl p-6 shadow-sm">
                        <div className="flex items-center gap-4 mb-4">
                            <Skeleton className="h-12 w-12 rounded-xl" />
                            <div className="space-y-2">
                                <Skeleton className="h-4 w-24" />
                                <Skeleton className="h-6 w-12" />
                            </div>
                        </div>
                        <Skeleton className="h-32 w-full rounded-xl" />
                    </div>
                ))}
            </div>

            {/* Filters Skeleton */}
            <div className="flex flex-col md:flex-row gap-4">
                <div className="relative flex-1">
                    <Skeleton className="h-11 w-full rounded-xl" />
                </div>
                <Skeleton className="h-11 w-48 rounded-xl" />
                <Skeleton className="h-11 w-48 rounded-xl" />
            </div>

            {/* Grid Skeleton */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                    <div key={i} className="bg-card border rounded-2xl overflow-hidden shadow-sm">
                        <Skeleton className="aspect-video w-full" />
                        <div className="p-4 space-y-3">
                            <Skeleton className="h-6 w-3/4" />
                            <div className="flex gap-2">
                                <Skeleton className="h-5 w-20" />
                                <Skeleton className="h-5 w-20" />
                            </div>
                            <Skeleton className="h-4 w-full" />
                            <Skeleton className="h-10 w-full rounded-xl" />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}
