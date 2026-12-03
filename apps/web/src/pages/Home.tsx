import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { registryRoutes, toolsByCategory } from "@/tools/registry";
import type { ToolCategory } from "@/tools/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  ScanText, Scissors, FileImage, Music, Volume2, FileText,
  Wand2, ImageOff, Minimize2, RefreshCw, Crop, ArrowUpCircle,
  Mic, Zap, AudioLines, Palette
} from "lucide-react";

const imageTools = [
  { href: "/image/ocr", icon: ScanText, label: "OCR", desc: "Extract text from images", badge: "Free", ready: true },
  { href: "/image/background-removal", icon: ImageOff, label: "Background Removal", desc: "Remove backgrounds instantly", badge: "AI", ready: true },
  { href: "/image/compress", icon: Minimize2, label: "Compress", desc: "Reduce image file size", badge: "Free", ready: true },
  { href: "/image/convert", icon: RefreshCw, label: "Convert", desc: "PNG ↔ JPG ↔ WebP", badge: "Free", ready: true },
  { href: "/image/resize", icon: Crop, label: "Resize", desc: "Change image dimensions", badge: "Free", ready: true },
  { href: "/image/color-palette", icon: Palette, label: "Color Palette", desc: "Extract dominant colors", badge: "Free", ready: true },
  { href: "/image/upscale", icon: ArrowUpCircle, label: "Upscale (AI)", desc: "Enhance image resolution", badge: "AI" },
];

const audioTools = [
  { href: "/audio/transcribe", icon: Mic, label: "Transcribe", desc: "Audio & video to text", badge: "AI" },
  { href: "/audio/trim", icon: Scissors, label: "Trim", desc: "Cut audio precisely", badge: "Free", ready: true },
  { href: "/audio/silence-remover", icon: Zap, label: "Silence Remover", desc: "Auto-cut silent parts", badge: "AI", ready: true },
  { href: "/audio/convert", icon: AudioLines, label: "Convert", desc: "MP3 ↔ WAV ↔ OGG ↔ M4A", badge: "Free", ready: true },
  { href: "/audio/noise-removal", icon: Volume2, label: "Noise Removal", desc: "Clean up recordings", badge: "AI" },
];

const badgeVariant: Record<string, "default" | "secondary" | "outline"> = {
  AI: "default",
  Free: "secondary",
};

function ToolCard({ href, icon: Icon, label, desc, badge, ready = false }: {
  href: string; icon: React.ElementType; label: string; desc: string; badge: string; ready?: boolean;
}) {
  return (
    <Link to={href}>
      <Card className={`group transition-all duration-200 cursor-pointer h-full
        ${ready
          ? "border-green-500/40 hover:border-green-500 hover:shadow-md"
          : "opacity-60 border-dashed hover:opacity-100 hover:border-primary/50"}`}>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between mb-2">
            <div className="p-2 rounded-lg bg-muted group-hover:bg-primary/10 transition-colors">
              <Icon className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
            <div className="flex flex-col items-end gap-1">
              <Badge variant={badgeVariant[badge] ?? "outline"}>{badge}</Badge>
              {ready ? (
                <Badge className="bg-green-600 text-white hover:bg-green-600">✓ Ready</Badge>
              ) : (
                <Badge variant="outline" className="text-muted-foreground">🚧 Soon</Badge>
              )}
            </div>
          </div>
          <CardTitle className="text-sm font-semibold">{label}</CardTitle>
          <CardDescription className="text-xs">{desc}</CardDescription>
        </CardHeader>
      </Card>
    </Link>
  );
}

// kartu lama + kartu dari registry
function cardsFor(category: ToolCategory, legacy: React.ComponentProps<typeof ToolCard>[]) {
  return [
    ...legacy.filter((t) => !registryRoutes.has(t.href)),
    ...toolsByCategory(category).map((t) => ({
      href: t.route, icon: t.icon, label: t.label, desc: t.desc, badge: t.badge, ready: t.ready,
    })),
  ];
}

export default function Home() {
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);
  const documentCards = cardsFor("document", []);
  const aiCards = cardsFor("ai", []);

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
          Image processing, audio editing, and document tools — all in one place.
          Files are processed locally in your browser.
        </p>
      </div>

      {/* Image Tools */}
      <section className="mb-12">
        <div className="flex items-center gap-2 mb-5">
          <FileImage className="w-5 h-5 text-primary" />
          <h2 className="text-xl font-semibold">Image Tools</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {cardsFor("image", imageTools).map((tool) => (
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
          {cardsFor("audio", audioTools).map((tool) => (
            <ToolCard key={tool.href} {...tool} />
          ))}
        </div>
      </section>

      {/* Document Tools */}
      <section id="document" className="mb-12">
        <div className="flex items-center gap-2 mb-5">
          <FileText className="w-5 h-5 text-primary" />
          <h2 className="text-xl font-semibold">Document Tools</h2>
        </div>
        {documentCards.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {documentCards.map((tool) => (
              <ToolCard key={tool.href} {...tool} />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
            <Wand2 className="w-8 h-8 mx-auto mb-2 opacity-40" />
            <p className="text-sm">PDF merge, split & more — coming soon</p>
          </div>
        )}
      </section>

      {/* AI Tools */}
      {aiCards.length > 0 && (
        <section>
          <h2 className="text-xl font-semibold mb-5">AI Tools</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {aiCards.map((tool) => (
              <ToolCard key={tool.href} {...tool} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
