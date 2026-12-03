export type Swatch = {
  hex: string;
  rgb: [number, number, number];
  /** Porsi piksel gambar yang diwakili warna ini, 0–1. */
  share: number;
};

type Px = [number, number, number];

const MAX_SAMPLES = 50_000;
const KMEANS_ITERATIONS = 6;
const hex2 = (n: number) => n.toString(16).padStart(2, "0");

export function toHex(r: number, g: number, b: number): string {
  return `#${hex2(r)}${hex2(g)}${hex2(b)}`.toUpperCase();
}

/** Warna teks yang terbaca di atas warna latar tertentu. */
export function readableOn([r, g, b]: [number, number, number]): string {
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum > 0.58 ? "#111827" : "#ffffff";
}

/**
 * Ekstrak warna dominan dengan median cut.
 * Piksel transparan (alpha < 125) diabaikan; piksel disampel maksimal ~50 ribu.
 */
export function extractPalette(img: ImageData, count: number): Swatch[] {
  const { data } = img;
  const total = data.length / 4;
  const step = Math.max(1, Math.floor(total / MAX_SAMPLES));
  const px: Px[] = [];
  for (let i = 0; i < total; i += step) {
    const o = i * 4;
    if (data[o + 3] < 125) continue;
    px.push([data[o], data[o + 1], data[o + 2]]);
  }
  if (px.length === 0) return [];

  const boxes: Px[][] = [px];
  while (boxes.length < count) {
    let pick = -1;
    let pickScore = 0;
    let pickCh = 0;
    boxes.forEach((box, i) => {
      if (box.length < 2) return;
      for (let ch = 0; ch < 3; ch++) {
        let min = 255;
        let max = 0;
        for (const p of box) {
          if (p[ch] < min) min = p[ch];
          if (p[ch] > max) max = p[ch];
        }
        const score = (max - min) * Math.sqrt(box.length);
        if (score > pickScore) {
          pickScore = score;
          pick = i;
          pickCh = ch;
        }
      }
    });
    if (pick === -1) break; // semua box sudah satu warna
    const box = boxes[pick];
    box.sort((a, b) => a[pickCh] - b[pickCh]);
    const mid = box.length >> 1;
    boxes.splice(pick, 1, box.slice(0, mid), box.slice(mid));
  }

  // Median cut membelah menurut jumlah piksel, jadi bisa memotong cluster warna besar
  // dan mencampur warna. Pusat awalnya dipakai sebagai titik awal k-means untuk dirapikan.
  let centers: Px[] = boxes.filter((b) => b.length > 0).map(mean);
  let counts: number[] = [];
  for (let iter = 0; iter < KMEANS_ITERATIONS; iter++) {
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (const p of px) {
      const c = nearest(centers, p);
      const s = sums[c];
      s[0] += p[0];
      s[1] += p[1];
      s[2] += p[2];
      s[3]++;
    }
    counts = sums.map((s) => s[3]);
    // Cluster kosong dibuang supaya tidak menghasilkan warna kembar.
    centers = sums.filter((s) => s[3] > 0).map((s): Px => [s[0] / s[3], s[1] / s[3], s[2] / s[3]]);
    counts = counts.filter((n) => n > 0);
  }

  return centers
    .map((c, i) => {
      const rgb: [number, number, number] = [Math.round(c[0]), Math.round(c[1]), Math.round(c[2])];
      return { hex: toHex(...rgb), rgb, share: counts[i] / px.length };
    })
    .sort((a, b) => b.share - a.share);
}

function mean(box: Px[]): Px {
  let r = 0;
  let g = 0;
  let b = 0;
  for (const p of box) {
    r += p[0];
    g += p[1];
    b += p[2];
  }
  const n = box.length;
  return [r / n, g / n, b / n];
}

function nearest(centers: Px[], p: Px): number {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < centers.length; i++) {
    const c = centers[i];
    const d = (c[0] - p[0]) ** 2 + (c[1] - p[1]) ** 2 + (c[2] - p[2]) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}
