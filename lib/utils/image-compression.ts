import imageCompression from 'browser-image-compression';

export async function compressImage(file: File) {
    // Si no es una imagen, devolver original
    if (!file.type.startsWith('image/')) {
        return file;
    }

const options = {
        maxSizeMB: 0.5, // Aumentamos un poco el límite
        maxWidthOrHeight: 1200,
        useWebWorker: false, // Desactivamos web workers por errores de codificación
        initialQuality: 0.8,
        fileType: 'image/webp' // Forzar WebP para máxima compresión
    };

    try {
        const compressedBlob = await imageCompression(file, options);
        // Convertir el Blob en un File y asegurar extensión .webp
        const newFileName = file.name.split('.')[0] + '.webp';
        return new File([compressedBlob], newFileName, {
            type: 'image/webp',
            lastModified: Date.now(),
        });
    } catch (error) {
        console.warn('Error compressing image, using original:', error);
        return file; // Retornar original si falla la compresión
    }
}
