import React, { useMemo, useState } from 'react';
import { View, StyleSheet, Text, Pressable, FlatList, Image, TextInput, Modal } from 'react-native';
import { MainScreenContainer } from '../components/MainScreenContainer';
import { MonsterDetailModal } from '../components/MonsterDetailModal';
import { Alarm } from '../components/Alarm';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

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
            { friendId: '1', nickname: '망이', imageUrl: require('../../assets/sample/cat.png'), representativeMonster: { monsterIdx: 1, type: 2,level: 4, } },
            { friendId: '2', nickname: 'Ben', imageUrl: require('../../assets/sample/dog.jpg'), representativeMonster: { monsterIdx: 1, type: 2,level: 4, }  },
            { friendId: '3', nickname: 'David', imageUrl: require('../../assets/sample/cat.png'), representativeMonster: { monsterIdx: 1, type: 2,level: 4, }  },
            { friendId: '4', nickname: 'James', imageUrl: require('../../assets/sample/cat.png'), representativeMonster: { monsterIdx: 1, type: 2,level: 4, }  },
            { friendId: '5', nickname: 'Jojo', imageUrl: require('../../assets/sample/dog.jpg'), representativeMonster: { monsterIdx: 1, type: 2,level: 4, }  },
            { friendId: '6', nickname: 'Zoey', imageUrl: require('../../assets/sample/dog.jpg'), representativeMonster: { monsterIdx: 1, type: 2,level: 4, }  },
            { friendId: '7', nickname: 'hehe', imageUrl: require('../../assets/sample/cat.png'), representativeMonster: { monsterIdx: 1, type: 2,level: 4, }  },
            { friendId: '8', nickname: 'hoho', imageUrl: require('../../assets/sample/cat.png'), representativeMonster: { monsterIdx: 1, type: 2,level: 4, }  },
            { friendId: '9', nickname: 'papa', imageUrl: require('../../assets/sample/cat.png'), representativeMonster: { monsterIdx: 1, type: 2,level: 4, }  },
            { friendId: '10', nickname: 'mama', imageUrl: require('../../assets/sample/cat.png'), representativeMonster: { monsterIdx: 1, type: 2,level: 4, }  },
        ],
        []
    );

    const incoming: IncomingReq[] = useMemo(
        () => [
            { friendId: '2', reqId: 'rq_2', nickname: 'Ben', imageUrl: require('../../assets/sample/cat.png') },
        ],
        []
    );

    const outgoing: OutgoingReq[] = useMemo(
        () => [
            { friendId: '3', reqId: 'rq_3', nickname: 'David', imageUrl: require('../../assets/sample/cat.png') },
        ],
        []
    );
    // ---------------------------------------

    const [tab, setTab] = useState<TabKey>(TabKey.FRIENDS);
    const [query, setQuery] = useState('');

    const filteredFriends = friends.filter(f =>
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
            <Pressable style={styles.row} onPress={()=>openFriendModal(item as Friend)}>
                <Image source={(item as Friend).imageUrl} style={styles.avatar} />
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
            <SafeAreaView>
                {/* 상세 정보 모달 */}
                <Modal
                    animationType='slide'
                    transparent={true}
                    visible = {modalVisible}      
                    onRequestClose={()=>{
                            setModalVisible(false);
                        }
                    }
                >   
                    <View style={styles.centerView}>
                        <View style={styles.modalContainer}>
                            <Pressable style={styles.closeBtn} onPress={()=>{setModalVisible(false)}}>
                                <Text style={{ fontSize: 20, color: '#1F1F1F' }}>×</Text>
                            </Pressable>

                            <View style={{ alignItems: 'center', marginTop: 6 }}>
                                <View style={{ width: 92, height: 92 }}>
                                    <Image
                                        source={selected?.imageUrl}
                                        style={{ width: 92, height: 92, borderRadius: 50 }}
                                    />
                                    
                                </View>
                                <Text style={styles.cardName}>{selected?.nickname}</Text>
                            </View>

                            <View style={styles.ModalBtnContainer}>
                                {/* 친구 삭제 버튼 */}
                                <Pressable
                                    style={styles.delFriendBtn}
                                    onPress={() => {}}
                                >
                                    <Text style={styles.delFriendBtnText}>친구 삭제</Text>
                                </Pressable>

                                <Pressable
                                    style={styles.infoBtn}
                                    onPress={() => {
                                        setSelectedMonsterId(Number(selected?.representativeMonster?.monsterIdx ?? null)); // 몬스터 ID 연결 (실제 API에서는 repMonsterId 넣기)
                                        setBotInfoVisible(true); // 챗봇 모달 열기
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
                            style={{ flex: 1 }}
                        />
                    </View>

                    <Pressable onPress={addFriend} style={styles.addFriendBtn}>
                        
                        <MaterialCommunityIcons name='account-multiple-plus-outline' size={25}/>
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
                        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
                        contentContainerStyle={{ paddingVertical: 8 }}
                        showsVerticalScrollIndicator={true}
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
        paddingHorizontal: 20,
    },
    friendsText: {
        color: '#7F7F7F',
        fontFamily: 'Poppins',
        fontSize: 30,
        fontWeight: '900',
        lineHeight: 80,
    },

    // 검색 구역
    searchSection: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20,
        gap: 12,
    },
    searchBox: {
        flex: 1,
        backgroundColor: '#FFFFFF',
        borderRadius: 50,
        height: 44,

        // shadow (iOS/Android 공통)
        shadowColor: '#000',
        shadowOpacity: 0.15,
        shadowOffset: { width: 0, height: 2 },
        shadowRadius: 4,
        elevation: 3,

        paddingHorizontal: 16,
        justifyContent: 'center',
    },
    addFriendBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',

        shadowColor: '#000',
        shadowOpacity: 0.15,
        shadowOffset: { width: 0, height: 2 },
        shadowRadius: 4,
        elevation: 3,
    },
    addFriendText: {
        fontSize: 24,
        fontWeight: '600',
        color: '#7F7F7F',
    },

    // 탭
    tabs: {
        flexDirection: 'row',
        paddingHorizontal: 20,
        gap: 10,
        marginTop: 12,
    },
    tabBtn: {
        paddingHorizontal: 14,
        height: 36,
        borderRadius: 18,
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
        fontSize: 13,
        fontWeight: '600',
    },
    tabTextActive: {
        color: '#3D3D3D',
    },

    // 리스트
    listContainer: {
        marginTop: 14,
        marginHorizontal: 20,
        backgroundColor: '#FFFFFF',
        borderRadius: 18,
        padding: 12,
        maxHeight: 520, // 스크롤 영역 비슷하게
    },

    row: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFF',
        borderRadius: 14,
        paddingHorizontal: 10,
        paddingVertical: 8,
    },
    avatar: { width: 44, height: 44, borderRadius: 50, marginRight: 12, },
    name: { flex: 1, fontSize: 16, color: '#2A2A2A', fontWeight: '600' },

    actions: { flexDirection: 'row', gap: 8 },

    badge: {
        borderRadius: 12,
        height: 26,
        paddingHorizontal: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    badgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
    badgeGreen: { backgroundColor: '#3CB371' },
    badgeRed: { backgroundColor: '#C0392B' },

    centerView:{
        flex:1,
        justifyContent:'center',
        alignItems:'center',
    },
    modalContainer:{
        margin: 20,
        backgroundColor: 'white',
        borderRadius: 20,
        padding: 20,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: {
            width: 0,
            height: 0,
        },
        shadowOpacity: 0.12,
        shadowRadius: 4,
        elevation: 2,

    },
    closeBtn: {
        position: 'absolute',
        right: 14,
        top: 12,
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
  },
  cardName: {
    marginTop: 10,
    fontSize: 18,
    fontWeight: '800',
    color: '#1F1F1F',
  },

  ModalBtnContainer:{
    display:'flex',
    flexDirection:'row',
    justifyContent:'space-between'
  },
  infoBtn: {
    margin:10,
    paddingHorizontal: 16,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 120,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E4E4EA',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 2,
  },
  delFriendBtn: {
    margin:10,
    paddingHorizontal: 16,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#625B71',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 120,
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 2,
  },
  infoBtnText: { color: '#3C3C45', fontSize: 14, fontWeight: '700' },
  delFriendBtnText: {
    color: '#FFFFFF', fontSize: 14, fontWeight: '700'
  },
});
