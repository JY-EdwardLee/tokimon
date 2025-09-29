import { create } from 'zustand';

// 웹소켓에서 수신하는 메시지의 형태 정의
export type DebateMessage = {
  id: string;
  text: string;
  side: 'left' | 'right';
  turn?: number;
  monsterName?: string;
  positionName?: string;
};

export type DebateState = {
  // 재생 대기 중인 메시지 큐
  messageQueue: DebateMessage[];
  // 현재 재생 중인 메시지
  currentMessage: DebateMessage | null;
  // 현재 재생 중인지 여부
  isPlaying: boolean;

  // 큐에 새 메시지 추가
  addMessage: (message: DebateMessage) => void;
  // 다음 메시지 재생 시작 (UI에서 호출)
  playNextMessage: () => void;
  // 현재 메시지 재생 완료 (UI에서 호출)
  finishCurrentMessage: () => void;
};

export const useDebateStore = create<DebateState>((set, get) => ({
  messageQueue: [],
  currentMessage: null,
  isPlaying: false,

  addMessage: (message) => {
    set((state) => ({
      messageQueue: [...state.messageQueue, message],
    }));
  },

  playNextMessage: () => {
    const { messageQueue, isPlaying } = get();
    // 이미 재생 중이거나 큐가 비어있으면 시작하지 않음
    if (isPlaying || messageQueue.length === 0) {
      return;
    }
    const nextMessage = messageQueue[0];
    set((state) => ({
      currentMessage: nextMessage,
      isPlaying: true,
      // 큐에서 처리된 메시지 제거
      messageQueue: state.messageQueue.slice(1),
    }));
  },

  finishCurrentMessage: () => {
    set({
      currentMessage: null,
      isPlaying: false,
    });
  },
}));