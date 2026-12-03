import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Download, ImageIcon, Trash2, TriangleAlert } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import DropZone from "./DropZone";
import { QualitySlider, Select, btnGhost, btnPrimary } from "./bits";
import { pasteShortcut, usePasteImage } from "@/lib/paste";
import {
  FORMAT_EXT,
  FORMAT_LABEL,
  IMAGE_ACCEPT,
  canvasToBlob,
  errorMessage,
  formatSize,
  loadBitmap,
  makeId,
  renderToCanvas,
  sameFormat,
  splitName,
  type OutFormat,
} from "@/lib/image";

const SHORTCUT = pasteShortcut();
const SUPPORTED_TYPES = Object.keys(IMAGE_ACCEPT);

type Mode = "compress" | "convert";
type Choice = "auto" | OutFormat;
type Source = { id: string; file: File; bitmap: ImageBitmap };
type Ok = { id: string; name: string; url: string; size: number; original: number; type: OutFormat };
type Fail = { id: string; name: string; error: string };
type Outcome = Ok | Fail;

/** Compress: PNG→WebP supaya slider kualitas berpengaruh (PNG lossless) dan alpha tetap ada. */
function resolveType(file: File, choice: Choice): OutFormat {
  if (choice !== "auto") return choice;
  const same = sameFormat(file);
  return same === "image/png" ? "image/webp" : same;
}

