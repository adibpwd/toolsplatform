import { PDFDocument, type PDFImage } from "pdf-lib";

export type ImageKind = "jpeg" | "png";
export type PageMode = "a4" | "image";
export type Orientation = "auto" | "portrait" | "landscape";
export type MarginKey = "none" | "small" | "normal";

export interface ImageItem {
  id: string;
  file: File;
  url: string; // object URL untuk thumbnail
  width: number; // piksel setelah orientasi EXIF diterapkan
  height: number;
  kind: ImageKind;
  needsRaster: boolean; // JPEG ber-EXIF rotasi: harus dirender ulang agar tidak miring
}

/** Subset ImageItem yang dikirim ke worker (File bisa di-structured-clone; url tidak perlu). */
export type PdfSource = Pick<ImageItem, "file" | "width" | "height" | "kind" | "needsRaster">;

export interface PdfOptions {
  pageMode: PageMode;
  orientation: Orientation;
  margin: MarginKey;
}

export const MAX_FILES = 100;
export const MAX_FILE_MB = 30;
export const MAX_TOTAL_MB = 250;
export const WARN_TOTAL_MB = 100;
export const WARN_PAGES = 50;

const A4_W = 595.28;
const A4_H = 841.89;
const MM = 72 / 25.4;
const MARGIN_MM: Record<MarginKey, number> = { none: 0, small: 10, normal: 20 };
const MAX_PAGE_PT = 14400; // batas halaman PDF (Acrobat)

const tick = () => new Promise<void>((r) => setTimeout(r, 0));

export function sniffKind(b: Uint8Array): ImageKind | null {
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "png";
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  return null;
}

/** Baca tag orientasi EXIF (1-8) dari JPEG; 1 bila tidak ada / tidak terbaca. */
export function jpegOrientation(b: Uint8Array): number {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let off = 2;
  while (off + 4 <= b.length) {
    if (b[off] !== 0xff) break;
    const marker = b[off + 1];
    if (marker === 0xff) { off += 1; continue; } // fill byte
    if (marker === 0xda || marker === 0xd9) break; // SOS / EOI
    const len = dv.getUint16(off + 2);
    if (len < 2) break;
    if (marker === 0xe1 && b[off + 4] === 0x45 && b[off + 5] === 0x78 && b[off + 6] === 0x69 && b[off + 7] === 0x66 && b[off + 8] === 0 && b[off + 9] === 0) {
      const tiff = off + 10;
      if (tiff + 8 > b.length) return 1;
      const le = dv.getUint16(tiff) === 0x4949;
      const ifd = tiff + dv.getUint32(tiff + 4, le);
      if (ifd + 2 > b.length) return 1;
      const n = dv.getUint16(ifd, le);
      for (let i = 0; i < n; i++) {
        const e = ifd + 2 + i * 12;
        if (e + 12 > b.length) break;
        if (dv.getUint16(e, le) === 0x0112) {
          const v = dv.getUint16(e + 8, le);
          return v >= 1 && v <= 8 ? v : 1;
        }
      }
      return 1;
    }
    off += 2 + len;
  }
  return 1;
}

let seq = 0;

/** Validasi isi file (bukan sekadar ekstensi) dan baca dimensi. Throw Error berpesan jelas bila ditolak. */
export async function probeImage(file: File): Promise<ImageItem> {
  const head = new Uint8Array(await file.slice(0, 65536).arrayBuffer());
  const kind = sniffKind(head);
  if (!kind) throw new Error("bukan JPG/PNG yang valid (isi file tidak dikenali)");
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("file gambar rusak atau tidak bisa dibaca");
  }
  const { width, height } = bmp;
  bmp.close();
  if (!width || !height) throw new Error("ukuran gambar tidak valid");
  return {
    id: `img-${++seq}`,
    file,
    url: URL.createObjectURL(file),
    width,
    height,
    kind,
    needsRaster: kind === "jpeg" && jpegOrientation(head) !== 1,
  };
}

async function embedViaCanvas(pdf: PDFDocument, item: PdfSource): Promise<PDFImage> {
  const bmp = await createImageBitmap(item.file, { imageOrientation: "from-image" });
  try {
    const mime = item.kind === "jpeg" ? "image/jpeg" : "image/png";
    let blob: Blob | null;
    if (typeof OffscreenCanvas !== "undefined") {
      const canvas = new OffscreenCanvas(bmp.width, bmp.height);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas tidak tersedia");
      ctx.drawImage(bmp, 0, 0);
      blob = await canvas.convertToBlob({ type: mime, quality: 0.92 });
    } else {
      const canvas = document.createElement("canvas");
      canvas.width = bmp.width;
      canvas.height = bmp.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas tidak tersedia");
      ctx.drawImage(bmp, 0, 0);
      blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, mime, 0.92));
      canvas.width = canvas.height = 0;
    }
    if (!blob) throw new Error("gambar terlalu besar untuk diproses browser");
    const bytes = new Uint8Array(await blob.arrayBuffer());
    return item.kind === "jpeg" ? pdf.embedJpg(bytes) : pdf.embedPng(bytes);
  } finally {
    bmp.close();
  }
}

async function embed(pdf: PDFDocument, item: PdfSource): Promise<PDFImage> {
  if (!item.needsRaster) {
    const bytes = new Uint8Array(await item.file.arrayBuffer());
    try {
      return item.kind === "jpeg" ? await pdf.embedJpg(bytes) : await pdf.embedPng(bytes);
    } catch {
      // varian yang tidak didukung pdf-lib (mis. PNG tertentu): render ulang lewat canvas
    }
  }
  return embedViaCanvas(pdf, item);
}

function layout(w: number, h: number, o: PdfOptions) {
  if (o.pageMode === "image") {
    const s = Math.min(1, MAX_PAGE_PT / Math.max(w, h));
    const dw = w * s;
    const dh = h * s;
    return { pageW: dw, pageH: dh, x: 0, y: 0, dw, dh };
  }
  const landscape = o.orientation === "landscape" || (o.orientation === "auto" && w > h);
  const pageW = landscape ? A4_H : A4_W;
  const pageH = landscape ? A4_W : A4_H;
  const m = MARGIN_MM[o.margin] * MM;
  const s = Math.min((pageW - 2 * m) / w, (pageH - 2 * m) / h);
  const dw = w * s;
  const dh = h * s;
  return { pageW, pageH, x: (pageW - dw) / 2, y: (pageH - dh) / 2, dw, dh };
}

export async function buildPdf(
  items: PdfSource[],
  opts: PdfOptions,
  onProgress: (done: number, total: number) => void,
  signal: AbortSignal,
): Promise<Blob> {
  const pdf = await PDFDocument.create();
  for (let i = 0; i < items.length; i++) {
    if (signal.aborted) throw new DOMException("Dibatalkan", "AbortError");
    onProgress(i, items.length);
    await tick(); // beri kesempatan UI repaint agar tab tidak terasa beku
    const it = items[i];
    try {
      const img = await embed(pdf, it);
      const l = layout(it.width, it.height, opts);
      const page = pdf.addPage([l.pageW, l.pageH]);
      page.drawImage(img, { x: l.x, y: l.y, width: l.dw, height: l.dh });
    } catch (e) {
      const why = e instanceof Error ? e.message : "kesalahan tidak diketahui";
      throw new Error(`"${it.file.name}" gagal diproses: ${why}`);
    }
  }
  if (signal.aborted) throw new DOMException("Dibatalkan", "AbortError");
  onProgress(items.length, items.length);
  await tick();
  const bytes = await pdf.save();
  return new Blob([bytes as BlobPart], { type: "application/pdf" });
}
