import * as FileSystem from 'expo-file-system/legacy';
import { ModelId, WHISPER_MODELS } from './models';

export type ProgressCallback = (downloadedBytes: number, totalBytes: number) => void;

const activeDownloads = new Map<ModelId, FileSystem.DownloadResumable>();

export async function checkConnectivity(): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    await fetch('https://huggingface.co', { method: 'HEAD', signal: controller.signal });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchModelSize(id: ModelId): Promise<number> {
  const model = WHISPER_MODELS.find((m) => m.id === id);
  if (!model) return 0;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(model.url, { method: 'HEAD', signal: controller.signal });
    const len = res.headers.get('content-length');
    return len ? parseInt(len, 10) : model.sizeBytes;
  } catch {
    return model.sizeBytes;
  } finally {
    clearTimeout(timer);
  }
}

function getModelDir(): string {
  return (FileSystem.documentDirectory ?? '') + 'models/';
}

export function getModelPath(id: ModelId): string {
  return getModelDir() + id + '.bin';
}

export async function isModelDownloaded(id: ModelId): Promise<boolean> {
  try {
    const info = await FileSystem.getInfoAsync(getModelPath(id));
    return info.exists;
  } catch {
    return false;
  }
}

export async function downloadModel(id: ModelId, onProgress: ProgressCallback): Promise<string> {
  const model = WHISPER_MODELS.find((m) => m.id === id);
  if (!model) throw new Error(`Unknown model: ${id}`);

  await FileSystem.makeDirectoryAsync(getModelDir(), { intermediates: true });

  const dest = getModelPath(id);

  const resumable = FileSystem.createDownloadResumable(
    model.url,
    dest,
    {},
    (progress) => {
      const { totalBytesWritten, totalBytesExpectedToWrite } = progress;
      const total = totalBytesExpectedToWrite > 0 ? totalBytesExpectedToWrite : model.sizeBytes;
      onProgress(totalBytesWritten, total);
    },
  );

  activeDownloads.set(id, resumable);

  try {
    const result = await resumable.downloadAsync();
    activeDownloads.delete(id);
    if (!result?.uri) throw new Error('Download returned no URI');
    return result.uri;
  } catch (e) {
    activeDownloads.delete(id);
    throw e;
  }
}

export async function cancelDownload(id: ModelId): Promise<void> {
  const resumable = activeDownloads.get(id);
  if (resumable) {
    try {
      await resumable.pauseAsync();
    } catch {}
    activeDownloads.delete(id);
  }
  try {
    await FileSystem.deleteAsync(getModelPath(id), { idempotent: true });
  } catch {}
}

export async function deleteModel(id: ModelId): Promise<void> {
  try {
    await FileSystem.deleteAsync(getModelPath(id), { idempotent: true });
  } catch {}
}
