'use client';

import React, { useState, useRef } from 'react';
import { Camera, Loader2, UploadCloud } from 'lucide-react';
import { uploadImage } from '@/lib/utils/upload';

interface ImageUploaderProps {
    onUploadComplete: (url: string) => void;
    bucket?: string;
    path?: string;
    label?: string;
    currentImage?: string;
    className?: string;
}

export default function ImageUploader({
    onUploadComplete,
    bucket = 'images',
    path = 'general',
    label = 'Subir Imagen',
    currentImage,
    className = ""
}: ImageUploaderProps) {
    const [isUploading, setIsUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsUploading(true);
        try {
            const publicUrl = await uploadImage(file, bucket, path);
            onUploadComplete(publicUrl);
        } catch (error) {
            alert('Error al subir la imagen. Inténtalo de nuevo.');
            console.error(error);
        } finally {
            setIsUploading(false);
        }
    };

    return (
        <div className={`flex flex-col items-center gap-3 ${className}`}>
            <div
                onClick={() => !isUploading && fileInputRef.current?.click()}
                className={`relative group cursor-pointer overflow-hidden rounded-2xl border-2 border-dashed border-gray-200 hover:border-blue-400 transition-all bg-gray-50 flex items-center justify-center
          ${currentImage ? 'w-32 h-32' : 'w-full h-32'}
        `}
            >
                {isUploading ? (
                    <div className="flex flex-col items-center gap-2">
                        <Loader2 className="w-8 h-8 text-primary/50 animate-spin" />
                        <span className="text-[10px] font-bold text-primary/50 uppercase">Comprimiendo...</span>
                    </div>
                ) : (
                    <>
                        {currentImage ? (
                            <img
                                src={currentImage}
                                alt="Preview"
                                className="w-full h-full object-cover group-hover:opacity-50 transition-opacity"
                            />
                        ) : (
                            <div className="flex flex-col items-center gap-2 text-gray-400">
                                <UploadCloud className="w-8 h-8" />
                                <span className="text-xs font-medium">{label}</span>
                            </div>
                        )}

                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <Camera className="w-8 h-8 text-white" />
                        </div>
                    </>
                )}
            </div>

            <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept="image/*"
                className="hidden"
            />

            {currentImage && (
                <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs font-bold text-primary hover:text-primary uppercase tracking-wider"
                >
                    Cambiar foto
                </button>
            )}
        </div>
    );
}
