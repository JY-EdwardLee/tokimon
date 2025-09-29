import React, { useMemo, useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Text,
  Pressable,
  FlatList,
  Image,
  TextInput,
  Modal,
  Alert,
} from 'react-native';
import { MainScreenContainer } from '../components/MainScreenContainer';
import { MonsterDetailModal } from '../components/MonsterDetailModal';
import { Alarm } from '../components/Alarm';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ms } from '../utils/scale';
import { getBackgroundColors } from '../components/BackgroundColor';
import { getUserData } from '../utils/authStorage';
import { getJson, postJson, deleteJson } from '../utils/api';
import { resolveMonsterImage } from '../utils/monsterImages';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';

/* ===================== 타입 ===================== */
type Friend = {
  friendId: number;                 // 서버에서 내려오는 친구 ID
  nickname: string;                 // 닉네임
  imageUrl: string | null;          // 프로필 URL (없으면 null)

  // 대표 몬스터 정보 (없을 수도 있음)
  repMonsterIdx?: number | null;
  repMonsterType?: number | null;   // 1:red, 2:yellow, 3:blue, 4:gray, 5:green
  repMonsterLevel?: number | null;  // 1~3
  repMonsterWins?: number;
  repMonsterDefeats?: number;
  repMonsterName?: string | null;
  repMonsterTraits?: string | null;
};

type ReceivedRequestItem = {
  requestId: number;      // 요청 ID (수락/거절 시 필요)
  userId: number;         // 보낸 사람
  nickname: string;
  imageUrl: string | null;
  gender?: number;
  acceptance?: number;
  createdAt?: string;

  // 내려오면 사용할 수도 있는 필드 (옵션)
  repMonsterIdx?: number | null;
  repMonsterType?: number | null;
  repMonsterLevel?: number | null;
};

type OutgoingSentItem = {
  requestId: number;          // 요청 ID (취소할 때 필요)
  userId: number;             // 내가 보낸 대상 유저 id
  nickname: string;
  imageUrl: string | null;
  gender?: string;
  acceptance?: string;        // 서버가 주면 표시용
  createdAt?: string;

  // (서버가 내려주면 사용)
  repMonsterIdx?: number | null;
  repMonsterType?: number | null;  // 1~5
  repMonsterLevel?: number | null; // 1~3
};


type SearchUser = {
  userId: number;
  nickname: string;
  imageUrl: string | null;
  gender?: string;
  isFriend: boolean;
  hasRequestPending: boolean;
};

type SearchResponse = {
  success: boolean;
  message: string;
  data: {
    users: SearchUser[];
    totalCount: number;
  };
};

enum TabKey {
  FRIENDS = 'friends',
  INCOMING = 'incoming',
  OUTGOING = 'outgoing',
}



const srcFrom = (url?: string | null) =>
  url && url.trim().length > 0
    ? { uri: url }                    // 원격 URL
    : require('../../assets/avatar_default.jpg'); // 통일된 로컬 기본 이미지

