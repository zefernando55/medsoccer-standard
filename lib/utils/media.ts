import imageCompression from 'browser-image-compression';

/**
 * Optimizes an image file for web use by compressing it and converting it to WebP.
 * @param file The original image file
 * @param maxSizeMB Maximum size in MB (default 0.5)
 * @param maxWidthOrHeight Maximum width or height in pixels (default 1200)
 * @returns A promise that resolves to the optimized File object
 */
export async function optimizeImage(
    file: File,
    maxSizeMB: number = 0.5,
    maxWidthOrHeight: number = 1200
): Promise<File> {
    // If it's not an image, return original
    if (!file.type.startsWith('image/')) {
        return file;
    }

    const options = {
        maxSizeMB,
        maxWidthOrHeight,
        useWebWorker: true,
        fileType: 'image/webp' // Convert to WebP for best compression
    };

    try {
        const compressedBlob = await imageCompression(file, options);

        // Convert Blob to File
        const fileName = file.name.split('.')[0] + '.webp';
        const optimizedFile = new File([compressedBlob], fileName, {
            type: 'image/webp',
            lastModified: Date.now(),
        });

        console.log(`Optimized image: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)}MB) -> ${optimizedFile.name} (${(optimizedFile.size / 1024 / 1024).toFixed(2)}MB)`);

        return optimizedFile;
    } catch (error) {
        console.error('Error optimizing image:', error);
        return file; // Return original if compression fails
    }
}

/**
 * Generates a Supabase storage transformation URL for a public image.
 * @param publicUrl Original public URL
 * @param width desired width
 * @param height desired height
 * @returns Transformation URL string
 */
export function getThumbnailUrl(publicUrl: string, width: number = 400, height: number = 400): string {
    // Supabase supports image transformation via query params if Pro plan or self-hosted transformation active.
    // If not, we still return the URL but prepare the pattern for the future.
    return `${publicUrl}?width=${width}&height=${height}&resize=contain`;
}
