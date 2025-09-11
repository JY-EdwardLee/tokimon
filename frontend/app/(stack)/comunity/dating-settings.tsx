import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Platform, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../../src/theme/colors';
import { TextField } from '../../../src/components/TextField';
import { useRouter } from 'expo-router';

const THEMES: Array<'카페' | '레스토랑' | '술집' | '공원'> = ['카페', '레스토랑', '술집', '공원'];

export default function DatingSettingsScreen() {
  const router = useRouter();

  const [theme, setTheme] = React.useState<typeof THEMES[number]>('카페');
  // 퍼르소나
  const [hobby, setHobby] = React.useState('');
  const [values, setValues] = React.useState('');
  const [job, setJob] = React.useState('');
  const [age, setAge] = React.useState('');
  const [gender, setGender] = React.useState('');

  const onDone = () => {
    // TODO: 실제 생성/저장 로직 연동
    Alert.alert('소개팅 설정이 완료되었습니다.');
    router.back();
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20 }}>
        <View style={styles.card}>
          {/* 헤더 */}
          <View style={styles.headerRow}>
            <Text style={styles.headerTitle}>소개팅 설정</Text>
            <Pressable style={styles.headerClose} hitSlop={8} onPress={() => router.back()}>
              <Ionicons name="close" size={20} color="#1F1F1F" />
            </Pressable>
          </View>

          {/* 테마 선택 */}
          <Text style={styles.sectionTitle}>소개팅 테마 선택</Text>
          <View style={styles.themeGrid}>
            {THEMES.map((t) => (
              <Pressable
                key={t}
                style={[styles.themeTile, theme === t && styles.themeTileSelected]}
                onPress={() => setTheme(t)}
              >
                <Text style={[styles.themeTileText, theme === t && styles.themeTileTextSelected]}>{t}</Text>
              </Pressable>
            ))}
          </View>

          {/* 퍼르소나 설정 (구분감 있는 박스) */}
          <Text style={styles.sectionTitle}>몬스터 페르소나 설정</Text>
          <View style={styles.personaBox}>
            <Text style={styles.fieldLabel}>취미</Text>
            <TextField
              placeholder="몬스터의 취미를 작성해주세요."
              value={hobby}
              onChangeText={setHobby as any}
              placeholderTextColor="#6E7CA0"
              inputColor="#000"
              containerStyle={styles.inputContainer}
            />
            <Text style={styles.fieldLabel}>가치관</Text>
            <TextField
              placeholder="몬스터가 가진 가치관을 입력해주세요."
              value={values}
              onChangeText={setValues as any}
              placeholderTextColor="#6E7CA0"
              inputColor="#000"
              containerStyle={styles.inputContainer}
            />
            <View style={styles.inlineRow}>
              <View style={styles.inlineInput}>
                <Text style={styles.fieldLabelSmall}>직업</Text>
                <TextField
                  placeholder="직업"
                  value={job}
                  onChangeText={setJob as any}
                  placeholderTextColor="#6E7CA0"
                  inputColor="#000"
                  containerStyle={styles.inputContainer}
                />
              </View>
              <View style={styles.inlineInput}>
                <Text style={styles.fieldLabelSmall}>나이</Text>
                <TextField
                  placeholder="나이"
                  value={age}
                  onChangeText={setAge as any}
                  keyboardType="number-pad"
                  placeholderTextColor="#6E7CA0"
                  inputColor="#000"
                  containerStyle={styles.inputContainer}
                />
              </View>
              <View style={styles.inlineInput}>
                <Text style={styles.fieldLabelSmall}>성별</Text>
                <TextField
                  placeholder="성별"
                  value={gender}
                  onChangeText={setGender as any}
                  placeholderTextColor="#6E7CA0"
                  inputColor="#000"
                  containerStyle={styles.inputContainer}
                />
              </View>
            </View>
          </View>

          {/* 완료 버튼 */}
          <Pressable style={styles.confirmBtn} onPress={onDone}>
            <Text style={styles.confirmText}>완료</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    position: 'relative',
  },
  headerTitle: {
    color: '#1F1F1F',
    fontWeight: '900',
    fontSize: 18,
    textAlign: 'center',
  },
  headerClose: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  sectionTitle: {
    color: '#1F1F1F',
    fontWeight: '900',
    fontSize: 14,
    marginBottom: 8,
    marginTop: 6,
    textAlign: 'center',
  },
  personaBox: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#FAFBFF',
  },
  fieldLabel: {
    color: '#1F1F1F',
    fontWeight: '800',
    marginTop: 6,
    marginBottom: 6,
  },
  fieldLabelSmall: {
    color: '#4A5568',
    fontWeight: '700',
    marginBottom: 6,
  },
  themeGrid: {
    marginTop: 4,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  themeTile: {
    width: '48%',
    height: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeTileSelected: {
    backgroundColor: '#FFEDE6',
    borderColor: '#FFD6C7',
  },
  themeTileText: {
    color: '#1F1F1F',
    fontWeight: '800',
  },
  themeTileTextSelected: {
    color: '#1F1F1F',
  },
  monsterSection: {
    marginTop: 10,
    marginBottom: 8,
  },
  monsterTitle: {
    color: '#1F1F1F',
    fontWeight: '900',
    fontSize: 14,
    marginBottom: 6,
    textAlign: 'center',
  },
  monsterPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  arrowBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    backgroundColor: '#F4F6FF',
    borderWidth: 1,
    borderColor: '#D9E2FF',
  },
  monsterImg: {
    width: 120,
    height: 120,
  },
  monsterName: {
    color: '#1F1F1F',
    fontWeight: '900',
    marginTop: 6,
    textAlign: 'center',
  },
  inputContainer: {
    marginTop: 8,
    backgroundColor: '#fff',
    borderColor: colors.border,
    borderWidth: 1,
  },
  inlineRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  inlineInput: {
    flex: 1,
  },
  confirmBtn: {
    marginTop: 18,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#F2F3F7',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  confirmText: {
    color: '#1F1F1F',
    fontSize: 16,
    fontWeight: '800',
  },
});
