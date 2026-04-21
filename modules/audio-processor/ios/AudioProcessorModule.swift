import ExpoModulesCore

public class AudioProcessorModule: Module {
  public func definition() -> ModuleDefinition {
    Name("AudioProcessor")

    // Process audio file for Whisper: resample to 16kHz mono, normalize, denoise.
    // Returns true on success.
    AsyncFunction("processAudio") { (inputPath: String, outputPath: String) -> Bool in
      let result = process_audio_for_whisper(inputPath, outputPath, 16000)
      return result == 0
    }

    // Returns duration in seconds, or -1 on error.
    AsyncFunction("getDuration") { (path: String) -> Double in
      let ms = get_audio_duration_ms(path)
      return ms < 0 ? -1.0 : Double(ms) / 1000.0
    }
  }
}