export default function BatchImageTool({ mode }: { mode: Mode }) {
  const [sources, setSources] = useState<Source[]>([]);
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const [skipped, setSkipped] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [quality, setQuality] = useState(80);
  const [choice, setChoice] = useState<Choice>(mode === "compress" ? "auto" : "image/jpeg");

  const urlsRef = useRef<string[]>([]);
  const sourcesRef = useRef<Source[]>([]);
  sourcesRef.current = sources;

  const onFiles = useCallback(async (files: File[]) => {
    const added: Source[] = [];
    const bad: string[] = [];
    for (const file of files) {
      try {
        added.push({ id: makeId(), file, bitmap: await loadBitmap(file) });
      } catch {
        bad.push(file.name);
      }
    }
    setSkipped(bad);
    if (added.length > 0) setSources((prev) => [...prev, ...added]);
  }, []);

  const onPaste = useCallback(
    (files: File[]) => {
      const imgs = files.filter((f) => SUPPORTED_TYPES.includes(f.type));
      if (imgs.length === 0) {
        setSkipped(["Format clipboard tidak didukung"]);
        return;
      }
      const named = imgs.map((f) => {
        const ext = f.type === "image/jpeg" ? "jpg" : f.type === "image/webp" ? "webp" : "png";
        return new File([f], `pasted-image.${ext}`, { type: f.type });
      });
      void onFiles(named);
    },
    [onFiles],
  );
  usePasteImage(onPaste);

  const remove = (id: string) => {
    setSources((prev) => {
      prev.find((s) => s.id === id)?.bitmap.close();
      return prev.filter((s) => s.id !== id);
    });
  };

  const clearAll = () => {
    sourcesRef.current.forEach((s) => s.bitmap.close());
    setSources([]);
    setSkipped([]);
  };

  // Proses ulang saat file / kualitas / format berubah (debounce biar slider tidak berat).
  useEffect(() => {
    let cancelled = false;
    if (sources.length === 0) {
      urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      urlsRef.current = [];
      setOutcomes({});
      setBusy(false);
      return;
    }
    setBusy(true);
    const timer = setTimeout(async () => {
      const next: Record<string, Outcome> = {};
      const urls: string[] = [];
      for (const s of sources) {
        if (cancelled) break;
        try {
          const type = resolveType(s.file, choice);
          const canvas = renderToCanvas(s.bitmap, s.bitmap.width, s.bitmap.height, type);
          const blob = await canvasToBlob(canvas, type, quality / 100);
          const url = URL.createObjectURL(blob);
          urls.push(url);
          const { base } = splitName(s.file.name);
          const suffix = mode === "compress" ? "-compressed" : "";
          next[s.id] = {
            id: s.id,
            name: `${base}${suffix}.${FORMAT_EXT[type]}`,
            url,
            size: blob.size,
            original: s.file.size,
            type,
          };
        } catch (e) {
          next[s.id] = { id: s.id, name: s.file.name, error: errorMessage(e) };
        }
      }
      if (cancelled) {
        urls.forEach((u) => URL.revokeObjectURL(u));
        return;
      }
      urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      urlsRef.current = urls;
      setOutcomes(next);
      setBusy(false);
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [sources, quality, choice, mode]);

  // Bersihkan saat halaman ditutup.
  useEffect(
    () => () => {
      urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      sourcesRef.current.forEach((s) => s.bitmap.close());
    },
    [],
  );

  const lossy = mode === "compress" || choice !== "image/png";
  const oks = sources.map((s) => outcomes[s.id]).filter((o): o is Ok => !!o && !("error" in o));

  const downloadAll = async () => {
    for (const o of oks) {
      const a = document.createElement("a");
      a.href = o.url;
      a.download = o.name;
      a.click();
      await new Promise((r) => setTimeout(r, 200));
    }
  };

  const formatOptions =
    mode === "compress"
      ? [
          { value: "auto" as Choice, label: "Otomatis (PNG → WebP)" },
          { value: "image/jpeg" as Choice, label: "JPG" },
          { value: "image/webp" as Choice, label: "WebP" },
        ]
      : (Object.keys(FORMAT_LABEL) as OutFormat[]).map((f) => ({ value: f as Choice, label: FORMAT_LABEL[f] }));

  const totalBefore = oks.reduce((a, o) => a + o.original, 0);
  const totalAfter = oks.reduce((a, o) => a + o.size, 0);

  return (
    <>
      <div className="grid gap-6 sm:grid-cols-2 mb-6">
        <Select
          label={mode === "compress" ? "Format output" : "Konversi ke"}
          value={choice}
          onChange={setChoice}
          options={formatOptions}
        />
        {lossy ? (
          <QualitySlider value={quality} onChange={setQuality} />
        ) : (
          <p className="text-xs text-muted-foreground self-end">PNG bersifat lossless — tidak ada pengaturan kualitas.</p>
        )}
      </div>

      <DropZone onFiles={onFiles} accept={IMAGE_ACCEPT} hint={`JPG, PNG, WebP — banyak file sekaligus · atau tekan ${SHORTCUT} untuk paste`} />
      {skipped.length > 0 && (
        <p className="text-xs text-destructive -mt-4 mb-6">Tidak bisa dibaca: {skipped.join(", ")}</p>
      )}
      {busy && <Progress value={null} className="animate-pulse mb-6" />}

      {sources.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="font-semibold text-sm">
              Hasil ({sources.length})
              {mode === "compress" && oks.length > 0 && (
                <span className="ml-2 font-normal text-muted-foreground text-xs">
                  Total {formatSize(totalBefore)} → {formatSize(totalAfter)}
                </span>
              )}
            </h2>
            <div className="flex gap-2">
              {oks.length > 1 && (
                <button className={btnPrimary} onClick={downloadAll}>
                  <Download className="w-3 h-3" /> Download semua
                </button>
              )}
              <button className={btnGhost} onClick={clearAll}>
                <Trash2 className="w-3 h-3" /> Hapus semua
              </button>
            </div>
          </div>

          {sources.map((s) => {
            const o = outcomes[s.id];
            return (
              <Card key={s.id}>
                <CardContent className="py-3 px-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <ImageIcon className="w-5 h-5 text-muted-foreground shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{o && !("error" in o) ? o.name : s.file.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {!o
                          ? "Memproses..."
                          : "error" in o
                            ? <span className="text-destructive">{o.error}</span>
                            : `${formatSize(o.original)} → ${formatSize(o.size)} · ${s.bitmap.width}×${s.bitmap.height}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {o && !("error" in o) && <Delta ok={o} />}
                    {o && !("error" in o) && (
                      <a href={o.url} download={o.name} className={btnPrimary}>
                        <Download className="w-3 h-3" /> Download
                      </a>
                    )}
                    <button onClick={() => remove(s.id)} aria-label="Hapus" className="text-muted-foreground hover:text-destructive">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}

function Delta({ ok }: { ok: Ok }) {
  const pct = Math.round((1 - ok.size / ok.original) * 100);
  if (pct >= 0) {
    return (
      <span className="hidden sm:flex items-center gap-1 text-sm text-green-600 font-medium">
        <CheckCircle2 className="w-4 h-4" /> -{pct}%
      </span>
    );
  }
  return (
    <span className="hidden sm:flex items-center gap-1 text-sm text-amber-600 font-medium" title="Hasil lebih besar dari file asli">
      <TriangleAlert className="w-4 h-4" /> +{Math.abs(pct)}%
    </span>
  );
}
