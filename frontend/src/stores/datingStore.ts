import { create } from 'zustand';

export type Gender = 'MALE' | 'FEMALE';

export type CharacterProfile = {
  hobby?: string;
  values?: string;
  job?: string;
  age?: number;
  gender?: Gender;
};

export type DatingState = {
  roomId: number | null;
  role: 'host' | 'guest';
  joined: boolean;
  starting: boolean;
  // 소개팅 방 테마(라벨)
  meetingTheme?: '카페' | '레스토랑' | '술집' | '공원';

  // 내 캐릭터 프로필(소개팅 셋업 정보)
  myProfile: CharacterProfile;
  // 상대 캐릭터 프로필(수신된 정보가 있을 때)
  partnerProfile?: CharacterProfile;
  partnerNickname?: string;

  setRoomId: (id: number | null) => void;
  setRole: (r: 'host' | 'guest') => void;
  setJoined: (v: boolean) => void;
  setStarting: (v: boolean) => void;

  setMyProfile: (p: Partial<CharacterProfile>) => void;
  setPartnerProfile: (p?: CharacterProfile) => void;
  setPartnerNickname: (n?: string) => void;
  setMeetingTheme: (t?: '카페' | '레스토랑' | '술집' | '공원') => void;

  reset: () => void;
};

const initial: Omit<DatingState, 'setRoomId' | 'setRole' | 'setJoined' | 'setStarting' | 'setMyProfile' | 'setPartnerProfile' | 'setPartnerNickname' | 'setMeetingTheme' | 'reset'> = {
  roomId: null,
  role: 'guest',
  joined: false,
  starting: false,
  myProfile: {},
  partnerProfile: undefined,
  partnerNickname: undefined,
};

export const useDatingStore = create<DatingState>((set) => ({
  ...initial,
  setRoomId: (id) => set({ roomId: id }),
  setRole: (r) => set({ role: r }),
  setJoined: (v) => set({ joined: v }),
  setStarting: (v) => set({ starting: v }),

  setMyProfile: (p) => set((s) => ({ myProfile: { ...s.myProfile, ...p } })),
  setPartnerProfile: (p) => set({ partnerProfile: p }),
  setPartnerNickname: (n) => set({ partnerNickname: n }),
  setMeetingTheme: (t) => set({ meetingTheme: t }),

  reset: () => set({ ...initial }),
}));
