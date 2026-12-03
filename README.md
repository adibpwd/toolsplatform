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
| Frontend | `apps/web` — Vite + React 19 + TypeScript |
| UI | Tailwind CSS v4 + shadcn/ui |
| Backend | `apps/worker` — Hono.js on Cloudflare Workers |
| Hosting | **Cloudflare Pages** (free) |
| Storage | **Cloudflare R2** (10GB free) |
| Rate limit | **Cloudflare KV** (free tier) |
| Audio Processing | FFmpeg WASM (client-side) |
| AI / Transcription | Whisper API / Google Vision / remove.bg |

**Zero-cost infrastructure** — fully on Cloudflare free tier.
**Monorepo** — pnpm workspace (`apps/web` + `apps/worker`), pola yang sama dengan [shorturl](https://github.com/adibpwd/shorturl).

---

## 🚀 Getting Started

### Local dev (Docker Compose + Cloudflare Tunnel)

```bash
cp .env.example apps/worker/.dev.vars   # lalu isi API key yang dibutuhkan
docker compose up -d --build
```

Buka **https://tools-local.adib-dev.com** (frontend) — API di **https://tools-api-local.adib-dev.com**.

### Tanpa Docker

```bash
pnpm install
pnpm dev            # jalankan web (5173) + worker (8787) sekaligus
pnpm build           # build frontend
pnpm deploy:worker   # deploy worker ke Cloudflare
```

---

## 🗺️ Roadmap

- [x] Project setup & landing page
- [x] Image: Compress (client-side)
- [x] Migrasi ke monorepo (Vite + Hono) + Docker dev setup
- [ ] Image: OCR, BG Removal, Convert, Resize, Upscale
- [ ] Audio: Transcribe, Trim, Silence Remover, Convert, Noise Removal
- [ ] Cloudflare R2 for temp file storage
- [ ] Document tools (Phase 2)
- [ ] AI tools — Summarizer, Grammar, Translate (Phase 3)

---

## 🔒 Privacy

Client-side tools: files **never leave your device**. Server-side: auto-deleted after **1 hour**.

*Built with ❤️ — contributions welcome!*
