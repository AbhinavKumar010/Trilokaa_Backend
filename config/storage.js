import { promises as fs, createReadStream } from 'node:fs';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';

let s3Client;

const getStorageConfig = () => ({
  bucket: process.env.S3_BUCKET,
  publicUrl: process.env.S3_PUBLIC_URL?.replace(/\/+$/, ''),
  endpoint: process.env.S3_ENDPOINT,
  region: process.env.S3_REGION || 'us-east-1',
});

export const isPersistentStorageConfigured = () => {
  const { bucket, publicUrl } = getStorageConfig();
  return Boolean(bucket && publicUrl);
};

const storeUploadedMedia = async (file, folder, urlField) => {
  const { bucket, publicUrl, endpoint, region } = getStorageConfig();
  if (!bucket || !publicUrl) {
    if (process.env.NODE_ENV === 'production') {
      await fs.rm(file.path, { force: true });
      const error = new Error('Persistent media storage is not configured');
      error.status = 503;
      throw error;
    }

    return { [urlField]: `/uploads/${file.filename}` };
  }

  const key = `${folder}/${file.filename}`;
  try {
    if (!s3Client) {
      s3Client = new S3Client({
        region,
        ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
      });
    }

    await s3Client.send(new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: createReadStream(file.path),
      ContentLength: file.size,
      ContentType: file.mimetype,
    }));
  } finally {
    await fs.rm(file.path, { force: true });
  }

  const encodedKey = key.split('/').map(encodeURIComponent).join('/');
  return { [urlField]: `${publicUrl}/${encodedKey}` };
};

export const storeUploadedVideo = (file) =>
  storeUploadedMedia(file, 'videos', 'videoUrl');

export const storeUploadedThumbnail = (file) =>
  storeUploadedMedia(file, 'thumbnails', 'thumbnailUrl');
