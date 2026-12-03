import { useEffect, useRef } from "react";

/** Label shortcut paste sesuai OS: ⌘ + V di Mac/iOS, Ctrl + V di lainnya. */
export function pasteShortcut(): string {
  const isApple = typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent);
  return isApple ? "⌘ + V" : "Ctrl + V";
}

/**
 * Tangkap gambar dari clipboard (screenshot, "Copy image", atau file yang disalin).
 * Event `paste` sama di semua OS, jadi Ctrl+V dan ⌘+V otomatis didukung.
 * preventDefault hanya dipanggil jika ada gambar — paste teks (mis. di textarea) tetap normal.
 */
export function usePasteImage(onImages: (files: File[]) => void, enabled = true) {
  const cbRef = useRef(onImages);
  cbRef.current = onImages;

  useEffect(() => {
    if (!enabled) return;
    const handler = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith("image/"));
      if (files.length === 0) return;
      e.preventDefault();
      cbRef.current(files);
    };
    document.addEventListener("paste", handler);
    return () => document.removeEventListener("paste", handler);
  }, [enabled]);
}
