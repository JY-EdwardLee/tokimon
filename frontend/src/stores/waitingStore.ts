import { create } from 'zustand';

export type DebateInfo = {
  topic?: string;
  positionA?: string;
  positionB?: string;
  hostPosition?: 'A' | 'B' | string;
  mode?: 'user_guided' | 'monster_free' | string;
};

export type OpponentMonster = {
  monsterName?: string;
  type?: number;
  level?: number;
  imageUrl?: string | null;
};

export type WaitingState = {
  // flow context
  roomId: number | null;
  role: 'host' | 'guest';

  // readiness & lifecycle
  joined: boolean;
  starting: boolean;

  // participants
  opponentNickname?: string;
  opponentMonster?: OpponentMonster;

  // settings snapshot
  debateInfo: DebateInfo;

  // setters
  setRoomId: (id: number | null) => void;
  setRole: (role: 'host' | 'guest') => void;
  setJoined: (v: boolean) => void;
  setStarting: (v: boolean) => void;
  setOpponentNickname: (nick?: string) => void;
  setOpponentMonster: (m?: OpponentMonster) => void;
  setDebateInfo: (info: Partial<DebateInfo>) => void;
  reset: () => void;
};

const initialState: Omit<WaitingState, 'setRoomId' | 'setRole' | 'setJoined' | 'setStarting' | 'setOpponentNickname' | 'setOpponentMonster' | 'setDebateInfo' | 'reset'> = {
  roomId: null,
  role: 'guest',
  joined: false,
  starting: false,
  opponentNickname: undefined,
  opponentMonster: undefined,
  debateInfo: {},
};

export const useWaitingStore = create<WaitingState>((set) => ({
  ...initialState,
  setRoomId: (id) => set({ roomId: id }),
  setRole: (role) => set({ role }),
  setJoined: (v) => set({ joined: v }),
  setStarting: (v) => set({ starting: v }),
  setOpponentNickname: (nick) => set({ opponentNickname: nick }),
  setOpponentMonster: (m) => set({ opponentMonster: m }),
  setDebateInfo: (info) => set((s) => ({ debateInfo: { ...s.debateInfo, ...info } })),
  reset: () => set({ ...initialState }),
}));
