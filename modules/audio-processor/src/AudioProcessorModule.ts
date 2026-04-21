import { NativeModule, requireNativeModule } from 'expo';
import { AudioProcessorModuleEvents } from './AudioProcessor.types';

declare class AudioProcessorModule extends NativeModule<AudioProcessorModuleEvents> {
  processAudio(inputPath: string, outputPath: string): Promise<boolean>;
  getDuration(path: string): Promise<number>;
}

export default requireNativeModule<AudioProcessorModule>('AudioProcessor');
