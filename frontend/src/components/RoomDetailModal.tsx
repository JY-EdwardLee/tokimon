import React from 'react';
import { Modal, Pressable, View, Text, StyleSheet, TextInput, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { getJson } from '../utils/api';
import { joinCommunityRoom, JoinRoomEnvelope } from '../services/rooms';
import { getMyMonsters, MyMonster } from '../services/monsters';
import { MonsterSelectModal } from './MonsterSelectModal';
import { useMonstersStore } from '../stores/monstersStore';

export type RoomStatus = '모집중' | '진행중';
export type RoomInfo = {
  id: string;
  title: string;
  category: string; // 토론방, 소개팅, 주인 뒷담화 등
  status: RoomStatus;
  description: string;
  thumb?: any;
  isPrivate?: boolean;
  hasPassword?: boolean;
};

type Props = {
  visible: boolean;
  roomId: string | number | null;
  onClose: () => void;
  onEnter: (room: RoomInfo) => void;
  bottomInset?: number;
  hostChoice?: '부먹' | '찍먹' | '여자' | '남자';
};

export const RoomDetailModal: React.FC<Props> = ({ visible, roomId, onClose, onEnter, bottomInset = 0, hostChoice }) => {
  const router = useRouter();
  const [password, setPassword] = React.useState('');
  const [room, setRoom] = React.useState<RoomInfo | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  // 토론방: 내 몬스터 선택을 위해 로컬 상태 추가
  const [myMonsters, setMyMonsters] = React.useState<MyMonster[] | null>(null);
  const [selectedUserMonsterId, setSelectedUserMonsterId] = React.useState<number | null>(null);
  const [monsterModalVisible, setMonsterModalVisible] = React.useState(false);

  // API 응답 타입 (필요한 필드만 정의)
  type RoomDetailResponse = {
    success: boolean;
    message: string | null;
    data: {
      roomIdx: number;
      roomTitle: string;
      roomDetail: string;
      communityType: 1 | 2 | 3;
      roomTypeDisplay: 'DEBATE' | 'DATE' | 'GOSSIP';
      isPrivate: boolean;
      createdAt: string;
      // 상태/인원 정보 (목록 API와 정합성 맞춤)
      gameStatus?: 'WAITING' | 'IN_PROGRESS' | 'FINISHED';
      currentPlayers?: number;
      maxPlayers?: number;
      hostInfo: {
        userId: number;
        nickname: string;
        imageUrl: string;
        monster: {
          monsterIdx: number;
          monsterName: string;
          monsterType: number;
          level: number;
        };
      };
      debateInfo: null | {
        topicTitle: string;
        positionA: string;
        positionB: string;
        hostPosition: 'A' | 'B';
      };
      datingInfo: null | {
        meetingTheme: string;
        characterProfiles?: Record<string, { hobby: string; values: string; job: string; age: number; gender: 'MALE' | 'FEMALE' }>;
      };
    } | null;
    timestamp: string;
  };

  // 상태 매핑 (CommunityHomeScreen과 동일 규칙)
  const mapStatus = (v: any): RoomStatus => {
    const s = String(v || '').toUpperCase();
    if (s.includes('WAIT')) return '모집중';
    if (s.includes('READY')) return '모집중';
    if (s.includes('IN_PROGRESS') || s.includes('PROGRESS') || s.includes('RUN')) return '진행중';
    if (s.includes('FINISH') || s.includes('END') || s.includes('CLOSE')) return '진행중';
    return '진행중';
  };
  
  // 상세 조회 (상태/카테고리/비공개 여부 등)
  React.useEffect(() => {
    let mounted = true;
    async function fetchDetail() {
      if (!visible || !roomId) return;
      setLoading(true);
      setError(null);
      try {
        const res = await getJson<RoomDetailResponse>(`/community/rooms/${roomId}/detail`);
        if (!mounted) return;
        const d = res?.data;
        if (!d) throw new Error('빈 응답입니다');
        const category = d.communityType === 1 ? '토론방' : d.communityType === 2 ? '소개팅' : '기타';
        const mapped: RoomInfo = {
          id: String(d.roomIdx),
          title: d.roomTitle,
          category,
          status: mapStatus(
            d.gameStatus ?? (
              d.currentPlayers != null && d.maxPlayers != null
                ? (d.currentPlayers < d.maxPlayers ? 'WAITING' : 'IN_PROGRESS')
                : undefined
            )
          ),
          description: d.roomDetail,
          isPrivate: d.isPrivate,
          hasPassword: d.isPrivate,
        };
        setRoom(mapped);
      } catch (e: any) {
        setError(e?.message || '상세 조회에 실패했습니다');
        setRoom(null);
      } finally {
        setLoading(false);
      }
    }
    fetchDetail();
    return () => { mounted = false; };
  }, [visible, roomId]);

  // API 추가 정보 파생값 (선택 박스 라벨/선택 상태)
  const [extraLabels, setExtraLabels] = React.useState<string[] | null>(null);
  const [selectedLabel, setSelectedLabel] = React.useState<string | null>(null);

  React.useEffect(() => {
    let mounted = true;
    async function fetchExtra() {
      if (!visible || !roomId) return;
      try {
        const res = await getJson<RoomDetailResponse>(`/community/rooms/${roomId}/detail`);
        if (!mounted) return;
        const d = res?.data;
        if (!d) return;
        if (d.roomTypeDisplay === 'DEBATE' || d.communityType === 1) {
          const labels = [d.debateInfo?.positionA || 'A', d.debateInfo?.positionB || 'B'];
          const sel = (d.debateInfo?.hostPosition === 'A') ? labels[0] : labels[1];
          setExtraLabels(labels);
          setSelectedLabel(sel);
          // 토론방인 경우 내 몬스터 목록을 불러와 기본 선택 설정
          try {
            const listResp = await getMyMonsters();
            const list = listResp?.data ?? [];
            if (!mounted) return;
            setMyMonsters(list);
            const rep = list.find(m => m.isRepcharacter);
            const initial = rep?.userMonsterId ?? list[0]?.userMonsterId ?? null;
            setSelectedUserMonsterId(initial);
          } catch {}
        } else if (d.roomTypeDisplay === 'DATE' || d.communityType === 2) {
          const labels = ['여자', '남자'];
          // host 캐릭터의 성별 추출
          let hostGender: 'FEMALE' | 'MALE' | undefined = undefined;
          try {
            const profiles = d.datingInfo?.characterProfiles || {};
            const hostEntry = Object.entries(profiles).find(([k]) => k.includes(':host:'));
            if (hostEntry) {
              const gender = (hostEntry[1] as any)?.gender as 'FEMALE' | 'MALE' | undefined;
              hostGender = gender;
            }
          } catch {}
          const sel = hostGender === 'FEMALE' ? '여자' : hostGender === 'MALE' ? '남자' : (labels[0]);
          setExtraLabels(labels);
          setSelectedLabel(sel);
        } else {
          setExtraLabels(null);
          setSelectedLabel(null);
          setMyMonsters(null);
          setSelectedUserMonsterId(null);
        }
      } catch {
        setExtraLabels(null);
        setSelectedLabel(null);
        setMyMonsters(null);
        setSelectedUserMonsterId(null);
      }
    }
    fetchExtra();
    return () => { mounted = false; };
  }, [visible, roomId]);

  return (
    <>
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable style={styles.modalSheet} onPress={() => { /* swallow */ }}>
          {/* 헤더 영역: 상태 배지 + 카테고리 + 닫기 */}
          <View style={styles.modalHeader}>
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              {room ? (
                <View style={[styles.badge, { backgroundColor: room.status === '모집중' ? '#3B82F6' : '#EF4444' }]}>
                  <Text style={styles.badgeText}>{room.status}</Text>
                </View>
              ) : null}
              {room ? (
                <View style={[styles.badge, { backgroundColor: '#BCC8E6' }]}> 
                  <Text style={[styles.badgeText, { color: '#1F1F1F' }]}>{room.category}</Text>
                </View>
              ) : null}
            </View>
            <Pressable hitSlop={8} onPress={onClose}>
              <Text style={{ fontSize: 18, color: '#1F1F1F' }}>✕</Text>
            </Pressable>
          </View>

          {/* 제목 */}
          <Text style={styles.modalTitle} numberOfLines={1}>
            {loading ? '불러오는 중...' : (room?.title ?? '')}
          </Text>

          {/* 카테고리별 본문 */}
          {error ? (
            <View style={styles.modalBody}>
              <View style={styles.textArea}>
                <Text style={[styles.textAreaText, { color: '#EF4444' }]}>{error}</Text>
              </View>
            </View>
          ) : room && (
            <View style={styles.modalBody}>
              {/* 두 개의 선택 박스: 상단 작은 라벨, 선택된 박스 중앙에 '상대' 표시 */}
              {(room.category === '토론방' || room.category === '소개팅') && (
                <View style={styles.choiceRow}>
                  {(() => {
                    const options = extraLabels ?? (room.category === '토론방' ? (['부먹', '찍먹'] as const) : (['여자', '남자'] as const));
                    const selected = selectedLabel ?? hostChoice ?? options[0];
                    return options.map((opt) => (
                      <View key={opt} style={[styles.choiceBox, selected === opt && styles.choiceEmph]}>
                        <Text style={styles.choiceLabel} numberOfLines={1} ellipsizeMode="tail">{opt}</Text>
                        {selected === opt ? <Text style={styles.choiceValue}>상대</Text> : null}
                      </View>
                    ));
                  })()}
                </View>
              )}

              {/* 설명 영역 */}
              <View style={styles.textArea}>
                <Text style={styles.textAreaText}>{room.description || '설명'}</Text>
              </View>

              {/* 토론방: 내 몬스터 선택 섹션 (MonsterSelectModal 사용) */}
              {room.category === '토론방' && (
                <View>
                  <Text style={{ color: '#4B5563', fontSize: 12, marginBottom: 6 }}>내 몬스터 선택</Text>
                  <Pressable
                    style={[styles.monChip, styles.monChipPicker]}
                    onPress={() => setMonsterModalVisible(true)}
                    accessibilityLabel="몬스터 선택"
                  >
                    <Text style={[styles.monChipText, { fontWeight: '800' }]} numberOfLines={1}>
                      {(() => {
                        const sel = (myMonsters ?? []).find(m => m.userMonsterId === selectedUserMonsterId);
                        return sel?.monsterName || (myMonsters && myMonsters[0]?.monsterName) || '선택하기';
                      })()}
                    </Text>
                  </Pressable>
                </View>
              )}

              {/* 소개팅: 비공개 방 비밀번호 입력 (isPrivate 기준) */}
              {(room.isPrivate || room.hasPassword) && (
                <View style={{ marginTop: 8 }}>
                  <Text style={{ color: '#4B5563', fontSize: 12, marginBottom: 6 }}>비밀번호</Text>
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="비밀번호"
                    secureTextEntry
                    style={{
                      backgroundColor: '#fff',
                      borderWidth: 1,
                      borderColor: 'rgba(0,0,0,0.12)',
                      borderRadius: 12,
                      paddingHorizontal: 12,
                      paddingVertical: 10,
                      color: '#111827',
                      minHeight: 44,
                    }}
                  />
                </View>
              )}
            </View>
          )}

          {/* 입장하기 */}
          <Pressable
            style={styles.enterBtn}
            onPress={async () => {
              if (!room) return;
              if (room.category === '소개팅') {
                // 선택 라벨에서 성별 파생
                const hostGender = (selectedLabel === '여자' || hostChoice === '여자') ? 'FEMALE' : (selectedLabel === '남자' || hostChoice === '남자') ? 'MALE' : undefined;
                if ((room.isPrivate || room.hasPassword) && !password) {
                  Alert.alert('비공개 방', '비공개 방입니다. 비밀번호를 입력해주세요.');
                  return;
                }
                const qp = new URLSearchParams({
                  title: room.title || '소개팅',
                  roomId: String(room.id || ''),
                  ...(hostGender ? { hostGender } : {} as any),
                  ...(password ? { password } : {} as any),
                }).toString();
                try { router.push(`/(stack)/comunity/dating-join?${qp}` as any); } catch {}
                try { onClose(); } catch {}
              } else {
                // 토론방: 먼저 서버 참가 API 호출 후 대기방으로 이동
                if ((room.isPrivate || room.hasPassword) && !password) {
                  Alert.alert('비공개 방', '비공개 방입니다. 비밀번호를 입력해주세요.');
                  return;
                }
                if (!selectedUserMonsterId) {
                  Alert.alert('안내', '입장할 몬스터를 선택해주세요.');
                  return;
                }
                try {
                  const roomIdNum = Number(room.id);
                  const payload = {
                    participantMonstersIdx: selectedUserMonsterId,
                    ...(password ? { password } : {} as any),
                  };
                  const resp = await joinCommunityRoom(roomIdNum, payload);
                  try { console.log('[JOIN][room-detail] envelope=', JSON.stringify(resp)); } catch {}
                  const d = (resp as JoinRoomEnvelope)?.data ?? (resp as any)?.data ?? undefined;
                  if (!d) {
                    Alert.alert('입장 실패', '응답을 확인할 수 없습니다.');
                    return;
                  }
                  try { console.log('[JOIN][room-detail] data=', JSON.stringify(d)); } catch {}
                  // 선택 몬스터를 전역 스토어에 시드하여 대기방에서 즉시 렌더되도록 함
                  try {
                    const sel = (myMonsters ?? []).find(m => m.userMonsterId === selectedUserMonsterId) || (myMonsters ?? [])[0];
                    if (sel) {
                      useMonstersStore.getState().setMy({ type: sel.type as any, level: (sel.level as any) ?? 1, monsterName: sel.monsterName, imageUrl: (sel as any)?.imageUrl });
                    }
                  } catch {}
                  const qp = new URLSearchParams({
                    role: 'guest',
                    category: '토론방',
                    title: d.roomTitle || room.title || '토론방',
                    roomId: String(d.roomIdx ?? room.id ?? ''),
                    // 토론 정보(즉시 렌더링용)
                    topic: d.topicTitle || undefined,
                    positionA: d.positionA || undefined,
                    positionB: d.positionB || undefined,
                    hostPosition: d.hostPosition || undefined,
                    // 모드 표기(기본값 유지)
                    topicMode: 'random',
                    mode: 'monster_free',
                    // 참가 정보
                    userMonsterId: String(selectedUserMonsterId),
                    myType: (() => { try { const sel = (myMonsters ?? []).find(m => m.userMonsterId === selectedUserMonsterId) || (myMonsters ?? [])[0]; return sel ? String(sel.type) : undefined; } catch { return undefined; } })() as any,
                    myLevel: (() => { try { const sel = (myMonsters ?? []).find(m => m.userMonsterId === selectedUserMonsterId) || (myMonsters ?? [])[0]; return sel ? String(sel.level ?? 1) : undefined; } catch { return undefined; } })() as any,
                    myName: (() => { try { const sel = (myMonsters ?? []).find(m => m.userMonsterId === selectedUserMonsterId) || (myMonsters ?? [])[0]; return sel ? sel.monsterName : undefined; } catch { return undefined; } })() as any,
                    currentPlayers: d.currentPlayers != null ? String(d.currentPlayers) : undefined,
                    maxPlayers: d.maxPlayers != null ? String(d.maxPlayers) : undefined,
                    gameStatus: d.gameStatus ?? undefined,
                    joined: '1',
                    // 상대 정보(호스트)
                    opponentNickname: d.hostNickname || undefined,
                    oppMonsterName: d.hostMonsterName || undefined,
                    oppType: d.hostType != null ? String(d.hostType) : undefined,
                    oppLevel: d.hostLevel != null ? String(d.hostLevel) : undefined,
                    oppMonsterId: d.hostMonsterId != null ? String(d.hostMonsterId) : undefined,
                    ...(password ? { password } : {} as any),
                  } as any).toString();
                  try { router.push(`/(stack)/comunity/waiting-debate?${qp}` as any); } catch {}
                  try { onClose(); } catch {}
                } catch (e: any) {
                  // 이미 참가한 상태면 성공으로 간주하고 이동
                  const msg = String(e?.message || '').toLowerCase();
                  if (e?.status === 409 || msg.includes('이미 참가') || msg.includes('already')) {
                    // 선택 몬스터를 전역 스토어에 시드하여 대기방에서 즉시 렌더되도록 함
                    try {
                      const sel = (myMonsters ?? []).find(m => m.userMonsterId === selectedUserMonsterId) || (myMonsters ?? [])[0];
                      if (sel) {
                        useMonstersStore.getState().setMy({ type: sel.type as any, level: (sel.level as any) ?? 1, monsterName: sel.monsterName, imageUrl: (sel as any)?.imageUrl });
                      }
                    } catch {}
                    const qp = new URLSearchParams({
                      role: 'guest',
                      category: room.category,
                      title: room.title || '토론방',
                      roomId: String(room.id || ''),
                      topicMode: 'random',
                      mode: 'monster_free',
                      userMonsterId: String(selectedUserMonsterId),
                      myType: (() => { try { const sel = (myMonsters ?? []).find(m => m.userMonsterId === selectedUserMonsterId) || (myMonsters ?? [])[0]; return sel ? String(sel.type) : undefined; } catch { return undefined; } })() as any,
                      myLevel: (() => { try { const sel = (myMonsters ?? []).find(m => m.userMonsterId === selectedUserMonsterId) || (myMonsters ?? [])[0]; return sel ? String(sel.level ?? 1) : undefined; } catch { return undefined; } })() as any,
                      myName: (() => { try { const sel = (myMonsters ?? []).find(m => m.userMonsterId === selectedUserMonsterId) || (myMonsters ?? [])[0]; return sel ? sel.monsterName : undefined; } catch { return undefined; } })() as any,
                      joined: '1',
                      ...(password ? { password } : {} as any),
                    }).toString();
                    try { router.push(`/(stack)/comunity/waiting-debate?${qp}` as any); } catch {}
                    try { onClose(); } catch {}
                  } else {
                    Alert.alert('입장 실패', e?.message || '방 참가 중 오류가 발생했습니다.');
                  }
                }
              }
            }}
          >
            <Text style={styles.enterText}>입장하기</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
    {/* 몬스터 선택 모달: 토론방에서만 사용 */}
    {room?.category === '토론방' && (
      <MonsterSelectModal
        visible={monsterModalVisible}
        onClose={() => setMonsterModalVisible(false)}
        title="몬스터 선택"
        items={(myMonsters ?? []).map(m => ({ id: m.userMonsterId, name: m.monsterName, type: m.type as any, level: m.level as any, imageUrl: (m as any).imageUrl }))}
        selectedId={selectedUserMonsterId ?? undefined}
        onSelectId={(id) => { try { setSelectedUserMonsterId(id); } catch {} }}
      />
    )}
    </>
  );
};

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalSheet: {
    alignSelf: 'center',
    width: '90%',
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 16,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  badgeText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '700',
  },
  modalTitle: {
    color: '#1F1F1F',
    fontSize: 20,
    fontWeight: '900',
  },
  modalBody: {
    gap: 12,
  },
  choiceRow: {
    flexDirection: 'row',
    gap: 8,
  },
  choiceBox: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
    borderRadius: 12,
    minHeight: 72,
    paddingTop: 20,
    paddingBottom: 10,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceEmph: {
    backgroundColor: '#F4F6FF',
    borderColor: '#D9E2FF',
  },
  choiceLabel: {
    color: '#4A5568',
    fontWeight: '700',
    fontSize: 12,
    position: 'absolute',
    top: 8,
    left: 10,
    maxWidth: '80%',
  },
  choiceValue: {
    color: '#1F1F1F',
    fontWeight: '900',
    fontSize: 16,
  },
  textArea: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
    borderRadius: 12,
    padding: 12,
  },
  textAreaText: {
    color: '#4A5568',
    fontSize: 12,
    lineHeight: 18,
  },
  monListRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  monChip: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  monChipPicker: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  monChipActive: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  monChipText: {
    color: '#4A5568',
    fontSize: 12,
    fontWeight: '700',
  },
  monChipTextActive: {
    color: '#fff',
  },
  enterBtn: {
    marginTop: 6,
    backgroundColor: '#F2F3F7',
    borderRadius: 12,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)'
  },
  enterText: {
    color: '#1F1F1F',
    fontWeight: '800',
    fontSize: 16,
  },
});