import AudioProcessorNative from './src/AudioProcessorModule';

export async function processAudioForWhisper(
  inputPath: string,
  outputPath: string,
): Promise<boolean> {
  return AudioProcessorNative.processAudio(inputPath, outputPath);
}

export async function getAudioDuration(path: string): Promise<number> {
  return AudioProcessorNative.getDuration(path);
}
