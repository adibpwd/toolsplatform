import { Activity } from "lucide-react";
import type { ToolManifest } from "../types";

export default {
  slug: "bpm-detector",
  category: "audio",
  route: "/audio/bpm-detector",
  label: "BPM Detector",
  desc: "Deteksi tempo (BPM) lagu langsung di browser",
  badge: "Free",
  icon: Activity,
  ready: true,
  load: () => import("./Page"),
} satisfies ToolManifest;
