import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { btnGhost, btnPrimary } from "@/components/tools/bits";
import { drawWaveform, fmtTime } from "@/lib/ffmpeg";

type Side = "orig" | "clean";

type Props = {
  originalUrl: string;
  cleanedUrl: string;
  peaksBefore: number[];
  peaksAfter: number[];
  busy?: boolean;
};

const DRIFT_LIMIT = 0.15; // detik; di atas ini audio hasil disinkronkan ulang ke audio asli

/**
 * Perbandingan sebelum/sesudah: dua <audio> diputar bersamaan, yang tidak aktif dibisukan,
 * sehingga pindah A/B terjadi di posisi yang sama tanpa jeda.
 */
export default function ComparePlayer({ originalUrl, cleanedUrl, peaksBefore, peaksAfter, busy }: Props) {
  const origRef = useRef<HTMLAudioElement>(null);
  const cleanRef = useRef<HTMLAudioElement>(null);
  const cvBefore = useRef<HTMLCanvasElement>(null);
  const cvAfter = useRef<HTMLCanvasElement>(null);
  const [active, setActive] = useState<Side>("clean");
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(0);

  const seek = useCallback((t: number) => {
    const o = origRef.current, c = cleanRef.current;
    if (!o || !c) return;
    o.currentTime = t;
    c.currentTime = t;
    setTime(t);
  }, []);

  const toggle = async () => {
    const o = origRef.current, c = cleanRef.current;
    if (!o || !c) return;
    if (playing) {
      o.pause(); c.pause(); setPlaying(false);
      return;
    }
    c.currentTime = o.currentTime;
    try {
      await Promise.all([o.play(), c.play()]);
      setPlaying(true);
    } catch {
      o.pause(); c.pause(); setPlaying(false);
    }
  };

  // Pembaruan posisi + sinkronisasi saat memutar
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      const o = origRef.current, c = cleanRef.current;
      if (o && c) {
        setTime(o.currentTime);
        if (Math.abs(c.currentTime - o.currentTime) > DRIFT_LIMIT) c.currentTime = o.currentTime;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  // Gambar waveform
  useEffect(() => {
    const dark = document.documentElement.classList.contains("dark");
    const r = dur > 0 ? time / dur : null;
    if (cvBefore.current) drawWaveform(cvBefore.current, peaksBefore, 0, 1, r, dark);
    if (cvAfter.current) drawWaveform(cvAfter.current, peaksAfter, 0, 1, r, dark);
  }, [peaksBefore, peaksAfter, time, dur]);

  const onCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (dur <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    seek(Math.min(dur, Math.max(0, ((e.clientX - rect.left) / rect.width) * dur)));
  };

  const ended = () => {
    cleanRef.current?.pause();
    setPlaying(false);
    seek(0);
  };

  // Hasil baru (slider kekuatan diubah): lanjutkan dari posisi dan status putar yang sama
  const onCleanLoaded = () => {
    const o = origRef.current, c = cleanRef.current;
    if (!o || !c) return;
    c.currentTime = o.currentTime;
    if (!o.paused) void c.play().catch(() => undefined);
  };

  const canvasCls = "w-full h-20 rounded-md border bg-muted/30 cursor-pointer";

  return (
    <div className="space-y-4">
      <audio ref={origRef} src={originalUrl} muted={active !== "orig"} preload="auto"
        onLoadedMetadata={(e) => setDur(e.currentTarget.duration)} onEnded={ended} />
      <audio ref={cleanRef} src={cleanedUrl} muted={active !== "clean"} preload="auto" onLoadedMetadata={onCleanLoaded} />

      <div className="space-y-2">
        <p className="text-xs text-muted-foreground">Original</p>
        <canvas ref={cvBefore} width={800} height={80} className={canvasCls} onClick={onCanvasClick} aria-label="Waveform original" />
        <p className="text-xs text-muted-foreground">Dibersihkan</p>
        <canvas ref={cvAfter} width={800} height={80} className={canvasCls} onClick={onCanvasClick} aria-label="Waveform setelah dibersihkan" />
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <button className={btnPrimary} onClick={toggle} aria-label={playing ? "Jeda" : "Putar"}>
          {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />} {playing ? "Jeda" : "Putar"}
        </button>
        <input type="range" min={0} max={dur || 0} step={0.01} value={Math.min(time, dur || 0)}
          onChange={(e) => seek(Number(e.target.value))} aria-label="Posisi putar"
          className="flex-1 min-w-32 accent-primary" />
        <span className="text-xs text-muted-foreground tabular-nums">{fmtTime(time)} / {fmtTime(dur)}</span>
      </div>

      <div className="flex items-center gap-2 flex-wrap" role="group" aria-label="Pilih audio yang didengar">
        <span className="text-sm font-medium">Dengarkan:</span>
        <button className={active === "orig" ? btnPrimary : btnGhost} onClick={() => setActive("orig")} aria-pressed={active === "orig"}>
          Original
        </button>
        <button className={active === "clean" ? btnPrimary : btnGhost} onClick={() => setActive("clean")} aria-pressed={active === "clean"}>
          Dibersihkan
        </button>
        {busy && <span className="text-xs text-muted-foreground">Menyusun ulang…</span>}
      </div>
    </div>
  );
}
