import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Minimize2, Trash2 } from "lucide-react";
import { ToolHeader, Select, btnGhost, btnPrimary } from "@/components/tools/bits";
import DropZone from "@/components/tools/DropZone";
import { Progress } from "@/components/ui/progress";
import { loadFFmpeg, fetchFile, AUDIO_ACCEPT, fileExt, fmtTime } from "@/lib/ffmpeg";
import { formatSize } from "@/lib/image";

type State = "idle" | "loading" | "compressing" | "done" | "error";

const BITRATES = ["64", "96", "128", "192"] as const;
type Bitrate = (typeof BITRATES)[number];

const WARN_MB = 50;
const MAX_MB = 200;

export default function AudioCompressPage() {
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [bitrate, setBitrate] = useState<Bitrate>("128");
  const [state, setState] = useState<State>("idle");
  const [statusMsg, setStatusMsg] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultName, setResultName] = useState("");
  const [resultSize, setResultSize] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const resultRef = useRef<string | null>(null);

  useEffect(() => () => {
    if (resultRef.current) URL.revokeObjectURL(resultRef.current);
  }, []);

  const reset = () => {
    if (resultRef.current) URL.revokeObjectURL(resultRef.current);
    resultRef.current = null;
    setFile(null); setDuration(null);
    setState("idle"); setStatusMsg(""); setProgress(null);
    setResultUrl(null); setResultName(""); setResultSize(null); setError(null);
  };

  const onFiles = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    reset();
    setFile(f);
    const url = URL.createObjectURL(f);
    const a = new Audio(url);
    a.onloadedmetadata = () => { setDuration(Number.isFinite(a.duration) ? a.duration : null); URL.revokeObjectURL(url); };
    a.onerror = () => URL.revokeObjectURL(url);
  }, []);

  const busy = state === "loading" || state === "compressing";

  const compress = async () => {
    if (!file) return;
    setState("loading"); setError(null); setProgress(null);
    setResultUrl(null); setResultSize(null);
    const inName = `input.${fileExt(file.name)}`;
    const outName = "output.mp3";
    let ff: Awaited<ReturnType<typeof loadFFmpeg>> | null = null;
    const onProg = ({ progress: p }: { progress: number }) => {
      setProgress(Math.min(100, Math.max(0, Math.round(p * 100))));
    };
    try {
      ff = await loadFFmpeg((msg) => setStatusMsg(msg));
      setState("compressing"); setStatusMsg("Mengompres…");
      ff.on("progress", onProg);
      await ff.writeFile(inName, await fetchFile(file));
      const code = await ff.exec(["-i", inName, "-vn", "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", `${bitrate}k`, outName]);
      if (code !== 0) throw new Error("File audio tidak valid atau tidak bisa diproses.");
      const data = await ff.readFile(outName);
      if (!(data instanceof Uint8Array) || data.length === 0) throw new Error("Hasil kompresi kosong.");
      const blob = new Blob([Uint8Array.from(data)], { type: "audio/mpeg" });
      const url = URL.createObjectURL(blob);
      if (resultRef.current) URL.revokeObjectURL(resultRef.current);
      resultRef.current = url;
      setResultUrl(url);
      setResultSize(blob.size);
      setResultName(`${file.name.replace(/\.[^.]+$/, "")}-${bitrate}kbps.mp3`);
      setProgress(100);
      setState("done");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      setError(msg && !/^(\d+|called FFmpeg\.terminate)/.test(msg) ? msg : "File audio tidak valid atau tidak bisa diproses.");
      setState("error");
    } finally {
      ff?.off("progress", onProg);
      if (ff) {
        await ff.deleteFile(inName).catch(() => {});
        await ff.deleteFile(outName).catch(() => {});
      }
    }
  };

  const sizeMB = file ? file.size / 1024 / 1024 : 0;
  const tooBig = sizeMB > MAX_MB;
  const savedPct = file && resultSize != null ? Math.round((1 - resultSize / file.size) * 100) : null;

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <ToolHeader
        icon={<Minimize2 className="w-5 h-5" />}
        title="Audio Compress"
        desc="Kecilkan ukuran audio dengan memilih bitrate MP3. Diproses di browser — file tidak diunggah ke mana pun."
      />
      {!file ? (
        <DropZone onFiles={onFiles} accept={AUDIO_ACCEPT} multiple={false} maxSizeMB={MAX_MB}
          hint={`MP3, WAV, OGG, M4A, FLAC, AAC — satu file, maks ${MAX_MB} MB`} />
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

          {sizeMB > WARN_MB && (
            <p className="text-sm text-amber-600" role="alert">
              File besar ({formatSize(file.size)}). Kompresi bisa lama dan memakai banyak memori browser.
            </p>
          )}

          <div className="max-w-xs">
            <Select<Bitrate>
              label="Bitrate"
              value={bitrate}
              onChange={setBitrate}
              options={BITRATES.map((b) => ({ value: b, label: `${b} kbps` }))}
            />
          </div>

          {busy && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground truncate">{statusMsg}</p>
              <Progress value={progress} className={progress == null ? "animate-pulse" : ""} />
              {progress != null && <p className="text-xs text-muted-foreground">{progress}%</p>}
            </div>
          )}
          {error && <p className="text-sm text-destructive" role="alert">{error}</p>}

          {state === "done" && resultSize != null && (
            <div className="rounded-lg border p-4 space-y-3 text-sm">
              <div className="flex flex-wrap gap-x-6 gap-y-1">
                <span>Sebelum: <b>{formatSize(file.size)}</b></span>
                <span>Sesudah: <b>{formatSize(resultSize)}</b> ({bitrate} kbps)</span>
                {savedPct != null && (
                  <span className="text-muted-foreground">
                    {savedPct >= 0 ? `Hemat ${savedPct}%` : `Lebih besar ${Math.abs(savedPct)}%`}
                  </span>
                )}
              </div>
              {resultUrl && <audio controls src={resultUrl} className="w-full" />}
            </div>
          )}

          <div className="flex items-center gap-3">
            <button className={btnPrimary} onClick={compress} disabled={busy || tooBig}>
              {busy ? "Memproses…" : "Kompres"}
            </button>
            {state === "done" && resultUrl && (
              <a href={resultUrl} download={resultName} className={btnPrimary}>
                <Download className="w-3 h-3" /> Download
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
