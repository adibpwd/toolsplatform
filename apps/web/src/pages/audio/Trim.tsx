import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Scissors, Trash2 } from "lucide-react";
import { ToolHeader, Select, btnGhost, btnPrimary } from "@/components/tools/bits";
import DropZone from "@/components/tools/DropZone";
import { Progress } from "@/components/ui/progress";
import {
  loadFFmpeg, fetchFile,
  AUDIO_FMT_LABEL, AUDIO_MIME, AUDIO_ACCEPT,
  computePeaks, drawWaveform,
  fileExt, fmtTime,
  type AudioFmt,
} from "@/lib/ffmpeg";
import { formatSize } from "@/lib/image";

type State = "idle" | "loading" | "trimming" | "done" | "error";

export default function AudioTrimPage() {
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState(0);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [outFmt, setOutFmt] = useState<AudioFmt>("mp3");
  const [state, setState] = useState<State>("idle");
  const [statusMsg, setStatusMsg] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultName, setResultName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [playPos, setPlayPos] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const previewUrlRef = useRef<string | null>(null);
  const resultUrlRef = useRef<string | null>(null);
  const rafRef = useRef<number | null>(null);


  const reset = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    previewUrlRef.current = null; resultUrlRef.current = null;
    setFile(null); setDuration(0); setPeaks([]); setStart(0); setEnd(0);
    setState("idle"); setStatusMsg(""); setProgress(null); setPlayPos(null);
    setResultUrl(null); setResultName(""); setError(null);
  }, []);

  const onFiles = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    reset();
    setFile(f);
    const previewUrl = URL.createObjectURL(f);
    previewUrlRef.current = previewUrl;
    if (audioRef.current) audioRef.current.src = previewUrl;
    // Decode waveform
    try {
      const ab = await f.arrayBuffer();
      const ctx = new AudioContext();
      const buf = await ctx.decodeAudioData(ab);
      await ctx.close();
      const dur = buf.duration;
      const pks = computePeaks(buf, 600);
      setDuration(dur); setPeaks(pks);
      setStart(0); setEnd(dur);
    } catch {
      setDuration(0); setPeaks([]); setStart(0); setEnd(0);
    }
    // Guess output format from input extension
    const ext = fileExt(f.name);
    if (ext in AUDIO_FMT_LABEL) setOutFmt(ext as AudioFmt);
  }, [reset]);

  // Redraw canvas saat peaks/start/end berubah
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || peaks.length === 0 || duration === 0) return;
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
    const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    drawWaveform(canvas, peaks, start / duration, end / duration, playPos, dark);
  }, [peaks, start, end, duration, playPos]);

  // Track playback position
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const tick = () => {
      setPlayPos(audio.paused ? null : audio.currentTime / (duration || 1));
      rafRef.current = requestAnimationFrame(tick);
    };
    audio.addEventListener("play", tick);
    audio.addEventListener("pause", () => setPlayPos(null));
    audio.addEventListener("ended", () => setPlayPos(null));
    return () => {
      audio.removeEventListener("play", tick);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [duration]);


  const trim = async () => {
    if (!file) return;
    setState("loading"); setError(null); setProgress(null);
    try {
      const ff = await loadFFmpeg(
        (msg) => setStatusMsg(msg),
        (pct) => { setProgress(pct); setState("trimming"); },
      );
      setState("trimming"); setStatusMsg("Memotong audio…");
      const inExt = fileExt(file.name);
      const inName = `input.${inExt}`;
      const outName = `output.${outFmt}`;
      await ff.writeFile(inName, await fetchFile(file));
      await ff.exec(["-i", inName, "-ss", String(start), "-to", String(end), outName]);
      const data = await ff.readFile(outName);
      await ff.deleteFile(inName);
      await ff.deleteFile(outName);
      const blob = new Blob([Uint8Array.from(data as Uint8Array)], { type: AUDIO_MIME[outFmt] });
      const url = URL.createObjectURL(blob);
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = url;
      const base = file.name.replace(/\.[^.]+$/, "");
      setResultUrl(url);
      setResultName(`${base}-trimmed.${outFmt}`);
      setState("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memotong audio.");
      setState("error");
    }
  };

  const fmtOptions = (Object.keys(AUDIO_FMT_LABEL) as AudioFmt[]).map((f) => ({
    value: f, label: AUDIO_FMT_LABEL[f],
  }));

  const busy = state === "loading" || state === "trimming";

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <ToolHeader
        icon={<Scissors className="w-5 h-5" />}
        title="Audio Trim"
        desc="Potong audio dengan presisi. Diproses di browser — file tidak diunggah ke mana pun."
      />
      {!file ? (
        <DropZone onFiles={onFiles} accept={AUDIO_ACCEPT} multiple={false}
          hint="MP3, WAV, OGG, M4A, FLAC — satu file" />
      ) : (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-2 text-sm">
            <p className="truncate">
              <span className="font-medium">{file.name}</span>{" "}
              <span className="text-muted-foreground">· {formatSize(file.size)} · {fmtTime(duration)}</span>
            </p>
            <button className={btnGhost} onClick={reset} disabled={busy}>
              <Trash2 className="w-3 h-3" /> Ganti
            </button>
          </div>

          {/* Waveform */}
          {peaks.length > 0 && (
            <canvas ref={canvasRef} className="w-full h-24 rounded-xl border bg-muted/20 cursor-pointer"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = (e.clientX - rect.left) / rect.width;
                if (audioRef.current) audioRef.current.currentTime = ratio * duration;
              }}
            />
          )}


          {/* Range sliders */}
          {duration > 0 && (
            <div className="space-y-4 rounded-xl border p-4">
              <div>
                <div className="flex justify-between text-xs text-muted-foreground mb-1">
                  <label className="font-medium text-foreground">Mulai</label>
                  <span>{fmtTime(start)}</span>
                </div>
                <input type="range" min={0} max={duration} step={0.1} value={start}
                  disabled={busy}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    setStart(Math.min(v, end - 0.1));
                  }}
                  className="w-full accent-primary" />
              </div>
              <div>
                <div className="flex justify-between text-xs text-muted-foreground mb-1">
                  <label className="font-medium text-foreground">Selesai</label>
                  <span>{fmtTime(end)}</span>
                </div>
                <input type="range" min={0} max={duration} step={0.1} value={end}
                  disabled={busy}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    setEnd(Math.max(v, start + 0.1));
                  }}
                  className="w-full accent-primary" />
              </div>
              <p className="text-xs text-muted-foreground text-right">
                Durasi hasil: {fmtTime(end - start)}
              </p>
            </div>
          )}

          {/* Audio preview player */}
          <audio ref={audioRef} controls className="w-full" />

          <div className="max-w-xs">
            <Select label="Format output" value={outFmt} onChange={setOutFmt} options={fmtOptions} />
          </div>

          {busy && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">{statusMsg}</p>
              <Progress value={progress} className={progress == null ? "animate-pulse" : ""} />
              {progress != null && <p className="text-xs text-muted-foreground">{progress}%</p>}
            </div>
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex items-center gap-3 flex-wrap">
            <button className={btnPrimary} onClick={trim} disabled={busy || duration === 0}>
              {busy ? "Memproses…" : "Potong & Export"}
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
