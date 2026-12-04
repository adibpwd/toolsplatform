import type { Rect } from "./crop-math";

export type Rotation = 0 | 90 | 180 | 270;

/** Ukuran kanvas setelah rotasi (lebar/tinggi tertukar pada 90°/270°). */
export function transformedSize(bitmap: ImageBitmap, rotation: Rotation): { width: number; height: number } {
  const swap = rotation === 90 || rotation === 270;
  return swap ? { width: bitmap.height, height: bitmap.width } : { width: bitmap.width, height: bitmap.height };
}

/** Gambar `bitmap` ke `canvas` dengan rotate + flip diterapkan; ukuran kanvas disesuaikan otomatis. */
export function drawTransformed(
  canvas: HTMLCanvasElement,
  bitmap: ImageBitmap,
  rotation: Rotation,
  flipH: boolean,
  flipV: boolean,
): void {
  const { width, height } = transformedSize(bitmap, rotation);
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak didukung browser ini");
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
  ctx.restore();
}

/** Potong area `sel` dari `source` (kanvas yang sudah ter-rotate/flip) menjadi kanvas baru. */
export function cropCanvas(source: HTMLCanvasElement, sel: Rect): HTMLCanvasElement {
  const w = Math.max(1, Math.round(sel.w));
  const h = Math.max(1, Math.round(sel.h));
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak didukung browser ini");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, Math.round(sel.x), Math.round(sel.y), w, h, 0, 0, w, h);
  return out;
}
