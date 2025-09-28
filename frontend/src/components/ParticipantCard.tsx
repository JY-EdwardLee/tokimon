import React from 'react';
import { View, Text, StyleSheet, Image, Pressable } from 'react-native';
import { resolveMonsterImage } from '../utils/monsterImages';
import { useMonstersStore } from '../stores/monstersStore';
import { MyMonster } from '../services/monsters';

export type ParticipantVariant = 'me' | 'opponent';

interface ParticipantCardProps {
  variant: ParticipantVariant;
  isDebate: boolean;
  opponentPresent: boolean;
  mySelectedMonster?: MyMonster;
  monsterIdx: number;
  imgSize: number;
  myLabel: string;
  oppLabel: string;
  paramsLite: { hostType?: number; hostLevel?: number; hostMonsterName?: string; pNickname?: string };
  placeholderSources: any[];
  onOpenMonsterModal: () => void;
  onOpenPersona: () => void;
  opponentNickname?: string;
}

export const ParticipantCard = React.memo(ParticipantCardBase);

function ParticipantCardBase(props: ParticipantCardProps) {
  const {
    variant,
    isDebate,
    opponentPresent,
    mySelectedMonster,
    monsterIdx,
    imgSize,
    myLabel,
    oppLabel,
    paramsLite,
    placeholderSources,
    onOpenMonsterModal,
    onOpenPersona,
  } = props;

  const isMe = variant === 'me';
  const opponent = useMonstersStore((s) => s.opponent);
  const myFromStore = useMonstersStore((s) => s.my);

  const imageSource = React.useMemo(() => {
    if (isMe) {
      if (mySelectedMonster) {
        return resolveMonsterImage({ type: mySelectedMonster?.type, level: mySelectedMonster?.level });
      }
      if (myFromStore && (myFromStore.type != null)) {
        return resolveMonsterImage({ type: myFromStore.type as any, level: myFromStore.level as any });
      }
      // me: placeholder when no selection/store yet
      return placeholderSources[monsterIdx % placeholderSources.length];
    }
    // opponent: 타입/레벨만으로 렌더. 이미지 URL은 사용하지 않음
    if (opponent && (opponent.type != null)) {
      return resolveMonsterImage({ type: opponent.type as any, level: opponent.level as any });
    }
    // Fallback: use REST join params (host*) if store not populated yet
    const hostType = paramsLite?.hostType != null ? Number(paramsLite.hostType) : undefined;
    const hostLevelRaw = paramsLite?.hostLevel != null ? Number(paramsLite.hostLevel) : undefined;
    const hostLevel = hostLevelRaw === 0 ? 1 : hostLevelRaw;
    const hostMonsterName = paramsLite?.hostMonsterName != null ? String(paramsLite.hostMonsterName) : undefined;
    if (hostType != null) {
      return resolveMonsterImage({ type: hostType as any, level: hostLevel as any });
    }
    return placeholderSources[(monsterIdx + 1) % placeholderSources.length];
  }, [isMe, mySelectedMonster, myFromStore, opponent, monsterIdx, placeholderSources, paramsLite]);

  const nameText = isMe
    ? (
        mySelectedMonster?.monsterName
        || myFromStore?.monsterName
        || String((paramsLite as any)?.pNickname || '나')
      )
    : (opponentPresent
        ? (
            opponent?.monsterName
            || (typeof paramsLite?.hostMonsterName === 'string' ? String(paramsLite?.hostMonsterName) : undefined)
            || props.opponentNickname
            || '상대'
          )
        : '상대를 기다리는 중...'
      );

  const roleText = isMe ? myLabel : (opponentPresent ? oppLabel : '');

  return (
    <View style={(!isMe && !opponentPresent) ? styles.cardLargeDim : styles.cardLarge}>
      <View style={styles.avatarWrap}>
        <Image source={imageSource} style={[styles.monsterImgLarge, { width: imgSize, height: imgSize }]} />
        <View style={[styles.badge, isMe ? styles.badgePrimary : styles.badgeSecondary]}>
          <Text style={[styles.badgeText, isMe ? null : { color: '#111827' }]}>{isMe ? '나' : '상대'}</Text>
        </View>
      </View>
      <View style={styles.middleCol}>
        <Text style={styles.nameTextLarge} numberOfLines={1}>{nameText}</Text>
        <Text style={styles.roleTextLarge}>{roleText}</Text>
      </View>
      {/* <View style={styles.actionsCol}>
        {isMe && (
          <>
            <Pressable style={styles.pillBtn} onPress={onOpenMonsterModal} accessibilityLabel="몬스터 변경">
              <Text style={styles.pillBtnText}>몬스터 변경</Text>
            </Pressable>
          </>
        )}
      </View> */}
    </View>
  );
}

const styles = StyleSheet.create({
  cardLarge: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 16, padding: 12, borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)' },
  cardLargeDim: { flexDirection: 'row', backgroundColor: '#F9FAFB', borderRadius: 16, padding: 12, borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)', marginTop: 12 },
  avatarWrap: { alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  monsterImgLarge: { width: 100, height: 100, borderRadius: 12 },
  badge: { position: 'absolute', bottom: -6, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  badgePrimary: { backgroundColor: '#3B82F6' },
  badgeSecondary: { backgroundColor: '#E5E7EB' },
  badgeText: { color: '#fff', fontWeight: '700', fontSize: 10 },
  middleCol: { flex: 1, justifyContent: 'center' },
  nameTextLarge: { color: '#111827', fontWeight: '900', fontSize: 16 },
  roleTextLarge: { color: '#6B7280' },
  actionsCol: { justifyContent: 'center', alignItems: 'flex-end', gap: 8 },
  pillBtn: { backgroundColor: '#111827', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
  pillBtnSecondary: { backgroundColor: '#F3F4F6', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
  pillBtnText: { color: '#fff', fontWeight: '700' },
});
