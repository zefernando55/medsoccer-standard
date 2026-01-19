import { createClient } from '@/lib/supabase/client';
import { compressImage } from './image-compression';

export async function uploadImage(file: File, bucket: string, path: string) {
    const supabase = createClient();

    try {
        // 1. Compress image
        const compressedFile = await compressImage(file);

        // 2. Clear old file or just use a unique name
        const fileExt = file.name.split('.').pop();
        const fileName = `${Math.random().toString(36).substring(2)}.${fileExt}`;
        const filePath = `${path}/${fileName}`;

        // 3. Upload to Supabase
        const { error: uploadError, data } = await supabase.storage
            .from(bucket)
            .upload(filePath, compressedFile);

        if (uploadError) throw uploadError;

        // 4. Get public URL
        const { data: { publicUrl } } = supabase.storage
            .from(bucket)
            .getPublicUrl(filePath);

        return publicUrl;
    } catch (error) {
        console.error('Upload error:', error);
        throw error;
    }
}
