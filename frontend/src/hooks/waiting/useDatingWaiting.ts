import React from 'react';
import { useRouter } from 'expo-router';
import { getJson } from '../../utils/api';
import { useMonstersStore } from '../../stores/monstersStore';
import { useDatingStore } from '../../stores/datingStore';
import { useWaitingStore } from '../../stores/waitingStore';

export type DatingStartContext = {
  params: any;
  payload?: any; // optional GAME_STARTED payload (contains startedBy and participants)
};

function mapMeetingThemeLabel(code?: string | null): string | undefined {
  switch ((code || '').toLowerCase()) {
    case 'cafe':
      return '카페';
    case 'restaurant':
      return '레스토랑';
    case 'park':
      return '공원';
    case 'bar':
    case 'pub':
      return '술집';
    default:
      return undefined;
  }
}

/**
 * Encapsulates GAME_STARTED handling for dating rooms.
 */
export function useDatingWaiting() {
  const router = useRouter();
  const setMy = useMonstersStore((s) => s.setMy);
  const setOpponent = useMonstersStore((s) => s.setOpponent);
  const setMeetingTheme = useDatingStore((s) => s.setMeetingTheme);
  const setDsRole = useDatingStore((s) => s.setRole);
  const setDsRoomId = useDatingStore((s) => s.setRoomId);

  const onGameStarted = React.useCallback(async (ctx: DatingStartContext) => {
    const { params, payload } = ctx;
    // 우선 현재 waitingStore의 role/roomId를 datingStore에 반영하여 MeetingRoom이 일관된 컨텍스트를 사용하도록 함
    try {
      const ws = useWaitingStore.getState();
      if (ws?.role) setDsRole(ws.role);
      if (ws?.roomId != null) setDsRoomId(ws.roomId);
    } catch {}
    // Try to enrich with actual monsters from room detail
    const roomId = (() => {
      try {
        const raw = (params as any).roomId ?? (params as any).roomIdx;
        const n = raw != null ? Number(raw) : NaN;
        return Number.isFinite(n) ? n : undefined;
      } catch { return undefined; }
    })();

    let leftImageUrl: string | undefined;
    let rightImageUrl: string | undefined;
    let leftType: number | undefined;
    let leftLevel: number | undefined;
    let leftName: string | undefined;
    let rightType: number | undefined;
    let rightLevel: number | undefined;
    let rightName: string | undefined;

    // 0) Fast-path: use GAME_STARTED payload (startedBy + participants)
    try {
      const p = payload as any;
      const parts = p?.participants;
      const startedBy = p?.startedBy;
      if (parts && (Array.isArray(parts) || typeof parts === 'object') && startedBy != null) {
        const list: any[] = Array.isArray(parts) ? parts : Object.values(parts);
        const hostEntry = list.find((v: any) => Number(v?.userId) === Number(startedBy) || v?.isHost === true) || list[0];
        const oppEntry = list.find((v: any) => v && v !== hostEntry) || list[1];
        const pickType = (e: any) => (e?.type != null ? Number(e.type) : (e?.monsterType != null ? Number(e.monsterType) : undefined));
        const pickLevel = (e: any) => (
          e?.level != null
            ? Number(e.level)
            : (e?.monsterLevel != null ? Number(e.monsterLevel) : undefined)
        );
        const pickName = (e: any) => (e?.monsterName ?? e?.name ?? undefined);
        const pickImage = (e: any) => (
          e?.imageUrl != null
            ? String(e.imageUrl)
            : (e?.image != null
              ? String(e.image)
              : (e?.thumbnailUrl != null
                ? String(e.thumbnailUrl)
                : (e?.avatarUrl != null ? String(e.avatarUrl) : undefined)))
        );
        if (hostEntry) {
          leftType = pickType(hostEntry);
          leftLevel = pickLevel(hostEntry);
          leftName = pickName(hostEntry);
          leftImageUrl = pickImage(hostEntry);
        }
        if (oppEntry) {
          rightType = pickType(oppEntry);
          rightLevel = pickLevel(oppEntry);
          rightName = pickName(oppEntry);
          rightImageUrl = pickImage(oppEntry);
        }
      }
    } catch {}

    // 1) If still missing, enrich via room detail API
    if (roomId != null && (leftType == null || rightType == null || !leftName || !rightName)) {
      try {
        const resp: any = await getJson<any>(`/community/rooms/${roomId}/detail`);
        const d = resp?.data ?? resp;
        const full = d || {};
        const all = (full as any).participants || (full as any).allParticipants;
        const list: any[] = Array.isArray(all)
          ? all
          : all && typeof all === 'object'
            ? (Object.values(all as any) as any[])
            : [];
        const hostUserId = (full as any).hostUserId;
        const hostEntry = list.find((v: any) => v?.userId === hostUserId || v?.isHost === true) || list[0];
        const oppEntry = list.find((v: any) => v && v !== hostEntry) || list[1];
        const pickType = (e: any) => (e?.type != null ? Number(e.type) : (e?.monsterType != null ? Number(e.monsterType) : undefined));
        const pickLevel = (e: any) => (
          e?.level != null
            ? Number(e.level)
            : (e?.monsterLevel != null ? Number(e.monsterLevel) : undefined)
        );
        const pickName = (e: any) => (e?.monsterName ?? e?.name ?? undefined);
        const pickImage = (e: any) => (
          e?.imageUrl != null
            ? String(e.imageUrl)
            : (e?.image != null
              ? String(e.image)
              : (e?.thumbnailUrl != null
                ? String(e.thumbnailUrl)
                : (e?.avatarUrl != null ? String(e.avatarUrl) : undefined)))
        );
        if (hostEntry) {
          leftType = pickType(hostEntry);
          leftLevel = pickLevel(hostEntry);
          leftName = pickName(hostEntry);
          leftImageUrl = pickImage(hostEntry);
        }
        if (oppEntry) {
          rightType = pickType(oppEntry);
          rightLevel = pickLevel(oppEntry);
          rightName = pickName(oppEntry);
          rightImageUrl = pickImage(oppEntry);
        }
      } catch {}
    }

    // 룸 디테일에서 못 가져온 경우, 현재 스토어 상태로 보강
    try {
      const ms = useMonstersStore.getState();
      if (leftType == null) leftType = ms?.my?.type;
      if (leftLevel == null) leftLevel = ms?.my?.level;
      if (!leftName) leftName = ms?.my?.monsterName;
      if (rightType == null) rightType = ms?.opponent?.type;
      if (rightLevel == null) rightLevel = ms?.opponent?.level;
      if (!rightName) rightName = ms?.opponent?.monsterName;
      if (!leftImageUrl && ms?.my?.imageUrl) leftImageUrl = ms.my.imageUrl;
      if (!rightImageUrl && ms?.opponent?.imageUrl) rightImageUrl = ms.opponent.imageUrl;
    } catch {}

    // 레벨 0 보정: 스프라이트 자산이 level 0을 지원하지 않아 이미지가 안 보이는 문제 예방
    const normalizeLevel = (lv: number | undefined) => (lv === 0 ? 1 : lv);
    leftLevel = normalizeLevel(leftLevel);
    rightLevel = normalizeLevel(rightLevel);

    const themeParam = (params as any).meetingTheme as string | undefined;
    const theme = mapMeetingThemeLabel(themeParam) || themeParam || '카페';
    const q: any = { theme };
    if (roomId != null) q.roomId = String(roomId);
    if (leftImageUrl) q.leftImageUrl = leftImageUrl;
    if (rightImageUrl) q.rightImageUrl = rightImageUrl;
    if (leftType != null) q.leftType = String(leftType);
    if (leftLevel != null) q.leftLevel = String(leftLevel);
    if (leftName) q.leftName = leftName;
    if (rightType != null) q.rightType = String(rightType);
    if (rightLevel != null) q.rightLevel = String(rightLevel);
    if (rightName) q.rightName = rightName;

    // Mirror into Zustand store: 화면 매핑 규칙은 "호스트는 항상 왼쪽"
    // 하지만 내 기기의 전역 스토어는 'my/opponent'가 나 기준이어야 함
    // role=host  -> my=left(호스트), opponent=right(게스트)
    // role=guest -> my=right(게스트), opponent=left(호스트)
    try {
      const roleNow = (() => {
        try { return useDatingStore.getState().role || useWaitingStore.getState().role; } catch { return undefined; }
      })();
      if (roleNow === 'host') {
        setMy({ type: leftType, level: leftLevel, monsterName: leftName, imageUrl: leftImageUrl });
        setOpponent({ type: rightType, level: rightLevel, monsterName: rightName, imageUrl: rightImageUrl });
      } else {
        setMy({ type: rightType, level: rightLevel, monsterName: rightName, imageUrl: rightImageUrl });
        setOpponent({ type: leftType, level: leftLevel, monsterName: leftName, imageUrl: leftImageUrl });
      }
      setMeetingTheme(theme as any);
    } catch {}
    // 전역 상태 적용 직후 네비게이션 레이스 방지용 소폭 지연
    try { await new Promise((r) => setTimeout(r, 60)); } catch {}
    try { router.push({ pathname: '/(stack)/meeting-room', params: q } as any); } catch {}
  }, [router]);

  return { onGameStarted };
}
