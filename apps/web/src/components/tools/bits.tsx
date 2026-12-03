import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";

export function ToolHeader({
  icon,
  title,
  desc,
  mode = "local",
}: {
  icon: ReactNode;
  title: string;
  desc: string;
  mode?: "local" | "server";
}) {
  return (
    <div className="mb-8">
      <div className="flex items-center gap-2 mb-2 flex-wrap">
        <span className="text-primary">{icon}</span>
        <h1 className="text-2xl font-bold">{title}</h1>
        <Badge variant="secondary">
          {mode === "local" ? "Processed locally 🔒" : "Processed on server 🌐"}
        </Badge>
      </div>
      <p className="text-muted-foreground text-sm">{desc}</p>
    </div>
  );
}

export function QualitySlider({
  value,
  onChange,
  min = 10,
  max = 95,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <div>
      <label className="text-sm font-medium mb-2 block">
        Kualitas: <span className="text-primary font-bold">{value}%</span>
      </label>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-primary"
      />
      <div className="flex justify-between text-xs text-muted-foreground mt-1">
        <span>File lebih kecil</span>
        <span>Kualitas lebih baik</span>
      </div>
    </div>
  );
}

export function Select<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div>
      <label className="text-sm font-medium mb-2 block">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="w-full h-9 rounded-md border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export const btnPrimary =
  "inline-flex items-center gap-1 text-xs bg-primary text-primary-foreground px-3 py-1.5 rounded-md hover:bg-primary/90 transition-colors";
export const btnGhost =
  "inline-flex items-center gap-1 text-xs border px-3 py-1.5 rounded-md hover:bg-muted transition-colors";
