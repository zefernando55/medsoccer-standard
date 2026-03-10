'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';

// Next.js dynamic import to disable SSR for Konva (uses window/document)
const TacticalBoard = dynamic(() => import('./TacticalBoard'), {
    ssr: false,
    loading: () => (
        <div className="flex-1 flex items-center justify-center bg-slate-900 text-white flex-col gap-4 w-full h-full">
            <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-sm text-slate-400 font-medium">Cargando Pizarra Táctica...</p>
        </div>
    )
});

interface TacticalBoardModalProps {
    isOpen: boolean;
    onClose: () => void;
    initialData?: string;
    onSave: (dataStr: string, imageBase64: string) => void;
}

export default function TacticalBoardModal({ isOpen, onClose, initialData, onSave }: TacticalBoardModalProps) {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center backdrop-blur-sm">
            <div className="w-[95vw] h-[90vh] bg-slate-900 rounded-2xl shadow-2xl overflow-hidden ring-1 ring-white/10 flex flex-col animate-in zoom-in duration-200">
                <TacticalBoard
                    initialData={initialData}
                    onSave={onSave}
                    onClose={onClose}
                />
            </div>
        </div>
    );
}
