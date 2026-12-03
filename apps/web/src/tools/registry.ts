import type { ToolCategory, ToolManifest } from "./types";

// Tool baru cukup menambah folder ./<slug>/ berisi manifest.ts dan Page.tsx.
const modules = import.meta.glob<{ default: ToolManifest }>("./*/manifest.ts", { eager: true });

export const tools: ToolManifest[] = Object.values(modules)
  .map((m) => m.default)
  .sort((a, b) => a.label.localeCompare(b.label));

// Route yang sudah dipakai registry; placeholder lama dengan route sama disembunyikan.
export const registryRoutes = new Set(tools.map((t) => t.route));

export const toolsByCategory = (category: ToolCategory) =>
  tools.filter((t) => t.category === category);
