import { Link } from "react-router-dom";
import { Wand2 } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t mt-16">
      <div className="max-w-6xl mx-auto px-4 py-8 flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <Wand2 className="w-4 h-4" />
          <span className="font-medium text-foreground">ToolsPlatform</span>
          <span>— Free AI-powered tools</span>
        </div>
        <div className="flex items-center gap-4">
          <Link to="/privacy" className="hover:text-foreground transition-colors">Privacy</Link>
          <span>·</span>
          <span>Files auto-deleted after 1 hour</span>
          <span>·</span>
          <span>© 2026</span>
        </div>
      </div>
    </footer>
  );
}
