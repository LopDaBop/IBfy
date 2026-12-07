import { create } from 'zustand';
import type { ReactNode } from 'react';

export interface MenuItem {
  label?: string;
  icon?: ReactNode;
  onClick?: () => void;
  divider?: boolean;
  heading?: string;
  submenu?: MenuItem[];
}

interface UIState {
  menu: { x: number; y: number; items: MenuItem[] } | null;
  toast: { text: string; id: number } | null;
  modal: ReactNode | null;
  subjectPickerOpen: boolean;
  openMenu: (e: { clientX: number; clientY: number; preventDefault?: () => void; stopPropagation?: () => void }, items: MenuItem[]) => void;
  closeMenu: () => void;
  showToast: (text: string) => void;
  openModal: (n: ReactNode) => void;
  closeModal: () => void;
  openSubjectPicker: () => void;
  closeSubjectPicker: () => void;
}

let toastTimer: number | undefined;

export const useUI = create<UIState>()((set) => ({
  menu: null,
  toast: null,
  modal: null,
  subjectPickerOpen: false,
  openMenu: (e, items) => {
    e.preventDefault?.();
    e.stopPropagation?.();
    set({ menu: { x: e.clientX, y: e.clientY, items } });
  },
  closeMenu: () => set({ menu: null }),
  showToast: (text) => {
    window.clearTimeout(toastTimer);
    set({ toast: { text, id: Date.now() } });
    toastTimer = window.setTimeout(() => set({ toast: null }), 2600);
  },
  openModal: (modal) => set({ modal, menu: null }),
  closeModal: () => set({ modal: null }),
  openSubjectPicker: () => set({ subjectPickerOpen: true, menu: null }),
  closeSubjectPicker: () => set({ subjectPickerOpen: false }),
}));

export const toast = (t: string) => useUI.getState().showToast(t);
