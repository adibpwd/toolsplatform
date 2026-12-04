import { useCallback, useEffect, useRef, useState } from "react";
import { Activity, Trash2 } from "lucide-react";
import { ToolHeader, btnGhost } from "@/components/tools/bits";
import DropZone from "@/components/tools/DropZone";
import { Progress } from "@/components/ui/progress";
import { formatSize } from "@/lib/image";
import type { WorkerResponse } from "./protocol";

type State = "idle" | "decoding" | "analyzing" | "done" | "error";

const ACCEPT: Record<string, string[]> = {
  "audio/mpeg": [".mp3"],
  "audio/wav": [".wav"],
  "audio/ogg": [".ogg"],
  "audio/mp4": [".m4a"],
  "audio/flac": [".flac"],
  "audio/aac": [".aac"],
  "audio/x-m4a": [".m4a"],
};

const DROPZONE_MAX_MB = 200;
const WARN_MB = 20;

function fmtTime(s: number): string {
  const m = Math.floor(s / 60);
  const sec = Math.round(s % 60).toString().padStart(2, "0");
  return `${m}:${sec}`;
}

export default function BpmDetectorPage() {
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState(0);
  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState<string | null>(null);
  const [bpm, setBpm] = useState<number | null>(null);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [beatsCount, setBeatsCount] = useState(0);
  const [bigFile, setBigFile] = useState(false);

  const workerRef = useRef<Worker | null>(null);

  const cleanupWorker = useCallback(() => {
    workerRef.current?.terminate();
    workerRef.current = null;
  }, []);

  useEffect(() => cleanupWorker, [cleanupWorker]);

  const reset = useCallback(() => {
    cleanupWorker();
    setFile(null);
    setDuration(0);
    setState("idle");
    setError(null);
    setBpm(null);
    setConfidence(null);
    setBeatsCount(0);
    setBigFile(false);
  }, [cleanupWorker]);

  const analyze = useCallback((f: File) => {
    (async () => {
      try {
        const ab = await f.arrayBuffer();
        const audioCtx = new AudioContext();
        let buffer: AudioBuffer;
        try {
          buffer = await audioCtx.decodeAudioData(ab);
        } finally {
          void audioCtx.close();
        }
        setDuration(buffer.duration);
        setState("analyzing");

        const sampleRate = buffer.sampleRate;
        const channels: Float32Array[] = [];
        const transfer: ArrayBuffer[] = [];
        for (let c = 0; c < buffer.numberOfChannels; c++) {
          const data = buffer.getChannelData(c);
          channels.push(data);
          transfer.push(data.buffer);
        }

        cleanupWorker();
        const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
        workerRef.current = worker;

        worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
          const res = e.data;
          cleanupWorker();
          if (!res.ok) {
            setError(res.error);
            setState("error");
            return;
          }
          setBpm(Math.round(res.tempo));
          setConfidence(res.confidence);
          setBeatsCount(res.beatsCount);
          setState("done");
        };
        worker.onerror = () => {
          cleanupWorker();
          setError("Gagal menganalisis audio di background.");
          setState("error");
        };

        worker.postMessage({ channels, sampleRate }, transfer);
      } catch {
        setError("File tidak valid atau format tidak didukung browser ini.");
        setState("error");
      }
    })();
  }, [cleanupWorker]);

  const onFiles = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    reset();
    setFile(f);
    setBigFile(f.size > WARN_MB * 1024 * 1024);
    setState("decoding");
    analyze(f);
  }, [reset, analyze]);

  const busy = state === "decoding" || state === "analyzing";

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <ToolHeader
        icon={<Activity className="w-5 h-5" />}
        title="BPM Detector"
        desc="Deteksi tempo (BPM) lagu. Semua diproses di browser — file tidak diunggah ke mana pun."
      />
      {!file ? (
        <DropZone
          onFiles={onFiles}
          accept={ACCEPT}
          multiple={false}
          maxSizeMB={DROPZONE_MAX_MB}
          hint="MP3, WAV, OGG, M4A, FLAC — satu file"
        />
      ) : (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-2 text-sm">
            <p className="truncate">
              <span className="font-medium">{file.name}</span>{" "}
              <span className="text-muted-foreground">
                · {formatSize(file.size)}{duration > 0 ? ` · ${fmtTime(duration)}` : ""}
              </span>
            </p>
            <button className={btnGhost} onClick={reset} disabled={busy}>
              <Trash2 className="w-3 h-3" /> Ganti
            </button>
          </div>

          {bigFile && (
            <p className="text-xs text-amber-600 dark:text-amber-400">
              File berukuran besar (&gt;{WARN_MB} MB) — analisis mungkin butuh waktu lebih lama.
            </p>
          )}

          {busy && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                {state === "decoding" ? "Membaca & decode audio…" : "Menganalisis ketukan di background…"}
              </p>
              <Progress value={null} className="animate-pulse" />
            </div>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}

          {state === "done" && bpm !== null && (
            <div className="rounded-xl border p-6 text-center space-y-2">
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Tempo terdeteksi</p>
              <p className="text-5xl font-bold text-primary">{bpm}</p>
              <p className="text-sm text-muted-foreground">BPM</p>
              <div className="flex justify-center gap-4 pt-2 text-xs text-muted-foreground">
                <span>Keyakinan: {confidence ?? 0}%</span>
                <span>· {beatsCount} ketukan terdeteksi</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
