import React from 'react';
import { useRouter } from 'expo-router';
import { getJson } from '../../utils/api';
import type { MyMonster } from '../../services/monsters';

export type DebateStartContext = {
  params: any;
  role: 'host' | 'guest';
  roomId: number | null;
  mySelectedMonster?: MyMonster | undefined;
  selectedUserMonsterId?: number | null;
  myMonsters?: MyMonster[] | undefined;
  opponentMonster?: { monsterName?: string; type?: number; level?: number; imageUrl?: string | null } | undefined;
  loadMonsters?: () => Promise<{ list?: MyMonster[]; selectedId?: number } | void> | void;
};

/**
 * Encapsulates GAME_STARTED handling for debate rooms.
 */
export function useDebateWaiting() {
  const router = useRouter();

  const onGameStarted = React.useCallback(async (ctx: DebateStartContext) => {
    const { params, role, roomId, mySelectedMonster, myMonsters, selectedUserMonsterId, opponentMonster, loadMonsters } = ctx;
    const hp = (params as any).hostPosition as ('A'|'B'|undefined);

    // ensure my monster data
    let mine = mySelectedMonster as MyMonster | undefined;
    if (!mine) {
      try {
        const res: any = await (loadMonsters?.());
        const selId = res?.selectedId ?? selectedUserMonsterId;
        const list: MyMonster[] | undefined = res?.list ?? myMonsters;
        if (selId != null && Array.isArray(list)) {
          mine = list.find((m: MyMonster) => m.userMonsterId === selId) || mine;
        }
        if (!mine && Array.isArray(list) && list.length > 0) {
          mine = list[0];
        }
      } catch {}
    }

    let opp = opponentMonster;
    let myType = mine?.type;
    let myLevel = mine?.level;
    let myName = mine?.monsterName;
    let myImageUrl = (mine as any)?.imageUrl as (string | null | undefined);
    let oppType = opp?.type;
    let oppLevel = opp?.level;
    let oppName = opp?.monsterName;
    let oppImageUrl = opp?.imageUrl as (string | null | undefined);

    // backfill from room detail if missing
    try {
      const needOpp = oppType == null || oppLevel == null || !oppName;
      const needMine = myType == null || myLevel == null || !myName;
      if ((needOpp || needMine) && roomId != null) {
        const detailResp: any = await getJson<any>(`/community/rooms/${roomId}/detail`);
        const d = detailResp?.data ?? detailResp;
        const full = d || {};
        const participants: any[] = (() => {
          const all = (full as any).participants || (full as any).allParticipants;
          if (all && typeof all === 'object') return Object.values(all as any) as any[];
          if (Array.isArray(all)) return all as any[];
          return [] as any[];
        })();
        const hostUserId = (full as any).hostUserId;
        const hostEntry = participants.find((v: any) => v?.userId === hostUserId || v?.isHost === true);
        const oppEntry = participants.find((v: any) => v && v !== hostEntry);
        const pickType = (e: any) => (e?.type != null ? Number(e.type) : (e?.monsterType != null ? Number(e.monsterType) : undefined));
        const pickLevel = (e: any) => (e?.level != null ? Number(e.level) : undefined);
        const pickName = (e: any) => (e?.monsterName ?? e?.name ?? undefined);
        const iAmHost = role === 'host';
        const myEntry = iAmHost ? hostEntry : oppEntry;
        const oppEntryFinal = iAmHost ? oppEntry : hostEntry;
        if (needMine && myEntry) {
          myType = myType ?? pickType(myEntry);
          myLevel = myLevel ?? pickLevel(myEntry);
          myName = myName ?? pickName(myEntry);
          try { if (myImageUrl == null && myEntry?.imageUrl) myImageUrl = String(myEntry.imageUrl); } catch {}
        }
        if (needOpp && oppEntryFinal) {
          oppType = oppType ?? pickType(oppEntryFinal);
          oppLevel = oppLevel ?? pickLevel(oppEntryFinal);
          oppName = oppName ?? pickName(oppEntryFinal);
          try { if (oppImageUrl == null && oppEntryFinal?.imageUrl) oppImageUrl = String(oppEntryFinal.imageUrl); } catch {}
        }
      }
    } catch {}

    // compute left/right mapping
    let leftType: string = '', leftLevel: string = '', leftName: string = '';
    let rightType: string = '', rightLevel: string = '', rightName: string = '';
    const amHost = role === 'host';
    const hostIsLeft = (hp === 'B') ? false : true;
    if (hostIsLeft) {
      if (amHost) {
        if (myType != null) leftType = String(myType);
        if (myLevel != null) leftLevel = String(myLevel);
        if (myName) leftName = myName;
        if (oppType != null) rightType = String(oppType);
        if (oppLevel != null) rightLevel = String(oppLevel);
        if (oppName) rightName = oppName;
      } else {
        if (myType != null) rightType = String(myType);
        if (myLevel != null) rightLevel = String(myLevel);
        if (myName) rightName = myName;
        if (oppType != null) leftType = String(oppType);
        if (oppLevel != null) leftLevel = String(oppLevel);
        if (oppName) leftName = oppName;
      }
    } else {
      if (amHost) {
        if (myType != null) rightType = String(myType);
        if (myLevel != null) rightLevel = String(myLevel);
        if (myName) rightName = myName;
        if (oppType != null) leftType = String(oppType);
        if (oppLevel != null) leftLevel = String(oppLevel);
        if (oppName) leftName = oppName;
      } else {
        if (myType != null) leftType = String(myType);
        if (myLevel != null) leftLevel = String(myLevel);
        if (myName) leftName = myName;
        if (oppType != null) rightType = String(oppType);
        if (oppLevel != null) rightLevel = String(oppLevel);
        if (oppName) rightName = oppName;
      }
    }

    const qp = new URLSearchParams({
      roomId: String((params as any).roomId ?? (params as any).roomIdx ?? ''),
      topic: (params as any).topic || ((params as any).topicMode === 'random' ? '랜덤 주제' : '미정'),
      mode: (params as any).mode === 'user_guided' ? 'select' : 'chat',
      positionA: (params as any).positionA ?? '',
      positionB: (params as any).positionB ?? '',
      hostPosition: (params as any).hostPosition ?? '',
      ...((leftType !== '') ? { leftType } : {} as any),
      ...((leftLevel !== '') ? { leftLevel } : {} as any),
      ...((leftName !== '') ? { leftName } : {} as any),
      ...((rightType !== '') ? { rightType } : {} as any),
      ...((rightLevel !== '') ? { rightLevel } : {} as any),
      ...((rightName !== '') ? { rightName } : {} as any),
      ...((myImageUrl ? { leftImageUrl: String(myImageUrl) } : {} as any)),
      ...((oppImageUrl ? { rightImageUrl: String(oppImageUrl) } : {} as any)),
    }).toString();
    try {
      console.log('[DEBATE][push]', {
        roomId,
        hostPosition: (params as any).hostPosition,
        role,
        leftType,
        leftLevel,
        leftName,
        rightType,
        rightLevel,
        rightName,
        hasLeftImageUrl: !!myImageUrl,
        hasRightImageUrl: !!oppImageUrl,
        qp
      });
    } catch {}
    try { router.push(`/(stack)/comunity/debate-room?${qp}`); } catch {}
  }, [router]);

  return { onGameStarted };
}
