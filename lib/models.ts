export type ModelId = 'tiny' | 'base' | 'small' | 'medium' | 'large-v3';

export interface WhisperModel {
  id: ModelId;
  displayName: string;
  sizeBytes: number;
  sizeLabel: string;
  url: string;
  description: string;
  recommended?: boolean;
}

export const WHISPER_MODELS: WhisperModel[] = [
  {
    id: 'tiny',
    displayName: 'Whisper Tiny',
    sizeBytes: 75_571_091,
    sizeLabel: '75 MB',
    url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.bin',
    description: 'Fastest. Good for short voice memos in quiet environments.',
  },
  {
    id: 'base',
    displayName: 'Whisper Base',
    sizeBytes: 147_964_211,
    sizeLabel: '148 MB',
    url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.bin',
    description: 'Fast with noticeably better accuracy. Ideal starting point.',
    recommended: true,
  },
  {
    id: 'small',
    displayName: 'Whisper Small',
    sizeBytes: 487_601_027,
    sizeLabel: '488 MB',
    url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin',
    description: 'Strong accuracy. Handles accents and background noise well.',
  },
  {
    id: 'medium',
    displayName: 'Whisper Medium',
    sizeBytes: 1_533_763_059,
    sizeLabel: '1.5 GB',
    url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-medium.bin',
    description: 'Near-human accuracy. Requires ~3 GB RAM during inference.',
  },
  {
    id: 'large-v3',
    displayName: 'Whisper Large v3',
    sizeBytes: 3_094_623_691,
    sizeLabel: '3.1 GB',
    url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3.bin',
    description: 'Best accuracy. Requires a recent device with ample storage.',
  },
];

export function getModel(id: ModelId): WhisperModel {
  return WHISPER_MODELS.find((m) => m.id === id)!;
}
