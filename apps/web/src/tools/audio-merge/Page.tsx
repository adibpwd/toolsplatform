import { useCallback, useEffect, useRef, useState } from "react";
import {
  ListMusic, Trash2, ArrowUp, ArrowDown, Download, GripVertical, AlertCircle,
} from "lucide-react";
import { ToolHeader, Select, btnGhost, btnPrimary } from "@/components/tools/bits";
import DropZone from "@/components/tools/DropZone";
import { Progress } from "@/components/ui/progress";
import {
  loadFFmpeg, fetchFile, fileExt,
  type AudioFmt, AUDIO_FMT_LABEL, AUDIO_MIME, AUDIO_ACCEPT,
} from "@/lib/ffmpeg";
import { formatSize } from "@/lib/image";

interface AudioItem {
  id: string;
  file: File;
  name: string;
  ext: string;
}

type State = "idle" | "loading" | "merging" | "done" | "error";

const MAX_FILES = 20;
const WARN_TOTAL_MB = 150;
const MAX_TOTAL_MB = 300;

const CODEC_ARGS: Record<AudioFmt, string[]> = {
  mp3: ["-c:a", "libmp3lame", "-b:a", "192k"],
  wav: ["-c:a", "pcm_s16le"],
  ogg: ["-c:a", "libvorbis", "-q:a", "5"],
  m4a: ["-c:a", "aac", "-b:a", "192k"],
  flac: ["-c:a", "flac"],
};

