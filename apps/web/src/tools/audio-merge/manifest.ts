import { ListMusic } from "lucide-react";
import type { ToolManifest } from "../types";

export default {
  slug: "audio-merge",
  category: "audio",
  route: "/audio/merge",
  label: "Audio Merge",
  desc: "Gabung beberapa file audio jadi satu, urutan bisa diatur",
  badge: "Free",
  icon: ListMusic,
  ready: true,
  load: () => import("./Page"),
} satisfies ToolManifest;
