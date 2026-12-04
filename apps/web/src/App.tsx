import { lazy, Suspense } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import { tools, registryRoutes } from "@/tools/registry";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { RouteMeta } from "@/components/layout/RouteMeta";
import Home from "@/pages/Home";
import ImageCompress from "@/pages/image/Compress";
import ImageConvert from "@/pages/image/Convert";
import ImageResize from "@/pages/image/Resize";
import ImageUpscale from "@/pages/image/Upscale";
import ImageOcr from "@/pages/image/Ocr";
import ImageBackgroundRemoval from "@/pages/image/BackgroundRemoval";
import ImageColorPalette from "@/pages/image/ColorPalette";
import AudioTranscribe from "@/pages/audio/Transcribe";
import AudioTrim from "@/pages/audio/Trim";
import AudioSilenceRemover from "@/pages/audio/SilenceRemover";
import AudioConvert from "@/pages/audio/Convert";
import AudioNoiseRemoval from "@/pages/audio/NoiseRemoval";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Toaster } from "@/components/toast";

// lazy() harus dibuat di luar komponen agar tidak dibuat ulang tiap render
const registryPages = tools.map((t) => ({ route: t.route, Page: lazy(t.load) }));

export default function App() {
  const { pathname } = useLocation();
  return (
    <div className="flex min-h-screen flex-col">
      <RouteMeta />
      <Navbar />
      <main className="min-h-[calc(100vh-4rem)] flex-1">
        {/* Error di satu tool tidak mematikan Navbar/Footer; reset otomatis saat pindah halaman */}
        <ErrorBoundary resetKey={pathname} fullScreen={false}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/image/compress" element={<ImageCompress />} />
          <Route path="/image/convert" element={<ImageConvert />} />
          <Route path="/image/resize" element={<ImageResize />} />
          {!registryRoutes.has("/image/upscale") && <Route path="/image/upscale" element={<ImageUpscale />} />}
          <Route path="/image/ocr" element={<ImageOcr />} />
          <Route path="/image/background-removal" element={<ImageBackgroundRemoval />} />
          <Route path="/image/color-palette" element={<ImageColorPalette />} />
          {!registryRoutes.has("/audio/transcribe") && <Route path="/audio/transcribe" element={<AudioTranscribe />} />}
          <Route path="/audio/trim" element={<AudioTrim />} />
          <Route path="/audio/silence-remover" element={<AudioSilenceRemover />} />
          <Route path="/audio/convert" element={<AudioConvert />} />
          {!registryRoutes.has("/audio/noise-removal") && <Route path="/audio/noise-removal" element={<AudioNoiseRemoval />} />}
          {registryPages.map(({ route, Page }) => (
            <Route
              key={route}
              path={route}
              element={
                <Suspense fallback={<p className="p-8 text-center text-muted-foreground">Loading…</p>}>
                  <Page />
                </Suspense>
              }
            />
          ))}
        </Routes>
        </ErrorBoundary>
      </main>
      <Footer />
      <Toaster />
    </div>
  );
}
