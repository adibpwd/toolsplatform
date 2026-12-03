import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { tools } from "@/tools/registry";

const SITE = "ToolsPlatform";
const HOME_TITLE = `${SITE} — Free AI-Powered Tools`;
const HOME_DESC =
  "Free online tools for image processing, audio editing, and document conversion — powered by AI. No signup required.";

type Meta = { title: string; description: string };

// Tool lama (belum pindah ke registry). Tool registry otomatis memakai label/desc dari manifest-nya.
const legacy: Record<string, Meta> = {
  "/image/compress": { title: "Image Compress", description: "Reduce image file size right in your browser. Free, no upload." },
  "/image/convert": { title: "Image Convert", description: "Convert images between PNG, JPG, and WebP locally in your browser." },
  "/image/resize": { title: "Image Resize", description: "Change image dimensions quickly. Processed locally, nothing is uploaded." },
  "/image/upscale": { title: "Image Upscale (AI)", description: "Enhance image resolution with AI upscaling." },
  "/image/ocr": { title: "Image OCR", description: "Extract text from images with OCR, running in your browser." },
  "/image/background-removal": { title: "Background Removal", description: "Remove image backgrounds instantly with AI, processed locally." },
  "/image/color-palette": { title: "Color Palette", description: "Extract the dominant colors from any image in your browser." },
  "/audio/transcribe": { title: "Audio Transcribe", description: "Turn audio and video into text with AI transcription." },
  "/audio/trim": { title: "Audio Trim", description: "Cut audio precisely in your browser. Free, no upload." },
  "/audio/silence-remover": { title: "Silence Remover", description: "Automatically cut silent parts out of audio, processed locally." },
  "/audio/convert": { title: "Audio Convert", description: "Convert audio between MP3, WAV, OGG, and M4A locally in your browser." },
  "/audio/noise-removal": { title: "Noise Removal", description: "Clean up noisy recordings with AI noise removal." },
};

function metaFor(pathname: string): Meta {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const tool = tools.find((t) => t.route === path);
  if (tool) {
    return { title: `${tool.label} — ${SITE}`, description: `${tool.desc}. Free, processed locally in your browser.` };
  }
  const old = legacy[path];
  if (old) return { title: `${old.title} — ${SITE}`, description: old.description };
  return { title: HOME_TITLE, description: HOME_DESC };
}

function setMeta(attr: "name" | "property", key: string, value: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", value);
}

/** Memperbarui title + description (+ og/twitter) tiap pindah route. Tidak merender apa pun. */
export function RouteMeta() {
  const { pathname } = useLocation();

  useEffect(() => {
    const { title, description } = metaFor(pathname);
    document.title = title;
    setMeta("name", "description", description);
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", description);
    setMeta("property", "og:url", window.location.origin + pathname);
    setMeta("name", "twitter:title", title);
    setMeta("name", "twitter:description", description);
  }, [pathname]);

  return null;
}
