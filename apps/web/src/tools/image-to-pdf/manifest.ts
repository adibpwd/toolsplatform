import { FileImage } from "lucide-react";
import type { ToolManifest } from "../types";

export default {
  slug: "image-to-pdf",
  category: "document",
  route: "/document/image-to-pdf",
  label: "Image to PDF",
  desc: "Gabung gambar JPG/PNG menjadi satu PDF",
  badge: "Free",
  icon: FileImage,
  ready: true,
  load: () => import("./Page"),
} satisfies ToolManifest;
