"use client";
import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Upload, Download, ImageIcon, CheckCircle2, Minimize2 } from "lucide-react";

type CompressedFile = {
  name: string;
  originalSize: number;
  compressedSize: number;
  url: string;
  saved: number;
};

export default function ImageCompressPage() {
  const [results, setResults] = useState<CompressedFile[]>([]);
  const [processing, setProcessing] = useState(false);
  const [quality, setQuality] = useState(80);

  const compressImage = useCallback(async (file: File): Promise<CompressedFile> => {
    return new Promise((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        canvas.toBlob(
          (blob) => {
            const compressedUrl = URL.createObjectURL(blob!);
            resolve({
              name: file.name,
              originalSize: file.size,
              compressedSize: blob!.size,
              url: compressedUrl,
              saved: Math.round((1 - blob!.size / file.size) * 100),
            });
            URL.revokeObjectURL(url);
          },
          "image/jpeg",
          quality / 100
        );
      };
      img.src = url;
    });
  }, [quality]);

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    setProcessing(true);
    const compressed = await Promise.all(acceptedFiles.map(compressImage));
    setResults(compressed);
    setProcessing(false);
  }, [compressImage]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "image/*": [".jpg", ".jpeg", ".png", ".webp"] },
    multiple: true,
  });

  const formatSize = (bytes: number) =>
    bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(2)} MB`;

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <Minimize2 className="w-5 h-5 text-primary" />
          <h1 className="text-2xl font-bold">Image Compress</h1>
          <Badge variant="secondary">Client-side · Private</Badge>
        </div>
        <p className="text-muted-foreground text-sm">
          Compress JPG, PNG, and WebP images. Processed entirely in your browser — files never leave your device.
        </p>
      </div>

      {/* Quality Slider */}
      <div className="mb-6">
        <label className="text-sm font-medium mb-2 block">
          Quality: <span className="text-primary font-bold">{quality}%</span>
        </label>
        <input type="range" min={10} max={95} value={quality}
          onChange={(e) => setQuality(Number(e.target.value))}
          className="w-full accent-primary" />
        <div className="flex justify-between text-xs text-muted-foreground mt-1">
          <span>Smaller file</span><span>Better quality</span>
        </div>
      </div>

      {/* Dropzone */}
      <div {...getRootProps()} className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors mb-6
        ${isDragActive ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/50"}`}>
        <input {...getInputProps()} />
        <Upload className="w-8 h-8 mx-auto mb-3 text-muted-foreground" />
        <p className="text-sm font-medium">{isDragActive ? "Drop images here..." : "Drag & drop images, or click to browse"}</p>
        <p className="text-xs text-muted-foreground mt-1">JPG, PNG, WebP — multiple files supported</p>
      </div>

      {processing && (
        <div className="mb-6"><Progress value={undefined} className="animate-pulse" /></div>
      )}

      {/* Results */}
      {results.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-semibold text-sm">Results</h2>
          {results.map((r, i) => (
            <Card key={i}>
              <CardContent className="py-3 px-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <ImageIcon className="w-5 h-5 text-muted-foreground shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{r.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatSize(r.originalSize)} → {formatSize(r.compressedSize)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="flex items-center gap-1 text-sm text-green-600 font-medium">
                    <CheckCircle2 className="w-4 h-4" /> -{r.saved}%
                  </span>
                  <a href={r.url} download={`compressed_${r.name}`}
                    className="flex items-center gap-1 text-xs bg-primary text-primary-foreground px-3 py-1.5 rounded-md hover:bg-primary/90 transition-colors">
                    <Download className="w-3 h-3" /> Download
                  </a>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
