import { Scissors } from "lucide-react";
import type { ToolManifest } from "../types";

export default {
  slug: "pdf-split",
  category: "document",
  route: "/document/pdf-split",
  label: "PDF Split",
  desc: "Pisah halaman PDF berdasarkan rentang — langsung di browser",
  badge: "Free",
  icon: Scissors,
  ready: true,
  load: () => import("./Page"),
} satisfies ToolManifest;
