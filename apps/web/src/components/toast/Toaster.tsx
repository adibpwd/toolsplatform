import { useEffect, useState, useSyncExternalStore } from "react";
import { CircleCheck, CircleX, TriangleAlert, X } from "lucide-react";
import { dismiss, getSnapshot, subscribe, toast, type ToastItem, type ToastType } from "./toast-store";

const variants: Record<ToastType, { Icon: typeof CircleCheck; icon: string; border: string }> = {
  success: { Icon: CircleCheck, icon: "text-green-600 dark:text-green-500", border: "border-l-green-600" },
  error: { Icon: CircleX, icon: "text-destructive", border: "border-l-destructive" },
  warning: { Icon: TriangleAlert, icon: "text-amber-600 dark:text-amber-500", border: "border-l-amber-500" },
};

function ToastCard({ item }: { item: ToastItem }) {
  const [paused, setPaused] = useState(false);
  const { Icon, icon, border } = variants[item.type];

  // Timer berhenti saat kursor/fokus ada di toast, jalan lagi saat keluar.
  useEffect(() => {
    if (paused || item.duration <= 0) return;
    const timer = setTimeout(() => dismiss(item.id), item.duration);
    return () => clearTimeout(timer);
  }, [paused, item]);

  return (
    <div
      role={item.type === "error" ? "alert" : "status"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={`pointer-events-auto flex items-start gap-3 rounded-lg border border-l-4 bg-background p-3.5 text-foreground shadow-lg animate-in fade-in slide-in-from-bottom-2 motion-reduce:animate-none ${border}`}
    >
      <Icon aria-hidden className={`mt-0.5 size-5 shrink-0 ${icon}`} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium break-words">{item.message}</p>
        {item.description && <p className="mt-0.5 text-xs text-muted-foreground break-words">{item.description}</p>}
      </div>
      <button
        type="button"
        onClick={() => dismiss(item.id)}
        aria-label="Dismiss notification"
        className="-m-1 rounded p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}

function errorText(reason: unknown): string | undefined {
  const text = reason instanceof Error ? reason.message : typeof reason === "string" ? reason : undefined;
  return text ? text.slice(0, 160) : undefined;
}

// Kegagalan yang tidak ditangani tool tidak boleh hanya masuk console.
function useGlobalErrorToasts() {
  useEffect(() => {
    const onRejection = (e: PromiseRejectionEvent) => {
      const r = e.reason;
      if (r instanceof DOMException && r.name === "AbortError") return;
      toast.error("Something went wrong", { description: errorText(r) });
    };
    const onError = (e: ErrorEvent) => {
      if (!e.message || e.message.includes("ResizeObserver loop")) return;
      toast.error("Something went wrong", { description: errorText(e.error ?? e.message) });
    };
    window.addEventListener("unhandledrejection", onRejection);
    window.addEventListener("error", onError);
    return () => {
      window.removeEventListener("unhandledrejection", onRejection);
      window.removeEventListener("error", onError);
    };
  }, []);
}

/** Pasang sekali di App. Menampilkan toast dan menangkap error global. */
export function Toaster() {
  const items = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  useGlobalErrorToasts();

  return (
    <div
      role="region"
      aria-label="Notifications"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-[100] flex flex-col gap-2 sm:left-auto sm:right-4 sm:w-96"
    >
      {items.map((item) => (
        <ToastCard key={item.id} item={item} />
      ))}
    </div>
  );
}
