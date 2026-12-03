import MusicTempo from "music-tempo";
import type { WorkerRequest, WorkerResponse } from "./protocol";

// `self` di-cast manual karena tsconfig proyek ini pakai lib "DOM" (bukan
// "webworker"), dan keduanya tidak bisa digabung dalam satu program TS.
type WorkerCtx = {
  addEventListener: (type: "message", cb: (e: MessageEvent<WorkerRequest>) => void) => void;
  postMessage: (msg: WorkerResponse, transfer?: Transferable[]) => void;
};
const ctx = self as unknown as WorkerCtx;

/** Rata-ratakan semua channel jadi satu sinyal mono untuk dianalisis. */
function toMono(channels: Float32Array[]): Float32Array {
  const len = channels[0]?.length ?? 0;
  const out = new Float32Array(len);
  for (const ch of channels) {
    for (let i = 0; i < len; i++) out[i] += ch[i] / channels.length;
  }
  return out;
}

// Ambang "score per ketukan" dari agen terbaik music-tempo: dikalibrasi dari
// file klik metronom asli (skor/ketukan ±5.0–5.6) vs nada murni/noise tanpa
// ketukan nyata (±2.3–2.7). Di bawah ambang ini dianggap tidak ada ketukan
// yang cukup jelas, walau algoritma tetap menghasilkan angka BPM.
const MIN_SCORE_PER_BEAT = 3.5;
const MIN_BEATS = 4;
const NO_BEAT_MSG = "Tidak ditemukan ketukan yang cukup jelas pada file ini. Coba file musik lain dengan tempo yang lebih jelas.";

ctx.addEventListener("message", (e) => {
  const { channels, sampleRate } = e.data;
  try {
    const mono = toMono(channels);
    // music-tempo mengasumsikan 44100 Hz lewat default timeStep=0.01s.
    // Sesuaikan hopSize/timeStep dengan sample rate asli agar waktu ketukan
    // (dan BPM) tetap akurat di sample rate berapa pun (44100/48000/dst).
    const hopSize = Math.max(1, Math.round(sampleRate / 100));
    const timeStep = hopSize / sampleRate;
    const mt = new MusicTempo(mono, { hopSize, timeStep });
    const tempo = typeof mt.tempo === "string" ? parseFloat(mt.tempo) : mt.tempo;
    const beatsCount = mt.beats.length;
    const score = mt.bestAgent?.score ?? 0;
    const scorePerBeat = beatsCount > 0 ? score / beatsCount : 0;

    if (beatsCount < MIN_BEATS || scorePerBeat < MIN_SCORE_PER_BEAT) {
      ctx.postMessage({ ok: false, error: NO_BEAT_MSG });
      return;
    }

    // Skala scorePerBeat (≈3.5–6.5) jadi persentase keyakinan 60–100%.
    const confidence = Math.max(0, Math.min(100,
      Math.round(((scorePerBeat - MIN_SCORE_PER_BEAT) / 3) * 40 + 60),
    ));
    ctx.postMessage({ ok: true, tempo, beatsCount, confidence });
  } catch (err) {
    const raw = typeof err === "string" ? err : err instanceof Error ? err.message : "";
    const msg = raw === "" || raw.includes("Tempo extraction failed")
      ? NO_BEAT_MSG
      : "File tidak valid atau tidak bisa dianalisis.";
    ctx.postMessage({ ok: false, error: msg });
  }
});

export {};
