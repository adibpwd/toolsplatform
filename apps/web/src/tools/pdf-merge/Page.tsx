import { useState, useCallback, useRef } from "react";
import { PDFDocument } from "pdf-lib";
import { FileText, Trash2, ArrowUp, ArrowDown, Download, Loader2, AlertCircle, CheckCircle2, GripVertical } from "lucide-react";
import DropZone from "../../components/tools/DropZone";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";

interface PdfFile {
  id: string;
  file: File;
  name: string;
  pageCount: number | null;
  error: string | null;
}

type MergeState = "idle" | "processing" | "done" | "error";

const MAX_FILES = 20;
const MAX_TOTAL_MB = 200;

export default function PdfMergePage() {
  const [files, setFiles] = useState<PdfFile[]>([]);
  const [mergeState, setMergeState] = useState<MergeState>("idle");
  const [mergeError, setMergeError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [outputSize, setOutputSize] = useState<number>(0);
  const dragItem = useRef<number | null>(null);
  const dragOver = useRef<number | null>(null);

  // Validasi dan baca metadata PDF
  const validateAndReadPdf = useCallback(async (file: File): Promise<PdfFile> => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    try {
      const buf = await file.arrayBuffer();
      const doc = await PDFDocument.load(buf, { ignoreEncryption: false });
      return { id, file, name: file.name, pageCount: doc.getPageCount(), error: null };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      const isEncrypted =
        msg.includes("encrypted") || msg.includes("password") || msg.includes("encrypt");
      return {
        id,
        file,
        name: file.name,
        pageCount: null,
        error: isEncrypted
          ? "File terenkripsi — hapus password dulu sebelum di-merge."
          : "File rusak atau bukan PDF yang valid.",
      };
    }
  }, []);

  const handleDrop = useCallback(
    async (dropped: File[]) => {
      const totalBefore = files.reduce((s, f) => s + f.file.size, 0);
      const totalDropped = dropped.reduce((s, f) => s + f.size, 0);
      const totalMB = (totalBefore + totalDropped) / (1024 * 1024);

      if (files.length + dropped.length > MAX_FILES) {
        return; // DropZone sudah reject kalau sudah > MAX_FILES di maxFiles prop
      }
      if (totalMB > MAX_TOTAL_MB) {
        setMergeError(`Total file melebihi ${MAX_TOTAL_MB} MB. Kurangi jumlah file.`);
        return;
      }

      setMergeError(null);
      setOutputUrl(null);
      setMergeState("idle");

      const results = await Promise.all(dropped.map(validateAndReadPdf));
      setFiles((prev) => [...prev, ...results]);
    },
    [files, validateAndReadPdf],
  );

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
    setOutputUrl(null);
    setMergeState("idle");
  };

  const moveFile = (idx: number, dir: -1 | 1) => {
    setFiles((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
    setOutputUrl(null);
    setMergeState("idle");
  };

  // Drag-and-drop reorder
  const onDragStart = (idx: number) => { dragItem.current = idx; };
  const onDragEnter = (idx: number) => { dragOver.current = idx; };
  const onDragEnd = () => {
    if (dragItem.current === null || dragOver.current === null) return;
    if (dragItem.current === dragOver.current) return;
    setFiles((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragItem.current!, 1);
      next.splice(dragOver.current!, 0, moved);
      return next;
    });
    dragItem.current = null;
    dragOver.current = null;
    setOutputUrl(null);
    setMergeState("idle");
  };

  const mergePdfs = async () => {
    const valid = files.filter((f) => !f.error);
    if (valid.length < 2) {
      setMergeError("Tambahkan minimal 2 PDF yang valid untuk digabung.");
      return;
    }

    setMergeState("processing");
    setMergeError(null);
    setProgress(0);
    if (outputUrl) URL.revokeObjectURL(outputUrl);
    setOutputUrl(null);

    try {
      const merged = await PDFDocument.create();
      for (let i = 0; i < valid.length; i++) {
        setProgress(Math.round((i / valid.length) * 90));
        const buf = await valid[i].file.arrayBuffer();
        const src = await PDFDocument.load(buf);
        const indices = src.getPageIndices();
        const copied = await merged.copyPages(src, indices);
        copied.forEach((p) => merged.addPage(p));
        // Yield ke event loop agar UI tidak freeze
        await new Promise((r) => setTimeout(r, 0));
      }
      setProgress(95);
      const bytes: Uint8Array<ArrayBuffer> = await merged.save() as Uint8Array<ArrayBuffer>;
      setProgress(100);
      const blob = new Blob([bytes], { type: "application/pdf" });
      setOutputUrl(URL.createObjectURL(blob));
      setOutputSize(bytes.byteLength);
      setMergeState("done");
    } catch (err: unknown) {
      setMergeError(`Gagal menggabung: ${err instanceof Error ? err.message : String(err)}`);
      setMergeState("error");
    }
  };

  const downloadResult = () => {
    if (!outputUrl) return;
    const a = document.createElement("a");
    a.href = outputUrl;
    a.download = "merged.pdf";
    a.click();
  };

  const totalPages = files.filter((f) => !f.error).reduce((s, f) => s + (f.pageCount ?? 0), 0);
  const hasError = files.some((f) => f.error);
  const validCount = files.filter((f) => !f.error).length;

  return (
    <div className="max-w-2xl mx-auto py-8 px-4">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-1">
          <FileText className="w-6 h-6 text-primary" />
          <h1 className="text-2xl font-semibold">PDF Merge</h1>
          <Badge variant="secondary">Processed locally</Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Gabung beberapa PDF jadi satu. File tidak dikirim ke server.
        </p>
      </div>

      {/* DropZone */}
      <DropZone
        onFiles={handleDrop}
        accept={{ "application/pdf": [".pdf"] }}
        multiple
        hint={`Maks ${MAX_FILES} file, total ${MAX_TOTAL_MB} MB`}
        maxSizeMB={MAX_TOTAL_MB}
        disabled={mergeState === "processing"}
      />

      {/* Error global */}
      {mergeError && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-destructive/50 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{mergeError}</span>
        </div>
      )}

      {/* File list */}
      {files.length > 0 && (
        <div className="mb-6 space-y-2">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-medium text-muted-foreground">
              {files.length} file · {totalPages} halaman total
            </p>
            <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive"
              onClick={() => { setFiles([]); setOutputUrl(null); setMergeState("idle"); }}>
              Hapus semua
            </Button>
          </div>

          {files.map((f, idx) => (
            <div
              key={f.id}
              draggable
              onDragStart={() => onDragStart(idx)}
              onDragEnter={() => onDragEnter(idx)}
              onDragEnd={onDragEnd}
              onDragOver={(e) => e.preventDefault()}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 bg-card transition-opacity
                ${f.error ? "border-destructive/50 bg-destructive/5" : "border-border"}
                ${mergeState === "processing" ? "opacity-60 pointer-events-none" : ""}`}
            >
              <GripVertical className="w-4 h-4 text-muted-foreground cursor-grab shrink-0" />
              <FileText className={`w-4 h-4 shrink-0 ${f.error ? "text-destructive" : "text-primary"}`} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{f.name}</p>
                {f.error
                  ? <p className="text-xs text-destructive">{f.error}</p>
                  : <p className="text-xs text-muted-foreground">{f.pageCount} halaman · {(f.file.size / 1024 / 1024).toFixed(1)} MB</p>
                }
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => moveFile(idx, -1)} disabled={idx === 0}>
                  <ArrowUp className="w-3.5 h-3.5" />
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => moveFile(idx, 1)} disabled={idx === files.length - 1}>
                  <ArrowDown className="w-3.5 h-3.5" />
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => removeFile(f.id)}>
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Progress bar */}
      {mergeState === "processing" && (
        <div className="mb-4">
          <div className="flex items-center gap-2 mb-1">
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
            <span className="text-sm text-muted-foreground">Menggabung… {progress}%</span>
          </div>
          <div className="h-2 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Result */}
      {mergeState === "done" && outputUrl && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-green-500/30 bg-green-500/5 px-4 py-3 text-sm">
          <div className="flex items-center gap-2 text-green-700 dark:text-green-400">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Berhasil! {validCount} PDF → {totalPages} halaman ({(outputSize / 1024 / 1024).toFixed(2)} MB)</span>
          </div>
          <Button size="sm" onClick={downloadResult}>
            <Download className="w-4 h-4 mr-1" />
            Unduh
          </Button>
        </div>
      )}

      {/* Merge button */}
      {files.length > 0 && mergeState !== "processing" && (
        <div className="flex items-center gap-3">
          <Button
            onClick={mergePdfs}
            disabled={validCount < 2}
            className="flex-1"
          >
            {mergeState === "done" ? "Gabung Ulang" : "Gabung PDF"}
          </Button>
          {hasError && (
            <p className="text-xs text-muted-foreground">
              {files.length - validCount} file dilewati (error)
            </p>
          )}
        </div>
      )}

      {validCount < 2 && files.length > 0 && mergeState !== "processing" && (
        <p className="text-xs text-muted-foreground mt-2">
          Tambahkan minimal 2 PDF yang valid untuk menggabung.
        </p>
      )}
    </div>
  );
}
