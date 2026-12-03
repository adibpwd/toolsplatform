import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Copy, Download, RefreshCw, ScanText, Trash2 } from "lucide-react";
import type { Worker } from "tesseract.js";
import DropZone from "@/components/tools/DropZone";
import { ToolHeader, Select, btnGhost, btnPrimary } from "@/components/tools/bits";
import { Progress } from "@/components/ui/progress";
import { IMAGE_ACCEPT, errorMessage, formatSize, splitName } from "@/lib/image";
import { pasteShortcut, usePasteImage } from "@/lib/paste";

const SUPPORTED_TYPES = Object.keys(IMAGE_ACCEPT);
const SHORTCUT = pasteShortcut();

type Lang = "eng" | "ind" | "ind+eng";
const LANG_OPTIONS: { value: Lang; label: string }[] = [
  { value: "ind+eng", label: "Indonesia + English" },
  { value: "ind", label: "Indonesia" },
  { value: "eng", label: "English" },
];

const STATUS_LABEL: Record<string, string> = {
  "loading tesseract core": "Memuat mesin OCR…",
  "initializing tesseract": "Menyiapkan mesin OCR…",
  "loading language traineddata": "Mengunduh data bahasa (hanya sekali)…",
  "initializing api": "Menyiapkan…",
  "recognizing text": "Membaca teks…",
};

type Output = { text: string; confidence: number };

export default function ImageOcrPage() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [lang, setLang] = useState<Lang>("ind+eng");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [confidence, setConfidence] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const workerRef = useRef<{ lang: Lang; worker: Worker } | null>(null);
  const previewRef = useRef<string | null>(null);
  previewRef.current = previewUrl;

  const getWorker = useCallback(async (l: Lang): Promise<Worker> => {
    if (workerRef.current?.lang === l) return workerRef.current.worker;
    await workerRef.current?.worker.terminate();
    workerRef.current = null;
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker(l, 1, {
      logger: (m) => {
        setStatus(STATUS_LABEL[m.status] ?? m.status);
        setProgress(m.status === "recognizing text" ? Math.round(m.progress * 100) : null);
      },
    });
    workerRef.current = { lang: l, worker };
    return worker;
  }, []);

  const run = useCallback(
    async (f: File, l: Lang) => {
      setBusy(true);
      setError(null);
      setStatus("Memulai…");
      setProgress(null);
      try {
        const worker = await getWorker(l);
        const { data } = await worker.recognize(f);
        const out: Output = { text: data.text.trim(), confidence: Math.round(data.confidence) };
        setText(out.text);
        setConfidence(out.confidence);
      } catch (e) {
        setError(`Gagal membaca gambar: ${errorMessage(e)}`);
      } finally {
        setBusy(false);
        setProgress(null);
      }
    },
    [getWorker],
  );

  const onFiles = useCallback(
    (files: File[]) => {
      const f = files[0];
      if (!f) return;
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
      setFile(f);
      setPreviewUrl(URL.createObjectURL(f));
      setText("");
      setConfidence(null);
      void run(f, lang);
    },
    [run, lang],
  );

  // Ctrl+V / ⌘+V: tempel screenshot atau gambar dari clipboard (dinonaktifkan saat sedang memproses).
  const onPaste = useCallback(
    (files: File[]) => {
      const f = files.find((x) => SUPPORTED_TYPES.includes(x.type));
      if (!f) {
        setError("Format gambar dari clipboard tidak didukung (pakai JPG, PNG, atau WebP).");
        return;
      }
      const ext = f.type === "image/jpeg" ? "jpg" : f.type === "image/webp" ? "webp" : "png";
      onFiles([new File([f], `pasted-image.${ext}`, { type: f.type })]);
    },
    [onFiles],
  );
  usePasteImage(onPaste, !busy);

  const reset = () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    setFile(null);
    setPreviewUrl(null);
    setText("");
    setConfidence(null);
    setError(null);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setError("Gagal menyalin — salin manual dari kotak teks.");
    }
  };

  const downloadTxt = () => {
    if (!file) return;
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${splitName(file.name).base}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
      void workerRef.current?.worker.terminate();
    },
    [],
  );

  const confColor =
    confidence === null ? "" : confidence >= 85 ? "text-green-600" : confidence >= 65 ? "text-amber-600" : "text-destructive";

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <ToolHeader
        icon={<ScanText className="w-5 h-5" />}
        title="Image OCR"
        desc="Ekstrak teks dari gambar (screenshot, dokumen, foto). Diproses di browser — gambar tidak diunggah ke mana pun."
      />

      <div className="mb-6 max-w-xs">
        <Select label="Bahasa teks" value={lang} onChange={setLang} options={LANG_OPTIONS} />
      </div>

      {!file ? (
        <DropZone
          onFiles={onFiles}
          accept={IMAGE_ACCEPT}
          multiple={false}
          hint={`JPG, PNG, WebP — satu gambar · atau tekan ${SHORTCUT} untuk paste screenshot`}
        />
      ) : (
        <div className="space-y-5">
          <p className="text-xs text-muted-foreground -mb-2">
            Tip: tekan <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[11px]">{SHORTCUT}</kbd> untuk
            mengganti dengan gambar dari clipboard.
          </p>
          <div className="flex items-center justify-between gap-2 text-sm">
            <p className="truncate">
              <span className="font-medium">{file.name}</span>{" "}
              <span className="text-muted-foreground">· {formatSize(file.size)}</span>
            </p>
            <div className="flex gap-2">
              <button className={btnGhost} onClick={() => void run(file, lang)} disabled={busy}>
                <RefreshCw className="w-3 h-3" /> Scan ulang
              </button>
              <button className={btnGhost} onClick={reset} disabled={busy}>
                <Trash2 className="w-3 h-3" /> Ganti gambar
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border p-3">
              <p className="text-xs font-medium mb-2">Gambar</p>
              <div className="h-72 flex items-center justify-center rounded-md bg-muted/40 overflow-hidden">
                {previewUrl && <img src={previewUrl} alt="Preview" className="max-h-full max-w-full object-contain" />}
              </div>
            </div>

            <div className="rounded-xl border p-3 flex flex-col">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-medium">Hasil teks</p>
                {confidence !== null && !busy && (
                  <span className={`text-xs font-medium ${confColor}`}>Keyakinan {confidence}%</span>
                )}
              </div>
              {busy ? (
                <div className="flex-1 min-h-[18rem] flex flex-col items-center justify-center gap-3 px-4">
                  <p className="text-sm text-muted-foreground text-center">{status}</p>
                  <Progress value={progress} className={progress === null ? "animate-pulse" : ""} />
                  {progress !== null && <p className="text-xs text-muted-foreground">{progress}%</p>}
                </div>
              ) : (
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={error ? "" : "Tidak ada teks terdeteksi."}
                  className="flex-1 min-h-[18rem] w-full resize-y rounded-md border bg-background p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                />
              )}
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          {!busy && text && (
            <div className="flex justify-end gap-2">
              <button className={btnGhost} onClick={copy}>
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />} {copied ? "Tersalin" : "Copy"}
              </button>
              <button className={btnPrimary} onClick={downloadTxt}>
                <Download className="w-3 h-3" /> Download .txt
              </button>
            </div>
          )}
        </div>
      )}
      {!file && error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
