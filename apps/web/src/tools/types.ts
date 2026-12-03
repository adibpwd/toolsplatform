import type { ComponentType } from "react";
import type { LucideIcon } from "lucide-react";

export type ToolCategory = "image" | "audio" | "document" | "ai";

export interface ToolManifest {
  slug: string;
  category: ToolCategory;
  route: string;
  label: string;
  desc: string;
  badge: "Free" | "AI";
  icon: LucideIcon;
  ready: boolean;
  load: () => Promise<{ default: ComponentType }>;
}
