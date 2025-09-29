import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { View, Text, StyleSheet, TextInput, Pressable, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

export default function PersonaEditScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<Record<string, string>>();

  const [nickname, setNickname] = React.useState<string>(params.pNickname || '마루');
  const [hobby, setHobby] = React.useState<string>(params.pHobby || '');
  const [values, setValues] = React.useState<string>(params.pValues || '');
  const [job, setJob] = React.useState<string>(params.pJob || '');
  const [age, setAge] = React.useState<string>(params.pAge || '');
  const [gender, setGender] = React.useState<'남' | '여'>((params.pGender as '남' | '여') || '남');

  const toggleGender = () => setGender((g) => (g === '남' ? '여' : '남'));

  const onSave = () => {
    const nextParams = {
      ...params,
      pNickname: nickname,
      pHobby: hobby,
      pValues: values,
      pJob: job,
      pAge: age,
      pGender: gender,
    } as Record<string, string>;
    const dest = (params.category === '소개팅') ? '/(stack)/community/waiting-dating' : '/(stack)/community/waiting-debate';
    router.replace({ pathname: dest as any, params: nextParams });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <KeyboardAvoidingView behavior={Platform.select({ ios: 'padding', android: undefined })} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
          <Text style={styles.title}>페르소나 설정</Text>


          <View style={styles.field}> 
            <Text style={styles.label}>취미</Text>
            <TextInput
              placeholder="취미를 입력하세요"
              value={hobby}
              onChangeText={setHobby}
              style={[styles.input, { minHeight: 70, textAlignVertical: 'top' }]}
              multiline
            />
          </View>

          <View style={styles.field}> 
            <Text style={styles.label}>가치관</Text>
            <TextInput
              placeholder="가치관을 입력하세요"
              value={values}
              onChangeText={setValues}
              style={[styles.input, { minHeight: 100, textAlignVertical: 'top' }]}
              multiline
            />
          </View>

          <View style={styles.row}> 
            <View style={{ flex: 1 }}> 
              <Text style={styles.label}>직업</Text>
              <TextInput placeholder="예: 개발자" value={job} onChangeText={setJob} style={styles.input} />
            </View>
            <View style={{ width: 10 }} />
            <View style={{ flex: 1 }}> 
              <Text style={styles.label}>나이</Text>
              <TextInput placeholder="예: 25" value={age} onChangeText={setAge} style={styles.input} keyboardType="number-pad" />
            </View>
            <View style={{ width: 10 }} />
            <View style={{ flex: 1 }}> 
              <Text style={styles.label}>성별</Text>
              <Pressable style={styles.toggle} onPress={toggleGender} accessibilityRole="button" accessibilityLabel="성별 토글">
                <Text style={styles.toggleText}>{gender === '남' ? '남자' : '여자'}</Text>
              </Pressable>
            </View>
          </View>

          <Pressable style={styles.primaryBtn} onPress={onSave}>
            <Text style={styles.primaryText}>저장</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingTop: 100 },
  title: { color: '#111827', fontWeight: '900', fontSize: 20, alignSelf: 'center', marginBottom: 8 },
  field: { marginTop: 12 },
  label: { color: '#4A5568', fontWeight: '700', marginBottom: 6, fontSize: 12 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: 'rgba(0,0,0,0.12)', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: '#111827', minHeight: 48, fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'stretch', marginTop: 4 },
  toggle: { height: 48, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(0,0,0,0.12)', backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  toggleText: { color: '#111827', fontWeight: '800', fontSize: 14 },
  primaryBtn: { marginTop: 20, height: 48, borderRadius: 12, backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: '#fff', fontWeight: '900' },
});
