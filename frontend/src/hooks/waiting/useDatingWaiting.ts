import React from 'react';
import { useRouter } from 'expo-router';
import { getJson } from '../../utils/api';

export type DatingStartContext = {
  params: any;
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

  const onGameStarted = React.useCallback(async (ctx: DatingStartContext) => {
    const { params } = ctx;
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

    if (roomId != null) {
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
        const pickLevel = (e: any) => (e?.level != null ? Number(e.level) : undefined);
        const pickName = (e: any) => (e?.monsterName ?? e?.name ?? undefined);
        const pickImage = (e: any) => (e?.imageUrl != null ? String(e.imageUrl) : undefined);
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

    const themeParam = (params as any).meetingTheme as string | undefined;
    const theme = mapMeetingThemeLabel(themeParam) || themeParam || '카페';
    const q: any = { theme };
    if (leftImageUrl) q.leftImageUrl = leftImageUrl;
    if (rightImageUrl) q.rightImageUrl = rightImageUrl;
    if (leftType != null) q.leftType = String(leftType);
    if (leftLevel != null) q.leftLevel = String(leftLevel);
    if (leftName) q.leftName = leftName;
    if (rightType != null) q.rightType = String(rightType);
    if (rightLevel != null) q.rightLevel = String(rightLevel);
    if (rightName) q.rightName = rightName;
    try { router.push({ pathname: '/(stack)/meeting-room', params: q } as any); } catch {}
  }, [router]);

  return { onGameStarted };
}
