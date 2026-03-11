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
        fileType: file.type // IMPORTANTE: Mantiene el formato original (ej. image/png)
    };

    try {
        const compressedFile = await imageCompression(file, options);
        return compressedFile;
    } catch (error) {
        console.warn('Error compressing image, using original:', error);
        return file; // Retornar original si falla la compresión
    }
}
