import { buildPdf, type ImageItem, type PdfOptions } from "./buildPdf";

type WorkerMsg =
  | { type: "progress"; done: number; total: number }
  | { type: "done"; buf: ArrayBuffer }
  | { type: "error"; message: string };

/**
 * Bangun PDF di Web Worker (tab tetap responsif). Bila worker/OffscreenCanvas tidak tersedia
 * atau worker gagal start (browser lama, CSP), jatuh ke main thread dengan jeda antar-gambar.
 */
export function runBuild(
  items: ImageItem[],
  opts: PdfOptions,
  onProgress: (done: number, total: number) => void,
  signal: AbortSignal,
): Promise<Blob> {
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") {
    return buildPdf(items, opts, onProgress, signal);
  }
  return new Promise<Blob>((resolve, reject) => {
    if (signal.aborted) return reject(new DOMException("Dibatalkan", "AbortError"));
    let worker: Worker;
    try {
      worker = new Worker(new URL("./pdf.worker.ts", import.meta.url), { type: "module" });
    } catch {
      return resolve(buildPdf(items, opts, onProgress, signal));
    }
    let started = false;
    const finish = () => { signal.removeEventListener("abort", onAbort); worker.terminate(); };
    const onAbort = () => { finish(); reject(new DOMException("Dibatalkan", "AbortError")); };
    signal.addEventListener("abort", onAbort);

    worker.onmessage = (ev: MessageEvent<WorkerMsg>) => {
      started = true;
      const m = ev.data;
      if (m.type === "progress") return onProgress(m.done, m.total);
      finish();
      if (m.type === "done") resolve(new Blob([m.buf], { type: "application/pdf" }));
      else reject(new Error(m.message));
    };
    worker.onerror = (ev) => {
      finish();
      if (!started) return resolve(buildPdf(items, opts, onProgress, signal)); // worker tidak bisa start
      reject(new Error(ev.message || "worker gagal"));
    };
    worker.postMessage({
      items: items.map(({ file, width, height, kind, needsRaster }) => ({ file, width, height, kind, needsRaster })),
      opts,
    });
  });
}
