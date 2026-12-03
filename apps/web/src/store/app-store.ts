import { create } from "zustand";

// Placeholder global store — isi sesuai kebutuhan tool server-side (upload status, dll) di v1.0.1+
type AppState = {
  processingCount: number;
  incrementProcessing: () => void;
  decrementProcessing: () => void;
};

export const useAppStore = create<AppState>((set) => ({
  processingCount: 0,
  incrementProcessing: () => set((s) => ({ processingCount: s.processingCount + 1 })),
  decrementProcessing: () => set((s) => ({ processingCount: Math.max(0, s.processingCount - 1) })),
}));