/* ===================== 컴포넌트 ===================== */
export const FriendsScreen: React.FC = () => {
  const router = useRouter()
  const [tab, setTab] = useState<TabKey>(TabKey.FRIENDS);
  const [query, setQuery] = useState('');
  const params = useLocalSearchParams<{ tab?: string }>();

  const [friends, setFriends] = useState<Friend[]>([]);
  const [loading, setLoading] = useState(false);

  const [incomingReceived, setIncomingReceived] = useState<ReceivedRequestItem[]>([]);
  const [outgoingSent, setOutgoingSent] = useState<OutgoingSentItem[]>([]);

  const [sending, setSending] = useState<Record<number, boolean>>({}); //친구 요청 상태

  async function fetchFriendsMy(keyword?: string) {
    setLoading(true);
    try {
      const me = await getUserData();
      if (!me?.userId) throw new Error('로그인 정보에 userId 없음');

      // 서버 검색 파라미터 기반 조회 (keyword가 없으면 전체 친구 목록)
      const list = await getJson<Friend[]>('/friends/my', keyword?.trim() ? { keyword: keyword.trim() } : undefined, {
        headers: { userId: String(me.userId) },
      });

      setFriends(list ?? []);
    } catch (e) {
      console.log('fetchFriendsMy error', e);
    } finally {
      setLoading(false);
    }
  }

  async function fetchIncomingReceived() {
    setLoading(true);
    try {
      const me = await getUserData();
      if (!me?.userId) throw new Error('로그인 정보에 userId 없음');

      // GET /api/friends/requests/received
      const list = await getJson<ReceivedRequestItem[]>('/friends/requests/received', undefined, {
        headers: { userId: String(me.userId) }, // 필수 헤더
      });

      setIncomingReceived((list ?? []).filter(it => it.acceptance === 0));
    } catch (e) {
      console.log('fetchIncomingReceived error', e);
    } finally {
      setLoading(false);
    }
  }

  async function fetchOutgoingSent() {
    setLoading(true);
    try {
      const me = await getUserData();
      if (!me?.userId) throw new Error('로그인 정보에 userId 없음');

      // GET /api/friends/requests/sent  (baseURL에 /api 있으니 path는 아래처럼)
      const list = await getJson<OutgoingSentItem[]>('/friends/requests/sent', undefined, {
        headers: { userId: String(me.userId) },   // 필수 헤더
      });

      // acceptance === 1 (이미 수락된 요청)는 보이지 않도록 필터링
      setOutgoingSent((list ?? []).filter((it: any) => Number(it?.acceptance) !== 1 && Number(it?.acceptance) !== 2));
      console.log('fetchOutgoingSent', list);
    } catch (e) {
      console.log('fetchOutgoingSent error', e);
    } finally {
      setLoading(false);
    }
  }

  async function handleRequestDecision(requestId: number | string, acceptDecision: boolean) { // 친구 요청 수락/거절
    const me = await getUserData();
    if (!me?.userId) throw new Error('로그인 정보에 userId 없음');

    // POST /api/friends/requests/{requestId}
    await postJson<string>(`/friends/requests/${requestId}`, { accept: acceptDecision }, {
      headers: { userId: String(me.userId) },
    });

    // 목록/상태 갱신
    setIncomingReceived(prev => prev.filter(it => String(it.requestId) !== String(requestId)));
    if (acceptDecision) {
      // 수락이면 친구 목록 갱신
      fetchFriendsMy?.();
    }
  }

  async function sendFriendRequest(targetUserId: number) { //친구 요청 보내기
    try {
      setSending((m) => ({ ...m, [targetUserId]: true }));

      const me = await getUserData();
      if (!me?.userId) throw new Error('로그인 정보에 userId 없음');

      // POST /api/friends/requests  (헤더: userId, 바디: { toUserId })
      await postJson<string>(
        '/friends/requests',
        { toUserIdx: targetUserId },
        { headers: { userId: String(me.userId) } }
      );

      // 서버 hasRequestPending 상태 반영을 위해 낙관적 UI 업데이트
      setResults((prev) =>
        prev.map((u) =>
          u.userId === targetUserId ? { ...u, hasRequestPending: true } : u
        )
      );

      Alert.alert('전송 완료', '친구 요청을 보냈어요.');
    } catch (e: any) {
      Alert.alert('요청 실패', e?.message ?? '친구 요청을 보낼 수 없어요.');
    } finally {
      setSending((m) => ({ ...m, [targetUserId]: false }));
    }
  }

  async function cancelSentRequest(requestId: number) {
    try {
      const me = await getUserData();
      if (!me?.userId) throw new Error('로그인 정보에 userId 없음');

      // DELETE /api/friends/requests/{requestId}
      await deleteJson<string>(
        `/friends/requests/${requestId}`,
        undefined,
        { headers: { userId: String(me.userId) } } // 헤더에 숫자 그대로
      );

      // 로컬 목록에서 제거
      setOutgoingSent(prev => prev.filter(it => it.requestId !== requestId));

      Alert.alert('완료', '보낸 친구 요청을 취소했어요.');
      await fetchOutgoingSent();
    } catch (e: any) {
      Alert.alert('취소 실패', e?.message ?? '친구 요청을 취소할 수 없어요.');
    }
  }

  async function deleteFriends(friendId: number) {
    try {
      const me = await getUserData();
      if (!me?.userId) throw new Error('로그인 정보에 userId 없음');

      // DELETE /api/friends/{friendId}
      await deleteJson<string>(
        `/friends/${friendId}`,
        undefined,
        { headers: { userId: String(me.userId) } } // 헤더에 숫자 그대로
      );

      // 로컬 목록에서 제거
      setFriends(prev => prev.filter(it => it.friendId !== friendId));
      Alert.alert('완료', '친구를 삭제했어요.');
      await fetchFriendsMy();
      // 친구 상세 모달 닫기 및 선택 해제
      setModalVisible(false);
      setSelected(null);
    } catch (e: any) {
      Alert.alert('삭제 실패', e?.message ?? '친구를 삭제할 수 없어요.');
    }
  }


  useEffect(() => {
    if (tab === TabKey.FRIENDS) fetchFriendsMy(query);
    if (tab === TabKey.OUTGOING) fetchOutgoingSent();
    if (tab === TabKey.INCOMING) fetchIncomingReceived();
  }, [tab, query]);

  useEffect(() => {
    const p = (params?.tab || '').toString();
    if (p === 'incoming') setTab(TabKey.INCOMING);
    else if (p === 'outgoing') setTab(TabKey.OUTGOING);
    else if (p === 'friends') setTab(TabKey.FRIENDS);
  }, [params?.tab]);

  // 화면이 포커스될 때마다 현재 탭에 맞춰 목록을 재조회 (알림에서 진입 시 즉시 반영)
  useFocusEffect(
    React.useCallback(() => {
      if (tab === TabKey.FRIENDS) fetchFriendsMy(query);
      if (tab === TabKey.OUTGOING) fetchOutgoingSent();
      if (tab === TabKey.INCOMING) fetchIncomingReceived();
      return undefined;
    }, [tab, query])
  );

  // 대표 몬스터 이미지 소스 가져오기 (공통 유틸 사용)
  const getMonsterImage = (type?: number, level?: number, imageUrl?: string | null) => {
    return resolveMonsterImage({ type, level, imageUrl: imageUrl ?? undefined });
  };

  // 친구 목록은 서버에서 keyword 파라미터로 필터링되므로 로컬 필터링 제거

  /* ========== 친구 추가(검색) 모달 상태 ========== */
  const [addVisible, setAddVisible] = useState(false);
  const [search, setSearch] = useState('');
  // 로컬 요청 상태(requested)는 서버 hasRequestPending으로 일원화하여 제거

  // 검색 API 상태
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SearchUser[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    // 모달이 닫혀있거나 공백이면 초기화
    if (!addVisible || !search.trim()) {
      setResults([]);
      setSearching(false);
      setSearchError(null);
      return;
    }

    const controller = new AbortController();
    const t = setTimeout(async () => {
      try {
        setSearching(true);
        setSearchError(null);

        const me = await getUserData();
        if (!me?.userId) throw new Error('로그인 정보에 userId 없음');

        // GET /api/friends/search?keyword=...
        const list = await getJson<SearchUser[]>(
          '/friends/search',
          { keyword: search.trim() },
          { headers: { userId: String(me.userId) }, signal: controller.signal as any }
        );

        // 보기 좋은 정렬: 친구 → 요청중 → 나머지
        const rank = (u: SearchUser) => (u.isFriend ? -1 : u.hasRequestPending ? 0 : 1);
        console.log('[FriendsSearch][debounced] keyword=', search.trim(), 'results=', list);
        setResults([...list].sort((a, b) => rank(a) - rank(b)));
      } catch (e: any) {
        // abort면 무시
        if (e?.name === 'CanceledError' || e?.message === 'canceled') return;
        setResults([]);
        setSearchError(e?.message ?? '검색에 실패했습니다.');
      } finally {
        setSearching(false);
      }
    }, 350); // 디바운스

    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [addVisible, search]);

  async function triggerSearch(keyword: string) {
    try {
      setSearching(true);
      setSearchError(null);

      const me = await getUserData();
      if (!me?.userId) throw new Error('로그인 정보에 userId 없음');

      const list = await getJson<SearchUser[]>(
        '/friends/search',
        { keyword },
        { headers: { userId: String(me.userId) } }
      );

      const rank = (u: SearchUser) => (u.isFriend ? -1 : u.hasRequestPending ? 0 : 1);
      console.log('[FriendsSearch][manual] keyword=', keyword, 'results=', list);
      setResults([...list].sort((a, b) => rank(a) - rank(b)));
    } catch (e: any) {
      setResults([]);
      setSearchError(e?.message ?? '검색에 실패했습니다.');
    } finally {
      setSearching(false);
    }
  }

  /* ========== 액션 핸들러 (API 연동 자리) ========== */
  const accept = (reqId: number) => {
    Alert.alert(
      "친구 수락",
      "정말로 이 친구 요청을 수락하시겠습니까?",
      [
        { text: "취소", style: "cancel" },
        {
          text: "수락", onPress: async () => {
            try {
              await handleRequestDecision(reqId, true);
              Alert.alert('완료', '친구 요청을 수락했어요.');
            } catch (e: any) {
              Alert.alert('오류', e?.message ?? '수락에 실패했어요.');
            }
          }
        }
      ]
    );
  };
  const reject = (reqId: number) => {
    Alert.alert(
      "친구 거절",
      "정말로 이 친구 요청을 거절하시겠습니까?",
      [
        { text: "취소", style: "cancel" },
        {
          text: "거절", style: "destructive", onPress: async () => {
            try {
              await handleRequestDecision(reqId, false);
              Alert.alert('완료', '친구 요청을 거절했어요.');
            } catch (e: any) {
              Alert.alert('오류', e?.message ?? '거절에 실패했어요.');
            }
          }
        }
      ]
    );
  };

  const cancel = (reqId: number) => {
    Alert.alert(
      "요청 취소",
      "보낸 친구 요청을 취소하시겠습니까?",
      [
        { text: "아니오", style: "cancel" },
        {
          text: "예",
          style: "destructive",
          onPress: async () => {
            await cancelSentRequest(reqId);
          }
        }
      ]
    );
  };
  const addFriend = () => setAddVisible(true);

  /* ========== 친구 상세보기 모달 ========== */
  const [modalVisible, setModalVisible] = useState(false);
  const [selected, setSelected] = useState<Friend | null>(null);
  const openFriendModal = (item: Friend) => {
    setSelected(item);
    setModalVisible(true);
  };

  /* ========== 챗봇(몬스터) 상세보기 모달 ========== */
  const [botInfoVisible, setBotInfoVisible] = useState(false);
  const [selectedMonsterId, setSelectedMonsterId] = useState<number | null>(null);

  /* ========몬스터와 채팅 이동 ======= */
  const goToChatWithMonster = (friend: Friend) => {
    router.push({
      pathname: '/friend-monster-chat',
      params: {
        // FriendMonsterChatScreen resolves monsterId from friendMonsterId | friendId | repMonsterIdx
        friendMonsterId: String(friend.repMonsterIdx ?? ''),
        // For header image and title
        repMonsterType: friend.repMonsterType != null ? String(friend.repMonsterType) : '',
        repMonsterLevel: friend.repMonsterLevel != null ? String(friend.repMonsterLevel) : '',
        repMonsterName: friend.repMonsterName ?? '',
        friendMonsterName: friend.repMonsterName ?? '',
      },
    });
  };
  /* ========== 렌더러 ========== */
  const renderRow = ({ item }: { item: Friend | ReceivedRequestItem | OutgoingSentItem }) => {
    const friendInfo = item as Friend;

    const canOpenProfile = tab === TabKey.FRIENDS;

    return (
      <Pressable style={styles.row} onPress={canOpenProfile ? () => openFriendModal(friendInfo) : undefined}>
        <Image source={srcFrom(friendInfo.imageUrl)} style={styles.avatar} resizeMode="cover" />
        <Text style={styles.name}>{friendInfo.nickname}</Text>

        {/* 친구 탭일 때만 대표 몬스터 표시 */}
        {tab === TabKey.FRIENDS && friendInfo.repMonsterIdx && (
          <Pressable style={styles.monsterBadge} onPress={() => {
            Alert.alert(
              '친구 몬스터와 대화',
              `${friendInfo.nickname}님의 몬스터와 대화하겠습니까?`,
              [
                { text: '취소', style: 'cancel' },
                {
                  text: '확인', onPress: () => {
                    goToChatWithMonster(friendInfo);
                  }
                },
              ]
            )
          }}>
            <Image
              source={getMonsterImage(friendInfo.repMonsterType ?? undefined, friendInfo.repMonsterLevel ?? undefined)}
              style={styles.monsterImg}
              resizeMode="contain"
            />
          </Pressable>
        )}
        
        {tab === TabKey.INCOMING && (
          <View style={styles.actions}>
            <Pressable onPress={() => accept((item as ReceivedRequestItem).requestId)} style={[styles.badge, styles.badgeGreen]}>
              <Text style={styles.badgeText}>친구 수락</Text>
            </Pressable>
            <Pressable onPress={() => reject((item as ReceivedRequestItem).requestId)} style={[styles.badge, styles.badgeRed]}>
              <Text style={styles.badgeText}>친구 거절</Text>
            </Pressable>
          </View>
        )}

        {tab === TabKey.OUTGOING && (
          <View style={styles.actions}>
            <Pressable onPress={() => cancel((item as OutgoingSentItem).requestId)} style={[styles.badge, styles.badgeRed]}>
              <Text style={styles.badgeText}>요청 취소</Text>
            </Pressable>
          </View>
        )}
      </Pressable>
    );
  };

  const data = tab === TabKey.FRIENDS ? friends : tab === TabKey.INCOMING ? incomingReceived : outgoingSent;
// ㅎㅇ
  /* ========== UI ========== */
  return (
    <MainScreenContainer colors={getBackgroundColors('friends')}>
      <SafeAreaView style={{ flex: 1 }}>
        {/* 친구 상세 모달 */}
        <Modal animationType="slide" transparent visible={modalVisible} onRequestClose={() => setModalVisible(false)}>
          <View style={styles.centerView}>
            <View style={styles.modalContainer}>
              <Pressable style={styles.closeBtn} onPress={() => setModalVisible(false)}>
                <Text style={{ fontSize: ms(30), color: '#1F1F1F', fontFamily: 'Poppins' }}>×</Text>
              </Pressable>

              <View style={{ alignItems: 'center', marginTop: ms(40) }}>
                <View style={styles.profileWrap}>
                  <Image
                    source={srcFrom(selected?.imageUrl)}
                    style={{ width: '120%', height: '120%', borderRadius: ms(50) }}
                    resizeMode="cover"
                  />

                  {selected?.repMonsterIdx && (
                    <View style={styles.profileMonsterBadge}>
                      <Image
                        source={getMonsterImage(
                          selected.repMonsterType ?? undefined,
                          selected.repMonsterLevel ?? undefined
                        )}
                        style={styles.profileMonsterImg}
                        resizeMode="contain"
                      />
                    </View>
                  )}

                </View>
                <Text style={styles.cardName}>{selected?.nickname}</Text>
              </View>

              <View style={styles.ModalBtnContainer}>
                <Pressable style={styles.delFriendBtn} onPress={() => { deleteFriends(selected?.friendId ?? 0) }}>
                  <Text style={styles.delFriendBtnText}>친구 삭제</Text>
                </Pressable>

                <Pressable
                  style={styles.infoBtn}
                  onPress={() => {
                    setModalVisible(false); // UX상 닫고 열기
                    setSelectedMonsterId(Number(selected?.repMonsterIdx ?? null));
                    setBotInfoVisible(true);
                  }}
                >
                  <Text style={styles.infoBtnText}>몬스터 정보 보기</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>

        {/* 친구 추가(검색) 모달 */}
        <Modal animationType="fade" transparent visible={addVisible} onRequestClose={() => setAddVisible(false)}>
          <View style={styles.addBackdrop}>
            <View style={styles.addContainer}>
              <Pressable style={styles.addCloseBtn} onPress={() => setAddVisible(false)}>
                <Text style={{ fontSize: ms(30), color: '#1F1F1F', fontFamily: 'Poppins' }}>×</Text>
              </Pressable>

              {/* 검색바 */}
              <View style={styles.addSearchWrap}>

                <TextInput
                  placeholder="닉네임으로 친구를 검색해보세요!"
                  value={search}
                  onChangeText={setSearch}
                  style={styles.addSearchInput}
                  placeholderTextColor="#9AA0A6"
                  autoFocus
                  returnKeyType="search"
                  onSubmitEditing={() => {
                    if (search.trim()) {
                      // 바로 검색 실행
                      triggerSearch(search.trim());
                    }
                  }}
                />
                <MaterialCommunityIcons name="magnify" size={ms(20)} style={styles.addSearchIcon} color="#6B7280" />
              </View>

              <View style={styles.addDivider} />

              {/* 결과 */}
              <View style={styles.addResultArea}>
                {searching ? (
                  <View style={styles.addEmptyBox}><Text style={styles.addEmptyText}>검색 중…</Text></View>
                ) : searchError ? (
                  <View style={styles.addEmptyBox}><Text style={styles.addEmptyText}>{searchError}</Text></View>
                ) : !search.trim() || results.length === 0 ? (
                  <View style={styles.addEmptyBox}><Text style={styles.addEmptyText}>검색 결과가 없어요.</Text></View>
                ) : (
                  <FlatList
                    data={results}
                    keyExtractor={(it) => String(it.userId)}
                    ItemSeparatorComponent={() => <View style={{ height: ms(10) }} />}
                    contentContainerStyle={{ paddingVertical: ms(6) }}
                    renderItem={({ item }) => {
                      // hasRequestPending(서버) 또는 requested(로컬) 상태가 true면 이미 요청됨으로 간주
                      const computedPending = item.hasRequestPending
                      const disabled =
                        item.isFriend ||
                        computedPending ||
                        sending[item.userId];

                      const rightLabel = item.isFriend
                        ? '친구'
                        : computedPending
                          ? '요청됨'
                          : sending[item.userId]
                            ? '요청중…'
                            : '요청';

                      return (
                        <View style={styles.addRow}>
                          {/* 프로필 */}
                          <Image source={srcFrom(item.imageUrl)} style={styles.addAvatar} resizeMode="cover" />
                          {/* 닉네임 */}
                          <View style={{ flex: 1 }}>
                            <Text style={styles.addName}>{item.nickname}</Text>
                          </View>
                          {/* 요청 버튼 */}
                          <Pressable
                            style={[styles.addReqBtn, disabled && styles.addReqBtnDisabled]}
                            disabled={disabled}
                            onPress={async () => {
                              //console.log(item.userId);
                              sendFriendRequest(item.userId);
                            }}
                          >
                            <Text style={[styles.addReqBtnText, disabled && { color: '#9AA0A6' }]}>
                              {rightLabel}
                            </Text>
                          </Pressable>
                        </View>
                      );
                    }}
                    showsVerticalScrollIndicator
                  />
                )}
              </View>
            </View>
          </View>
        </Modal>

        {/* 챗봇 상세 모달 (MonsterDetailModal에서 userName?: string 받도록 정의해 두면 편함) */}
        {selected && (
          <MonsterDetailModal
            friend={selected}
            visible={botInfoVisible}
            onClose={() => setBotInfoVisible(false)}
          />
        )}

        {/* 상단 */}
        <View style={styles.topContainer}>
          <Text style={styles.friendsText}>Friends</Text>
          <View style={{ marginTop: ms(13) }}>
            <Alarm size={50} />
          </View>
        </View>

        {/* 검색 + 친구추가 */}
        <View style={styles.searchSection}>
          <View style={styles.searchBox}>
            <TextInput
              placeholder="친구 검색"
              value={query}
              onChangeText={setQuery}
              style={{ flex: 1, fontSize: ms(14), fontFamily: 'poppins-regular' }}
            />
          </View>

          <Pressable onPress={addFriend} style={styles.addFriendBtn}>
            <MaterialCommunityIcons name="account-multiple-plus-outline" size={ms(22)} color="#3D3D3D" />
          </Pressable>
        </View>

        {/* 탭 필터 */}
        <View style={styles.tabs}>
          <TabButton label="친구" active={tab === TabKey.FRIENDS} onPress={() => setTab(TabKey.FRIENDS)} />
          <TabButton label="친구 수락 대기" active={tab === TabKey.INCOMING} onPress={() => setTab(TabKey.INCOMING)} />
          <TabButton label="친구 요청 대기" active={tab === TabKey.OUTGOING} onPress={() => setTab(TabKey.OUTGOING)} />
        </View>

        {/* 리스트 */}
        <View style={styles.listContainer}>
          {loading ? (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#6B7280', fontFamily: 'Poppins' }}>불러오는 중…</Text>
            </View>
          ) : data.length === 0 ? (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#9AA0A6', textAlign: 'center', fontFamily: 'Poppins' }}>
                {tab === TabKey.FRIENDS
                  ? (query.trim().length > 0
                      ? '검색 결과가 없어요.'
                      : '아직 친구가 없어요. 친구를 추가해보세요.')
                  : tab === TabKey.INCOMING
                    ? '받은 친구 요청이 없어요.'
                    : '보낸 친구 요청이 없어요.'}
              </Text>
            </View>
          ) : (
            <FlatList
              data={data}
              keyExtractor={(item, idx) =>
                String(
                  (item as any).requestId ??      // 요청 목록 (받은/보낸)
                  (item as any).friendId ??      // 친구 목록
                  idx
                )
              }
              renderItem={renderRow}
              ItemSeparatorComponent={() => <View style={{ height: ms(8) }} />}
              contentContainerStyle={{ paddingVertical: ms(8) }}
              showsVerticalScrollIndicator
            />
          )}
        </View>
      </SafeAreaView>
    </MainScreenContainer>
  );
};

