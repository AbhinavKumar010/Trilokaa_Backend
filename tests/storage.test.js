import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import {
  isPersistentStorageConfigured,
  storeUploadedThumbnail,
  storeUploadedVideo,
} from '../config/storage.js';

test('local development storage returns an uploads URL and keeps the file', async (context) => {
  if (isPersistentStorageConfigured()) {
    context.skip('Object storage is configured for this environment');
    return;
  }

  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'trilokaa-upload-'));
  const filePath = path.join(directory, 'sample.mp4');
  await fs.writeFile(filePath, 'video');

  try {
    const stored = await storeUploadedVideo({
      filename: 'sample.mp4',
      path: filePath,
    });

    assert.equal(stored.videoUrl, '/uploads/sample.mp4');
    assert.equal(await fs.readFile(filePath, 'utf8'), 'video');
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test('local development storage returns an uploads URL for thumbnails', async (context) => {
  if (isPersistentStorageConfigured()) {
    context.skip('Object storage is configured for this environment');
    return;
  }

  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'trilokaa-thumbnail-'));
  const filePath = path.join(directory, 'sample.jpg');
  await fs.writeFile(filePath, 'image');

  try {
    const stored = await storeUploadedThumbnail({
      filename: 'sample.jpg',
      path: filePath,
    });

    assert.equal(stored.thumbnailUrl, '/uploads/sample.jpg');
    assert.equal(await fs.readFile(filePath, 'utf8'), 'image');
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test('production upload fails explicitly when persistent storage is missing', async (context) => {
  if (isPersistentStorageConfigured()) {
    context.skip('Object storage is configured for this environment');
    return;
  }

  const originalNodeEnv = process.env.NODE_ENV;
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'trilokaa-upload-'));
  const filePath = path.join(directory, 'sample.mp4');
  await fs.writeFile(filePath, 'video');
  process.env.NODE_ENV = 'production';

  try {
    await assert.rejects(
      storeUploadedVideo({ filename: 'sample.mp4', path: filePath }),
      (error) => error.status === 503
    );
    await assert.rejects(fs.access(filePath));
  } finally {
    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnv;
    }
    await fs.rm(directory, { recursive: true, force: true });
  }
});
