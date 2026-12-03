import { useCallback, useRef, useState } from "react";
import { Download, Trash2, Zap } from "lucide-react";
import { ToolHeader, Select, btnGhost, btnPrimary } from "@/components/tools/bits";
import DropZone from "@/components/tools/DropZone";
import { Progress } from "@/components/ui/progress";
import {
  loadFFmpeg, fetchFile,
  AUDIO_FMT_LABEL, AUDIO_MIME, AUDIO_ACCEPT,
  fileExt, fmtTime,
  type AudioFmt,
} from "@/lib/ffmpeg";
import { formatSize } from "@/lib/image";

type State = "idle" | "loading" | "processing" | "done" | "error";
type Mode = "all" | "edges";

const THRESHOLD_OPTIONS = [
  { value: "20", label: "-20 dB (agresif — potong suara pelan)" },
  { value: "30", label: "-30 dB" },
  { value: "40", label: "-40 dB (default)" },
  { value: "50", label: "-50 dB" },
  { value: "60", label: "-60 dB (konservatif — hanya hening total)" },
];
const DURATION_OPTIONS = [
  { value: "0.2", label: "0.2 detik" },
  { value: "0.5", label: "0.5 detik (default)" },
  { value: "1.0", label: "1 detik" },
  { value: "2.0", label: "2 detik" },
];
const MODE_OPTIONS: { value: Mode; label: string }[] = [
  { value: "all", label: "Semua — hapus hening di mana saja" },
  { value: "edges", label: "Tepi saja — hapus hening di awal & akhir" },
];

export default function AudioSilenceRemoverPage() {
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [threshold, setThreshold] = useState("40");
  const [minDur, setMinDur] = useState("0.5");
  const [mode, setMode] = useState<Mode>("all");
  const [outFmt, setOutFmt] = useState<AudioFmt>("mp3");
  const [state, setState] = useState<State>("idle");
  const [statusMsg, setStatusMsg] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultName, setResultName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const resultRef = useRef<string | null>(null);

  const reset = () => {
    if (resultRef.current) URL.revokeObjectURL(resultRef.current);
    resultRef.current = null;
    setFile(null); setDuration(null);
    setState("idle"); setStatusMsg(""); setProgress(null);
    setResultUrl(null); setResultName(""); setError(null);
  };

  const onFiles = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    reset();
    setFile(f);
    const url = URL.createObjectURL(f);
    const a = new Audio(url);
    a.onloadedmetadata = () => { setDuration(a.duration); URL.revokeObjectURL(url); };
    a.onerror = () => URL.revokeObjectURL(url);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const process = async () => {
    if (!file) return;
    setState("loading"); setError(null); setProgress(null);
    try {
      const ff = await loadFFmpeg(
        (msg) => setStatusMsg(msg),
        (pct) => { setProgress(pct); setState("processing"); },
      );
      setState("processing"); setStatusMsg("Mendeteksi dan memotong bagian hening…");
      const inExt = fileExt(file.name);
      const inName = `input.${inExt}`;
      const outName = `output.${outFmt}`;
      const thr = `-${threshold}dB`;
      const dur = minDur;
      const filter = mode === "all"
        ? `silenceremove=start_periods=1:start_duration=0.1:start_threshold=${thr}:stop_periods=-1:stop_duration=${dur}:stop_threshold=${thr}`
        : `silenceremove=start_periods=1:start_duration=${dur}:start_threshold=${thr}:stop_periods=1:stop_duration=${dur}:stop_threshold=${thr}`;
      await ff.writeFile(inName, await fetchFile(file));
      await ff.exec(["-i", inName, "-af", filter, outName]);
      const data = await ff.readFile(outName);
      await ff.deleteFile(inName);
      await ff.deleteFile(outName);
      const blob = new Blob([Uint8Array.from(data as Uint8Array)], { type: AUDIO_MIME[outFmt] });
      const url = URL.createObjectURL(blob);
      if (resultRef.current) URL.revokeObjectURL(resultRef.current);
      resultRef.current = url;
      setResultUrl(url);
      setResultName(`${file.name.replace(/\.[^.]+$/, "")}-no-silence.${outFmt}`);
      setState("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Proses gagal.");
      setState("error");
    }
  };


  const fmtOptions = (Object.keys(AUDIO_FMT_LABEL) as AudioFmt[]).map((f) => ({
    value: f, label: AUDIO_FMT_LABEL[f],
  }));
  const busy = state === "loading" || state === "processing";

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <ToolHeader
        icon={<Zap className="w-5 h-5" />}
        title="Silence Remover"
        desc="Hapus bagian hening dari rekaman otomatis. Diproses di browser — file tidak diunggah."
      />
      {!file ? (
        <DropZone onFiles={onFiles} accept={AUDIO_ACCEPT} multiple={false}
          hint="MP3, WAV, OGG, M4A, FLAC — satu file" />
      ) : (
        <div className="space-y-5">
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

          <div className="rounded-xl border p-4 grid gap-4 sm:grid-cols-2">
            <Select label="Mode" value={mode} onChange={setMode} options={MODE_OPTIONS} />
            <Select label="Hening di bawah" value={threshold} onChange={setThreshold} options={THRESHOLD_OPTIONS} />
            <Select label="Durasi minimum hening" value={minDur} onChange={setMinDur} options={DURATION_OPTIONS} />
            <Select label="Format output" value={outFmt} onChange={setOutFmt} options={fmtOptions} />
          </div>

          {busy && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">{statusMsg}</p>
              <Progress value={progress} className={progress == null ? "animate-pulse" : ""} />
            </div>
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex items-center gap-3 flex-wrap">
            <button className={btnPrimary} onClick={process} disabled={busy}>
              {busy ? "Memproses…" : "Hapus Hening"}
            </button>
            {state === "done" && resultUrl && (
              <a href={resultUrl} download={resultName} className={btnPrimary}>
                <Download className="w-3 h-3" /> Download {resultName}
              </a>
            )}
          </div>
          {state === "idle" && (
            <p className="text-xs text-muted-foreground">
              Pemakaian pertama: FFmpeg (~30 MB) diunduh sekali lalu di-cache di browser.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
