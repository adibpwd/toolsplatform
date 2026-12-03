import { useCallback, useEffect, useRef, useState } from "react";
import { AudioWaveform, Download, Trash2, X } from "lucide-react";
import { ToolHeader, btnGhost, btnPrimary } from "@/components/tools/bits";
import DropZone from "@/components/tools/DropZone";
import { Progress } from "@/components/ui/progress";
import { AUDIO_ACCEPT, fmtTime } from "@/lib/ffmpeg";
import { formatSize } from "@/lib/image";
import ComparePlayer from "./ComparePlayer";
import { MAX_FILE_MB, MAX_MINUTES, WARN_FILE_MB, WARN_MINUTES, decodeTo48k } from "./audio";
import type { InMsg, OutMsg } from "./noise.worker";

type Phase = "ready" | "decoding" | "processing" | "done" | "error";
type Result = { url: string; size: number; peaksBefore: number[]; peaksAfter: number[]; ms: number | null };

export default function AudioNoiseRemovalPage() {
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [strength, setStrength] = useState(100);
  const [phase, setPhase] = useState<Phase>("ready");
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [remixing, setRemixing] = useState(false);

  const workerRef = useRef<Worker | null>(null);
  const originalUrlRef = useRef<string | null>(null);
  const resultUrlRef = useRef<string | null>(null);
  const peaksBeforeRef = useRef<number[]>([]);
  const processedStrength = useRef(100);

  const killWorker = () => {
    workerRef.current?.terminate();
    workerRef.current = null;
  };
  const revoke = (ref: { current: string | null }) => {
    if (ref.current) URL.revokeObjectURL(ref.current);
    ref.current = null;
  };

  const reset = useCallback(() => {
    killWorker();
    revoke(originalUrlRef);
    revoke(resultUrlRef);
    peaksBeforeRef.current = [];
    setFile(null); setDuration(null); setOriginalUrl(null);
    setPhase("ready"); setStatus(""); setProgress(null);
    setError(null); setResult(null); setRemixing(false);
  }, []);

  // Bersihkan worker dan object URL saat halaman ditutup
  useEffect(() => () => {
    killWorker();
    revoke(originalUrlRef);
    revoke(resultUrlRef);
  }, []);

  const onFiles = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    reset();
    setFile(f);
    const url = URL.createObjectURL(f);
    originalUrlRef.current = url;
    setOriginalUrl(url);
    const a = new Audio(url);
    a.onloadedmetadata = () => setDuration(Number.isFinite(a.duration) ? a.duration : null);
  }, [reset]);

  const fail = useCallback((message: string) => {
    killWorker();
    setError(message);
    setPhase("error");
    setProgress(null);
    setRemixing(false);
  }, []);

  const onWorkerMessage = useCallback((e: MessageEvent<OutMsg>) => {
    const m = e.data;
    if (m.type === "status") setStatus(m.msg);
    else if (m.type === "progress") setProgress(m.pct);
    else if (m.type === "error") fail(m.message);
    else {
      if (m.peaksBefore) peaksBeforeRef.current = m.peaksBefore;
      revoke(resultUrlRef);
      const url = URL.createObjectURL(new Blob([m.wav], { type: "audio/wav" }));
      resultUrlRef.current = url;
      setResult({ url, size: m.wav.byteLength, peaksBefore: peaksBeforeRef.current, peaksAfter: m.peaksAfter, ms: m.ms ?? null });
      setPhase("done");
      setRemixing(false);
    }
  }, [fail]);

  const start = async () => {
    if (!file) return;
    killWorker();
    setError(null); setResult(null); setProgress(null);
    setPhase("decoding"); setStatus("Membaca dan mendecode audio…");
    try {
      const channels = await decodeTo48k(file);
      setPhase("processing"); setStatus("Memuat model RNNoise…");
      const worker = new Worker(new URL("./noise.worker.ts", import.meta.url), { type: "module" });
      workerRef.current = worker;
      worker.onmessage = onWorkerMessage;
      worker.onerror = (ev) => fail(ev.message || "Worker pemrosesan gagal dimuat.");
      processedStrength.current = strength;
      const msg: InMsg = { type: "process", channels, strength: strength / 100 };
      worker.postMessage(msg, channels.map((c) => c.buffer));
    } catch (e) {
      fail(e instanceof Error ? e.message : "Pemrosesan gagal.");
    }
  };

  const cancel = () => {
    killWorker();
    setPhase("ready"); setStatus(""); setProgress(null);
  };

  // Slider kekuatan setelah selesai: susun ulang dry/wet di worker (tanpa memproses ulang model)
  useEffect(() => {
    if (phase !== "done" || strength === processedStrength.current) return;
    const t = setTimeout(() => {
      const w = workerRef.current;
      if (!w) return;
      processedStrength.current = strength;
      setRemixing(true);
      const msg: InMsg = { type: "remix", strength: strength / 100 };
      w.postMessage(msg);
    }, 300);
    return () => clearTimeout(t);
  }, [strength, phase]);

  const busy = phase === "decoding" || phase === "processing";
  const minutes = duration != null ? duration / 60 : null;
  const tooLong = minutes != null && minutes > MAX_MINUTES;
  const bigFile = file != null && file.size > WARN_FILE_MB * 1024 * 1024;
  const warn = !tooLong && (bigFile || (minutes != null && minutes > WARN_MINUTES));
  const base = file ? file.name.replace(/\.[^.]+$/, "") : "audio";

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <ToolHeader
        icon={<AudioWaveform className="w-5 h-5" />}
        title="Noise Removal"
        desc="Bersihkan noise latar (kipas, dengung, desis) dari rekaman suara dengan RNNoise. Diproses di browser — file tidak diunggah ke mana pun."
      />

      {!file ? (
        <>
          <DropZone onFiles={onFiles} accept={AUDIO_ACCEPT} multiple={false} maxSizeMB={MAX_FILE_MB}
            hint={`MP3, WAV, OGG, M4A, FLAC — satu file, maks ${MAX_FILE_MB} MB`} />
          <p className="text-xs text-muted-foreground">
            Dioptimalkan untuk suara manusia (rekaman bicara, voice note, meeting). Musik atau nada murni bisa ikut tertekan.
          </p>
        </>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-2 text-sm">
            <p className="truncate">
              <span className="font-medium">{file.name}</span>{" "}
              <span className="text-muted-foreground">
                · {formatSize(file.size)}{duration != null ? ` · ${fmtTime(duration)}` : ""}
              </span>
            </p>
            <button className={btnGhost} onClick={reset} disabled={busy}>
              <Trash2 className="w-3 h-3" /> Ganti
            </button>
          </div>

          {tooLong && (
            <p className="text-sm text-destructive">
              Durasi {Math.round(minutes ?? 0)} menit melebihi batas {MAX_MINUTES} menit (pemrosesan di browser memakan banyak memori). Potong file dulu atau pilih file lain.
            </p>
          )}
          {warn && (
            <p className="text-sm text-amber-600 dark:text-amber-400">
              File besar: pemrosesan bisa memakan waktu dan memori. Biarkan tab ini tetap terbuka sampai selesai.
            </p>
          )}

          <div>
            <label htmlFor="nrm-strength" className="text-sm font-medium mb-2 block">
              Kekuatan: <span className="text-primary font-bold">{strength}%</span>
            </label>
            <input id="nrm-strength" type="range" min={0} max={100} step={5} value={strength}
              onChange={(e) => setStrength(Number(e.target.value))} className="w-full accent-primary" />
            <div className="flex justify-between text-xs text-muted-foreground mt-1">
              <span>Lebih natural</span>
              <span>Lebih bersih</span>
            </div>
          </div>

          {busy && (
            <div className="space-y-2" role="status" aria-live="polite">
              <p className="text-sm text-muted-foreground">{status}</p>
              <Progress value={progress} className={progress == null ? "animate-pulse" : ""} />
              {progress != null && <p className="text-xs text-muted-foreground">{progress}%</p>}
            </div>
          )}
          {error && <p className="text-sm text-destructive" role="alert">{error}</p>}

          <div className="flex items-center gap-3 flex-wrap">
            {busy ? (
              <button className={btnGhost} onClick={cancel}><X className="w-3 h-3" /> Batalkan</button>
            ) : (
              <button className={btnPrimary} onClick={start} disabled={tooLong}>
                {phase === "done" ? "Proses ulang" : "Bersihkan noise"}
              </button>
            )}
            {phase === "done" && result && (
              <a href={result.url} download={`${base}-cleaned.wav`} className={btnPrimary}>
                <Download className="w-3 h-3" /> Download {base}-cleaned.wav ({formatSize(result.size)})
              </a>
            )}
          </div>

          {phase === "done" && result && originalUrl && (
            <div className="space-y-2">
              <ComparePlayer originalUrl={originalUrl} cleanedUrl={result.url}
                peaksBefore={result.peaksBefore} peaksAfter={result.peaksAfter} busy={remixing} />
              <p className="text-xs text-muted-foreground">
                Hasil disimpan sebagai WAV 16-bit 48 kHz.
                {result.ms != null ? ` Diproses dalam ${(result.ms / 1000).toFixed(1)} detik.` : ""}
                {" "}Geser “Kekuatan” untuk mencampur sebagian suara asli kembali.
              </p>
            </div>
          )}
          {phase === "ready" && (
            <p className="text-xs text-muted-foreground">
              Pemakaian pertama: model RNNoise (~3 MB) diunduh sekali lalu di-cache di browser.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
