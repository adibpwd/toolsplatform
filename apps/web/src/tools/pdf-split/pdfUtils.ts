/**
 * pdf-split/pdfUtils.ts
 * Helper: parse rentang halaman dan split PDF menggunakan pdf-lib.
 * Semua proses client-side — tidak ada upload ke server.
 */

import { PDFDocument } from "pdf-lib";

export interface PageRange {
  start: number; // 1-indexed, inklusif
  end: number;   // 1-indexed, inklusif
}

/**
 * Parse string rentang seperti "1-3, 5, 7-9" menjadi array PageRange.
 * Melempar Error bila format salah atau nilai di luar [1, totalPages].
 */
export function parseRanges(input: string, totalPages: number): PageRange[] {
  const trimmed = input.trim();
  if (!trimmed) throw new Error("Rentang halaman tidak boleh kosong.");

  const parts = trimmed.split(",").map((s) => s.trim()).filter(Boolean);
  const ranges: PageRange[] = [];

  for (const part of parts) {
    const single = /^(\d+)$/.exec(part);
    const range = /^(\d+)\s*[-–]\s*(\d+)$/.exec(part);

    if (single) {
      const n = parseInt(single[1], 10);
      if (n < 1 || n > totalPages) {
        throw new Error(`Halaman ${n} tidak ada (PDF hanya memiliki ${totalPages} halaman).`);
      }
      ranges.push({ start: n, end: n });
    } else if (range) {
      const s = parseInt(range[1], 10);
      const e = parseInt(range[2], 10);
      if (s < 1 || s > totalPages) {
        throw new Error(`Halaman ${s} tidak ada (PDF hanya memiliki ${totalPages} halaman).`);
      }
      if (e < 1 || e > totalPages) {
        throw new Error(`Halaman ${e} tidak ada (PDF hanya memiliki ${totalPages} halaman).`);
      }
      if (s > e) {
        throw new Error(`Rentang "${part}" tidak valid: halaman awal lebih besar dari akhir.`);
      }
      ranges.push({ start: s, end: e });
    } else {
      throw new Error(
        `Format "${part}" tidak dikenal. Gunakan angka atau rentang seperti "1-3".`
      );
    }
  }

  if (ranges.length === 0) throw new Error("Tidak ada rentang yang valid.");
  return ranges;
}
