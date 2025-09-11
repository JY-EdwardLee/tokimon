import React, { useMemo, useState } from 'react';
import { View, StyleSheet, Text, Pressable, FlatList, Image, TextInput, Modal } from 'react-native';
import { MainScreenContainer } from '../components/MainScreenContainer';
import { MonsterDetailModal } from '../components/MonsterDetailModal';
import { Alarm } from '../components/Alarm';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ms } from '../utils/scale';

type Friend = {
  friendId: string;
  nickname: string;
  imageUrl: any; // require(...) or { uri }
  representativeMonster?: { monsterIdx: number; type: number; level: number };
};

type IncomingReq = Friend & { reqId: string };
type OutgoingReq = Friend & { reqId: string };

enum TabKey {
  FRIENDS = 'friends',
  INCOMING = 'incoming',
  OUTGOING = 'outgoing',
}

export const FriendsScreen: React.FC = () => {
  // ---- 더미 데이터 (API 연동부로 교체) ----
  const friends: Friend[] = useMemo(
    () => [
      { friendId: '1', nickname: '망이', imageUrl: require('../../assets/sample/cat.png'), representativeMonster: { monsterIdx: 1, type: 2, level: 4 } },
      { friendId: '2', nickname: 'Ben', imageUrl: require('../../assets/sample/dog.jpg'), representativeMonster: { monsterIdx: 1, type: 2, level: 4 } },
      { friendId: '3', nickname: 'David', imageUrl: require('../../assets/sample/cat.png'), representativeMonster: { monsterIdx: 1, type: 2, level: 4 } },
      { friendId: '4', nickname: 'James', imageUrl: require('../../assets/sample/cat.png'), representativeMonster: { monsterIdx: 1, type: 2, level: 4 } },
      { friendId: '5', nickname: 'Jojo', imageUrl: require('../../assets/sample/dog.jpg'), representativeMonster: { monsterIdx: 1, type: 2, level: 4 } },
      { friendId: '6', nickname: 'Zoey', imageUrl: require('../../assets/sample/dog.jpg'), representativeMonster: { monsterIdx: 1, type: 2, level: 4 } },
      { friendId: '7', nickname: 'hehe', imageUrl: require('../../assets/sample/cat.png'), representativeMonster: { monsterIdx: 1, type: 2, level: 4 } },
      { friendId: '8', nickname: 'hoho', imageUrl: require('../../assets/sample/cat.png'), representativeMonster: { monsterIdx: 1, type: 2, level: 4 } },
      { friendId: '9', nickname: 'papa', imageUrl: require('../../assets/sample/cat.png'), representativeMonster: { monsterIdx: 1, type: 2, level: 4 } },
      { friendId: '10', nickname: 'mama', imageUrl: require('../../assets/sample/cat.png'), representativeMonster: { monsterIdx: 1, type: 2, level: 4 } },
    ],
    []
  );

  const incoming: IncomingReq[] = useMemo(
    () => [{ friendId: '2', reqId: 'rq_2', nickname: 'Ben', imageUrl: require('../../assets/sample/cat.png') }],
    []
  );

  const outgoing: OutgoingReq[] = useMemo(
    () => [{ friendId: '3', reqId: 'rq_3', nickname: 'David', imageUrl: require('../../assets/sample/cat.png') }],
    []
  );
  // ---------------------------------------

  const [tab, setTab] = useState<TabKey>(TabKey.FRIENDS);
  const [query, setQuery] = useState('');

  const filteredFriends = friends.filter((f) =>
    f.nickname.toLowerCase().includes(query.trim().toLowerCase())
  );

  // 액션 핸들러 (API 붙일 자리)
  const accept = (reqId: string) => {
    console.log('accept', reqId);
  };
  const reject = (reqId: string) => {
    console.log('reject', reqId);
  };
  const cancel = (reqId: string) => {
    console.log('cancel', reqId);
  };
  const addFriend = () => {
    console.log('open add-friend modal');
  };

  // 친구 상세보기 모달용
  const [modalVisible, setModalVisible] = useState(false);
  const [selected, setSelected] = useState<Friend | null>(null);

  const openFriendModal = (item: Friend) => {
    setSelected(item);
    setModalVisible(true);
  };

  // 친구 봇 상세보기 모달용
  const [botInfoVisible, setBotInfoVisible] = useState(false);
  const [selectedMonsterId, setSelectedMonsterId] = useState<number | null>(null);

  const renderRow = ({ item }: { item: Friend | IncomingReq | OutgoingReq }) => {
    return (
      <Pressable style={styles.row} onPress={() => openFriendModal(item as Friend)}>
        <Image
          source={(item as Friend).imageUrl}
          style={styles.avatar}
          resizeMode="cover"
        />
        <Text style={styles.name}>{(item as Friend).nickname}</Text>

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

  return (
    <MainScreenContainer colors={['#E9EDF5', '#F6F6F5', '#DBE4F5'] as const}>
      {/* ✅ 최상단 래퍼는 반드시 flex:1 */}
      <SafeAreaView style={{ flex: 1 }}>
        {/* 상세 정보 모달 */}
        <Modal
          animationType="slide"
          transparent
          visible={modalVisible}
          onRequestClose={() => {
            setModalVisible(false);
          }}
        >
          <View style={styles.centerView}>
            <View style={styles.modalContainer}>
              <Pressable style={styles.closeBtn} onPress={() => { setModalVisible(false); }}>
                <Text style={{ fontSize: ms(20), color: '#1F1F1F' }}>×</Text>
              </Pressable>

              <View style={{ alignItems: 'center', marginTop: ms(6) }}>
                <View style={{ width: ms(92), height: ms(92) }}>
                  <Image
                    source={selected?.imageUrl}
                    style={{ width: '100%', height: '100%', borderRadius: ms(46) }}
                    resizeMode="cover"
                  />
                </View>
                <Text style={styles.cardName}>{selected?.nickname}</Text>
              </View>

              <View style={styles.ModalBtnContainer}>
                {/* 친구 삭제 버튼 */}
                <Pressable style={styles.delFriendBtn} onPress={() => {}}>
                  <Text style={styles.delFriendBtnText}>친구 삭제</Text>
                </Pressable>

                <Pressable
                  style={styles.infoBtn}
                  onPress={() => {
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

        {/* 챗봇 상세 모달 */}
        {selectedMonsterId !== null && (
          <MonsterDetailModal
            userMonsterId={selectedMonsterId}
            userName={selected?.nickname as string}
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
        {/* ✅ 스크롤 영역은 flex:1 + minHeight:0로 안정화 */}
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

// 작은 컴포넌트들
const TabButton = ({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) => {
  return (
    <Pressable onPress={onPress} style={[styles.tabBtn, active && styles.tabBtnActive]}>
      <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  topContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: ms(20),
  },
  friendsText: {
    color: '#7F7F7F',
    fontFamily: 'Poppins',
    fontSize: ms(28),      // 30 → 28
    fontWeight: '900',
    marginTop: ms(4),      // lineHeight 대신 여백으로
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
    maxHeight: ms(450)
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
    width: '88%',       // ✅ 기기폭 대응
    maxWidth: 420,      // 태블릿 상한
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
});
