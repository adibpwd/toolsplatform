import { AudioWaveform } from "lucide-react";
import type { ToolManifest } from "../types";

export default {
  slug: "audio-noise-removal",
  category: "audio",
  route: "/audio/noise-removal",
  label: "Noise Removal",
  desc: "Bersihkan noise latar dari rekaman suara",
  badge: "AI",
  icon: AudioWaveform,
  ready: true,
  load: () => import("./Page"),
} satisfies ToolManifest;
