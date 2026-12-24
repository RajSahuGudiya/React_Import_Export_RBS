import { create } from 'zustand';
import { getShowMessageTimeMs } from '@/config/runtimeConfig';

export type StatusType = 'success' | 'info' | 'warning' | 'error';

const MAX_LENGTH = 88;

interface StatusMessageState {
  message: string;
  type: StatusType;
  show: (message: string, type?: StatusType) => void;
  clear: () => void;
}

let timer: ReturnType<typeof setTimeout> | undefined;

/** The message pill in the header; disappears after showMessageTime (import-export.properties). */
export const useStatusMessageStore = create<StatusMessageState>()((set, get) => ({
  message: '',
  type: 'success',
  show: (message, type = 'success') => {
    clearTimeout(timer);
    set({ message, type });
    if (message) timer = setTimeout(() => get().clear(), getShowMessageTimeMs());
  },
  clear: () => {
    clearTimeout(timer);
    set({ message: '' });
  },
}));

export const isTruncated = (message: string): boolean => message.length > MAX_LENGTH;
export const visibleStatusMessage = (message: string): string =>
  isTruncated(message) ? `${message.slice(0, MAX_LENGTH).trimEnd()}...` : message;
