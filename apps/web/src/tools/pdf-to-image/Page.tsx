import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Download, FileArchive, FileImage, Loader2, X } from "lucide-react";
import DropZone from "@/components/tools/DropZone";
import { ToolHeader, Select, QualitySlider } from "@/components/tools/bits";
import { Button } from "@/components/ui/button";
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress";
import {
  MAX_FILE_MB,
  PAGE_LIMIT,
  PAGE_WARN,
  PdfError,
  baseName,
  buildZip,
  downloadBlob,
  fmtBytes,
  loadPdf,
  parsePageRange,
  renderPage,
  type ImageFormat,
  type PageImage,
} from "./pdf";

const DPI_OPTIONS = [
  { value: "72", label: "72 DPI — layar (kecil)" },
  { value: "150", label: "150 DPI — standar" },
  { value: "200", label: "200 DPI — tajam" },
  { value: "300", label: "300 DPI — cetak (besar)" },
];
const FORMAT_OPTIONS: { value: ImageFormat; label: string }[] = [
  { value: "png", label: "PNG (lossless)" },
  { value: "jpeg", label: "JPG (lebih kecil)" },
];

export default function PdfToImagePage() {
  const [file, setFile] = useState<File | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [passwordState, setPasswordState] = useState<null | "need" | "wrong">(null);
  const [password, setPassword] = useState("");

  const [dpi, setDpi] = useState("150");
  const [format, setFormat] = useState<ImageFormat>("png");
  const [quality, setQuality] = useState(90);
  const [rangeText, setRangeText] = useState("");

  const [converting, setConverting] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [results, setResults] = useState<PageImage[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [convertError, setConvertError] = useState<string | null>(null);
  const [zipPct, setZipPct] = useState<number | null>(null);

  const pdfRef = useRef<PDFDocumentProxy | null>(null);
  const cancelRef = useRef(false);
  const loadToken = useRef(0);
  const urlsRef = useRef<string[]>([]);

  const clearResults = useCallback(() => {
    urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    urlsRef.current = [];
    setResults([]);
    setNotes([]);
    setConvertError(null);
  }, []);

  const disposePdf = useCallback(() => {
    const doc = pdfRef.current;
    pdfRef.current = null;
    if (doc) void doc.loadingTask.destroy();
  }, []);

  useEffect(
    () => () => {
      cancelRef.current = true;
      loadToken.current++;
      urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      urlsRef.current = [];
      const doc = pdfRef.current;
      pdfRef.current = null;
      if (doc) void doc.loadingTask.destroy();
    },
    [],
  );

  const openPdf = useCallback(
    async (f: File, pw?: string) => {
      const token = ++loadToken.current;
      setLoading(true);
      setLoadError(null);
      try {
        const doc = await loadPdf(f, pw);
        if (token !== loadToken.current) {
          void doc.loadingTask.destroy();
          return;
        }
        disposePdf();
        pdfRef.current = doc;
        setNumPages(doc.numPages);
        setPasswordState(null);
      } catch (e) {
        if (token !== loadToken.current) return;
        const err = e instanceof PdfError ? e : new PdfError("unknown", "Gagal membuka PDF.");
        if (err.kind === "need-password" || err.kind === "wrong-password") {
          setPasswordState(err.kind === "need-password" ? "need" : "wrong");
        } else {
          setLoadError(err.message);
          setFile(null);
          setPasswordState(null);
        }
      } finally {
        if (token === loadToken.current) setLoading(false);
      }
    },
    [disposePdf],
  );

  const handleFiles = useCallback(
    (files: File[]) => {
      const f = files[0];
      if (!f) return;
      cancelRef.current = true;
      disposePdf();
      clearResults();
      setNumPages(0);
      setRangeText("");
      setPassword("");
      setPasswordState(null);
      setFile(f);
      void openPdf(f);
    },
    [clearResults, disposePdf, openPdf],
  );

  const reset = () => {
    loadToken.current++;
    cancelRef.current = true;
    disposePdf();
    clearResults();
    setFile(null);
    setNumPages(0);
    setRangeText("");
    setPassword("");
    setPasswordState(null);
    setLoadError(null);
    setLoading(false);
  };

  const selection = useMemo(() => {
    if (numPages === 0) return { pages: [] as number[], error: null as string | null };
    try {
      return { pages: parsePageRange(rangeText, numPages), error: null };
    } catch (e) {
      return { pages: [] as number[], error: e instanceof Error ? e.message : "Rentang tidak valid." };
    }
  }, [rangeText, numPages]);

  const selected = selection.pages.length;
  const tooMany = selected > PAGE_LIMIT;
  const heavy = !tooMany && (selected > PAGE_WARN || (Number(dpi) >= 300 && selected > 20));
  const ext = format === "png" ? "png" : "jpg";

  const convert = async () => {
    const doc = pdfRef.current;
    if (!doc || !file || selection.error || tooMany || selected === 0) return;
    const pages = selection.pages;
    const pad = Math.max(2, String(doc.numPages).length);
    const base = baseName(file.name);

    clearResults();
    cancelRef.current = false;
    setConverting(true);
    setProgress({ done: 0, total: pages.length });

    const out: PageImage[] = [];
    const failed: number[] = [];
    let clamped = false;
    for (let i = 0; i < pages.length; i++) {
      if (cancelRef.current) break;
      const n = pages[i];
      try {
        const r = await renderPage(doc, n, { dpi: Number(dpi), format, quality: quality / 100 });
        if (cancelRef.current && pdfRef.current !== doc) break;
        if (r.clamped) clamped = true;
        const thumbUrl = URL.createObjectURL(r.thumb);
        urlsRef.current.push(thumbUrl);
        out.push({
          page: n,
          name: `${base}-page-${String(n).padStart(pad, "0")}.${ext}`,
          blob: r.blob,
          thumbUrl,
          width: r.width,
          height: r.height,
        });
        setResults([...out]);
      } catch {
        failed.push(n);
      }
      setProgress({ done: i + 1, total: pages.length });
      await new Promise((resolve) => setTimeout(resolve, 0)); // beri napas ke UI
    }

    if (pdfRef.current !== doc) {
      setConverting(false); // file diganti/di-reset saat berjalan; hasil lama sudah dibersihkan
      return;
    }
    const nn: string[] = [];
    if (cancelRef.current) nn.push(`Dibatalkan — ${out.length} dari ${pages.length} halaman sudah selesai.`);
    if (failed.length) nn.push(`Halaman ${failed.join(", ")} gagal dirender dan dilewati.`);
    if (clamped) nn.push("Resolusi sebagian halaman diturunkan otomatis agar tidak melebihi batas canvas browser.");
    setNotes(nn);
    setConverting(false);
  };

  const downloadZip = async () => {
    if (!file || results.length === 0) return;
    setZipPct(0);
    try {
      const zip = await buildZip(results, setZipPct);
      downloadBlob(zip, `${baseName(file.name)}-images.zip`);
    } catch {
      setConvertError("Gagal membuat ZIP. Coba unduh gambar satu per satu.");
    } finally {
      setZipPct(null);
    }
  };

  const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
  const ready = !!file && numPages > 0 && !loading && !passwordState;

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <ToolHeader
        icon={<FileImage className="w-5 h-5" />}
        title="PDF to Image"
        desc="Ubah halaman PDF jadi PNG atau JPG. Diproses sepenuhnya di browser — file tidak pernah keluar dari perangkatmu."
      />

      {!file && (
        <DropZone
          onFiles={handleFiles}
          accept={{ "application/pdf": [".pdf"] }}
          multiple={false}
          maxSizeMB={MAX_FILE_MB}
          hint={`PDF, maks ${MAX_FILE_MB} MB`}
        />
      )}

      {loadError && <p role="alert" className="text-sm text-destructive mb-4">{loadError}</p>}

      {file && (
        <div className="border rounded-xl p-4 mb-6 flex items-center gap-3">
          <FileImage className="w-5 h-5 text-primary shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium truncate">{file.name}</p>
            <p className="text-xs text-muted-foreground">
              {fmtBytes(file.size)}
              {numPages > 0 && ` · ${numPages} halaman`}
              {loading && " · membuka…"}
            </p>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={reset} disabled={converting} aria-label="Ganti file">
            <X />
          </Button>
        </div>
      )}

      {file && passwordState && (
        <div className="border rounded-xl p-4 mb-6">
          <p className="text-sm font-medium mb-2">
            {passwordState === "wrong" ? "Password salah. Coba lagi." : "PDF ini dilindungi password."}
          </p>
          <div className="flex gap-2">
            <input
              type="password"
              value={password}
              autoFocus
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && password && void openPdf(file, password)}
              placeholder="Masukkan password"
              aria-label="Password PDF"
              className="flex-1 h-9 rounded-md border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            />
            <Button onClick={() => void openPdf(file, password)} disabled={!password || loading}>
              {loading ? <Loader2 className="animate-spin" /> : "Buka"}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2">Password hanya dipakai di browser ini.</p>
        </div>
      )}

      {ready && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 mb-4">
            <Select label="Format" value={format} onChange={setFormat} options={FORMAT_OPTIONS} />
            <Select label="Resolusi" value={dpi} onChange={setDpi} options={DPI_OPTIONS} />
          </div>
          {format === "jpeg" && (
            <div className="mb-4">
              <QualitySlider value={quality} onChange={setQuality} min={50} max={100} />
            </div>
          )}
          <div className="mb-4">
            <label htmlFor="page-range" className="text-sm font-medium mb-2 block">
              Halaman <span className="text-muted-foreground font-normal">(kosong = semua)</span>
            </label>
            <input
              id="page-range"
              value={rangeText}
              onChange={(e) => setRangeText(e.target.value)}
              placeholder={`Contoh: 1-3, 5, 8-${Math.max(numPages, 8)}`}
              disabled={converting}
              className="w-full h-9 rounded-md border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            />
            {selection.error ? (
              <p role="alert" className="text-xs text-destructive mt-1">{selection.error}</p>
            ) : (
              <p className="text-xs text-muted-foreground mt-1">
                {selected} dari {numPages} halaman dipilih
              </p>
            )}
            {tooMany && (
              <p role="alert" className="text-xs text-destructive mt-1">
                Maksimal {PAGE_LIMIT} halaman per proses. Pilih rentang yang lebih kecil.
              </p>
            )}
            {heavy && (
              <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                Banyak halaman / resolusi tinggi butuh waktu dan memori besar. Turunkan resolusi bila tab terasa berat.
              </p>
            )}
          </div>

          <div className="flex gap-2 mb-6">
            <Button onClick={() => void convert()} disabled={converting || !!selection.error || tooMany || selected === 0}>
              {converting && <Loader2 className="animate-spin" />}
              {converting ? "Memproses…" : `Konversi ${selected} halaman`}
            </Button>
            {converting && (
              <Button variant="outline" onClick={() => (cancelRef.current = true)}>
                Batal
              </Button>
            )}
          </div>
        </>
      )}

      {converting && (
        <Progress value={pct} className="mb-6">
          <ProgressLabel>
            Halaman {progress.done} / {progress.total}
          </ProgressLabel>
          <ProgressValue />
        </Progress>
      )}

      {convertError && <p role="alert" className="text-sm text-destructive mb-4">{convertError}</p>}
      {notes.map((n) => (
        <p key={n} className="text-xs text-amber-600 dark:text-amber-400 mb-2">{n}</p>
      ))}

      {results.length > 0 && (
        <section aria-label="Hasil">
          <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
            <p className="text-sm font-medium" data-testid="result-count">
              {results.length} gambar
            </p>
            {!converting && results.length > 1 && (
              <Button onClick={() => void downloadZip()} disabled={zipPct !== null}>
                {zipPct !== null ? <Loader2 className="animate-spin" /> : <FileArchive />}
                {zipPct !== null ? `Membuat ZIP ${zipPct}%` : "Download semua (ZIP)"}
              </Button>
            )}
          </div>
          <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3 items-start">
            {results.map((r) => (
              <li key={r.page} className="border rounded-lg p-2 flex flex-col gap-2">
                <img
                  src={r.thumbUrl}
                  alt={`Halaman ${r.page}`}
                  className="w-full h-auto rounded bg-white"
                  loading="lazy"
                  decoding="async"
                />
                <div className="text-xs text-muted-foreground">
                  Halaman {r.page} · {r.width}×{r.height} · {fmtBytes(r.blob.size)}
                </div>
                <Button variant="outline" size="sm" onClick={() => downloadBlob(r.blob, r.name)} disabled={converting}>
                  <Download /> Download
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
