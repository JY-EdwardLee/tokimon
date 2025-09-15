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

/* ===================== 타입 ===================== */
type Friend = {
  friendId: string;
  nickname: string;
  imageUrl: any; // require(...) or { uri }
  representativeMonster?: { monsterIdx: number; type: number; level: number };
};
type IncomingReq = Friend & { reqId: string };
type OutgoingReq = Friend & { reqId: string };

type SearchUser = {
  userIdx: number;
  nickname: string;
  imageUrl: string | null;
  isFriend: boolean;
  hasPendingRequest: boolean;
  representativeMonster?: {
    monsterIdx: number;
    monsterName: string;
    type: number;
    level: number;
    imageUrl: string | null;
  };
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

/* ===================== 컴포넌트 ===================== */
export const FriendsScreen: React.FC = () => {


  // 타입 숫자 → 색상 키
  const TYPE_KEY: Record<number, 'red' | 'yellow' | 'blue' | 'gray' | 'green'> = {
    1: 'red',
    2: 'yellow',
    3: 'blue',
    4: 'gray',
    5: 'green',
  };

  // 정적 require 맵 (level: 1~3)
  const MONSTER_IMAGES = {
    red: {
      1: require('../../assets/monster/red_level_1.png'),
      2: require('../../assets/monster/red_level_2.png'),
      3: require('../../assets/monster/red_level_3.png'),
    },
    yellow: {
      1: require('../../assets/monster/yellow_level_1.png'),
      2: require('../../assets/monster/yellow_level_2.png'),
      3: require('../../assets/monster/yellow_level_3.png'),
    },
    blue: {
      1: require('../../assets/monster/blue_level_1.png'),
      2: require('../../assets/monster/blue_level_2.png'),
      3: require('../../assets/monster/blue_level_3.png'),
    },
    gray: {
      1: require('../../assets/monster/gray_level_1.png'),
      2: require('../../assets/monster/gray_level_2.png'),
      3: require('../../assets/monster/gray_level_3.png'),
    },
    green: {
      1: require('../../assets/monster/green_level_1.png'),
      2: require('../../assets/monster/green_level_2.png'),
      3: require('../../assets/monster/green_level_3.png'),
    },
  } as const;

  // 대표 몬스터 이미지 소스 가져오기 (없으면 egg/ghost 대체)
  const getMonsterImage = (type?: number, level?: number) => {
    const color = type ? TYPE_KEY[type] : undefined;
    if (!color || !level) return require('../../assets/monster/egg.png');
    return (MONSTER_IMAGES as any)[color]?.[level] ?? require('../../assets/monster/ghost_monster.png');
  };


  /* ---- 더미 데이터 (API 연동부로 교체) ---- */
  const friends: Friend[] = useMemo(
    () => [
      { friendId: '1', nickname: '망이', imageUrl: require('../../assets/sample/cat.png'), representativeMonster: { monsterIdx: 1, type: 1, level: 1 } },
      { friendId: '2', nickname: 'Ben', imageUrl: require('../../assets/sample/dog.jpg'), representativeMonster: { monsterIdx: 1, type: 2, level: 1 } },
      { friendId: '3', nickname: 'David', imageUrl: require('../../assets/sample/cat.png'), representativeMonster: { monsterIdx: 1, type: 3, level: 1 } },
      { friendId: '4', nickname: 'James', imageUrl: require('../../assets/sample/cat.png'), representativeMonster: { monsterIdx: 1, type: 4, level: 2 } },
      { friendId: '5', nickname: 'Jojo', imageUrl: require('../../assets/sample/dog.jpg'), representativeMonster: { monsterIdx: 1, type: 5, level: 2 } },
      { friendId: '6', nickname: 'Zoey', imageUrl: require('../../assets/sample/dog.jpg'), representativeMonster: { monsterIdx: 1, type: 1, level: 2 } },
      { friendId: '7', nickname: 'hehe', imageUrl: require('../../assets/sample/cat.png'), representativeMonster: { monsterIdx: 1, type: 2, level: 3 } },
      { friendId: '8', nickname: 'hoho', imageUrl: require('../../assets/sample/cat.png'), representativeMonster: { monsterIdx: 1, type: 3, level: 3 } },
      { friendId: '9', nickname: 'papa', imageUrl: require('../../assets/sample/cat.png'), representativeMonster: { monsterIdx: 1, type: 4, level: 3 } },
      { friendId: '10', nickname: 'mama', imageUrl: require('../../assets/sample/cat.png'), representativeMonster: { monsterIdx: 1, type: 5, level: 1 } },
    ],
    []
  );

  // ── 더미 유저 목록 (원하면 마음대로 수정)
  const MOCK_SEARCH_USERS: SearchUser[] = [
    {
      userIdx: 101,
      nickname: '홍길동',
      imageUrl: null,
      isFriend: false,
      hasPendingRequest: false,
      representativeMonster: {
        monsterIdx: 45,
        monsterName: '빨간용',
        type: 1,
        level: 3,
        imageUrl: null,
      },
    },
    {
      userIdx: 102,
      nickname: '홍길순',
      imageUrl: null,
      isFriend: true,
      hasPendingRequest: false,
      representativeMonster: {
        monsterIdx: 67,
        monsterName: '파랑이',
        type: 3,
        level: 2,
        imageUrl: null,
      },
    },
    {
      userIdx: 103,
      nickname: 'mango',
      imageUrl: null,
      isFriend: false,
      hasPendingRequest: true,
    },
    {
      userIdx: 104,
      nickname: 'alice',
      imageUrl: null,
      isFriend: false,
      hasPendingRequest: false,
    },
    {
      userIdx: 105,
      nickname: 'zozo',
      imageUrl: null,
      isFriend: false,
      hasPendingRequest: false,
    },
  ];

  const incoming: IncomingReq[] = useMemo(
    () => [{ friendId: '2', reqId: 'rq_2', nickname: 'Ben', imageUrl: require('../../assets/sample/cat.png') }],
    []
  );
  const outgoing: OutgoingReq[] = useMemo(
    () => [{ friendId: '3', reqId: 'rq_3', nickname: 'David', imageUrl: require('../../assets/sample/cat.png') }],
    []
  );
  /* --------------------------------------- */

  const [tab, setTab] = useState<TabKey>(TabKey.FRIENDS);
  const [query, setQuery] = useState('');

  const filteredFriends = friends.filter(f =>
    f.nickname.toLowerCase().includes(query.trim().toLowerCase())
  );

  /* ========== 친구 추가(검색) 모달 상태 ========== */
  const [addVisible, setAddVisible] = useState(false);
  const [search, setSearch] = useState('');
  const [requested, setRequested] = useState<Record<number | string, boolean>>({});

  // 검색 API 상태
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SearchUser[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);

  // 검색 디바운스 + API 호출
  /*
  useEffect(() => {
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

        const url = `https://your-api.com/api/friends/search?nickname=${encodeURIComponent(
          search.trim()
        )}`;
        const res = await fetch(url, { signal: controller.signal });
        const json: SearchResponse = await res.json();

        if (json?.success) {
          // (선택) 이미 친구인 사람은 상단으로 정렬
          const list = [...(json.data.users ?? [])].sort((a, b) => {
            const ar = a.isFriend ? -1 : a.hasPendingRequest ? 0 : 1;
            const br = b.isFriend ? -1 : b.hasPendingRequest ? 0 : 1;
            return ar - br;
          });
          setResults(list);
        } else {
          setResults([]);
          setSearchError(json?.message ?? '검색에 실패했습니다.');
        }
      } catch (e: any) {
        if (e?.name !== 'AbortError') {
          setSearchError('네트워크 오류가 발생했습니다.');
          setResults([]);
        }
      } finally {
        setSearching(false);
      }
    }, 350);

    return () => {
      controller.abort();
      clearTimeout(t);
    };
  }, [addVisible, search]);
  */

  // ✅ 더미 검색(useEffect): 입력 300ms 후 로컬 배열에서 필터링
  useEffect(() => {
    if (!addVisible || !search.trim()) {
      setResults([]);
      setSearching(false);
      setSearchError(null);
      return;
    }

    setSearching(true);
    setSearchError(null);

    const t = setTimeout(() => {
      try {
        const q = search.trim().toLowerCase();

        // 이미 친구인 닉네임은 제외하고 싶다면 주석 해제
        // const myFriends = new Set(friends.map(f => f.nickname.toLowerCase()));

        const filtered = MOCK_SEARCH_USERS
          // .filter(u => !myFriends.has(u.nickname.toLowerCase()))
          .filter(u => u.nickname.toLowerCase().includes(q))
          // 보기 좋게 정렬: 친구 → 요청중 → 나머지
          .sort((a, b) => {
            const rank = (x: SearchUser) => (x.isFriend ? -1 : x.hasPendingRequest ? 0 : 1);
            return rank(a) - rank(b);
          });

        setResults(filtered);
      } catch {
        setResults([]);
        setSearchError('로컬 검색 중 에러가 발생했어요.');
      } finally {
        setSearching(false);
      }
    }, 300); // 디바운스

    return () => clearTimeout(t);
  }, [addVisible, search]);

  /* ========== 액션 핸들러 (API 연동 자리) ========== */
  const accept = (reqId: string) => {
    Alert.alert(
      "친구 수락",
      "정말로 이 친구 요청을 수락하시겠습니까?",
      [
        { text: "취소", style: "cancel" },
        { text: "수락", onPress: () => console.log("accept", reqId) }
      ]
    );
  };
  const reject = (reqId: string) => {
    Alert.alert(
      "친구 거절",
      "정말로 이 친구 요청을 거절하시겠습니까?",
      [
        { text: "취소", style: "cancel" },
        { text: "거절", style: "destructive", onPress: () => console.log("reject", reqId) }
      ]
    );
  };
  const cancel = (reqId: string) => {
    Alert.alert(
      "요청 취소",
      "보낸 친구 요청을 취소하시겠습니까?",
      [
        { text: "아니오", style: "cancel" },
        { text: "예", onPress: () => console.log("cancel", reqId) }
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

  /* ========== 렌더러 ========== */
  const renderRow = ({ item }: { item: Friend | IncomingReq | OutgoingReq }) => {
    const frienInfo = item as Friend;

    return (
      <Pressable style={styles.row} onPress={() => openFriendModal(frienInfo)}>
        <Image source={frienInfo.imageUrl} style={styles.avatar} resizeMode="cover" />
        <Text style={styles.name}>{frienInfo.nickname}</Text>

        {/* 친구 탭일 때만 대표 몬스터 표시 */}
        {tab === TabKey.FRIENDS && frienInfo.representativeMonster && (
          <View style={styles.monsterBadge}>
            <Image
              source={getMonsterImage(frienInfo.representativeMonster.type, frienInfo.representativeMonster.level)}
              style={styles.monsterImg}
              resizeMode="contain"
            />
          </View>
        )}

        {tab === TabKey.INCOMING && (
          <View style={styles.actions}>
            <Pressable onPress={() => accept((item as IncomingReq).reqId)} style={[styles.badge, styles.badgeGreen]}>
              <Text style={styles.badgeText}>친구 수락</Text>
            </Pressable>
            <Pressable onPress={() => reject((item as IncomingReq).reqId)} style={[styles.badge, styles.badgeRed]}>
              <Text style={styles.badgeText}>친구 거절</Text>
            </Pressable>
          </View>
        )}

        {tab === TabKey.OUTGOING && (
          <View style={styles.actions}>
            <Pressable onPress={() => cancel((item as OutgoingReq).reqId)} style={[styles.badge, styles.badgeRed]}>
              <Text style={styles.badgeText}>요청 취소</Text>
            </Pressable>
          </View>
        )}
      </Pressable>
    );
  };

  const data = tab === TabKey.FRIENDS ? filteredFriends : tab === TabKey.INCOMING ? incoming : outgoing;

  /* ========== UI ========== */
  return (
    <MainScreenContainer colors={getBackgroundColors('friends')}>
      <SafeAreaView style={{ flex: 1 }}>
        {/* 친구 상세 모달 */}
        <Modal animationType="slide" transparent visible={modalVisible} onRequestClose={() => setModalVisible(false)}>
          <View style={styles.centerView}>
            <View style={styles.modalContainer}>
              <Pressable style={styles.closeBtn} onPress={() => setModalVisible(false)}>
                <Text style={{ fontSize: ms(20), color: '#1F1F1F' }}>×</Text>
              </Pressable>

              <View style={{ alignItems: 'center', marginTop: ms(6) }}>
                <View style={styles.profileWrap}>
                  <Image
                    source={selected?.imageUrl}
                    style={{ width: '120%', height: '120%', borderRadius: ms(50) }}
                    resizeMode="cover"
                  />

                  {selected?.representativeMonster && (
                    <View style={styles.profileMonsterBadge}>
                      <Image
                        source={getMonsterImage(
                          selected.representativeMonster.type,
                          selected.representativeMonster.level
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
                <Pressable style={styles.delFriendBtn} onPress={() => { /* TODO: 친구 삭제 API */ }}>
                  <Text style={styles.delFriendBtnText}>친구 삭제</Text>
                </Pressable>

                <Pressable
                  style={styles.infoBtn}
                  onPress={() => {
                    setModalVisible(false); // UX상 닫고 열기
                    setSelectedMonsterId(Number(selected?.representativeMonster?.monsterIdx ?? null));
                    setBotInfoVisible(true);
                  }}
                >
                  <Text style={styles.infoBtnText}>챗봇 정보 보기</Text>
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
                <Text style={{ fontSize: ms(23), color: '#1F1F1F' }}>×</Text>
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
                />
                <MaterialCommunityIcons name="magnify" size={ms(20)} style={styles.addSearchIcon} />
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
                    keyExtractor={(it) => String(it.userIdx)}
                    ItemSeparatorComponent={() => <View style={{ height: ms(10) }} />}
                    contentContainerStyle={{ paddingVertical: ms(6) }}
                    renderItem={({ item }) => {
                      const disabled = item.isFriend || item.hasPendingRequest || requested[item.userIdx];
                      const rightLabel = item.isFriend
                        ? '친구'
                        : item.hasPendingRequest || requested[item.userIdx]
                          ? '요청됨'
                          : '요청';

                      return (
                        <View style={styles.addRow}>
                          {/* 프로필 */}
                          <Image
                            source={
                              item.imageUrl
                                ? { uri: item.imageUrl }
                                : require('../../assets/sample/cat.png')
                            }
                            style={styles.addAvatar}
                            resizeMode="cover"
                          />

                          {/* 닉네임 + 대표 몬스터 */}
                          <View style={{ flex: 1 }}>
                            <Text style={styles.addName}>{item.nickname}</Text>
                            {item.representativeMonster && (
                              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: ms(2), gap: ms(6) }}>
                                <Image
                                  source={
                                    item.representativeMonster.imageUrl
                                      ? { uri: item.representativeMonster.imageUrl }
                                      : require('../../assets/sample/cat.png')
                                  }
                                  style={{ width: ms(20), height: ms(20), borderRadius: ms(4) }}
                                />
                                <Text style={{ fontSize: ms(12), color: '#6B7280' }}>
                                  {item.representativeMonster.monsterName} · Lv.{item.representativeMonster.level}
                                </Text>
                              </View>
                            )}
                          </View>

                          {/* 요청 버튼 */}
                          <Pressable
                            style={[styles.addReqBtn, disabled && styles.addReqBtnDisabled]}
                            disabled={disabled}
                            onPress={async () => {
                              // TODO: 실제 요청 API 연결 (예: POST /api/friends/requests)
                              // const ok = await requestFriend(item.userIdx)
                              // if (ok) setRequested(prev => ({ ...prev, [item.userIdx]: true }));
                              setRequested(prev => ({ ...prev, [item.userIdx]: true }));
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
        {selectedMonsterId !== null && (
          <MonsterDetailModal
            userMonsterId={selectedMonsterId}
            userName={selected?.nickname}
            visible={botInfoVisible}
            onClose={() => setBotInfoVisible(false)}
          />
        )}

        {/* 상단 */}
        <View style={styles.topContainer}>
          <Text style={styles.friendsText}>Friends</Text>
          <Alarm />
        </View>

        {/* 검색 + 친구추가 */}
        <View style={styles.searchSection}>
          <View style={styles.searchBox}>
            <TextInput
              placeholder="친구 검색"
              value={query}
              onChangeText={setQuery}
              style={{ flex: 1, fontSize: ms(14) }}
            />
          </View>

          <Pressable onPress={addFriend} style={styles.addFriendBtn}>
            <MaterialCommunityIcons name="account-multiple-plus-outline" size={ms(22)} />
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
          <FlatList
            data={data}
            keyExtractor={(item) => (item as any).friendId}
            renderItem={renderRow}
            ItemSeparatorComponent={() => <View style={{ height: ms(8) }} />}
            contentContainerStyle={{ paddingVertical: ms(8) }}
            showsVerticalScrollIndicator
          />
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
    paddingHorizontal: ms(20),
  },
  friendsText: {
    color: '#7F7F7F',
    fontFamily: 'Poppins',
    fontSize: ms(28),
    fontWeight: '900',
    marginTop: ms(4),
  },

  // 검색 구역
  searchSection: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: ms(20),
    paddingTop: ms(20),
    gap: ms(15),
    marginTop: ms(8),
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
    maxHeight: ms(450),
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
  name: { flex: 1, fontSize: ms(16), color: '#2A2A2A', fontWeight: '600' },

  actions: { flexDirection: 'row', gap: ms(8) },

  badge: {
    borderRadius: ms(12),
    height: ms(26),
    paddingHorizontal: ms(10),
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#FFFFFF', fontSize: ms(12), fontWeight: '700' },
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
    margin: ms(20),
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
    width: ms(28),
    height: ms(28),
    borderRadius: ms(14),
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardName: {
    marginTop: ms(10),
    fontSize: ms(18),
    fontWeight: '800',
    color: '#1F1F1F',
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
  infoBtnText: { color: '#3C3C45', fontSize: ms(14), fontWeight: '700' },
  delFriendBtnText: { color: '#FFFFFF', fontSize: ms(14), fontWeight: '700' },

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
    fontSize: ms(14),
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
    justifyContent:'center',
    alignItems:'center'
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
