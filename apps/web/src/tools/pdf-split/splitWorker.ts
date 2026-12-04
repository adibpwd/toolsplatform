/**
 * Lanjutan pdfUtils.ts — fungsi split dan ZIP.
 */

import { PDFDocument } from "pdf-lib";
import JSZip from "jszip";
import type { PageRange } from "./pdfUtils";

export interface SplitResult {
  name: string;
  bytes: Uint8Array;
}

/**
 * Split PDF menjadi beberapa file sesuai array PageRange.
 * Melempar Error bila PDF terenkripsi atau rusak.
 */
export async function splitPdf(
  fileBytes: ArrayBuffer,
  ranges: PageRange[],
  baseName: string,
  onProgress?: (pct: number) => void
): Promise<SplitResult[]> {
  let srcDoc: PDFDocument;
  try {
    srcDoc = await PDFDocument.load(fileBytes, { ignoreEncryption: false });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("encrypt") || msg.includes("password")) {
      throw new Error("PDF terenkripsi. Hapus password terlebih dahulu.");
    }
    throw new Error(`File PDF tidak dapat dibaca: ${msg}`);
  }

  const results: SplitResult[] = [];
  const total = ranges.length;

  for (let i = 0; i < total; i++) {
    const { start, end } = ranges[i];
    const newDoc = await PDFDocument.create();
    // pdf-lib pakai 0-indexed
    const pageIndexes = Array.from({ length: end - start + 1 }, (_, k) => start - 1 + k);
    const copiedPages = await newDoc.copyPages(srcDoc, pageIndexes);
    copiedPages.forEach((p) => newDoc.addPage(p));

    const bytes = await newDoc.save();
    const label =
      start === end
        ? `halaman-${start}`
        : `halaman-${start}-${end}`;
    results.push({ name: `${baseName}-${label}.pdf`, bytes });

    if (onProgress) onProgress(Math.round(((i + 1) / total) * 100));
  }

  return results;
}

/**
 * Bungkus array SplitResult menjadi satu file ZIP.
 */
export async function packZip(results: SplitResult[]): Promise<Blob> {
  const zip = new JSZip();
  for (const r of results) {
    zip.file(r.name, r.bytes);
  }
  return zip.generateAsync({ type: "blob", compression: "DEFLATE" });
}
