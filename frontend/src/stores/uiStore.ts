import { create } from 'zustand';

export type UIState = {
  allChatVisible: boolean;
  selectVisible: boolean;
  resultVisible: boolean;

  setAllChatVisible: (v: boolean) => void;
  setSelectVisible: (v: boolean) => void;
  setResultVisible: (v: boolean) => void;

  openAllChat: () => void;
  closeAllChat: () => void;
  openSelect: () => void;
  closeSelect: () => void;
  openResult: () => void;
  closeResult: () => void;
};

export const useUIStore = create<UIState>((set) => ({
  allChatVisible: false,
  selectVisible: false,
  resultVisible: false,

  setAllChatVisible: (v) => set({ allChatVisible: v }),
  setSelectVisible: (v) => set({ selectVisible: v }),
  setResultVisible: (v) => set({ resultVisible: v }),

  openAllChat: () => set({ allChatVisible: true }),
  closeAllChat: () => set({ allChatVisible: false }),
  openSelect: () => set({ selectVisible: true }),
  closeSelect: () => set({ selectVisible: false }),
  openResult: () => set({ resultVisible: true }),
  closeResult: () => set({ resultVisible: false }),
}));
