import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Palette, Trash2 } from "lucide-react";
import { ToolHeader, btnGhost } from "@/components/tools/bits";
import DropZone from "@/components/tools/DropZone";
import { pasteShortcut, usePasteImage } from "@/lib/paste";
import { IMAGE_ACCEPT, errorMessage, formatSize, loadBitmap } from "@/lib/image";
import { extractPalette, readableOn } from "@/lib/palette";

const SHORTCUT = pasteShortcut();
const SAMPLE_SIDE = 256;

export default function ImageColorPalettePage() {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [pixels, setPixels] = useState<ImageData | null>(null);
  const [count, setCount] = useState(6);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const urlRef = useRef<string | null>(null);
  const timerRef = useRef<number | undefined>(undefined);

  const reset = useCallback(() => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setFile(null);
    setUrl(null);
    setDims(null);
    setPixels(null);
    setError(null);
  }, []);

  const onFiles = useCallback(
    async (files: File[]) => {
      const f = files[0];
      if (!f) return;
      try {
        const bmp = await loadBitmap(f);
        // Perkecil ke sisi maksimal 256 px: cukup untuk statistik warna dan cepat.
        const scale = Math.min(1, SAMPLE_SIDE / Math.max(bmp.width, bmp.height));
        const w = Math.max(1, Math.round(bmp.width * scale));
        const h = Math.max(1, Math.round(bmp.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) throw new Error("Canvas tidak didukung browser ini");
        ctx.drawImage(bmp, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h);
        const dim = { w: bmp.width, h: bmp.height };
        bmp.close();

        reset();
        const objUrl = URL.createObjectURL(f);
        urlRef.current = objUrl;
        setFile(f);
        setUrl(objUrl);
        setDims(dim);
        setPixels(data);
      } catch (e) {
        setError(e instanceof Error && e.message.includes("Canvas") ? errorMessage(e) : "Gambar tidak bisa dibaca.");
      }
    },
    [reset],
  );

  const onPaste = useCallback(
    (files: File[]) => {
      const f = files.find((x) => x.type.startsWith("image/"));
      if (!f) {
        setError("Format gambar dari clipboard tidak didukung.");
        return;
      }
      const ext = f.type === "image/jpeg" ? "jpg" : f.type === "image/webp" ? "webp" : "png";
      void onFiles([new File([f], `pasted-image.${ext}`, { type: f.type })]);
    },
    [onFiles],
  );
  usePasteImage(onPaste);

  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      window.clearTimeout(timerRef.current);
    },
    [],
  );

  const swatches = useMemo(() => (pixels ? extractPalette(pixels, count) : []), [pixels, count]);

  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(null), 1500);
    } catch {
      setError("Gagal menyalin ke clipboard (izin browser?).");
    }
  };

  const allHex = swatches.map((s) => s.hex).join("\n");
  const css = swatches.map((s, i) => `  --color-${i + 1}: ${s.hex};`).join("\n");

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <ToolHeader
        icon={<Palette className="w-5 h-5" />}
        title="Color Palette"
        desc="Ekstrak warna dominan dari gambar. Diproses di browser — gambar tidak diunggah ke mana pun."
      />

      {!file || !url ? (
        <>
          <DropZone
            onFiles={onFiles}
            accept={IMAGE_ACCEPT}
            multiple={false}
            hint={`JPG, PNG, WebP — satu file · atau tekan ${SHORTCUT} untuk paste`}
          />
          {error && <p className="text-xs text-destructive -mt-4">{error}</p>}
        </>
      ) : (
        <div className="space-y-6">
          <p className="text-xs text-muted-foreground -mb-2">
            Tip: tekan{" "}
            <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[11px]">{SHORTCUT}</kbd> untuk
            mengganti dengan gambar dari clipboard.
          </p>
          <div className="flex items-center justify-between gap-2 text-sm">
            <p className="truncate">
              <span className="font-medium">{file.name}</span>{" "}
              <span className="text-muted-foreground">
                · {dims ? `${dims.w}×${dims.h} · ` : ""}
                {formatSize(file.size)}
              </span>
            </p>
            <button className={btnGhost} onClick={reset}>
              <Trash2 className="w-3 h-3" /> Ganti gambar
            </button>
          </div>

          <div className="rounded-xl border p-3 flex items-center justify-center bg-muted/30">
            <img src={url} alt="Gambar sumber" className="max-h-72 max-w-full object-contain rounded-md" />
          </div>

          <div className="max-w-xs">
            <label className="text-sm font-medium mb-2 block">
              Jumlah warna: <span className="text-primary font-bold">{count}</span>
            </label>
            <input
              type="range"
              min={2}
              max={12}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="w-full accent-primary"
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          {swatches.length === 0 ? (
            <p className="text-sm text-muted-foreground">Tidak ada piksel berwarna (gambar transparan penuh?).</p>
          ) : (
            <>
              <div className="flex h-14 overflow-hidden rounded-xl border">
                {swatches.map((s) => (
                  <div key={s.hex} style={{ background: s.hex, flexGrow: s.share, minWidth: 6 }} title={s.hex} />
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {swatches.map((s) => (
                  <button
                    key={s.hex}
                    type="button"
                    onClick={() => copy(s.hex, s.hex)}
                    className="group rounded-xl border overflow-hidden text-left hover:shadow-md transition-shadow focus-visible:ring-2 focus-visible:ring-primary/50 outline-none"
                    title="Klik untuk menyalin hex"
                  >
                    <div
                      className="h-20 flex items-start justify-end p-2"
                      style={{ background: s.hex, color: readableOn(s.rgb) }}
                    >
                      {copied === s.hex ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4 opacity-0 group-hover:opacity-80" />}
                    </div>
                    <div className="p-2.5">
                      <p className="font-mono text-sm font-semibold">{s.hex}</p>
                      <p className="text-[11px] text-muted-foreground">
                        rgb({s.rgb.join(", ")}) · {(s.share * 100).toFixed(1)}%
                      </p>
                    </div>
                  </button>
                ))}
              </div>

              <div className="flex gap-2 flex-wrap">
                <button className={btnGhost} onClick={() => copy(allHex, "all")}>
                  {copied === "all" ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />} Salin semua hex
                </button>
                <button className={btnGhost} onClick={() => copy(`:root {\n${css}\n}`, "css")}>
                  {copied === "css" ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />} Salin sebagai CSS
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
