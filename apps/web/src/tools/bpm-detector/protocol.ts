/** Hasil analisis tempo dari worker kembali ke main thread. */
export type WorkerRequest = {
  channels: Float32Array[];
  sampleRate: number;
};

export type WorkerResponse =
  | { ok: true; tempo: number; beatsCount: number; confidence: number }
  | { ok: false; error: string };
