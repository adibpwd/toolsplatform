import { useCallback, useEffect, useRef, useState } from "react";
import {
  Crop as CropIcon,
  Download,
  FlipHorizontal2,
  FlipVertical2,
  RotateCcw,
  RotateCw,
  Trash2,
} from "lucide-react";
import { ToolHeader, QualitySlider, btnGhost, btnPrimary } from "@/components/tools/bits";
import DropZone from "@/components/tools/DropZone";
import {
  FORMAT_EXT,
  IMAGE_ACCEPT,
  canvasToBlob,
  errorMessage,
  formatSize,
  loadBitmap,
  sameFormat,
  splitName,
  type OutFormat,
} from "@/lib/image";
import { pasteShortcut, usePasteImage } from "@/lib/paste";
import CropStage from "./CropStage";
import { centeredForAspect, fullSelection, type Rect } from "./crop-math";
import { cropCanvas, drawTransformed, transformedSize, type Rotation } from "./transform";

type Preset = { key: string; label: string; ratio: number | null };

const PRESETS: Preset[] = [
  { key: "free", label: "Bebas", ratio: null },
  { key: "1:1", label: "1:1", ratio: 1 },
  { key: "4:3", label: "4:3", ratio: 4 / 3 },
  { key: "3:4", label: "3:4", ratio: 3 / 4 },
  { key: "16:9", label: "16:9", ratio: 16 / 9 },
  { key: "9:16", label: "9:16", ratio: 9 / 16 },
];

const SHORTCUT = pasteShortcut();

type Result = { url: string; size: number; width: number; height: number; name: string };

