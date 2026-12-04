import { FileImage } from "lucide-react";
import type { ToolManifest } from "../types";

export default {
  slug: "pdf-to-image",
  category: "document",
  route: "/document/pdf-to-image",
  label: "PDF to Image",
  desc: "Ubah halaman PDF jadi PNG atau JPG",
  badge: "Free",
  icon: FileImage,
  ready: true,
  load: () => import("./Page"),
} satisfies ToolManifest;
