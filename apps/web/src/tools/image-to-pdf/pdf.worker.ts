import { buildPdf, type PdfOptions, type PdfSource } from "./buildPdf";

// Worker: seluruh pembuatan PDF berjalan di luar main thread agar tab tidak membeku.
// Pembatalan dilakukan dari luar lewat worker.terminate().
type Ctx = {
  postMessage(msg: unknown, transfer?: Transferable[]): void;
  onmessage: ((e: MessageEvent<{ items: PdfSource[]; opts: PdfOptions }>) => void) | null;
};
const ctx = self as unknown as Ctx;

ctx.onmessage = async (e) => {
  try {
    const blob = await buildPdf(
      e.data.items,
      e.data.opts,
      (done, total) => ctx.postMessage({ type: "progress", done, total }),
      new AbortController().signal,
    );
    const buf = await blob.arrayBuffer();
    ctx.postMessage({ type: "done", buf }, [buf]);
  } catch (err) {
    ctx.postMessage({ type: "error", message: err instanceof Error ? err.message : "kesalahan tidak diketahui" });
  }
};
