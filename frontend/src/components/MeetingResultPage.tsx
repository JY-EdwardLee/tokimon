import React from 'react';
import { View, Text, StyleSheet, Image, ImageBackground } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ExitButton } from './ExitButton';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { resolveMonsterImage } from '../utils/monsterImages';

const blueMonster = resolveMonsterImage({ type: 3, level: 3 });
const redMonster = resolveMonsterImage({ type: 1, level: 3 });

export const MeetingResultPage: React.FC = () => {
  const router = useRouter();
  const params = useLocalSearchParams<{ left?: string; right?: string; theme?: string }>();
  const left = Math.max(0, Math.min(100, Number(params.left || 0)));
  const right = Math.max(0, Math.min(100, Number(params.right || 0)));
  const themeLabel = typeof params.theme === 'string' ? params.theme : '카페';
  const themeImage = (() => {
    switch (themeLabel) {
      case '레스토랑':
        return require('../../assets/meeting_theme/restaurant.png');
      case '술집':
        return require('../../assets/meeting_theme/bar.png');
      case '공원':
        return require('../../assets/meeting_theme/park.png');
      case '카페':
      default:
        return require('../../assets/meeting_theme/cafe.png');
    }
  })();

  return (
    <View style={{ flex: 1 }}>
      <ImageBackground source={themeImage} style={{ flex: 1 }} resizeMode="cover">
        <SafeAreaView style={{ flex: 1 }}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>소개팅방 - 결과</Text>
          </View>

          <View style={styles.card}>
            <ExitButton onPress={() => router.replace('/(app)/community')} />

            <Text style={styles.title}>소개팅 결과</Text>

            <View style={styles.row}>
              <View style={styles.col}>
                <Image source={blueMonster} style={styles.mon} resizeMode="contain" />
                <Text style={styles.name}>마루</Text>
              </View>
              <View style={styles.center}>
                <View style={styles.heart} />
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${left}%` }]} />
                </View>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${right}%` }]} />
                </View>
                <View style={styles.percentRow}>
                  <Text style={styles.percent}>{left}%</Text>
                  <Text style={styles.percent}>{right}%</Text>
                </View>
              </View>
              <View style={styles.col}>
                <Image source={redMonster} style={styles.mon} resizeMode="contain" />
                <Text style={styles.name}>꿍이</Text>
              </View>
            </View>

            <View style={styles.noticeBox}>
              <Text style={styles.notice}>소개팅이 끝났어요. 대화가 불가능해요.</Text>
            </View>
          </View>
        </SafeAreaView>
      </ImageBackground>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 6,
  },
  headerTitle: {
    color: '#4B5563',
    fontWeight: '900',
  },
  card: {
    flex: 1,
    marginTop: 8,
    marginHorizontal: 14,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,221,170,0.65)'
  },
  title: {
    alignSelf: 'center',
    marginTop: 22,
    color: '#111827',
    fontWeight: '900',
    fontSize: 22,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    paddingHorizontal: 12,
  },
  col: {
    alignItems: 'center',
    flex: 1,
  },
  center: {
    flex: 1.2,
    alignItems: 'center',
    gap: 8,
  },
  mon: { width: 150, height: 150 },
  name: { marginTop: 6, fontWeight: '800', color: '#111827' },
  heart: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FAD2E1',
    marginBottom: 6,
  },
  barTrack: {
    width: 140,
    height: 10,
    borderRadius: 8,
    backgroundColor: '#E5E7EB',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: '#F87171',
  },
  percentRow: {
    width: 140,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  percent: { color: '#111827', fontWeight: '900' },
  noticeBox: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  notice: {
    color: '#6B7280',
    fontWeight: '800',
  },
});