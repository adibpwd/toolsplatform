import { toast } from "./toast-store";

export { Toaster } from "./Toaster";
export { toast, type ToastOptions, type ToastType } from "./toast-store";

// Hanya saat dev: memudahkan uji manual lewat console (`toast.success("hi")`). Tidak ikut build production.
if (import.meta.env.DEV) (window as unknown as { toast: typeof toast }).toast = toast;
