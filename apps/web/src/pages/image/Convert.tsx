import { RefreshCw } from "lucide-react";
import { ToolHeader } from "@/components/tools/bits";
import BatchImageTool from "@/components/tools/BatchImageTool";

export default function ImageConvertPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <ToolHeader
        icon={<RefreshCw className="w-5 h-5" />}
        title="Image Convert"
        desc="Konversi gambar antar JPG, PNG, dan WebP. Diproses di browser — file tidak diunggah ke mana pun."
      />
      <BatchImageTool mode="convert" />
    </div>
  );
}
