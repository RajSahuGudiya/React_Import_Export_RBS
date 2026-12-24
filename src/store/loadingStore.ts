import { create } from 'zustand';

interface LoadingState {
  /** Nested operations currently showing the overlay. */
  count: number;
  message: string;
  show: (message?: string) => void;
  hide: () => void;
}

/** Full-screen loading overlay. Every show() needs exactly one hide(). */
export const useLoadingStore = create<LoadingState>()((set) => ({
  count: 0,
  message: 'Loading...',
  show: (message = 'Loading...') => set((state) => ({ count: state.count + 1, message })),
  hide: () => set((state) => ({ count: Math.max(0, state.count - 1) })),
}));

/** Runs `work` with the overlay visible. */
export async function withLoading<T>(message: string, work: () => Promise<T>): Promise<T> {
  const { show, hide } = useLoadingStore.getState();
  show(message);
  try {
    return await work();
  } finally {
    hide();
  }
}
