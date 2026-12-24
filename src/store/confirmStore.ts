import { create } from 'zustand';

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmText: string;
}

interface ConfirmState {
  request: ConfirmRequest | null;
  answer: (confirmed: boolean) => void;
}

let resolvePending: ((confirmed: boolean) => void) | null = null;

export const useConfirmStore = create<ConfirmState>()((set) => ({
  request: null,
  answer: (confirmed) => {
    set({ request: null });
    resolvePending?.(confirmed);
    resolvePending = null;
  },
}));

/** Asks the user to confirm; false for Cancel and for the X. A newer question cancels an open one. */
export function confirmAction(request: ConfirmRequest): Promise<boolean> {
  resolvePending?.(false);
  return new Promise((resolve) => {
    resolvePending = resolve;
    useConfirmStore.setState({ request });
  });
}
