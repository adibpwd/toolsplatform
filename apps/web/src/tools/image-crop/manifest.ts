import { Crop } from "lucide-react";
import type { ToolManifest } from "../types";

export default {
  slug: "image-crop",
  category: "image",
  route: "/image/crop-rotate",
  label: "Crop & Rotate",
  desc: "Potong, putar, dan balik gambar langsung di browser",
  badge: "Free",
  icon: Crop,
  ready: true,
  load: () => import("./Page"),
} satisfies ToolManifest;
