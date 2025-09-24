import React from 'react';
import { View, Text, StyleSheet, Image, Pressable } from 'react-native';
import { resolveMonsterImage } from '../utils/monsterImages';
import { MyMonster } from '../services/monsters';

export type ParticipantVariant = 'me' | 'opponent';

interface ParticipantCardProps {
  variant: ParticipantVariant;
  isDebate: boolean;
  opponentPresent: boolean;
  mySelectedMonster?: MyMonster;
  opponentMonster?: { type?: number; level?: number; imageUrl?: string | null; monsterName?: string };
  monsterIdx: number;
  imgSize: number;
  myLabel: string;
  oppLabel: string;
  params: any;
  placeholderSources: any[];
  onOpenMonsterModal: () => void;
  onOpenPersona: () => void;
  opponentNickname?: string;
}

export function ParticipantCard(props: ParticipantCardProps) {
  const {
    variant,
    isDebate,
    opponentPresent,
    mySelectedMonster,
    opponentMonster,
    monsterIdx,
    imgSize,
    myLabel,
    oppLabel,
    params,
    placeholderSources,
    onOpenMonsterModal,
    onOpenPersona,
  } = props;

  const isMe = variant === 'me';

  const imageSource = React.useMemo(() => {
    if (isMe) {
      return mySelectedMonster
        ? resolveMonsterImage({ type: mySelectedMonster?.type, level: mySelectedMonster?.level, imageUrl: (mySelectedMonster as any)?.imageUrl })
        : placeholderSources[monsterIdx % placeholderSources.length];
    }
    // opponent: 서버에서 몬스터 정보가 오면 그걸 사용, 없으면 플레이스홀더
    if (opponentMonster && (opponentMonster.type != null || opponentMonster.imageUrl)) {
      return resolveMonsterImage({ type: opponentMonster.type as any, level: opponentMonster.level as any, imageUrl: opponentMonster.imageUrl as any });
    }
    return placeholderSources[(monsterIdx + 1) % placeholderSources.length];
  }, [isMe, mySelectedMonster, opponentMonster, monsterIdx, placeholderSources]);

  const nameText = isMe
    ? (mySelectedMonster?.monsterName || (isDebate ? '마루' : String((params as any).pNickname || '나')))
    : (opponentPresent ? (opponentMonster?.monsterName || props.opponentNickname || '상대') : '상대를 기다리는 중...');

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
      <View style={styles.actionsCol}>
        {isMe ? (
          <>
            <Pressable style={styles.pillBtn} onPress={onOpenMonsterModal} accessibilityLabel="몬스터 변경">
              <Text style={styles.pillBtnText}>몬스터 변경</Text>
            </Pressable>
            {!isDebate && (
              <Pressable style={styles.pillBtnSecondary} onPress={onOpenPersona} accessibilityLabel="페르소나 설정">
                <Text style={styles.pillBtnText}>페르소나 설정</Text>
              </Pressable>
            )}
          </>
        ) : (
          <Pressable style={styles.pillBtnSecondary} disabled>
            <Text style={[styles.pillBtnText, { color: '#6B7280' }]}>상세정보</Text>
          </Pressable>
        )}
      </View>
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
