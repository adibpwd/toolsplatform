import { Minimize2 } from "lucide-react";
import { ToolHeader } from "@/components/tools/bits";
import BatchImageTool from "@/components/tools/BatchImageTool";

export default function ImageCompressPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <ToolHeader
        icon={<Minimize2 className="w-5 h-5" />}
        title="Image Compress"
        desc="Perkecil ukuran JPG, PNG, dan WebP. Diproses sepenuhnya di browser — file tidak pernah keluar dari perangkatmu."
      />
      <BatchImageTool mode="compress" />
    </div>
  );
}
