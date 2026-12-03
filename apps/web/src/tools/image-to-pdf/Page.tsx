import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, ChevronDown, ChevronUp, Download, FileImage, GripVertical, X } from "lucide-react";
import { ToolHeader, Select, btnGhost } from "@/components/tools/bits";
import DropZone from "@/components/tools/DropZone";
import { Button } from "@/components/ui/button";
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress";
import {
  MAX_FILES, MAX_FILE_MB, MAX_TOTAL_MB, WARN_PAGES, WARN_TOTAL_MB,
  probeImage,
  type ImageItem, type MarginKey, type Orientation, type PageMode,
} from "./buildPdf";
import { runBuild } from "./runBuild";

const ACCEPT = { "image/jpeg": [".jpg", ".jpeg"], "image/png": [".png"] };
const MB = 1024 * 1024;
const fmt = (n: number) => (n >= MB ? `${(n / MB).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

type Result = { url: string; size: number; pages: number; name: string };

export default function ImageToPdfPage() {
  const [items, setItems] = useState<ImageItem[]>([]);
  const [pageMode, setPageMode] = useState<PageMode>("a4");
  const [orientation, setOrientation] = useState<Orientation>("auto");
  const [margin, setMargin] = useState<MarginKey>("small");
  const [problems, setProblems] = useState<string[]>([]);
  const [reading, setReading] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const abortRef = useRef<AbortController | null>(null);
  const dragIdRef = useRef<string | null>(null); // ref: handler drop tidak bergantung pada render terakhir

  const busy = progress !== null;
  const totalBytes = items.reduce((s, i) => s + i.file.size, 0);

  // hasil lama tidak valid lagi begitu daftar / opsi berubah
  useEffect(() => { setResult(null); }, [items, pageMode, orientation, margin]);
  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);
  useEffect(() => () => { itemsRef.current.forEach((i) => URL.revokeObjectURL(i.url)); }, []);

  const addFiles = useCallback(async (files: File[]) => {
    setReading(true);
    const msgs: string[] = [];
    const accepted: ImageItem[] = [];
    let count = itemsRef.current.length;
    let total = itemsRef.current.reduce((s, i) => s + i.file.size, 0);
    for (let k = 0; k < files.length; k++) {
      const f = files[k];
      if (count >= MAX_FILES) {
        msgs.push(`Batas ${MAX_FILES} gambar tercapai — ${files.length - k} file dilewati.`);
        break;
      }
      if (total + f.size > MAX_TOTAL_MB * MB) {
        msgs.push(`"${f.name}" dilewati: total ukuran akan melebihi ${MAX_TOTAL_MB} MB.`);
        continue;
      }
      try {
        accepted.push(await probeImage(f));
        count++;
        total += f.size;
      } catch (e) {
        msgs.push(`"${f.name}" ditolak: ${e instanceof Error ? e.message : "tidak bisa dibaca"}.`);
      }
    }
    setProblems(msgs);
    if (accepted.length) setItems((prev) => [...prev, ...accepted]);
    setReading(false);
  }, []);

  const remove = (id: string) => {
    const it = items.find((i) => i.id === id);
    if (it) URL.revokeObjectURL(it.url);
    setItems((prev) => prev.filter((i) => i.id !== id));
  };
  const clearAll = () => {
    items.forEach((i) => URL.revokeObjectURL(i.url));
    setItems([]);
    setProblems([]);
  };
  const moveBy = (idx: number, delta: number) =>
    setItems((prev) => {
      const to = idx + delta;
      if (to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[to]] = [next[to], next[idx]];
      return next;
    });
  const dropOn = (targetId: string) => {
    const fromId = dragIdRef.current;
    if (!fromId || fromId === targetId) return;
    setItems((prev) => {
      const from = prev.findIndex((i) => i.id === fromId);
      const to = prev.findIndex((i) => i.id === targetId);
      if (from < 0 || to < 0) return prev;
      const next = [...prev];
      const [m] = next.splice(from, 1);
      next.splice(to, 0, m);
      return next;
    });
  };

  const generate = async () => {
    if (!items.length || busy) return;
    const ctl = new AbortController();
    abortRef.current = ctl;
    setProblems([]);
    setResult(null);
    setProgress({ done: 0, total: items.length });
    try {
      const blob = await runBuild(items, { pageMode, orientation, margin }, (done, total) => setProgress({ done, total }), ctl.signal);
      const base = items[0].file.name.replace(/\.[^.]+$/, "").replace(/[^\w\-. ]+/g, "_") || "images";
      setResult({
        url: URL.createObjectURL(blob),
        size: blob.size,
        pages: items.length,
        name: items.length === 1 ? `${base}.pdf` : `images-${items.length}.pdf`,
      });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) {
        setProblems([`Gagal membuat PDF: ${e instanceof Error ? e.message : "kesalahan tidak diketahui"}`]);
      }
    } finally {
      abortRef.current = null;
      setProgress(null);
    }
  };

  const pct = progress ? Math.round((progress.done / Math.max(1, progress.total)) * 100) : 0;
  const warnings: string[] = [];
  if (totalBytes > WARN_TOTAL_MB * MB) warnings.push(`Total ${fmt(totalBytes)} — memproses file sebesar ini bisa lambat dan memakai banyak memori.`);
  if (items.length > WARN_PAGES) warnings.push(`${items.length} halaman — pembuatan PDF mungkin butuh waktu lebih lama.`);

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <ToolHeader
        icon={<FileImage className="w-5 h-5" />}
        title="Image to PDF"
        desc="Gabung gambar JPG/PNG menjadi satu PDF. Diproses di browser — file tidak diunggah ke mana pun."
      />

      <DropZone
        onFiles={addFiles}
        accept={ACCEPT}
        hint={`Hanya JPG dan PNG · maks ${MAX_FILE_MB} MB per file · maks ${MAX_FILES} gambar`}
        maxSizeMB={MAX_FILE_MB}
        disabled={busy || reading}
      />

      {problems.length > 0 && (
        <div role="alert" className="mb-4 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive space-y-1">
          {problems.map((p, i) => <p key={i}>{p}</p>)}
        </div>
      )}

      {items.length > 0 && (
        <>
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-medium">{items.length} gambar · {fmt(totalBytes)}</p>
            <button type="button" className={btnGhost} onClick={clearAll} disabled={busy}>Hapus semua</button>
          </div>
          <p className="text-xs text-muted-foreground mb-3">Seret untuk mengubah urutan, atau pakai tombol panah. Urutan ini = urutan halaman PDF.</p>

          <ul className="space-y-2 mb-6">
            {items.map((it, idx) => (
              <li
                key={it.id}
                draggable={!busy}
                onDragStart={() => { dragIdRef.current = it.id; setDragId(it.id); }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => dropOn(it.id)}
                onDragEnd={() => { dragIdRef.current = null; setDragId(null); }}
                className={`flex items-center gap-3 rounded-lg border p-2 bg-background ${dragId === it.id ? "opacity-50" : ""}`}
              >
                <GripVertical className="w-4 h-4 text-muted-foreground shrink-0 cursor-grab" aria-hidden />
                <span className="w-6 text-center text-xs text-muted-foreground tabular-nums">{idx + 1}</span>
                <img src={it.url} alt="" draggable={false} className="h-12 w-12 rounded object-cover bg-muted shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm truncate">{it.file.name}</p>
                  <p className="text-xs text-muted-foreground">{it.width}×{it.height} · {fmt(it.file.size)}</p>
                </div>
                <button type="button" aria-label={`Naikkan ${it.file.name}`} className={btnGhost} disabled={busy || idx === 0} onClick={() => moveBy(idx, -1)}><ChevronUp className="w-3.5 h-3.5" /></button>
                <button type="button" aria-label={`Turunkan ${it.file.name}`} className={btnGhost} disabled={busy || idx === items.length - 1} onClick={() => moveBy(idx, 1)}><ChevronDown className="w-3.5 h-3.5" /></button>
                <button type="button" aria-label={`Hapus ${it.file.name}`} className={btnGhost} disabled={busy} onClick={() => remove(it.id)}><X className="w-3.5 h-3.5" /></button>
              </li>
            ))}
          </ul>

          <div className="grid gap-4 sm:grid-cols-3 mb-4">
            <Select<PageMode>
              label="Ukuran halaman"
              value={pageMode}
              onChange={setPageMode}
              options={[{ value: "a4", label: "A4" }, { value: "image", label: "Ikuti ukuran gambar" }]}
            />
            {pageMode === "a4" && (
              <>
                <Select<Orientation>
                  label="Orientasi"
                  value={orientation}
                  onChange={setOrientation}
                  options={[{ value: "auto", label: "Otomatis (ikuti gambar)" }, { value: "portrait", label: "Portrait" }, { value: "landscape", label: "Landscape" }]}
                />
                <Select<MarginKey>
                  label="Margin"
                  value={margin}
                  onChange={setMargin}
                  options={[{ value: "none", label: "Tanpa margin" }, { value: "small", label: "Kecil (10 mm)" }, { value: "normal", label: "Normal (20 mm)" }]}
                />
              </>
            )}
          </div>

          {warnings.map((w, i) => (
            <p key={i} className="flex items-start gap-2 text-xs text-amber-600 dark:text-amber-400 mb-2">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden />{w}
            </p>
          ))}

          {progress ? (
            <div className="space-y-3">
              <Progress value={pct}>
                <ProgressLabel>Memproses gambar {Math.min(progress.done + 1, progress.total)} dari {progress.total}…</ProgressLabel>
                <ProgressValue />
              </Progress>
              <Button variant="outline" onClick={() => abortRef.current?.abort()}>Batal</Button>
            </div>
          ) : (
            <Button onClick={generate} disabled={reading}>Buat PDF</Button>
          )}

          {result && (
            <div className="mt-6 rounded-lg border p-4 flex items-center justify-between gap-3 flex-wrap">
              <div>
                <p className="text-sm font-medium">PDF siap · {result.pages} halaman · {fmt(result.size)}</p>
                <p className="text-xs text-muted-foreground">{result.name}</p>
              </div>
              <a href={result.url} download={result.name} className="inline-flex items-center gap-1.5 text-sm bg-primary text-primary-foreground px-3 py-1.5 rounded-md hover:bg-primary/90 transition-colors">
                <Download className="w-4 h-4" /> Unduh PDF
              </a>
            </div>
          )}
        </>
      )}
    </div>
  );
}
