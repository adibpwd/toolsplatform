import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

const geist = Geist({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "ToolsPlatform — Free AI-Powered Tools",
  description:
    "Free online tools for image processing, audio editing, and document conversion — powered by AI. No signup required.",
  keywords: ["image tools", "audio tools", "OCR", "background removal", "audio transcription", "free tools"],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geist.className} bg-background text-foreground antialiased`}>
        <Navbar />
        <main className="min-h-[calc(100vh-4rem)]">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
