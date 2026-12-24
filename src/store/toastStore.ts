import { create } from 'zustand';
import type { StatusType } from './statusMessageStore';

export interface Toast {
  id: number;
  type: StatusType;
  text: string;
  /** Milliseconds on screen */
  duration: number;
}

interface ToastState {
  toasts: Toast[];
  remove: (id: number) => void;
}

export const useToastStore = create<ToastState>()((set) => ({
  toasts: [],
  remove: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),
}));

let lastId = 0;
const add =
  (type: StatusType) =>
  (text: string, duration = 3000) =>
    useToastStore.setState((state) => ({
      toasts: [...state.toasts, { id: ++lastId, type, text, duration }],
    }));

/** Short messages at the top of the page. */
export const toast = {
  success: add('success'),
  info: add('info'),
  warning: add('warning'),
  error: add('error'),
};

/** Errors that name an action to take stay longer. */
export const LONG_TOAST_MS = 8000;
