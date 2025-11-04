import { supabase } from './supabase';
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';

const BUCKET_NAME = 'member-photos';

export interface UploadPhotoResult {
  url: string | null;
  error: string | null;
}

/**
 * Upload a member photo to Supabase Storage
 * @param userId - The user's ID (used for folder organization)
 * @param photoUri - Local URI of the photo (file:// or base64)
 * @returns Public URL of the uploaded photo or error
 */
export async function uploadMemberPhoto(
  userId: string,
  photoUri: string
): Promise<UploadPhotoResult> {
  try {
    console.log('Starting photo upload for user:', userId);
    console.log('Photo URI:', photoUri);

    let fileData: Blob | ArrayBuffer;
    let fileName = `profile-photo-${Date.now()}.jpg`;
    const filePath = `${userId}/${fileName}`;

    if (Platform.OS === 'web') {
      if (photoUri.startsWith('data:')) {
        const base64Data = photoUri.split(',')[1];
        const byteCharacters = atob(base64Data);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        fileData = new Blob([byteArray], { type: 'image/jpeg' });
      } else {
        const response = await fetch(photoUri);
        fileData = await response.blob();
      }
    } else {
      const base64 = await FileSystem.readAsStringAsync(photoUri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      
      const byteCharacters = atob(base64);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      fileData = byteArray.buffer;
    }

    console.log('Uploading to path:', filePath);

    const { data: existingFiles } = await supabase.storage
      .from(BUCKET_NAME)
      .list(userId);

    if (existingFiles && existingFiles.length > 0) {
      console.log('Deleting old photos...');
      const filesToDelete = existingFiles.map(file => `${userId}/${file.name}`);
      await supabase.storage.from(BUCKET_NAME).remove(filesToDelete);
    }

    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(filePath, fileData, {
        contentType: 'image/jpeg',
        upsert: true,
      });

    if (error) {
      console.error('Upload error:', error);
      return { url: null, error: error.message };
    }

    console.log('Upload successful:', data);

    const { data: urlData } = supabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(filePath);

    console.log('Public URL:', urlData.publicUrl);

    return { url: urlData.publicUrl, error: null };
  } catch (error) {
    console.error('Exception during photo upload:', error);
    return {
      url: null,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Delete a member photo from Supabase Storage
 * @param photoUrl - The public URL of the photo to delete
 * @returns Success status
 */
export async function deleteMemberPhoto(photoUrl: string): Promise<{ error: string | null }> {
  try {
    const urlParts = photoUrl.split(`${BUCKET_NAME}/`);
    if (urlParts.length < 2) {
      return { error: 'Invalid photo URL' };
    }

    const filePath = urlParts[1];
    console.log('Deleting photo at path:', filePath);

    const { error } = await supabase.storage.from(BUCKET_NAME).remove([filePath]);

    if (error) {
      console.error('Delete error:', error);
      return { error: error.message };
    }

    console.log('Photo deleted successfully');
    return { error: null };
  } catch (error) {
    console.error('Exception during photo deletion:', error);
    return {
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Get the public URL for a member photo
 * @param userId - The user's ID
 * @param fileName - The file name (optional, defaults to latest)
 * @returns Public URL of the photo
 */
export async function getMemberPhotoUrl(
  userId: string,
  fileName?: string
): Promise<string | null> {
  try {
    if (!fileName) {
      const { data: files } = await supabase.storage.from(BUCKET_NAME).list(userId);

      if (!files || files.length === 0) {
        return null;
      }

      files.sort((a, b) => {
        const aTime = new Date(a.created_at || 0).getTime();
        const bTime = new Date(b.created_at || 0).getTime();
        return bTime - aTime;
      });

      fileName = files[0].name;
    }

    const filePath = `${userId}/${fileName}`;
    const { data } = supabase.storage.from(BUCKET_NAME).getPublicUrl(filePath);

    return data.publicUrl;
  } catch (error) {
    console.error('Error getting photo URL:', error);
    return null;
  }
}
