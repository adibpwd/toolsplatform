export type OutFormat = "image/jpeg" | "image/png" | "image/webp";

export const FORMAT_LABEL: Record<OutFormat, string> = {
  "image/jpeg": "JPG",
  "image/png": "PNG",
  "image/webp": "WebP",
};

export const FORMAT_EXT: Record<OutFormat, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export const IMAGE_ACCEPT = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
};

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function splitName(name: string): { base: string; ext: string } {
  const i = name.lastIndexOf(".");
  return i > 0 ? { base: name.slice(0, i), ext: name.slice(i + 1) } : { base: name, ext: "" };
}

/** Format output yang sama dengan input (fallback JPEG untuk tipe tak dikenal). */
export function sameFormat(file: File): OutFormat {
  if (file.type === "image/png") return "image/png";
  if (file.type === "image/webp") return "image/webp";
  return "image/jpeg";
}

export function makeId(): string {
  return crypto.randomUUID();
}

export async function loadBitmap(file: File): Promise<ImageBitmap> {
  return createImageBitmap(file);
}

/** Gambar bitmap ke canvas. JPEG tidak punya alpha, jadi diberi latar putih. */
export function renderToCanvas(
  src: ImageBitmap,
  width: number,
  height: number,
  type: OutFormat,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak didukung browser ini");
  if (type === "image/jpeg") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, width, height);
  return canvas;
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: OutFormat,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) return reject(new Error("Gagal meng-encode gambar (ukuran terlalu besar?)"));
        // Browser yang tidak support encoder tertentu diam-diam fallback ke PNG.
        if (blob.type !== type) {
          return reject(new Error(`Browser ini tidak mendukung output ${FORMAT_LABEL[type]}`));
        }
        resolve(blob);
      },
      type,
      quality,
    );
  });
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : "Terjadi kesalahan";
}