export default function ImageCropPage() {
  const [file, setFile] = useState<File | null>(null);
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [rotation, setRotation] = useState<Rotation>(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [presetKey, setPresetKey] = useState("free");
  const [selection, setSelection] = useState<Rect | null>(null);
  const [quality, setQuality] = useState(92);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bitmapRef = useRef<ImageBitmap | null>(null);
  const resultUrlRef = useRef<string | null>(null);
  bitmapRef.current = bitmap;

  const aspect = PRESETS.find((p) => p.key === presetKey)?.ratio ?? null;
  const type: OutFormat | null = file ? sameFormat(file) : null;

  const reset = useCallback(() => {
    bitmapRef.current?.close();
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    resultUrlRef.current = null;
    setFile(null);
    setBitmap(null);
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
    setPresetKey("free");
    setSelection(null);
    setResult(null);
    setError(null);
  }, []);

  const onFiles = useCallback(
    async (files: File[]) => {
      const f = files[0];
      if (!f) return;
      try {
        const bmp = await loadBitmap(f);
        reset();
        setFile(f);
        setBitmap(bmp);
      } catch {
        setError("Gambar tidak bisa dibaca.");
      }
    },
    [reset],
  );

  const onPaste = useCallback(
    (files: File[]) => {
      const f = files.find((x) => x.type.startsWith("image/"));
      if (!f) {
        setError("Format gambar dari clipboard tidak didukung.");
        return;
      }
      const ext = f.type === "image/jpeg" ? "jpg" : f.type === "image/webp" ? "webp" : "png";
      void onFiles([new File([f], `pasted-image.${ext}`, { type: f.type })]);
    },
    [onFiles],
  );
  usePasteImage(onPaste);

  // Gambar ulang kanvas (rotate+flip) tiap bitmap/rotation/flip berubah, lalu reset seleksi ke bound baru.
  useEffect(() => {
    if (!bitmap || !canvasRef.current) return;
    drawTransformed(canvasRef.current, bitmap, rotation, flipH, flipV);
    const bounds = transformedSize(bitmap, rotation);
    setSelection(aspect ? centeredForAspect(bounds, aspect) : fullSelection(bounds));
    setResult(null);
    // aspect sengaja tidak dimasukkan: preset diurus efek terpisah di bawah agar tidak menggambar ulang kanvas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bitmap, rotation, flipH, flipV]);

  // Preset rasio berubah: sesuaikan seleksi tanpa menggambar ulang kanvas.
  useEffect(() => {
    if (!bitmap) return;
    const bounds = transformedSize(bitmap, rotation);
    setSelection(aspect ? centeredForAspect(bounds, aspect) : fullSelection(bounds));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetKey]);

  useEffect(
    () => () => {
      bitmapRef.current?.close();
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    },
    [],
  );

  // flipH/flipV disimpan di kerangka koordinat gambar asli (transform.ts: rotate lalu scale). Tombol UI harus
  // bekerja di kerangka *tampilan*: pada rotasi 90°/270° sumbu horizontal layar = sumbu vertikal gambar,
  // jadi "Flip H" di layar membalik flipV (dan sebaliknya).
  const axesSwapped = rotation === 90 || rotation === 270;
  const viewFlipH = axesSwapped ? flipV : flipH;
  const viewFlipV = axesSwapped ? flipH : flipV;
  const toggleViewFlipH = () => (axesSwapped ? setFlipV((v) => !v) : setFlipH((v) => !v));
  const toggleViewFlipV = () => (axesSwapped ? setFlipH((v) => !v) : setFlipV((v) => !v));

  const bounds = bitmap ? transformedSize(bitmap, rotation) : null;

  const handleCrop = useCallback(async () => {
    if (!canvasRef.current || !selection || !file || !type) return;
    setBusy(true);
    setError(null);
    try {
      const out = cropCanvas(canvasRef.current, selection);
      const blob = await canvasToBlob(out, type, type === "image/png" ? 1 : quality / 100);
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
      const url = URL.createObjectURL(blob);
      resultUrlRef.current = url;
      const { base } = splitName(file.name);
      setResult({ url, size: blob.size, width: out.width, height: out.height, name: `${base}-crop.${FORMAT_EXT[type]}` });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }, [selection, file, type, quality]);

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <ToolHeader
        icon={<CropIcon className="w-5 h-5" />}
        title="Image Crop & Rotate"
        desc="Potong, putar, dan balik gambar langsung di browser. Diproses secara lokal — file tidak pernah diunggah ke server."
      />

      {!file || !bitmap || !bounds ? (
        <>
          <DropZone
            onFiles={onFiles}
            accept={IMAGE_ACCEPT}
            multiple={false}
            hint={`JPG, PNG, WebP — satu file · atau tekan ${SHORTCUT} untuk paste`}
          />
          {error && <p className="text-xs text-destructive -mt-4">{error}</p>}
        </>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-2 text-sm">
            <p className="truncate">
              <span className="font-medium">{file.name}</span>{" "}
              <span className="text-muted-foreground">
                · {bounds.width}×{bounds.height} · {formatSize(file.size)}
              </span>
            </p>
            <button className={btnGhost} onClick={reset}>
              <Trash2 className="w-3 h-3" /> Ganti gambar
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              className={btnGhost}
              onClick={() => setRotation((r) => ((r + 270) % 360) as Rotation)}
              title="Putar kiri 90°"
            >
              <RotateCcw className="w-3 h-3" /> Kiri 90°
            </button>
            <button
              className={btnGhost}
              onClick={() => setRotation((r) => ((r + 90) % 360) as Rotation)}
              title="Putar kanan 90°"
            >
              <RotateCw className="w-3 h-3" /> Kanan 90°
            </button>
            <button className={btnGhost} onClick={toggleViewFlipH} aria-pressed={viewFlipH} title="Balik horizontal">
              <FlipHorizontal2 className="w-3 h-3" /> Flip H
            </button>
            <button className={btnGhost} onClick={toggleViewFlipV} aria-pressed={viewFlipV} title="Balik vertikal">
              <FlipVertical2 className="w-3 h-3" /> Flip V
            </button>
          </div>

          <div>
            <label className="text-sm font-medium mb-2 block">Rasio crop</label>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.key}
                  onClick={() => setPresetKey(p.key)}
                  aria-pressed={presetKey === p.key}
                  className={`${btnGhost} ${presetKey === p.key ? "border-primary text-primary bg-primary/5" : ""}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Stage harus selalu ter-mount begitu ada bitmap: kanvas dimiliki CropStage, dan efek gambar
              (yang mengisi `selection`) butuh canvasRef sudah terpasang. Kalau digating oleh `selection`
              terjadi deadlock (kanvas tak pernah ada → seleksi tak pernah terisi). */}
          {bounds && (
            <CropStage
              canvasRef={canvasRef}
              width={bounds.width}
              height={bounds.height}
              selection={selection ?? fullSelection(bounds)}
              aspect={aspect}
              disabled={busy}
              onChange={setSelection}
            />
          )}

          {selection && (
            <p className="text-xs text-muted-foreground">
              Area crop: {Math.round(selection.w)}×{Math.round(selection.h)} px · tarik sudut untuk resize, tarik kotak untuk geser
            </p>
          )}

          {type === "image/jpeg" && <QualitySlider value={quality} onChange={setQuality} min={10} max={100} />}

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex justify-end">
            <button className={btnPrimary} onClick={handleCrop} disabled={busy || !selection}>
              <CropIcon className="w-3 h-3" /> {busy ? "Memproses…" : "Crop & Pratinjau"}
            </button>
          </div>

          {result && (
            <div className="rounded-xl border p-3 space-y-3">
              <p className="text-xs font-medium">
                Hasil{" "}
                <span className="text-muted-foreground font-normal">
                  · {result.width}×{result.height} · {formatSize(result.size)}
                </span>
              </p>
              <div className="h-56 flex items-center justify-center rounded-md bg-[repeating-conic-gradient(var(--muted)_0%_25%,transparent_0%_50%)] bg-[length:16px_16px] overflow-hidden">
                <img src={result.url} alt="Hasil crop" className="max-h-full max-w-full object-contain" />
              </div>
              <div className="flex justify-end">
                <a href={result.url} download={result.name} className={btnPrimary}>
                  <Download className="w-3 h-3" /> Download {result.name}
                </a>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
