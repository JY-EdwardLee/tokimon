import React, { useState, useEffect } from 'react';

import {
    View,
    Text,
    StyleSheet,
    Image,
    Pressable,
    Modal,
    ActivityIndicator,
} from 'react-native';
import AntDesign from '@expo/vector-icons/AntDesign';
import { resolveMonsterImage } from '../utils/monsterImages';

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

const TYPE_KEY: Record<number, 'red' | 'yellow' | 'blue' | 'gray' | 'green'> = {
  1: 'red',
  2: 'yellow',
  3: 'blue',
  4: 'gray',
  5: 'green',
};

// 로컬 몬스터 이미지 매핑 (FriendsScreen과 동일 로직)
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

const getMonsterImage = (type?: number | null, level?: number | null) => {
  const color = type ? TYPE_KEY[type] : undefined;
  if (!color || !level) return require('../../assets/monster/egg.png');
  return (MONSTER_IMAGES as any)[color]?.[level] ?? require('../../assets/monster/ghost_monster.png');
};

const srcFrom = (url?: string | null) =>
  url && url.trim().length > 0 ? { uri: url } : require('../../assets/avatar_default.jpg');

export const MonsterDetailModal = ({
    friend,
    visible,
    onClose,
}: {
    friend: Friend;
    visible: boolean;
    onClose: () => void;

}) => {
    //const [master, setMaster] = useState('');
    const monsterImg = getMonsterImage(friend.repMonsterType, friend.repMonsterLevel);

    return (
    <Modal animationType="slide" transparent visible={visible} onRequestClose={onClose}>
      <View style={styles.centerView}>
        <View style={styles.modalContainer}>
          <Pressable style={styles.closeBtn} onPress={onClose}>
            <Text style={{ fontSize: 20, color: '#1F1F1F' }}>×</Text>
          </Pressable>

          <View style={{ alignItems: 'center', marginTop: 6 }}>
            {/* 프로필 + 몬스터 오버레이 */}
            <View style={styles.profileWrap}>
              <Image
                source={srcFrom(friend.imageUrl)}
                style={{ width: '120%', height: '120%', borderRadius: 50 }}
                resizeMode="cover"
              />
              {friend.repMonsterIdx && (
                <View style={styles.profileMonsterBadge}>
                  <Image source={monsterImg} style={styles.profileMonsterImg} resizeMode="contain" />
                </View>
              )}
            </View>

            {/* 타이틀 */}
            <View style={styles.titleRow}>
              <Text style={styles.cardName}>{friend.nickname}</Text>
              {!!friend.repMonsterName && (
                <>
                  <Text style={styles.middleText}> 님의 </Text>
                  <Text style={styles.cardName}>{friend.repMonsterName}</Text>
                </>
              )}
            </View>

            {/* 간단 정보 */}
            <View style={styles.infoLayout}>
              <View style={styles.infoBox}>
                <Text style={{ fontWeight: '500', color: '#1F1F1F' }}>Lv.</Text>
                <Text style={styles.infoBig}>{friend.repMonsterLevel ?? '-'}</Text>
              </View>
              <View style={styles.infoBox}>
                <View style={styles.recLayout }>
                    <AntDesign name="exclamationcircle" size={20} color="#1F1F1F" style={{marginRight: 5}}/>
                    <Text style={{ fontWeight: '500', color: '#1F1F1F' }}>토론전적</Text>
                </View>
                <Text style={{fontWeight: '500', fontSize:20, margin: 5, color: '#1F1F1F'}}>
                    {friend.repMonsterWins}승 {friend.repMonsterDefeats}패
                </Text>

              </View>
            </View>

            
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  centerView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  modalContainer: {
    width: 300,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
  },
  closeBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  profileWrap: {
    width: 100,
    height: 100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileMonsterBadge: {
    position: 'absolute',
    right: -4,
    bottom: -2,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileMonsterImg: { width: 70, height: 70 },
  titleRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  cardName: { fontSize: 20, fontWeight: 'bold', color: '#1F1F1F' },
  middleText: { fontSize: 16, marginHorizontal: 4, color: '#4A5568' },
  infoLayout: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginTop: 12,
  },
  infoBox: {
    margin: 6,
    backgroundColor: 'white',
    borderRadius: 14,
    width: 120,
    height: 70,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 4,
    elevation: 2,
  },
  infoBig: { fontWeight: 'bold', fontSize: 20, marginTop: 4, color: '#1F1F1F' },
  recLayout:{
    display:'flex',
    flexDirection:'row',
  },
});