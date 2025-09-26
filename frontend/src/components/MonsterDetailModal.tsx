import React, { useState, useEffect } from 'react';

import {
    View,
    Text,
    StyleSheet,
    Image,
    Pressable,
    Modal,
    ActivityIndicator,
    Animated,
} from 'react-native';
import AntDesign from '@expo/vector-icons/AntDesign';
import { LinearGradient } from 'expo-linear-gradient';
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
  // Gradient palette by monster type (fallback to neutral)
  const defaultGradient: [string, string] = ["#FDFBFB", "#EBEDEE"];
  let gradColors: [string, string] = defaultGradient;
  switch (friend.repMonsterType) {
    case 1:
      gradColors = ["#FFE2E5", "#FFC2C7"] as [string, string]; // red
      break;
    case 2:
      gradColors = ["#FFF7D6", "#FFEDB3"] as [string, string]; // yellow
      break;
    case 3:
      gradColors = ["#E0F2FF", "#C7D2FE"] as [string, string]; // blue
      break;
    case 4:
      gradColors = ["#F1F5F9", "#E2E8F0"] as [string, string]; // gray
      break;
    case 5:
      gradColors = ["#E6FFFA", "#CCFBF1"] as [string, string]; // green
      break;
    default:
      gradColors = defaultGradient;
  }

  // Shimmer (light reflection) animation for the modal card
  const shimmerX = React.useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const run = () => {
      shimmerX.setValue(0);
      Animated.timing(shimmerX, {
        toValue: 1,
        duration: 2200,
        useNativeDriver: true,
        easing: undefined,
      }).start(({ finished }) => {
        if (finished) run();
      });
    };
    run();
    return () => shimmerX.stopAnimation();
  }, [shimmerX]);

  const shimmerTranslate = shimmerX.interpolate({
    inputRange: [0, 1],
    outputRange: [-220, 320],
  });

    return (
    <Modal animationType="slide" transparent visible={visible} onRequestClose={onClose}>
      <View style={styles.centerView}>
        <View style={styles.modalContainer}>
          {/* Shimmer overlay */}
          <Animated.View
            pointerEvents="none"
            style={[styles.shimmer, { transform: [{ translateX: shimmerTranslate }] }]}
          >
            <LinearGradient
              colors={[
                'rgba(255,255,255,0)',
                'rgba(255,255,255,0.35)',
                'rgba(255,255,255,0)'
              ]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          <Pressable style={styles.closeBtn} onPress={onClose}>
            <Text style={{ fontSize: 22, color: '#1F1F1F', fontFamily: 'Poppins' }}>×</Text>
          </Pressable>

          <View style={{ alignItems: 'center', marginTop: 10 }}>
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
            <View style={styles.divider} />

            {/* 간단 정보 */}
            <View style={styles.infoLayout}>
              <LinearGradient
                style={styles.infoBox}
                colors={gradColors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <Text style={styles.infoLabel}>Lv.</Text>
                <Text style={styles.infoBig}>{friend.repMonsterLevel ?? '-'}</Text>
              </LinearGradient>
              <LinearGradient
                style={styles.infoBox}
                colors={gradColors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <View style={styles.recLayout}>
                    <AntDesign name="exclamationcircle" size={18} color="#1F1F1F" style={{marginRight: 6}}/>
                    <Text style={styles.infoLabel}>토론 전적</Text>
                </View>
                <Text style={styles.recordsText}>
                  {friend.repMonsterWins}승 {friend.repMonsterDefeats}패
                </Text>

              </LinearGradient>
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
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  modalContainer: {
    width: 320,
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 18,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 4,
    overflow: 'hidden',
  },
  shimmer: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 120,
    height: '100%',
    transform: [{ rotateZ: '18deg' }],
    zIndex: 2,
    opacity: 0.6,
  },
  closeBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileWrap: {
    width: 104,
    height: 104,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileMonsterBadge: {
    position: 'absolute',
    right: -6,
    bottom: -4,
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileMonsterImg: { width: 70, height: 70 },
  titleRow: { flexDirection: 'row', alignItems: 'center', marginTop: 20 },
  cardName: { fontSize: 20, fontWeight: 'bold', color: '#1F1F1F', fontFamily: 'Poppins' },
  middleText: { fontSize: 15, marginHorizontal: 4, color: '#4A5568', fontFamily: 'Poppins' },
  divider: {
    width: '100%',
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#E6E8EB',
    marginTop: 0,
  },
  infoLayout: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginTop: 14,
  },
  infoBox: {
    margin: 8,
    backgroundColor: 'white',
    borderRadius: 14,
    width: 130,
    height: 74,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 4,
    elevation: 2,
  },
  infoLabel: { fontWeight: '500', color: '#1F1F1F', fontFamily: 'Poppins' },
  infoBig: { fontWeight: 'bold', fontSize: 20, marginTop: 4, color: '#1F1F1F', fontFamily: 'Poppins' },
  recLayout:{
    display:'flex',
    flexDirection:'row',
  },
  recordsText: { fontWeight: '700', fontSize: 18, margin: 5, color: '#1F1F1F', fontFamily: 'Poppins' }})