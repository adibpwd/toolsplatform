import { type RefObject, useEffect, useRef } from "react";
import { type Corner, type Rect, moveSelection, resizeSelection } from "./crop-math";

type DragState = { mode: "move" | Corner; startX: number; startY: number; startSel: Rect };

type Props = {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  width: number;
  height: number;
  selection: Rect;
  aspect: number | null;
  disabled?: boolean;
  onChange: (next: Rect) => void;
};

const CURSOR: Record<Corner, string> = {
  nw: "cursor-nwse-resize",
  se: "cursor-nwse-resize",
  ne: "cursor-nesw-resize",
  sw: "cursor-nesw-resize",
};

const CORNER_POS: Record<Corner, string> = {
  nw: "left-0 top-0 -translate-x-1/2 -translate-y-1/2",
  ne: "right-0 top-0 translate-x-1/2 -translate-y-1/2",
  sw: "left-0 bottom-0 -translate-x-1/2 translate-y-1/2",
  se: "right-0 bottom-0 translate-x-1/2 translate-y-1/2",
};

export default function CropStage({ canvasRef, width, height, selection, aspect, disabled, onChange }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);

  useEffect(() => {
    function onPointerMove(e: PointerEvent) {
      const drag = dragRef.current;
      const wrap = canvasRef.current;
      if (!drag || !wrap) return;
      const rect = wrap.getBoundingClientRect();
      const scaleX = width / rect.width;
      const scaleY = height / rect.height;
      const dx = (e.clientX - drag.startX) * scaleX;
      const dy = (e.clientY - drag.startY) * scaleY;
      const bounds = { width, height };
      const next =
        drag.mode === "move"
          ? moveSelection(drag.startSel, dx, dy, bounds)
          : resizeSelection(drag.startSel, drag.mode, dx, dy, bounds, aspect);
      onChange(next);
    }
    function onPointerUp() {
      dragRef.current = null;
    }
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [width, height, aspect, onChange, canvasRef]);

  const startDrag = (mode: DragState["mode"]) => (e: React.PointerEvent) => {
    if (disabled) return;
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = { mode, startX: e.clientX, startY: e.clientY, startSel: selection };
  };

  const pct = (n: number, total: number) => `${(n / total) * 100}%`;

  return (
    // Padding luar: handle di tepi gambar menjorok ±14px ke luar; tanpa ruang ini ia terpotong dan sulit dipegang.
    <div className="p-4">
    <div
      ref={wrapRef}
      className="relative select-none rounded-lg border bg-[repeating-conic-gradient(var(--muted)_0%_25%,transparent_0%_50%)] bg-[length:16px_16px]"
      style={{ touchAction: "none" }}
    >
      <canvas ref={canvasRef} className="block w-full h-auto rounded-lg" />
      {/* Lapisan peredup: satu-satunya bagian yang di-clip (overflow-hidden), tidak menangkap pointer. */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-lg">
        <div
          className="absolute"
          style={{
            left: pct(selection.x, width),
            top: pct(selection.y, height),
            width: pct(selection.w, width),
            height: pct(selection.h, height),
            boxShadow: "0 0 0 9999px rgba(0,0,0,0.55)",
          }}
        />
      </div>
      <div
        onPointerDown={startDrag("move")}
        className={`absolute cursor-move ${disabled ? "pointer-events-none opacity-60" : ""}`}
        style={{
          left: pct(selection.x, width),
          top: pct(selection.y, height),
          width: pct(selection.w, width),
          height: pct(selection.h, height),
          outline: "1px solid rgba(255,255,255,0.9)",
          touchAction: "none",
        }}
      >
        <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="border border-white/25" />
          ))}
        </div>
        {(Object.keys(CORNER_POS) as Corner[]).map((corner) => (
          <div
            key={corner}
            onPointerDown={startDrag(corner)}
            className={`absolute h-7 w-7 flex items-center justify-center ${CORNER_POS[corner]} ${CURSOR[corner]}`}
            style={{ touchAction: "none" }}
          >
            <span className="block h-3 w-3 rounded-full border-2 border-primary bg-white shadow" />
          </div>
        ))}
      </div>
    </div>
    </div>
  );
}