export default function AudioMergePage() {
  const [files, setFiles] = useState<AudioItem[]>([]);
  const [outFmt, setOutFmt] = useState<AudioFmt>("mp3");
  const [state, setState] = useState<State>("idle");
  const [statusMsg, setStatusMsg] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultSize, setResultSize] = useState<number | null>(null);
  const resultRef = useRef<string | null>(null);
  const dragItem = useRef<number | null>(null);
  const dragOver = useRef<number | null>(null);

  useEffect(() => () => {
    if (resultRef.current) URL.revokeObjectURL(resultRef.current);
  }, []);

  const clearResult = () => {
    if (resultRef.current) URL.revokeObjectURL(resultRef.current);
    resultRef.current = null;
    setResultUrl(null);
    setResultSize(null);
    setState("idle");
    setError(null);
  };

  const onFiles = useCallback((dropped: File[]) => {
    setFiles((prev) => {
      const totalMB = (prev.reduce((s, f) => s + f.file.size, 0) + dropped.reduce((s, f) => s + f.size, 0)) / 1024 / 1024;
      if (prev.length + dropped.length > MAX_FILES) {
        setError(`Maks ${MAX_FILES} file sekaligus.`);
        return prev;
      }
      if (totalMB > MAX_TOTAL_MB) {
        setError(`Total file melebihi ${MAX_TOTAL_MB} MB. Kurangi jumlah atau ukuran file.`);
        return prev;
      }
      setError(null);
      const items: AudioItem[] = dropped.map((file) => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        name: file.name,
        ext: fileExt(file.name),
      }));
      return [...prev, ...items];
    });
    clearResult();
  }, []);

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
    clearResult();
  };

  const moveFile = (idx: number, dir: -1 | 1) => {
    setFiles((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
    clearResult();
  };

  const onDragStart = (idx: number) => { dragItem.current = idx; };
  const onDragEnter = (idx: number) => { dragOver.current = idx; };
  const onDragEnd = () => {
    if (dragItem.current === null || dragOver.current === null) return;
    if (dragItem.current !== dragOver.current) {
      setFiles((prev) => {
        const next = [...prev];
        const [moved] = next.splice(dragItem.current!, 1);
        next.splice(dragOver.current!, 0, moved);
        return next;
      });
      clearResult();
    }
    dragItem.current = null;
    dragOver.current = null;
  };

  const busy = state === "loading" || state === "merging";

  const mergeAudio = async () => {
    if (files.length < 2) {
      setError("Tambahkan minimal 2 file audio untuk digabung.");
      return;
    }
    setState("loading");
    setError(null);
    setProgress(null);
    setResultUrl(null);
    setResultSize(null);

    const inNames = files.map((f, i) => `in${i}.${f.ext}`);
    const outName = `output.${outFmt}`;
    let ff: Awaited<ReturnType<typeof loadFFmpeg>> | null = null;
    const onProg = ({ progress: p }: { progress: number }) => {
      setProgress(Math.min(100, Math.max(0, Math.round(p * 100))));
    };

    try {
      ff = await loadFFmpeg((msg) => setStatusMsg(msg));
      for (let i = 0; i < files.length; i++) {
        await ff.writeFile(inNames[i], await fetchFile(files[i].file));
      }

      setState("merging");
      setStatusMsg("Menggabung audio…");
      ff.on("progress", onProg);

      // Seragamkan tiap input (sample rate, channel, format) sebelum disambung,
      // supaya file dengan format/kualitas berbeda tetap bisa digabung mulus.
      const filterParts = inNames.map(
        (_, i) => `[${i}:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo[a${i}]`,
      );
      const labels = inNames.map((_, i) => `[a${i}]`).join("");
      filterParts.push(`${labels}concat=n=${inNames.length}:v=0:a=1[outa]`);

      const args: string[] = [];
      inNames.forEach((n) => args.push("-i", n));
      args.push("-filter_complex", filterParts.join(";"), "-map", "[outa]", ...CODEC_ARGS[outFmt], outName);

      const code = await ff.exec(args);
      if (code !== 0) throw new Error("Gagal menggabung — pastikan semua file audio valid.");

      const data = await ff.readFile(outName);
      if (!(data instanceof Uint8Array) || data.length === 0) throw new Error("Hasil gabungan kosong.");
      const blob = new Blob([Uint8Array.from(data)], { type: AUDIO_MIME[outFmt] });
      const url = URL.createObjectURL(blob);
      if (resultRef.current) URL.revokeObjectURL(resultRef.current);
      resultRef.current = url;
      setResultUrl(url);
      setResultSize(blob.size);
      setProgress(100);
      setState("done");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      setError(msg && !/^(\d+|called FFmpeg\.terminate)/.test(msg) ? msg : "Gagal menggabung — pastikan semua file audio valid.");
      setState("error");
    } finally {
      if (ff) {
        ff.off("progress", onProg);
        for (const n of inNames) await ff.deleteFile(n).catch(() => {});
        await ff.deleteFile(outName).catch(() => {});
      }
    }
  };

  const totalSize = files.reduce((s, f) => s + f.file.size, 0);
  const totalMB = totalSize / 1024 / 1024;
  const downloadName = `merged.${outFmt}`;

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <ToolHeader
        icon={<ListMusic className="w-5 h-5" />}
        title="Audio Merge"
        desc="Gabung beberapa file audio jadi satu. Urutan bisa diatur, format berbeda otomatis diseragamkan. Diproses di browser — file tidak diunggah ke mana pun."
      />

      <DropZone
        onFiles={onFiles}
        accept={AUDIO_ACCEPT}
        multiple
        maxSizeMB={MAX_TOTAL_MB}
        hint={`MP3, WAV, OGG, M4A, FLAC, AAC — maks ${MAX_FILES} file, total ${MAX_TOTAL_MB} MB`}
        disabled={busy}
      />

      {error && (
        <div className="mt-4 flex items-start gap-2 text-sm text-destructive" role="alert">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {files.length > 0 && (
        <div className="mt-6 space-y-2">
          <div className="flex items-center justify-between text-sm">
            <p className="text-muted-foreground">
              {files.length} file · {formatSize(totalSize)} total
            </p>
            <button
              className={btnGhost}
              onClick={() => { setFiles([]); clearResult(); }}
              disabled={busy}
            >
              Hapus semua
            </button>
          </div>

          {totalMB > WARN_TOTAL_MB && (
            <p className="text-sm text-amber-600" role="alert">
              Total file cukup besar ({formatSize(totalSize)}). Proses bisa lama dan memakai banyak memori browser.
            </p>
          )}

          {files.map((f, idx) => (
            <div
              key={f.id}
              draggable={!busy}
              onDragStart={() => onDragStart(idx)}
              onDragEnter={() => onDragEnter(idx)}
              onDragEnd={onDragEnd}
              onDragOver={(e) => e.preventDefault()}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 bg-card ${busy ? "opacity-60 pointer-events-none" : ""}`}
            >
              <GripVertical className="w-4 h-4 text-muted-foreground cursor-grab shrink-0" />
              <span className="text-xs font-medium text-primary shrink-0 w-5 text-center">{idx + 1}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{f.name}</p>
                <p className="text-xs text-muted-foreground">{f.ext.toUpperCase()} · {formatSize(f.file.size)}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button className={btnGhost} aria-label="Naik" onClick={() => moveFile(idx, -1)} disabled={idx === 0}>
                  <ArrowUp className="w-3 h-3" />
                </button>
                <button className={btnGhost} aria-label="Turun" onClick={() => moveFile(idx, 1)} disabled={idx === files.length - 1}>
                  <ArrowDown className="w-3 h-3" />
                </button>
                <button className={btnGhost} aria-label="Hapus" onClick={() => removeFile(f.id)}>
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {files.length > 0 && (
        <div className="mt-6 max-w-xs">
          <Select<AudioFmt>
            label="Format output"
            value={outFmt}
            onChange={(v) => { setOutFmt(v); clearResult(); }}
            options={(Object.keys(AUDIO_FMT_LABEL) as AudioFmt[]).map((v) => ({ value: v, label: AUDIO_FMT_LABEL[v] }))}
          />
        </div>
      )}

      {busy && (
        <div className="mt-6 space-y-2">
          <p className="text-sm text-muted-foreground truncate">{statusMsg}</p>
          <Progress value={progress} className={progress == null ? "animate-pulse" : ""} />
          {progress != null && <p className="text-xs text-muted-foreground">{progress}%</p>}
        </div>
      )}

      {state === "done" && resultSize != null && (
        <div className="mt-6 rounded-lg border p-4 space-y-3 text-sm">
          <p>
            Berhasil! {files.length} file → 1 file {AUDIO_FMT_LABEL[outFmt]} ({formatSize(resultSize)})
          </p>
          {resultUrl && <audio controls src={resultUrl} className="w-full" />}
        </div>
      )}

      {files.length > 0 && (
        <div className="mt-6 flex items-center gap-3">
          <button className={btnPrimary} onClick={mergeAudio} disabled={busy || files.length < 2}>
            {busy ? "Memproses…" : state === "done" ? "Gabung Ulang" : "Gabung Audio"}
          </button>
          {state === "done" && resultUrl && (
            <a href={resultUrl} download={downloadName} className={btnPrimary}>
              <Download className="w-3 h-3" /> Download
            </a>
          )}
        </div>
      )}

      {files.length === 1 && (
        <p className="mt-2 text-xs text-muted-foreground">Tambahkan minimal 2 file audio untuk digabung.</p>
      )}

      {state === "idle" && files.length === 0 && (
        <p className="mt-4 text-xs text-muted-foreground">
          Pemakaian pertama: FFmpeg (~30 MB) diunduh sekali lalu di-cache di browser.
        </p>
      )}
    </div>
  );
}
