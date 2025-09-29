import { create } from "zustand";

export type MonsterInfo = {
  type?: number;
  level?: number;
  monsterName?: string;
  imageUrl?: string | null;
};

export type MonstersState = {
  my?: MonsterInfo;
  opponent?: MonsterInfo;

  setMy: (m?: MonsterInfo) => void;
  setOpponent: (m?: MonsterInfo) => void;
  reset: () => void;
};

const initial: Omit<MonstersState, "setMy" | "setOpponent" | "reset"> = {
  my: undefined,
  opponent: undefined,
};

export const useMonstersStore = create<MonstersState>((set) => ({
  ...initial,
  setMy: (m) => set((state) => ({ my: m ? { ...state.my, ...m } : undefined })),
  setOpponent: (m) =>
    set((state) => ({ opponent: m ? { ...state.opponent, ...m } : undefined })),
  reset: () => set({ ...initial }),
}));
