# ToolsPlatform 🛠️

> Free, AI-powered tools for image processing, audio editing, and document conversion.
> No signup required. Files processed locally or auto-deleted within 1 hour.

**Live:** [toolsplatform.pages.dev](https://toolsplatform.pages.dev) _(coming soon)_

---

## ✨ Features

### 🖼️ Image Tools
- **OCR** — Extract text from images (AI)
- **Background Removal** — Remove backgrounds instantly (AI)
- **Compress** — Reduce image file size (client-side ✅)
- **Convert** — PNG ↔ JPG ↔ WebP ↔ SVG
- **Resize & Crop** — Resize and crop images
- **Upscale** — AI image upscaling

### 🎵 Audio Tools
- **Transcribe** — Audio & video to text (AI / Whisper)
- **Trim** — Precise audio cutting
- **Silence Remover** — Auto-remove silent parts
- **Convert** — MP3 ↔ WAV ↔ OGG ↔ M4A
- **Noise Removal** — Clean up recordings

### 📄 Document Tools _(Phase 2)_

---

## 🏗️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15 + TypeScript |
| UI | Tailwind CSS v4 + shadcn/ui |
| Hosting | **Cloudflare Pages** (free) |
| Functions | **Cloudflare Workers** (free tier) |
| Storage | **Cloudflare R2** (10GB free) |
| Database | **Cloudflare D1** (5GB free) |
| Audio Processing | FFmpeg WASM (client-side) |
| AI / Transcription | Whisper API / AssemblyAI |

**Zero-cost infrastructure** — fully on Cloudflare free tier.

---

## 🚀 Getting Started

```bash
npm install
npm run dev        # local dev
npm run preview    # Cloudflare local preview
npm run deploy     # deploy to Cloudflare Pages
```

---

## 🗺️ Roadmap

- [x] Project setup & landing page
- [x] Image: Compress (client-side)
- [ ] Image: OCR, BG Removal, Convert, Resize, Upscale
- [ ] Audio: Transcribe, Trim, Silence Remover, Convert, Noise Removal
- [ ] Cloudflare R2 for temp file storage
- [ ] Document tools (Phase 2)
- [ ] AI tools — Summarizer, Grammar, Translate (Phase 3)

---

## 🔒 Privacy

Client-side tools: files **never leave your device**. Server-side: auto-deleted after **1 hour**.

*Built with ❤️ — contributions welcome!*
