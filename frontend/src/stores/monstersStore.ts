import { create } from 'zustand';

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

const initial: Omit<MonstersState, 'setMy' | 'setOpponent' | 'reset'> = {
  my: undefined,
  opponent: undefined,
};

export const useMonstersStore = create<MonstersState>((set) => ({
  ...initial,
  setMy: (m) => set({ my: m }),
  setOpponent: (m) => set({ opponent: m }),
  reset: () => set({ ...initial }),
}));
