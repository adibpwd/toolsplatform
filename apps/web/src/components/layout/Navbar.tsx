import { Link } from "react-router-dom";
import { Wand2 } from "lucide-react";

export function Navbar() {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 font-bold text-lg">
          <Wand2 className="w-5 h-5 text-primary" />
          ToolsPlatform
        </Link>
        <nav className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
          <Link to="/image/compress" className="hover:text-foreground transition-colors">Image</Link>
          <Link to="/audio/transcribe" className="hover:text-foreground transition-colors">Audio</Link>
          <Link to="/#document" className="hover:text-foreground transition-colors">Document</Link>
        </nav>
      </div>
    </header>
  );
}
