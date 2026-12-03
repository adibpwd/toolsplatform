/**
 * tools/pdf-split/Page.tsx
 * Halaman PDF Split — 100% client-side, tidak ada upload ke server.
 */
import { useState, useCallback, useRef } from "react";
import { Scissors, Download, AlertCircle, FileText, X } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import DropZone from "@/components/tools/DropZone";
import { ToolHeader } from "@/components/tools/bits";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { parseRanges } from "./pdfUtils";
import { splitPdf, packZip } from "./splitWorker";
import type { SplitResult } from "./splitWorker";

const MAX_SIZE_MB = 100;
const MAX_PAGES_WARN = 500;

type Status = "idle" | "loading" | "ready" | "processing" | "done" | "error";

export default function PdfSplitPage() {
  const [file, setFile] = useState<File | null>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [rangeInput, setRangeInput] = useState("");
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [results, setResults] = useState<SplitResult[]>([]);
  const [pageWarning, setPageWarning] = useState<string | null>(null);
  const fileBytesRef = useRef<ArrayBuffer | null>(null);

  /* ── File Drop ── */
  const handleFiles = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setStatus("loading");
    setFile(f);
    setRangeInput("");
    setRangeError(null);
    setResults([]);
    setErrorMsg(null);
    setPageWarning(null);

    try {
      const bytes = await f.arrayBuffer();
      let doc: PDFDocument;
      try {
        doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes("encrypt") || msg.includes("password")) {
          throw new Error("PDF terenkripsi. Hapus password terlebih dahulu lalu coba lagi.");
        }
        throw new Error("File tidak dapat dibaca sebagai PDF. Pastikan file tidak rusak.");
      }

      const n = doc.getPageCount();
      fileBytesRef.current = bytes;
      setTotalPages(n);
      setStatus("ready");

      if (n > MAX_PAGES_WARN) {
        setPageWarning(
          `PDF ini memiliki ${n} halaman. Proses mungkin memakan waktu beberapa detik.`
        );
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal membaca file.");
      setStatus("error");
    }
  }, []);

  /* ── Reset ── */
  const reset = () => {
    setFile(null);
    setTotalPages(0);
    setRangeInput("");
    setRangeError(null);
    setResults([]);
    setErrorMsg(null);
    setStatus("idle");
    setPageWarning(null);
    fileBytesRef.current = null;
  };

  /* ── Validate range on change ── */
  const handleRangeChange = (val: string) => {
    setRangeInput(val);
    if (!val.trim()) { setRangeError(null); return; }
    try {
      parseRanges(val, totalPages);
      setRangeError(null);
    } catch (e: unknown) {
      setRangeError(e instanceof Error ? e.message : "Rentang tidak valid.");
    }
  };

  /* ── Split ── */
  const handleSplit = async () => {
    if (!fileBytesRef.current || !file) return;
    setRangeError(null);

    let ranges;
    try {
      ranges = parseRanges(rangeInput, totalPages);
    } catch (e: unknown) {
      setRangeError(e instanceof Error ? e.message : "Rentang tidak valid.");
      return;
    }

    setStatus("processing");
    setProgress(0);
    setResults([]);
    setErrorMsg(null);

    try {
      const baseName = file.name.replace(/\.pdf$/i, "");
      const parts = await splitPdf(
        fileBytesRef.current,
        ranges,
        baseName,
        (pct) => setProgress(pct)
      );
      setResults(parts);
      setStatus("done");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memproses PDF.");
      setStatus("error");
    }
  };

  /* ── Download single ── */
  const downloadOne = (r: SplitResult) => {
    const blob = new Blob([r.bytes.buffer as ArrayBuffer], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = r.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ── Download all as ZIP ── */
  const downloadAll = async () => {
    const zip = await packZip(results);
    const url = URL.createObjectURL(zip);
    const a = document.createElement("a");
    a.href = url;
    const baseName = file?.name.replace(/\.pdf$/i, "") ?? "pdf-split";
    a.download = `${baseName}-split.zip`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* ── Render ── */
  const isProcessing = status === "processing";
  const canSplit =
    status === "ready" || status === "done" || status === "error";

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <ToolHeader
        icon={<Scissors className="w-6 h-6" />}
        title="PDF Split"
        desc="Pisah halaman PDF berdasarkan rentang — semuanya di browser, tidak ada yang dikirim ke server."
      />

      {/* Drop zone — tampil bila belum ada file atau setelah reset */}
      {status === "idle" && (
        <DropZone
          onFiles={handleFiles}
          accept={{ "application/pdf": [".pdf"] }}
          multiple={false}
          hint={`Maks ${MAX_SIZE_MB} MB · PDF saja`}
          maxSizeMB={MAX_SIZE_MB}
        />
      )}

      {/* Loading indicator */}
      {status === "loading" && (
        <div className="text-center py-10 text-muted-foreground text-sm animate-pulse">
          Membaca PDF…
        </div>
      )}

      {/* File info + range input */}
      {(status === "ready" || status === "done" || status === "error" || isProcessing) && file && (
        <div className="space-y-5">
          {/* File card */}
          <div className="flex items-center gap-3 p-3 border rounded-lg bg-muted/30">
            <FileText className="w-5 h-5 text-muted-foreground shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{file.name}</p>
              <p className="text-xs text-muted-foreground">
                {totalPages} halaman · {(file.size / 1024 / 1024).toFixed(2)} MB
              </p>
            </div>
            <button
              onClick={reset}
              disabled={isProcessing}
              className="text-muted-foreground hover:text-foreground transition-colors disabled:opacity-40"
              aria-label="Hapus file"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Page count warning */}
          {pageWarning && (
            <div className="flex gap-2 text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{pageWarning}</span>
            </div>
          )}

          {/* Range input */}
          <div>
            <label className="text-sm font-medium block mb-1.5">
              Rentang halaman
            </label>
            <input
              type="text"
              value={rangeInput}
              onChange={(e) => handleRangeChange(e.target.value)}
              placeholder="cth: 1-3, 5, 7-9"
              disabled={isProcessing}
              className={`w-full h-9 rounded-md border bg-background px-3 text-sm outline-none
                focus-visible:ring-2 focus-visible:ring-primary/50 disabled:opacity-50
                ${rangeError ? "border-destructive" : ""}`}
            />
            {rangeError ? (
              <p className="text-xs text-destructive mt-1 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> {rangeError}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground mt-1">
                Gunakan koma untuk memisahkan beberapa rentang. Contoh: <code className="bg-muted px-1 rounded">1-3, 5, 7-9</code>
              </p>
            )}
          </div>

          {/* Split button */}
          <Button
            onClick={handleSplit}
            disabled={!canSplit || isProcessing || !!rangeError || !rangeInput.trim()}
            className="w-full"
          >
            <Scissors className="w-4 h-4 mr-2" />
            {isProcessing ? "Memproses…" : "Pisah PDF"}
          </Button>

          {/* Progress */}
          {isProcessing && (
            <div className="space-y-1">
              <Progress value={progress} className="h-2" />
              <p className="text-xs text-muted-foreground text-right">{progress}%</p>
            </div>
          )}

          {/* Error */}
          {status === "error" && errorMsg && (
            <div className="flex gap-2 text-sm text-destructive bg-destructive/10 border border-destructive/30 rounded-lg px-3 py-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>
      )}

      {/* Results */}
      {status === "done" && results.length > 0 && (
        <div className="mt-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">
              {results.length} file hasil
            </h2>
            {results.length > 1 && (
              <Button variant="outline" size="sm" onClick={downloadAll}>
                <Download className="w-3.5 h-3.5 mr-1.5" />
                Unduh semua (.zip)
              </Button>
            )}
          </div>

          <ul className="space-y-2">
            {results.map((r) => (
              <li
                key={r.name}
                className="flex items-center gap-3 p-3 border rounded-lg hover:bg-muted/30 transition-colors"
              >
                <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className="flex-1 text-sm truncate">{r.name}</span>
                <span className="text-xs text-muted-foreground shrink-0">
                  {(r.bytes.byteLength / 1024).toFixed(0)} KB
                </span>
                <button
                  onClick={() => downloadOne(r)}
                  className="text-primary hover:text-primary/80 transition-colors"
                  aria-label={`Unduh ${r.name}`}
                >
                  <Download className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>

          <p className="text-xs text-muted-foreground text-center pt-2">
            🔒 File diproses sepenuhnya di browser. Tidak ada data yang dikirim ke server.
          </p>
        </div>
      )}
    </div>
  );
}
