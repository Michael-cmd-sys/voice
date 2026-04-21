package expo.modules.audioprocessor

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class AudioProcessorModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("AudioProcessor")

        AsyncFunction("processAudio") { inputPath: String, outputPath: String ->
            if (!AudioProcessorJNI.loaded) throw Exception("Native audio processor unavailable")
            val result = AudioProcessorJNI.processAudioForWhisper(inputPath, outputPath, 16000)
            result == 0
        }

        AsyncFunction("getDuration") { path: String ->
            if (!AudioProcessorJNI.loaded) return@AsyncFunction -1.0
            val ms = AudioProcessorJNI.getAudioDurationMs(path)
            if (ms < 0) -1.0 else ms.toDouble() / 1000.0
        }
    }
}
