import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  ScanText, Scissors, FileImage, Music, Volume2, FileText,
  Wand2, ImageOff, Minimize2, RefreshCw, Crop, ArrowUpCircle,
  Mic, Zap, AudioLines
} from "lucide-react";

const imageTools = [
  { href: "/image/ocr", icon: ScanText, label: "OCR", desc: "Extract text from images", badge: "AI" },
  { href: "/image/background-removal", icon: ImageOff, label: "Background Removal", desc: "Remove backgrounds instantly", badge: "AI" },
  { href: "/image/compress", icon: Minimize2, label: "Compress", desc: "Reduce image file size", badge: "Free" },
  { href: "/image/convert", icon: RefreshCw, label: "Convert", desc: "PNG ↔ JPG ↔ WebP ↔ SVG", badge: "Free" },
  { href: "/image/resize", icon: Crop, label: "Resize & Crop", desc: "Resize and crop images", badge: "Free" },
  { href: "/image/upscale", icon: ArrowUpCircle, label: "Upscale (AI)", desc: "Enhance image resolution", badge: "AI" },
];

const audioTools = [
  { href: "/audio/transcribe", icon: Mic, label: "Transcribe", desc: "Audio & video to text", badge: "AI" },
  { href: "/audio/trim", icon: Scissors, label: "Trim", desc: "Cut audio precisely", badge: "Free" },
  { href: "/audio/silence-remover", icon: Zap, label: "Silence Remover", desc: "Auto-cut silent parts", badge: "AI" },
  { href: "/audio/convert", icon: AudioLines, label: "Convert", desc: "MP3 ↔ WAV ↔ OGG ↔ M4A", badge: "Free" },
  { href: "/audio/noise-removal", icon: Volume2, label: "Noise Removal", desc: "Clean up recordings", badge: "AI" },
];

const badgeVariant: Record<string, "default" | "secondary" | "outline"> = {
  AI: "default",
  Free: "secondary",
};

function ToolCard({ href, icon: Icon, label, desc, badge }: {
  href: string; icon: React.ElementType; label: string; desc: string; badge: string;
}) {
  return (
    <Link href={href}>
      <Card className="group hover:border-primary/50 hover:shadow-md transition-all duration-200 cursor-pointer h-full">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between mb-2">
            <div className="p-2 rounded-lg bg-muted group-hover:bg-primary/10 transition-colors">
              <Icon className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
            <Badge variant={badgeVariant[badge] ?? "outline"}>{badge}</Badge>
          </div>
          <CardTitle className="text-sm font-semibold">{label}</CardTitle>
          <CardDescription className="text-xs">{desc}</CardDescription>
        </CardHeader>
      </Card>
    </Link>
  );
}

export default function HomePage() {
  return (
    <div className="max-w-6xl mx-auto px-4 py-12">
      {/* Hero */}
      <div className="text-center mb-14">
        <Badge variant="outline" className="mb-4 text-xs">Free · No signup · Private</Badge>
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4">
          AI-Powered Tools,<br />
          <span className="text-primary">Zero Cost</span>
        </h1>
        <p className="text-muted-foreground text-lg max-w-xl mx-auto">
          Image processing, audio editing, and document conversion — all in one place.
          Files processed locally or deleted within 1 hour.
        </p>
      </div>

      {/* Image Tools */}
      <section className="mb-12">
        <div className="flex items-center gap-2 mb-5">
          <FileImage className="w-5 h-5 text-primary" />
          <h2 className="text-xl font-semibold">Image Tools</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {imageTools.map((tool) => (
            <ToolCard key={tool.href} {...tool} />
          ))}
        </div>
      </section>

      {/* Audio Tools */}
      <section className="mb-12">
        <div className="flex items-center gap-2 mb-5">
          <Music className="w-5 h-5 text-primary" />
          <h2 className="text-xl font-semibold">Audio Tools</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {audioTools.map((tool) => (
            <ToolCard key={tool.href} {...tool} />
          ))}
        </div>
      </section>

      {/* Coming soon */}
      <section>
        <div className="flex items-center gap-2 mb-5">
          <FileText className="w-5 h-5 text-muted-foreground" />
          <h2 className="text-xl font-semibold text-muted-foreground">Document Tools</h2>
          <Badge variant="outline" className="text-xs">Coming Soon</Badge>
        </div>
        <div className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
          <Wand2 className="w-8 h-8 mx-auto mb-2 opacity-40" />
          <p className="text-sm">PDF merge, split, compress, Word converter & more — coming in Phase 2</p>
        </div>
      </section>
    </div>
  );
}
