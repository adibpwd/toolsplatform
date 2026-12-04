/** Geometri seleksi crop. Semua nilai dalam piksel kanvas (bukan piksel layar/CSS). */
export type Rect = { x: number; y: number; w: number; h: number };
export type Bounds = { width: number; height: number };
export type Corner = "nw" | "ne" | "sw" | "se";

export const MIN_SIZE = 16;

export function clamp(n: number, min: number, max: number): number {
  return Math.min(Math.max(n, min), max);
}

/** Seleksi penuh = seluruh kanvas (dipakai saat gambar baru dimuat atau rotate/flip mengganti dimensi). */
export function fullSelection(bounds: Bounds): Rect {
  return { x: 0, y: 0, w: bounds.width, h: bounds.height };
}

/** Seleksi terbesar dengan rasio `ratio` (lebar/tinggi) yang pas di `bounds`, diposisikan di tengah. */
export function centeredForAspect(bounds: Bounds, ratio: number): Rect {
  const { width, height } = bounds;
  let w = width;
  let h = w / ratio;
  if (h > height) {
    h = height;
    w = h * ratio;
  }
  w = clamp(w, MIN_SIZE, width);
  h = clamp(h, MIN_SIZE, height);
  return { x: (width - w) / 2, y: (height - h) / 2, w, h };
}

/** Geser seleksi sejauh (dx, dy) piksel kanvas, diklem agar tetap di dalam `bounds`. */
export function moveSelection(sel: Rect, dx: number, dy: number, bounds: Bounds): Rect {
  const x = clamp(sel.x + dx, 0, bounds.width - sel.w);
  const y = clamp(sel.y + dy, 0, bounds.height - sel.h);
  return { ...sel, x, y };
}

/**
 * Resize seleksi dari sudut `corner`, sejauh (dx, dy) piksel kanvas sejak awal drag.
 * Sudut berseberangan (mis. "se" saat drag "nw") tetap diam sebagai jangkar.
 * Bila `ratio` diisi (lebar/tinggi), rasio dikunci mengikuti sumbu gerak yang lebih dominan.
 */
export function resizeSelection(
  sel: Rect,
  corner: Corner,
  dx: number,
  dy: number,
  bounds: Bounds,
  ratio: number | null,
): Rect {
  const { x, y, w, h } = sel;
  const left = corner === "nw" || corner === "sw";
  const top = corner === "nw" || corner === "ne";

  // Sudut berseberangan (anchor) tetap diam. Jarak anchor ke tepi kanvas = ukuran maksimum yang valid,
  // jadi hasilnya dijamin tidak pernah keluar batas kanvas (tidak perlu clamp posisi belakangan).
  const anchorX = left ? x + w : x;
  const anchorY = top ? y + h : y;
  const maxW = Math.max(MIN_SIZE, left ? anchorX : bounds.width - anchorX);
  const maxH = Math.max(MIN_SIZE, top ? anchorY : bounds.height - anchorY);

  let nw = left ? w - dx : w + dx;
  let nh = top ? h - dy : h + dy;

  if (ratio) {
    if (Math.abs(dx) >= Math.abs(dy)) nh = nw / ratio;
    else nw = nh * ratio;
  }
  nw = Math.max(MIN_SIZE, nw);
  nh = Math.max(MIN_SIZE, nh);

  if (ratio) {
    // Perkecil proporsional (jaga rasio persis) bila melebihi salah satu batas.
    const scale = Math.min(maxW / nw, maxH / nh, 1);
    nw *= scale;
    nh *= scale;
  } else {
    nw = Math.min(nw, maxW);
    nh = Math.min(nh, maxH);
  }
  nw = Math.max(MIN_SIZE, nw);
  nh = Math.max(MIN_SIZE, nh);

  const nx = left ? anchorX - nw : anchorX;
  const ny = top ? anchorY - nh : anchorY;

  return { x: nx, y: ny, w: nw, h: nh };
}
