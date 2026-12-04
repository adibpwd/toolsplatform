export type ToastType = "success" | "error" | "warning";

export interface ToastOptions {
  /** Teks pendukung di bawah pesan utama. */
  description?: string;
  /** Milidetik sebelum hilang otomatis. 0 = tetap sampai ditutup. */
  duration?: number;
  /** Id tetap: memanggil lagi dengan id sama memperbarui toast yang ada (mis. status proses). */
  id?: string;
}

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
  description?: string;
  duration: number;
}

const DEFAULT_DURATION: Record<ToastType, number> = { success: 4000, warning: 6000, error: 8000 };
const MAX_VISIBLE = 4;
const DEDUPE_MS = 3000;

let items: ToastItem[] = [];
let seq = 0;
const listeners = new Set<() => void>();
const recent = new Map<string, { id: string; at: number }>();

function emit() {
  listeners.forEach((l) => l());
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const getSnapshot = () => items;

function show(type: ToastType, message: string, opts: ToastOptions = {}): string {
  const key = `${type}|${message}|${opts.description ?? ""}`;
  const now = Date.now();

  // Pesan identik dalam 3 detik tidak ditumpuk (mis. satu kegagalan memicu banyak handler).
  const prev = recent.get(key);
  if (!opts.id && prev && now - prev.at < DEDUPE_MS && items.some((t) => t.id === prev.id)) {
    return prev.id;
  }

  const id = opts.id ?? `toast-${++seq}`;
  const item: ToastItem = {
    id,
    type,
    message,
    description: opts.description,
    duration: opts.duration ?? DEFAULT_DURATION[type],
  };

  recent.set(key, { id, at: now });
  const exists = items.some((t) => t.id === id);
  items = exists ? items.map((t) => (t.id === id ? item : t)) : [...items, item].slice(-MAX_VISIBLE);
  emit();
  return id;
}

export function dismiss(id?: string) {
  items = id ? items.filter((t) => t.id !== id) : [];
  emit();
}

/**
 * API toast. Dipakai dari komponen, kode async, maupun lib/ (tanpa hook).
 *
 *   import { toast } from "@/components/toast";
 *   toast.success("File saved");
 *   toast.error("Could not read file", { description: "File is corrupted." });
 *   toast.warning("File is large, this may be slow");
 *   toast.dismiss(id)  // atau toast.dismiss() untuk semua
 */
export const toast = {
  success: (message: string, opts?: ToastOptions) => show("success", message, opts),
  error: (message: string, opts?: ToastOptions) => show("error", message, opts),
  warning: (message: string, opts?: ToastOptions) => show("warning", message, opts),
  dismiss,
};
