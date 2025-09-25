import { create } from 'zustand';

export type DebateSide = 'left' | 'right';

export type DebateMessage = {
  id: string;
  text: string;
  side: DebateSide;
  turn?: number;
  monsterName?: string;
  positionName?: string;
};

export type DebateState = {
  // timeline
  messages: DebateMessage[];
  visibleIdx: number; // last visible message index (-1 means none)

  // typing indicator
  typingSide: DebateSide | null;

  // options
  enableTTS: boolean;

  // actions
  setMessages: (list: DebateMessage[]) => void;
  addMessages: (list: DebateMessage[]) => void;
  clearMessages: () => void;
  setVisibleIdx: (idx: number) => void;
  setTypingSide: (side: DebateSide | null) => void;
  setEnableTTS: (v: boolean) => void;
  reset: () => void;
};

const initial: Omit<DebateState, 'setMessages' | 'addMessages' | 'clearMessages' | 'setVisibleIdx' | 'setTypingSide' | 'setEnableTTS' | 'reset'> = {
  messages: [],
  visibleIdx: -1,
  typingSide: null,
  enableTTS: true,
};

export const useDebateStore = create<DebateState>((set) => ({
  ...initial,

  setMessages: (list) => set({ messages: Array.isArray(list) ? list : [] }),
  addMessages: (list) => set((s) => ({ messages: [...s.messages, ...(Array.isArray(list) ? list : [])] })),
  clearMessages: () => set({ messages: [], visibleIdx: -1 }),

  setVisibleIdx: (idx) => set({ visibleIdx: idx }),
  setTypingSide: (side) => set({ typingSide: side }),
  setEnableTTS: (v) => set({ enableTTS: !!v }),

  reset: () => set({ ...initial }),
}));
