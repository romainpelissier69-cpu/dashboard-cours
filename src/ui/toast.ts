import { create } from 'zustand';

export type ToastAction = { label: string; run: () => void };
export type Toast = { id: number; message: string; action?: ToastAction };

type ToastState = { toast: Toast | null; show: (message: string, action?: ToastAction) => void; dismiss: () => void };

let nextId = 1;

/** One message at a time at the bottom of the screen, optionally with an action such as « Annuler ». */
export const useToastStore = create<ToastState>((set) => ({
  toast: null,
  show: (message, action) => set({ toast: { id: nextId++, message, action } }),
  dismiss: () => set({ toast: null }),
}));

export function showToast(message: string, action?: ToastAction): void {
  useToastStore.getState().show(message, action);
}
