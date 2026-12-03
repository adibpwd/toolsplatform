import { useCallback, useEffect, useRef, useState } from "react";
import { Download, ImageOff, Trash2 } from "lucide-react";
import { ToolHeader, Select, btnGhost, btnPrimary } from "@/components/tools/bits";
import DropZone from "@/components/tools/DropZone";
import { Progress } from "@/components/ui/progress";
import { pasteShortcut, usePasteImage } from "@/lib/paste";
import { IMAGE_ACCEPT, formatSize, splitName } from "@/lib/image";

const SHORTCUT = pasteShortcut();
type State = "idle" | "processing" | "done" | "error";
type Quality = "isnet_quint8" | "isnet_fp16" | "isnet";

const QUALITY_OPTIONS: { value: Quality; label: string }[] = [
  { value: "isnet_quint8", label: "Cepat (model kecil, ~40 MB)" },
  { value: "isnet_fp16", label: "Seimbang (~80 MB)" },
  { value: "isnet", label: "Terbaik (~160 MB, lebih lambat)" },
];

export default function ImageBackgroundRemovalPage() {
  const [file, setFile] = useState<File | null>(null);
  const [origUrl, setOrigUrl] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultSize, setResultSize] = useState(0);
  const [quality, setQuality] = useState<Quality>("isnet_quint8");
  const [state, setState] = useState<State>("idle");
  const [statusMsg, setStatusMsg] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const origRef = useRef<string | null>(null);
  const resultRef = useRef<string | null>(null);

  const revokeAll = () => {
    if (origRef.current) URL.revokeObjectURL(origRef.current);
    if (resultRef.current) URL.revokeObjectURL(resultRef.current);
    origRef.current = null;
    resultRef.current = null;
  };

  const reset = useCallback(() => {
    revokeAll();
    setFile(null);
    setOrigUrl(null);
    setResultUrl(null);
    setResultSize(0);
    setState("idle");
    setStatusMsg("");
    setProgress(null);
    setError(null);
  }, []);

  const onFiles = useCallback(
    (files: File[]) => {
      const f = files[0];
      if (!f) return;
      reset();
      const url = URL.createObjectURL(f);
      origRef.current = url;
      setFile(f);
      setOrigUrl(url);
    },
    [reset],
  );

  const onPaste = useCallback(
    (files: File[]) => {
      const f = files.find((x) => x.type.startsWith("image/"));
      if (!f) return;
      const ext = f.type === "image/jpeg" ? "jpg" : f.type === "image/webp" ? "webp" : "png";
      onFiles([new File([f], `pasted-image.${ext}`, { type: f.type })]);
    },
    [onFiles],
  );
  usePasteImage(onPaste);

  useEffect(() => () => revokeAll(), []);

  const run = async () => {
    if (!file) return;
    setState("processing");
    setError(null);
    setProgress(null);
    setStatusMsg("Menyiapkan model AI (diunduh sekali, lalu di-cache)…");
    try {
      // Dynamic import: library + ONNX runtime besar, jangan masuk bundle awal.
      const { removeBackground } = await import("@imgly/background-removal");
      const blob = await removeBackground(file, {
        model: quality,
        output: { format: "image/png" },
        progress: (key: string, current: number, total: number) => {
          if (total > 0) setProgress(Math.round((current / total) * 100));
          setStatusMsg(key.startsWith("fetch") ? "Mengunduh model AI…" : "Memproses gambar…");
        },
      });
      if (resultRef.current) URL.revokeObjectURL(resultRef.current);
      const url = URL.createObjectURL(blob);
      resultRef.current = url;
      setResultUrl(url);
      setResultSize(blob.size);
      setState("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Proses gagal.");
      setState("error");
    }
  };

  const busy = state === "processing";
  const outName = file ? `${splitName(file.name).base}-no-bg.png` : "no-bg.png";

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <ToolHeader
        icon={<ImageOff className="w-5 h-5" />}
        title="Background Removal"
        desc="Hapus latar belakang gambar dengan AI. Diproses di browser — gambar tidak diunggah ke mana pun."
      />

      {!file ? (
        <DropZone
          onFiles={onFiles}
          accept={IMAGE_ACCEPT}
          multiple={false}
          hint={`JPG, PNG, WebP — satu file · atau tekan ${SHORTCUT} untuk paste`}
        />
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-2 text-sm">
            <p className="truncate">
              <span className="font-medium">{file.name}</span>{" "}
              <span className="text-muted-foreground">· {formatSize(file.size)}</span>
            </p>
            <button className={btnGhost} onClick={reset} disabled={busy}>
              <Trash2 className="w-3 h-3" /> Ganti gambar
            </button>
          </div>

          <div className="max-w-xs">
            <Select label="Kualitas model" value={quality} onChange={setQuality} options={QUALITY_OPTIONS} />
          </div>

          {busy && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">{statusMsg}</p>
              <Progress value={progress} className={progress == null ? "animate-pulse" : ""} />
            </div>
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex items-center gap-3 flex-wrap">
            <button className={btnPrimary} onClick={run} disabled={busy}>
              {busy ? "Memproses…" : state === "done" ? "Proses ulang" : "Hapus Background"}
            </button>
            {state === "done" && resultUrl && (
              <a href={resultUrl} download={outName} className={btnPrimary}>
                <Download className="w-3 h-3" /> Download {outName}
              </a>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Preview title="Sebelum" src={origUrl} meta={formatSize(file.size)} />
            <Preview title="Sesudah" src={resultUrl} meta={resultUrl ? formatSize(resultSize) : "—"} />
          </div>

          {state === "idle" && (
            <p className="text-xs text-muted-foreground">
              Pemakaian pertama: model AI (~40–160 MB sesuai pilihan) diunduh sekali lalu di-cache di browser.
            </p>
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
      <div className="h-64 flex items-center justify-center rounded-md bg-[repeating-conic-gradient(var(--muted)_0%_25%,transparent_0%_50%)] bg-[length:16px_16px] overflow-hidden">
        {src ? <img src={src} alt={title} className="max-h-full max-w-full object-contain" /> : null}
      </div>
    </div>
  );
}
