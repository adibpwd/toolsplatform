/** Helper decode untuk Noise Removal. Semua dilakukan lokal di browser. */

export const SAMPLE_RATE = 48000; // RNNoise bekerja pada 48 kHz
export const MAX_FILE_MB = 100;
export const WARN_FILE_MB = 25;
export const WARN_MINUTES = 8;
export const MAX_MINUTES = 20;

export const DECODE_ERROR =
  "File audio tidak bisa dibaca. Pastikan file tidak rusak dan formatnya MP3, WAV, OGG, M4A, atau FLAC.";

/**
 * Decode file ke kanal Float32 pada 48 kHz.
 * decodeAudioData me-resample hasilnya ke sampleRate konteks, jadi OfflineAudioContext 48 kHz
 * sekaligus menangani resampling tanpa FFmpeg dan tanpa membuka perangkat audio.
 */
export async function decodeTo48k(file: File): Promise<Float32Array[]> {
  const data = await file.arrayBuffer();
  const ctx = new OfflineAudioContext(2, 1, SAMPLE_RATE);
  let buf: AudioBuffer;
  try {
    buf = await ctx.decodeAudioData(data);
  } catch {
    throw new Error(DECODE_ERROR);
  }
  if (buf.length === 0) throw new Error("File audio kosong.");
  // Salin: view dari getChannelData tidak bisa dipindahkan (transfer) ke worker.
  return Array.from({ length: buf.numberOfChannels }, (_, c) => new Float32Array(buf.getChannelData(c)));
}
