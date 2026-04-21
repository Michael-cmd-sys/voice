package expo.modules.audioprocessor

object AudioProcessorJNI {
    var loaded = false
        private set

    init {
        try {
            System.loadLibrary("processor")
            loaded = true
        } catch (e: UnsatisfiedLinkError) {
            android.util.Log.w("AudioProcessorJNI", "Native library not found: ${e.message}")
        }
    }

    @JvmStatic
    external fun processAudioForWhisper(inputPath: String, outputPath: String, sampleRate: Int): Int

    @JvmStatic
    external fun getAudioDurationMs(path: String): Long
}
