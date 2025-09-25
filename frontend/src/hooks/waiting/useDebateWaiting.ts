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

    // Fill mine/opponent from WaitingScreen params if provided (e.g., via prior stage)
    try {
      const p: any = params || {};
      if (myType == null && p?.myType != null && !Number.isNaN(Number(p.myType))) myType = Number(p.myType);
      if (myLevel == null && p?.myLevel != null && !Number.isNaN(Number(p.myLevel))) myLevel = Number(p.myLevel);
      if (!myName && p?.myMonsterName) myName = String(p.myMonsterName);
      if (myImageUrl == null && p?.myImageUrl) myImageUrl = String(p.myImageUrl);
      if (oppType == null && p?.oppType != null && !Number.isNaN(Number(p.oppType))) oppType = Number(p.oppType);
      if (oppLevel == null && p?.oppLevel != null && !Number.isNaN(Number(p.oppLevel))) oppLevel = Number(p.oppLevel);
      if (!oppName && p?.oppMonsterName) oppName = String(p.oppMonsterName);
      if (oppImageUrl == null && p?.oppImageUrl) oppImageUrl = String(p.oppImageUrl);
    } catch {}

    // backfill from room detail if missing (with broader key mapping)
    async function backfillOnce() {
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
          const pickType = (e: any) => (e?.type != null ? Number(e.type)
            : (e?.monsterType != null ? Number(e.monsterType)
            : (e?.monster_id != null ? Number(e.monster_id)
            : undefined)));
          const pickLevel = (e: any) => (e?.level != null ? Number(e.level)
            : (e?.monsterLevel != null ? Number(e.monsterLevel)
            : (e?.evolutionStage != null ? Number(e.evolutionStage)
            : undefined)));
          const pickName = (e: any) => (e?.monsterName ?? e?.name ?? e?.nickname ?? undefined);
          const pickImage = (e: any) => (e?.imageUrl ?? e?.image ?? e?.thumbnailUrl ?? e?.avatarUrl ?? undefined);
          const iAmHost = role === 'host';
          const myEntry = iAmHost ? hostEntry : oppEntry;
          const oppEntryFinal = iAmHost ? oppEntry : hostEntry;
          if (needMine && myEntry) {
            myType = myType ?? pickType(myEntry);
            myLevel = myLevel ?? pickLevel(myEntry);
            myName = myName ?? pickName(myEntry);
            try { if (myImageUrl == null) { const u = pickImage(myEntry); if (u) myImageUrl = String(u); } } catch {}
          }
          if (needOpp && oppEntryFinal) {
            oppType = oppType ?? pickType(oppEntryFinal);
            oppLevel = oppLevel ?? pickLevel(oppEntryFinal);
            oppName = oppName ?? pickName(oppEntryFinal);
            try { if (oppImageUrl == null) { const u2 = pickImage(oppEntryFinal); if (u2) oppImageUrl = String(u2); } } catch {}
          }
          try { console.log('[DEBATE][backfill]', { myType, myLevel, myName, hasMyImage: !!myImageUrl, oppType, oppLevel, oppName, hasOppImage: !!oppImageUrl }); } catch {}
        }
      } catch {}
    }

    await backfillOnce();
    // if still missing opponent info, retry once after a short delay
    if ((oppType == null || oppLevel == null) && roomId != null) {
      await new Promise((r) => setTimeout(r, 300));
      await backfillOnce();
    }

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

    // map imageUrls to left/right with the same rule
    let leftImageUrlMapped: string | undefined;
    let rightImageUrlMapped: string | undefined;
    if (hostIsLeft) {
      if (amHost) {
        leftImageUrlMapped = myImageUrl ?? undefined;
        rightImageUrlMapped = oppImageUrl ?? undefined;
      } else {
        leftImageUrlMapped = oppImageUrl ?? undefined;
        rightImageUrlMapped = myImageUrl ?? undefined;
      }
    } else {
      if (amHost) {
        leftImageUrlMapped = oppImageUrl ?? undefined;
        rightImageUrlMapped = myImageUrl ?? undefined;
      } else {
        leftImageUrlMapped = myImageUrl ?? undefined;
        rightImageUrlMapped = oppImageUrl ?? undefined;
      }
    }

    try {
      console.log('[DEBATE][mapping]', { hostIsLeft, amHost, leftType, leftLevel, leftName, rightType, rightLevel, rightName, hasLeftImageUrl: !!leftImageUrlMapped, hasRightImageUrl: !!rightImageUrlMapped });
    } catch {}

    // brief delay to allow route params (from WaitingScreen) to settle
    try { await new Promise((r) => setTimeout(r, 150)); } catch {}

    const qp = new URLSearchParams({
      roomId: String((params as any).roomId ?? (params as any).roomIdx ?? ''),
      topic: (params as any).topic || ((params as any).topicMode === 'random' ? '랜덤 주제' : '미정'),
      mode: (params as any).mode === 'user_guided' ? 'select' : 'chat',
      role,
      positionA: (params as any).positionA ?? '',
      positionB: (params as any).positionB ?? '',
      hostPosition: (params as any).hostPosition ?? '',
      ...((leftType !== '') ? { leftType } : {} as any),
      ...((leftLevel !== '') ? { leftLevel } : {} as any),
      ...((leftName !== '') ? { leftName } : {} as any),
      ...((rightType !== '') ? { rightType } : {} as any),
      ...((rightLevel !== '') ? { rightLevel } : {} as any),
      ...((rightName !== '') ? { rightName } : {} as any),
      ...((leftImageUrlMapped ? { leftImageUrl: String(leftImageUrlMapped) } : {} as any)),
      ...((rightImageUrlMapped ? { rightImageUrl: String(rightImageUrlMapped) } : {} as any)),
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
        hasLeftImageUrl: !!leftImageUrlMapped,
        hasRightImageUrl: !!rightImageUrlMapped,
        qp
      });
    } catch {}
    try { router.push(`/(stack)/comunity/debate-room?${qp}`); } catch {}

    // If opponent info was missing at push time, try to backfill and update params post-navigation
    const rightMissingAtPush = (rightType === '' && rightLevel === '' && !rightImageUrlMapped);
    if (rightMissingAtPush && roomId != null) {
      (async () => {
        const delays = [300, 600, 900, 1200, 1500];
        for (const ms of delays) {
          try {
            await new Promise((r) => setTimeout(r, ms));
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
            const pickType = (e: any) => (e?.type != null ? Number(e.type)
              : (e?.monsterType != null ? Number(e.monsterType)
              : (e?.monster_id != null ? Number(e.monster_id)
              : undefined)));
            const pickLevel = (e: any) => (e?.level != null ? Number(e.level)
              : (e?.monsterLevel != null ? Number(e.monsterLevel)
              : (e?.evolutionStage != null ? Number(e.evolutionStage)
              : undefined)));
            const pickName = (e: any) => (e?.monsterName ?? e?.name ?? e?.nickname ?? undefined);
            const pickImage = (e: any) => (e?.imageUrl ?? e?.image ?? e?.thumbnailUrl ?? e?.avatarUrl ?? undefined);
            const iAmHost = role === 'host';
            const hpNow = (params as any).hostPosition as ('A'|'B'|undefined) ?? hp;
            const myEntry = iAmHost ? hostEntry : oppEntry;
            const oppEntryFinal = iAmHost ? oppEntry : hostEntry;
            let rType: string = '', rLevel: string = '', rName: string = '';
            let rImage: string | undefined;
            if (oppEntryFinal) {
              const oType = pickType(oppEntryFinal);
              const oLevel = pickLevel(oppEntryFinal);
              const oName = pickName(oppEntryFinal);
              const oImg = pickImage(oppEntryFinal);
              if (hpNow === 'A' || hpNow == null) {
                // host is left by default; so opponent is right for host
                if (iAmHost) {
                  if (oType != null) rType = String(oType);
                  if (oLevel != null) rLevel = String(oLevel);
                  if (oName) rName = oName;
                  rImage = oImg ?? undefined;
                } else {
                  // guest: opponent is host -> left, so right is mine
                  const mType = pickType(myEntry);
                  const mLevel = pickLevel(myEntry);
                  const mName = pickName(myEntry);
                  const mImg = pickImage(myEntry);
                  if (mType != null) rType = String(mType);
                  if (mLevel != null) rLevel = String(mLevel);
                  if (mName) rName = mName;
                  rImage = mImg ?? undefined;
                }
              } else {
                // host is right
                if (iAmHost) {
                  // right is mine
                  const mType = pickType(myEntry);
                  const mLevel = pickLevel(myEntry);
                  const mName = pickName(myEntry);
                  const mImg = pickImage(myEntry);
                  if (mType != null) rType = String(mType);
                  if (mLevel != null) rLevel = String(mLevel);
                  if (mName) rName = mName;
                  rImage = mImg ?? undefined;
                } else {
                  // guest: right is opponent (host)
                  if (oType != null) rType = String(oType);
                  if (oLevel != null) rLevel = String(oLevel);
                  if (oName) rName = oName;
                  rImage = oImg ?? undefined;
                }
              }
            }
            if (rType || rLevel || rImage) {
              const patch: any = {};
              if (rType) patch.rightType = rType;
              if (rLevel) patch.rightLevel = rLevel;
              if (rName) patch.rightName = rName;
              if (rImage) patch.rightImageUrl = rImage;
              try { console.log('[DEBATE][post-push][setParams]', patch); } catch {}
              try { router.setParams(patch as any); } catch {}
              break;
            }
          } catch {}
        }
      })();
    }
  }, [router]);

  return { onGameStarted };
}
