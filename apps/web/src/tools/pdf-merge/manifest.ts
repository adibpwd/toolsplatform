import { FileText } from "lucide-react";
import type { ToolManifest } from "../types";

export default {
  slug: "pdf-merge",
  category: "document",
  route: "/document/pdf-merge",
  label: "PDF Merge",
  desc: "Gabung beberapa PDF jadi satu — diproses langsung di browser.",
  badge: "Free",
  icon: FileText,
  ready: true,
  load: () => import("./Page"),
} satisfies ToolManifest;
