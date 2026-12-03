import { useCallback, useRef, useState } from "react";
import { AudioLines, Download, Trash2 } from "lucide-react";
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

type State = "idle" | "loading" | "converting" | "done" | "error";

export default function AudioConvertPage() {
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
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


  const convert = async () => {
    if (!file) return;
    setState("loading"); setError(null); setProgress(null);
    try {
      const ff = await loadFFmpeg(
        (msg) => setStatusMsg(msg),
        (pct) => { setProgress(pct); setState("converting"); },
      );
      setState("converting"); setStatusMsg("Mengkonversi…");
      const inExt = fileExt(file.name);
      const inName = `input.${inExt}`;
      const outName = `output.${outFmt}`;
      await ff.writeFile(inName, await fetchFile(file));
      await ff.exec(["-i", inName, outName]);
      const data = await ff.readFile(outName);
      await ff.deleteFile(inName);
      await ff.deleteFile(outName);
      const blob = new Blob([Uint8Array.from(data as Uint8Array)], { type: AUDIO_MIME[outFmt] });
      const url = URL.createObjectURL(blob);
      if (resultRef.current) URL.revokeObjectURL(resultRef.current);
      resultRef.current = url;
      const base = file.name.replace(/\.[^.]+$/, "");
      setResultUrl(url);
      setResultName(`${base}.${outFmt}`);
      setState("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Konversi gagal.");
      setState("error");
    }
  };

  const fmtOptions = (Object.keys(AUDIO_FMT_LABEL) as AudioFmt[]).map((f) => ({
    value: f, label: AUDIO_FMT_LABEL[f],
  }));

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <ToolHeader
        icon={<AudioLines className="w-5 h-5" />}
        title="Audio Convert"
        desc="Konversi MP3, WAV, OGG, M4A, FLAC. Diproses di browser — file tidak diunggah ke mana pun."
      />
      {!file ? (
        <DropZone onFiles={onFiles} accept={AUDIO_ACCEPT} multiple={false}
          hint="MP3, WAV, OGG, M4A, FLAC — satu file" />
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-2 text-sm">
            <p className="truncate">
              <span className="font-medium">{file.name}</span>{" "}
              <span className="text-muted-foreground">
                · {formatSize(file.size)}{duration != null ? ` · ${fmtTime(duration)}` : ""}
              </span>
            </p>
            <button className={btnGhost} onClick={reset} disabled={state === "loading" || state === "converting"}>
              <Trash2 className="w-3 h-3" /> Ganti
            </button>
          </div>

          <div className="max-w-xs">
            <Select label="Konversi ke" value={outFmt} onChange={setOutFmt} options={fmtOptions} />
          </div>

          {(state === "loading" || state === "converting") && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">{statusMsg}</p>
              <Progress value={progress} className={progress == null ? "animate-pulse" : ""} />
              {progress != null && <p className="text-xs text-muted-foreground">{progress}%</p>}
            </div>
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex items-center gap-3">
            <button className={btnPrimary} onClick={convert}
              disabled={state === "loading" || state === "converting"}>
              {state === "loading" || state === "converting" ? "Memproses…" : "Konversi"}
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
