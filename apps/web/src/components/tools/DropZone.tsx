import { useCallback, useState } from "react";
import { useDropzone, type Accept, type FileRejection } from "react-dropzone";
import { Upload } from "lucide-react";

type Props = {
  onFiles: (files: File[]) => void;
  accept: Accept;
  multiple?: boolean;
  hint?: string;
  maxSizeMB?: number;
  disabled?: boolean;
};

export default function DropZone({ onFiles, accept, multiple = true, hint, maxSizeMB = 50, disabled }: Props) {
  const [rejection, setRejection] = useState<string | null>(null);

  const onDrop = useCallback(
    (accepted: File[], rejected: readonly FileRejection[]) => {
      if (rejected.length > 0) {
        const tooLarge = rejected.some((r) => r.errors.some((e) => e.code === "file-too-large"));
        setRejection(
          tooLarge
            ? `Ada file lebih dari ${maxSizeMB} MB — dilewati.`
            : `${rejected.length} file dilewati (format tidak didukung).`,
        );
      } else {
        setRejection(null);
      }
      if (accepted.length > 0) onFiles(accepted);
    },
    [onFiles, maxSizeMB],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept,
    multiple,
    disabled,
    maxSize: maxSizeMB * 1024 * 1024,
  });

  return (
    <div className="mb-6">
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors
          ${disabled ? "opacity-50 cursor-not-allowed" : ""}
          ${isDragActive ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/50"}`}
      >
        <input {...getInputProps()} />
        <Upload className="w-8 h-8 mx-auto mb-3 text-muted-foreground" />
        <p className="text-sm font-medium">
          {isDragActive ? "Drop di sini..." : multiple ? "Drag & drop file, atau klik untuk memilih" : "Drag & drop satu file, atau klik untuk memilih"}
        </p>
        {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
      </div>
      {rejection && <p className="text-xs text-destructive mt-2">{rejection}</p>}
    </div>
  );
}
