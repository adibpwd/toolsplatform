import { Minimize2 } from "lucide-react";
import type { ToolManifest } from "../types";

export default {
  slug: "audio-compress",
  category: "audio",
  route: "/audio/compress",
  label: "Audio Compress",
  desc: "Kecilkan ukuran file audio",
  badge: "Free",
  icon: Minimize2,
  ready: true,
  load: () => import("./Page"),
} satisfies ToolManifest;
