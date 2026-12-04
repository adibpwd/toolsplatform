import type { PDFDocumentProxy } from "pdfjs-dist";

export type ImageFormat = "png" | "jpeg";

export const MAX_FILE_MB = 100;
/** Di atas ini: tampilkan peringatan (tetap boleh diproses). */
export const PAGE_WARN = 50;
/** Di atas ini: ditolak, pengguna diminta memilih rentang lebih kecil. */
export const PAGE_LIMIT = 300;
/** Batas aman canvas lintas browser (iOS Safari ~16,7 juta piksel). */
export const MAX_CANVAS_PIXELS = 16_000_000;
const THUMB_WIDTH = 240;

export type PdfErrorKind = "need-password" | "wrong-password" | "invalid" | "unknown";

export class PdfError extends Error {
  kind: PdfErrorKind;
  constructor(kind: PdfErrorKind, message: string) {
    super(message);
    this.kind = kind;
  }
}

// pdf.js + worker (~1,2 MB) baru dimuat saat dibutuhkan, bukan di bundle utama.
let pdfjsPromise: Promise<typeof import("pdfjs-dist")> | null = null;
function getPdfjs() {
  pdfjsPromise ??= (async () => {
    const [lib, worker] = await Promise.all([
      import("pdfjs-dist"),
      import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
    ]);
    lib.GlobalWorkerOptions.workerSrc = worker.default;
    return lib;
  })().catch((e) => {
    pdfjsPromise = null; // boleh dicoba lagi bila gagal dimuat
    throw e;
  });
  return pdfjsPromise;
}

function toPdfError(e: unknown): PdfError {
  const { name, code } = (e ?? {}) as { name?: string; code?: number };
  if (name === "PasswordException") {
    // 1 = NEED_PASSWORD, 2 = INCORRECT_PASSWORD
    return code === 2
      ? new PdfError("wrong-password", "Password salah. Coba lagi.")
      : new PdfError("need-password", "PDF ini dilindungi password.");
  }
  if (name === "InvalidPDFException" || name === "MissingPDFException" || name === "FormatError") {
    return new PdfError("invalid", "File PDF rusak atau bukan PDF yang valid.");
  }
  return new PdfError("unknown", "Gagal membuka PDF. Pastikan file tidak rusak, lalu coba lagi.");
}

export async function loadPdf(file: File, password?: string): Promise<PDFDocumentProxy> {
  let pdfjs: typeof import("pdfjs-dist");
  try {
    pdfjs = await getPdfjs();
  } catch {
    throw new PdfError("unknown", "Gagal memuat mesin PDF. Periksa koneksi lalu muat ulang halaman.");
  }
  const data = new Uint8Array(await file.arrayBuffer());
  const task = pdfjs.getDocument({ data, password });
  try {
    return await task.promise;
  } catch (e) {
    void task.destroy();
    throw toPdfError(e);
  }
}

/** "1-3, 5, 8-10" -> [1,2,3,5,8,9,10]. Kosong = semua halaman. */
export function parsePageRange(input: string, total: number): number[] {
  const text = input.trim();
  if (!text) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set<number>();
  for (const part of text.split(",")) {
    const p = part.trim();
    if (!p) continue;
    const m = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(p);
    if (!m) throw new Error(`Format rentang tidak valid: "${p}". Contoh: 1-3, 5, 8-10`);
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    if (a < 1 || b > total || a > b) throw new Error(`Rentang "${p}" di luar 1–${total} atau terbalik.`);
    for (let n = a; n <= b; n++) set.add(n);
  }
  if (set.size === 0) throw new Error("Tidak ada halaman yang dipilih.");
  return [...set].sort((x, y) => x - y);
}

export type PageImage = {
  page: number;
  name: string;
  blob: Blob;
  thumbUrl: string;
  width: number;
  height: number;
};

type RenderOptions = { dpi: number; format: ImageFormat; quality: number };
type Rendered = { blob: Blob; thumb: Blob; width: number; height: number; clamped: boolean };

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

export async function renderPage(pdf: PDFDocumentProxy, pageNumber: number, opts: RenderOptions): Promise<Rendered> {
  const page = await pdf.getPage(pageNumber);
  try {
    const base = page.getViewport({ scale: 1 });
    let scale = opts.dpi / 72;
    let clamped = false;
    const pixels = base.width * scale * (base.height * scale);
    if (pixels > MAX_CANVAS_PIXELS) {
      scale *= Math.sqrt(MAX_CANVAS_PIXELS / pixels);
      clamped = true;
    }
    let viewport = page.getViewport({ scale });
    // Pembulatan ke atas (ceil) bisa menambah ±1 px per sisi; pastikan hasil akhir tetap di bawah batas.
    while (Math.ceil(viewport.width) * Math.ceil(viewport.height) > MAX_CANVAS_PIXELS) {
      scale *= 0.999;
      viewport = page.getViewport({ scale });
      clamped = true;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.ceil(viewport.width));
    canvas.height = Math.max(1, Math.ceil(viewport.height));
    await page.render({ canvas, viewport, background: "#ffffff" }).promise;

    const mime = opts.format === "png" ? "image/png" : "image/jpeg";
    const blob = await canvasToBlob(canvas, mime, opts.quality);
    if (!blob) throw new Error("Browser gagal membuat gambar (halaman terlalu besar?).");

    const tw = Math.min(THUMB_WIDTH, canvas.width);
    const th = Math.max(1, Math.round((canvas.height * tw) / canvas.width));
    const t = document.createElement("canvas");
    t.width = tw;
    t.height = th;
    const ctx = t.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D tidak tersedia.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, tw, th);
    ctx.drawImage(canvas, 0, 0, tw, th);
    const thumb = await canvasToBlob(t, "image/jpeg", 0.7);
    if (!thumb) throw new Error("Gagal membuat pratinjau.");

    const result = { blob, thumb, width: canvas.width, height: canvas.height, clamped };
    canvas.width = canvas.height = 0; // lepas memori canvas besar
    t.width = t.height = 0;
    return result;
  } finally {
    page.cleanup();
  }
}

export async function buildZip(images: PageImage[], onProgress: (pct: number) => void): Promise<Blob> {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  for (const img of images) zip.file(img.name, img.blob);
  // Gambar sudah terkompresi; STORE cepat dan tidak membekukan tab.
  return zip.generateAsync({ type: "blob", compression: "STORE", streamFiles: true }, (m) => onProgress(Math.round(m.percent)));
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function baseName(filename: string) {
  return filename.replace(/\.pdf$/i, "") || "document";
}

export function fmtBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
