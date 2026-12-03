import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Link2, Link2Off, Maximize2, Trash2 } from "lucide-react";
import { ToolHeader, QualitySlider, Select, btnGhost, btnPrimary } from "@/components/tools/bits";
import DropZone from "@/components/tools/DropZone";
import { Progress } from "@/components/ui/progress";
import { pasteShortcut, usePasteImage } from "@/lib/paste";
import {
  FORMAT_EXT,
  FORMAT_LABEL,
  IMAGE_ACCEPT,
  canvasToBlob,
  errorMessage,
  formatSize,
  loadBitmap,
  renderToCanvas,
  sameFormat,
  splitName,
  type OutFormat,
} from "@/lib/image";

const MAX_SIDE = 8192;
const SHORTCUT = pasteShortcut();
type Choice = "same" | OutFormat;
type Result = { url: string; size: number; type: OutFormat; width: number; height: number; name: string };

const toDim = (s: string) => {
  const n = parseInt(s, 10);
  return Number.isFinite(n) && n >= 1 && n <= MAX_SIDE ? n : null;
};

export default function ImageResizePage() {
  const [file, setFile] = useState<File | null>(null);
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [origUrl, setOrigUrl] = useState<string | null>(null);
  const [wStr, setWStr] = useState("");
  const [hStr, setHStr] = useState("");
  const [lock, setLock] = useState(true);
  const [choice, setChoice] = useState<Choice>("same");
  const [quality, setQuality] = useState(90);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resultUrlRef = useRef<string | null>(null);
  const bitmapRef = useRef<ImageBitmap | null>(null);
  const origUrlRef = useRef<string | null>(null);
  bitmapRef.current = bitmap;
  origUrlRef.current = origUrl;

  const reset = useCallback(() => {
    bitmapRef.current?.close();
    if (origUrlRef.current) URL.revokeObjectURL(origUrlRef.current);
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    resultUrlRef.current = null;
    setFile(null);
    setBitmap(null);
    setOrigUrl(null);
    setResult(null);
    setError(null);
    setWStr("");
    setHStr("");
  }, []);

  const onFiles = useCallback(
    async (files: File[]) => {
      const f = files[0];
      if (!f) return;
      try {
        const bmp = await loadBitmap(f);
        reset();
        setFile(f);
        setBitmap(bmp);
        setOrigUrl(URL.createObjectURL(f));
        setWStr(String(bmp.width));
        setHStr(String(bmp.height));
      } catch {
        setError("Gambar tidak bisa dibaca.");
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

  const setBoth = (w: number, h: number) => {
    setWStr(String(Math.max(1, Math.round(w))));
    setHStr(String(Math.max(1, Math.round(h))));
  };
  const onWidth = (v: string) => {
    setWStr(v);
    const n = parseInt(v, 10);
    if (lock && bitmap && n > 0) setHStr(String(Math.max(1, Math.round((n * bitmap.height) / bitmap.width))));
  };
  const onHeight = (v: string) => {
    setHStr(v);
    const n = parseInt(v, 10);
    if (lock && bitmap && n > 0) setWStr(String(Math.max(1, Math.round((n * bitmap.width) / bitmap.height))));
  };
  const preset = (pct: number) => {
    if (bitmap) setBoth((bitmap.width * pct) / 100, (bitmap.height * pct) / 100);
  };

  const w = toDim(wStr);
  const h = toDim(hStr);
  const type: OutFormat | null = file ? (choice === "same" ? sameFormat(file) : choice) : null;

  // Render ulang (debounce) tiap dimensi / format / kualitas berubah.
  useEffect(() => {
    if (!bitmap || !file || !type || !w || !h) {
      setResult(null);
      return;
    }
    let cancelled = false;
    setBusy(true);
    const timer = setTimeout(async () => {
      try {
        const canvas = renderToCanvas(bitmap, w, h, type);
        const blob = await canvasToBlob(canvas, type, quality / 100);
        if (cancelled) return;
        const url = URL.createObjectURL(blob);
        if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
        resultUrlRef.current = url;
        const { base } = splitName(file.name);
        setResult({ url, size: blob.size, type, width: w, height: h, name: `${base}-${w}x${h}.${FORMAT_EXT[type]}` });
        setError(null);
      } catch (e) {
        if (!cancelled) {
          setResult(null);
          setError(errorMessage(e));
        }
      } finally {
        if (!cancelled) setBusy(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [bitmap, file, type, w, h, quality]);

  useEffect(
    () => () => {
      bitmapRef.current?.close();
      if (origUrlRef.current) URL.revokeObjectURL(origUrlRef.current);
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    },
    [],
  );

  const invalid = (wStr !== "" && !w) || (hStr !== "" && !h);

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <ToolHeader
        icon={<Maximize2 className="w-5 h-5" />}
        title="Image Resize"
        desc="Ubah dimensi gambar dengan preview sebelum/sesudah. Diproses di browser — file tidak diunggah ke mana pun."
      />

      {!file || !bitmap ? (
        <>
          <DropZone onFiles={onFiles} accept={IMAGE_ACCEPT} multiple={false} hint={`JPG, PNG, WebP — satu file · atau tekan ${SHORTCUT} untuk paste`} />
          {error && <p className="text-xs text-destructive -mt-4">{error}</p>}
        </>
      ) : (
        <div className="space-y-6">
          <p className="text-xs text-muted-foreground -mb-2">
            Tip: tekan <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[11px]">{SHORTCUT}</kbd> untuk mengganti dengan gambar dari clipboard.
          </p>
          <div className="flex items-center justify-between gap-2 text-sm">
            <p className="truncate">
              <span className="font-medium">{file.name}</span>{" "}
              <span className="text-muted-foreground">
                · {bitmap.width}×{bitmap.height} · {formatSize(file.size)}
              </span>
            </p>
            <button className={btnGhost} onClick={reset}>
              <Trash2 className="w-3 h-3" /> Ganti gambar
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_auto_1fr] items-end">
            <div>
              <label className="text-sm font-medium mb-2 block">Lebar (px)</label>
              <input
                inputMode="numeric"
                value={wStr}
                onChange={(e) => onWidth(e.target.value.replace(/\D/g, ""))}
                className="w-full h-9 rounded-md border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              />
            </div>
            <button
              type="button"
              onClick={() => setLock((l) => !l)}
              title={lock ? "Aspect ratio terkunci" : "Aspect ratio bebas"}
              aria-pressed={lock}
              className={`h-9 w-9 rounded-md border flex items-center justify-center hover:bg-muted ${lock ? "text-primary border-primary/50" : "text-muted-foreground"}`}
            >
              {lock ? <Link2 className="w-4 h-4" /> : <Link2Off className="w-4 h-4" />}
            </button>
            <div>
              <label className="text-sm font-medium mb-2 block">Tinggi (px)</label>
              <input
                inputMode="numeric"
                value={hStr}
                onChange={(e) => onHeight(e.target.value.replace(/\D/g, ""))}
                className="w-full h-9 rounded-md border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
              />
            </div>
          </div>
          {invalid && <p className="text-xs text-destructive -mt-3">Dimensi harus 1–{MAX_SIDE} px.</p>}

          <div className="flex gap-2 flex-wrap">
            {[25, 50, 75, 100].map((p) => (
              <button key={p} className={btnGhost} onClick={() => preset(p)}>
                {p}%
              </button>
            ))}
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <Select
              label="Format output"
              value={choice}
              onChange={setChoice}
              options={[
                { value: "same", label: `Sama seperti asli (${FORMAT_LABEL[sameFormat(file)]})` },
                { value: "image/jpeg", label: "JPG" },
                { value: "image/png", label: "PNG" },
                { value: "image/webp", label: "WebP" },
              ]}
            />
            {type !== "image/png" ? (
              <QualitySlider value={quality} onChange={setQuality} min={10} max={100} />
            ) : (
              <p className="text-xs text-muted-foreground self-end">PNG bersifat lossless — tidak ada pengaturan kualitas.</p>
            )}
          </div>

          {busy && <Progress value={null} className="animate-pulse" />}
          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="grid gap-4 sm:grid-cols-2">
            <Preview title="Sebelum" src={origUrl} meta={`${bitmap.width}×${bitmap.height} · ${formatSize(file.size)}`} />
            <Preview
              title="Sesudah"
              src={result?.url ?? null}
              meta={result ? `${result.width}×${result.height} · ${formatSize(result.size)}` : "—"}
            />
          </div>

          {result && (
            <div className="flex justify-end">
              <a href={result.url} download={result.name} className={btnPrimary}>
                <Download className="w-3 h-3" /> Download {result.name}
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Preview({ title, src, meta }: { title: string; src: string | null; meta: string }) {
  return (
    <div className="rounded-xl border p-3">
      <p className="text-xs font-medium mb-2">
        {title} <span className="text-muted-foreground font-normal">· {meta}</span>
      </p>
      <div className="h-56 flex items-center justify-center rounded-md bg-[repeating-conic-gradient(var(--muted)_0%_25%,transparent_0%_50%)] bg-[length:16px_16px] overflow-hidden">
        {src ? <img src={src} alt={title} className="max-h-full max-w-full object-contain" /> : null}
      </div>
    </div>
  );
}
