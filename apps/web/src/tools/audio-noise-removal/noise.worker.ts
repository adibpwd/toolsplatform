import { Rnnoise } from "@shiguredo/rnnoise-wasm";

/**
 * Worker RNNoise (100% lokal). Alur:
 *  process: terima kanal Float32 (48 kHz, rentang -1..1) -> denoise per kanal -> simpan dry + wet -> kirim WAV 16-bit
 *  remix  : pakai dry + wet yang tersimpan dengan kekuatan baru (tanpa memproses ulang)
 *
 * Catatan teknis (hasil uji): RNNoise bekerja pada frame 480 sampel @ 48 kHz dengan skala 16-bit,
 * dan keluarannya tertunda 2 frame (960 sampel = 20 ms). Karena itu ada 2 frame flush di akhir
 * dan keluaran digeser DELAY sampel agar sejajar dengan sinyal asli (penting untuk dry/wet mix dan A/B).
 */

export type InMsg =
  | { type: "process"; channels: Float32Array[]; strength: number }
  | { type: "remix"; strength: number }
  | { type: "dispose" };

export type OutMsg =
  | { type: "status"; msg: string }
  | { type: "progress"; pct: number }
  | { type: "done"; wav: ArrayBuffer; peaksBefore: number[] | null; peaksAfter: number[]; ms: number | null }
  | { type: "error"; message: string };

type WorkerCtx = {
  postMessage(msg: OutMsg, transfer?: Transferable[]): void;
  onmessage: ((e: MessageEvent<InMsg>) => void) | null;
  close(): void;
};
const ctx = self as unknown as WorkerCtx;

const SAMPLE_RATE = 48000;
const PEAK_BARS = 800;
const INT16 = 32768;

let dry: Float32Array[] | null = null;
let wet: Float32Array[] | null = null;

const post = (m: OutMsg, t?: Transferable[]) => ctx.postMessage(m, t);

async function denoise(input: Float32Array[]): Promise<Float32Array[]> {
  post({ type: "status", msg: "Memuat model RNNoise…" });
  const rn = await Rnnoise.load();
  const F = rn.frameSize;
  const delay = 2 * F;
  post({ type: "status", msg: "Membersihkan noise…" });

  const out: Float32Array[] = [];
  for (let c = 0; c < input.length; c++) {
    const x = input[c];
    const n = x.length;
    const y = new Float32Array(n);
    const frame = new Float32Array(F);
    const totalFrames = Math.ceil(n / F) + delay / F;
    const state = rn.createDenoiseState();
    try {
      for (let f = 0; f < totalFrames; f++) {
        const s = f * F;
        frame.fill(0);
        const end = Math.min(s + F, n);
        for (let i = s; i < end; i++) frame[i - s] = x[i] * INT16;
        state.processFrame(frame); // in-place
        const o = s - delay;
        for (let j = 0; j < F; j++) {
          const idx = o + j;
          if (idx >= 0 && idx < n) y[idx] = frame[j] / INT16;
        }
        if ((f & 255) === 0) post({ type: "progress", pct: Math.round(((c + f / totalFrames) / input.length) * 100) });
      }
    } finally {
      state.destroy();
    }
    out.push(y);
  }
  post({ type: "progress", pct: 100 });
  return out;
}

const mixAt = (c: number, i: number, st: number) => {
  const d = (dry as Float32Array[])[c][i];
  return st >= 1 ? (wet as Float32Array[])[c][i] : d * (1 - st) + (wet as Float32Array[])[c][i] * st;
};

function peaks(get: (c: number, i: number) => number, channels: number, n: number): number[] {
  const block = Math.max(1, Math.floor(n / PEAK_BARS));
  return Array.from({ length: PEAK_BARS }, (_, b) => {
    let max = 0;
    const end = Math.min((b + 1) * block, n);
    for (let i = b * block; i < end; i++) for (let c = 0; c < channels; c++) max = Math.max(max, Math.abs(get(c, i)));
    return Math.min(1, max);
  });
}

function encodeWav(st: number): ArrayBuffer {
  const ch = (dry as Float32Array[]).length;
  const n = (dry as Float32Array[])[0].length;
  const dataBytes = n * ch * 2;
  const buf = new ArrayBuffer(44 + dataBytes);
  const v = new DataView(buf);
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, "RIFF"); v.setUint32(4, 36 + dataBytes, true); str(8, "WAVE");
  str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
  v.setUint32(24, SAMPLE_RATE, true); v.setUint32(28, SAMPLE_RATE * ch * 2, true);
  v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true);
  str(36, "data"); v.setUint32(40, dataBytes, true);
  let o = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < ch; c++) {
      let s = mixAt(c, i, st);
      s = s < -1 ? -1 : s > 1 ? 1 : s;
      v.setInt16(o, Math.round(s < 0 ? s * 32768 : s * 32767), true);
      o += 2;
    }
  }
  return buf;
}

ctx.onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.type === "process") {
      dry = m.channels;
      wet = null;
      const t0 = performance.now();
      wet = await denoise(dry);
      const st = Math.min(1, Math.max(0, m.strength));
      post({ type: "status", msg: "Menyusun hasil…" });
      const peaksBefore = peaks((c, i) => (dry as Float32Array[])[c][i], dry.length, dry[0].length);
      const wav = encodeWav(st);
      const peaksAfter = peaks((c, i) => mixAt(c, i, st), dry.length, dry[0].length);
      post({ type: "done", wav, peaksBefore, peaksAfter, ms: Math.round(performance.now() - t0) }, [wav]);
    } else if (m.type === "remix") {
      if (!dry || !wet) throw new Error("Belum ada hasil untuk disusun ulang.");
      const st = Math.min(1, Math.max(0, m.strength));
      const wav = encodeWav(st);
      const peaksAfter = peaks((c, i) => mixAt(c, i, st), dry.length, dry[0].length);
      post({ type: "done", wav, peaksBefore: null, peaksAfter, ms: null }, [wav]);
    } else {
      dry = null;
      wet = null;
      ctx.close();
    }
  } catch (err) {
    post({ type: "error", message: err instanceof Error ? err.message : "Pemrosesan gagal." });
  }
};
