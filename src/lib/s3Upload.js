import { supabase, isSupabaseConfigured } from './supabaseClient';

export const isS3BridgeEnabled =
  isSupabaseConfigured && import.meta.env.VITE_ENABLE_S3_UPLOADS === 'true';

/**
 * Uploads a File (Product image, Purchase bill photo, or PDF) to AWS S3
 * using a short-lived Presigned PUT URL from the Supabase `cloud-bridge` Edge Function.
 */
export async function uploadFileToS3(file, folder = 'bills') {
  if (!file) return null;
  if (!isS3BridgeEnabled || !supabase) {
    // Local fallback when S3 bridge is not enabled
    return {
      objectKey: `local/${folder}/${file.name}`,
      localPreviewUrl: URL.createObjectURL(file),
      storedInS3: false,
    };
  }

  const { data, error } = await supabase.functions.invoke('cloud-bridge', {
    body: {
      action: 's3-presign',
      method: 'PUT',
      folder,
      filename: file.name,
    },
  });

  if (error || !data?.presignedUrl) {
    throw new Error(error?.message || 'Failed to get AWS S3 presigned upload URL');
  }

  const uploadRes = await fetch(data.presignedUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
    },
    body: file,
  });

  if (!uploadRes.ok) {
    throw new Error(`AWS S3 upload failed (${uploadRes.status})`);
  }

  return {
    objectKey: data.objectKey,
    bucket: data.bucket,
    region: data.region,
    storedInS3: true,
  };
}

/**
 * Requests a temporary Presigned GET URL to view/download a private S3 document.
 */
export async function getS3SignedReadUrl(objectKey) {
  if (!isS3BridgeEnabled || !supabase || !objectKey) return null;
  const { data, error } = await supabase.functions.invoke('cloud-bridge', {
    body: {
      action: 's3-presign',
      method: 'GET',
      objectKey,
    },
  });
  if (error || !data?.presignedUrl) return null;
  return data.presignedUrl;
}