/* ===================== 작은 컴포넌트 ===================== */
const TabButton = ({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) => (
  <Pressable onPress={onPress} style={[styles.tabBtn, active && styles.tabBtnActive]}>
    <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
  </Pressable>
);

/* ===================== 스타일 ===================== */
const styles = StyleSheet.create({
  topContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: ms(17),
    marginLeft: ms(10),
  },
  friendsText: {
    color: '#7F7F7F',
    fontFamily: 'Poppins',
    fontSize: ms(28),
    fontWeight: '900',
    marginTop: ms(20),
  },

  // 검색 구역
  searchSection: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: ms(20),
    paddingTop: ms(20),
    gap: ms(15),
    marginTop: ms(2),
  },
  searchBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: ms(50),
    height: ms(44),
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 3,
    paddingHorizontal: ms(16),
    justifyContent: 'center',
  },
  addFriendBtn: {
    width: ms(44),
    height: ms(44),
    borderRadius: ms(22),
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 3,
  },

  // 탭
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: ms(20),
    gap: ms(10),
    marginTop: ms(12),
  },
  tabBtn: {
    paddingHorizontal: ms(14),
    height: ms(36),
    borderRadius: ms(18),
    backgroundColor: '#EFEFEF',
    justifyContent: 'center',
  },
  tabBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 2,
  },
  tabText: {
    color: '#7F7F7F',
    fontSize: ms(13),
    fontWeight: '600',
    fontFamily: 'Poppins',
  },
  tabTextActive: {
    color: '#3D3D3D',
  },

  // 리스트
  listContainer: {
    flex: 1,
    minHeight: 0,
    marginTop: ms(14),
    marginHorizontal: ms(20),
    backgroundColor: '#FFFFFF',
    borderRadius: ms(18),
    padding: ms(12),
    maxHeight: ms(550),
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderRadius: ms(14),
    paddingHorizontal: ms(10),
    paddingVertical: ms(8),
  },
  avatar: {
    width: ms(44),
    height: ms(44),
    borderRadius: ms(22),
    marginRight: ms(12),
  },
  name: { flex: 1, fontSize: ms(16), color: '#2A2A2A', fontWeight: '700', fontFamily: 'Poppins' },

  actions: { flexDirection: 'row', gap: ms(8) },

  badge: {
    borderRadius: ms(12),
    height: ms(26),
    paddingHorizontal: ms(10),
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#FFFFFF', fontSize: ms(12), fontWeight: '700', fontFamily: 'Poppins' },
  badgeGreen: { backgroundColor: '#3CB371' },
  badgeRed: { backgroundColor: '#C0392B' },

  centerView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: ms(16),
  },
  modalContainer: {
    width: '88%',
    maxWidth: 420,
    margin: ms(30),
    backgroundColor: 'white',
    borderRadius: ms(20),
    padding: ms(20),
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 2,
  },
  closeBtn: {
    position: 'absolute',
    right: ms(14),
    top: ms(12),
    width: ms(35),
    height: ms(35),
    borderRadius: ms(14),
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardName: {
    marginTop: ms(10),
    fontSize: ms(18),
    fontWeight: '800',
    color: '#1F1F1F',
    fontFamily: 'Poppins',
  },

  ModalBtnContainer: {
    width: '100%',
    marginTop: ms(16),
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  infoBtn: {
    margin: ms(10),
    paddingHorizontal: ms(16),
    height: ms(40),
    borderRadius: ms(20),
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: ms(120),
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E4E4EA',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 2,
  },
  delFriendBtn: {
    margin: ms(10),
    paddingHorizontal: ms(16),
    height: ms(40),
    borderRadius: ms(20),
    backgroundColor: '#625B71',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: ms(120),
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 2,
  },
  infoBtnText: { color: '#3C3C45', fontSize: ms(14), fontWeight: '700', fontFamily: 'Poppins' },
  delFriendBtnText: { color: '#FFFFFF', fontSize: ms(14), fontWeight: '700', fontFamily: 'Poppins' },

  // Add modal styles
  addBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: ms(12),
  },
  addContainer: {
    width: '96%',
    maxWidth: 560,
    backgroundColor: '#FFF',
    borderRadius: ms(22),
    paddingTop: ms(40),
    paddingHorizontal: ms(16),
    paddingBottom: ms(14),
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
    elevation: 6,
  },
  addCloseBtn: {
    position: 'absolute',
    right: ms(12),
    top: ms(10),
    width: ms(32),
    height: ms(32),
    borderRadius: ms(16),
    alignItems: 'center',
    zIndex: 10,
    justifyContent: 'center',
  },
  addSearchWrap: {
    marginTop: ms(16),
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: ms(24),
    height: ms(44),
    paddingLeft: ms(18),
    paddingRight: ms(40),
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 2,
  },
  addSearchInput: {
    flex: 1,
    fontSize: ms(14),
    color: '#222',
    fontFamily: 'Poppins',
  },
  addSearchIcon: {
    position: 'absolute',
    right: ms(14),
    opacity: 0.9,
  },
  addDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#E6E8EB',
    marginTop: ms(14),
  },
  addResultArea: {
    minHeight: ms(220),
    maxHeight: ms(420),
    marginTop: ms(6),
  },
  addEmptyBox: {
    flex: 1,
    minHeight: ms(260),
    alignItems: 'center',
    justifyContent: 'center',
  },
  addEmptyText: {
    color: '#9AA0A6',
    top: ms(-20),
    fontSize: ms(14),
    fontFamily: 'Poppins',
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderRadius: ms(14),
    paddingHorizontal: ms(10),
    paddingVertical: ms(8),
  },
  addAvatar: {
    width: ms(40),
    height: ms(40),
    borderRadius: ms(20),
    marginRight: ms(12),
  },
  addName: {
    flex: 1,
    fontSize: ms(15),
    color: '#2A2A2A',
    fontWeight: '600',
    fontFamily: 'Poppins',
  },
  addReqBtn: {
    minWidth: ms(72),
    height: ms(32),
    borderRadius: ms(16),
    backgroundColor: '#111827',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: ms(12),
  },
  addReqBtnDisabled: {
    backgroundColor: '#E5E7EB',
  },
  addReqBtnText: {
    color: '#FFFFFF',
    fontSize: ms(13),
    fontWeight: '800',
    fontFamily: 'Poppins',
  },
  monsterBadge: {
    width: ms(36),
    height: ms(36),
    borderRadius: ms(18),
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF',
    marginLeft: ms(8),
  },
  monsterImg: {
    width: ms(28),
    height: ms(28),
  },
  profileWrap: {
    width: ms(92),
    height: ms(92),
    justifyContent: 'center',
    alignItems: 'center'
  },
  profileMonsterBadge: {
    position: 'absolute',
    right: ms(-4),        // 살짝 바깥으로 빼서 겹치는 느낌
    bottom: ms(-2),
    width: ms(40),
    height: ms(40),
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  profileMonsterImg: {
    width: ms(70),
    height: ms(70),
  }
});
