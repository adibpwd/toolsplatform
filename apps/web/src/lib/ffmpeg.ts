import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile, toBlobURL } from "@ffmpeg/util";

let instance: FFmpeg | null = null;
let pending: Promise<FFmpeg> | null = null;

const CORE = "https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm";

/**
 * Singleton loader: FFmpeg di-load sekali lalu di-cache selamanya.
 * onStatus: dipanggil dengan pesan status saat loading.
 * onProgress: dipanggil dengan 0-100 saat exec berjalan.
 */
export async function loadFFmpeg(
  onStatus?: (msg: string) => void,
  onProgress?: (pct: number) => void,
): Promise<FFmpeg> {
  if (instance) return instance;
  if (pending) return pending;
  pending = (async () => {
    const ff = new FFmpeg();
    ff.on("log", ({ message }) => {
      if (message.startsWith("ffmpeg version") || message.includes("configuration")) return;
      onStatus?.(message);
    });
    ff.on("progress", ({ progress }) => onProgress?.(Math.round(progress * 100)));
    onStatus?.("Mengunduh FFmpeg (~30 MB, hanya sekali)…");
    await ff.load({
      coreURL: await toBlobURL(`${CORE}/ffmpeg-core.js`, "text/javascript"),
      wasmURL: await toBlobURL(`${CORE}/ffmpeg-core.wasm`, "application/wasm"),
    });
    instance = ff;
    return ff;
  })();
  try {
    return await pending;
  } catch (e) {
    pending = null;
    throw e;
  }
}

export { fetchFile };

export type AudioFmt = "mp3" | "wav" | "ogg" | "m4a" | "flac";

export const AUDIO_FMT_LABEL: Record<AudioFmt, string> = {
  mp3: "MP3", wav: "WAV", ogg: "OGG", m4a: "M4A", flac: "FLAC",
};
export const AUDIO_MIME: Record<AudioFmt, string> = {
  mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg",
  m4a: "audio/mp4", flac: "audio/flac",
};
export const AUDIO_ACCEPT: Record<string, string[]> = {
  "audio/mpeg": [".mp3"],
  "audio/wav": [".wav"],
  "audio/ogg": [".ogg"],
  "audio/mp4": [".m4a"],
  "audio/flac": [".flac"],
  "audio/aac": [".aac"],
  "audio/x-m4a": [".m4a"],
};
/** Hitung peaks untuk waveform: returns array panjang `numBars`, tiap nilai 0–1. */
export function computePeaks(buffer: AudioBuffer, numBars = 800): number[] {
  const data = buffer.getChannelData(0);
  const block = Math.max(1, Math.floor(data.length / numBars));
  return Array.from({ length: numBars }, (_, i) => {
    let max = 0;
    const end = Math.min((i + 1) * block, data.length);
    for (let j = i * block; j < end; j++) max = Math.max(max, Math.abs(data[j]));
    return max;
  });
}

/** Render waveform ke canvas. startR/endR = rasio 0-1 dari durasi total. */
export function drawWaveform(
  canvas: HTMLCanvasElement,
  peaks: number[],
  startR: number,
  endR: number,
  playR: number | null,
  dark: boolean,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width: W, height: H } = canvas;
  const mid = H / 2;
  ctx.clearRect(0, 0, W, H);
  const inactiveColor = dark ? "#475569" : "#94a3b8";
  const activeColor = dark ? "#60a5fa" : "#3b82f6";
  for (let i = 0; i < peaks.length; i++) {
    const x = (i / peaks.length) * W;
    const bw = Math.max(1, (W / peaks.length) - 0.5);
    const amp = peaks[i] * mid * 0.9;
    const r = i / peaks.length;
    ctx.fillStyle = r >= startR && r <= endR ? activeColor : inactiveColor;
    ctx.fillRect(x, mid - amp, bw, amp * 2 || 1);
  }
  // Marker start/end
  ctx.fillStyle = "#2563eb";
  ctx.fillRect(startR * W - 1, 0, 2, H);
  ctx.fillRect(endR * W - 1, 0, 2, H);
  // Playback cursor
  if (playR !== null) {
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(playR * W - 1, 0, 2, H);
  }
}

/** Format detik → "M:SS.s" */
export function fmtTime(s: number): string {
  const m = Math.floor(s / 60);
  const sec = (s % 60).toFixed(1).padStart(4, "0");
  return `${m}:${sec}`;
}

/** Ekstensi dari nama file */
export function fileExt(name: string): string {
  return (name.match(/\.([a-z0-9]+)$/i)?.[1] ?? "audio").toLowerCase();
}
