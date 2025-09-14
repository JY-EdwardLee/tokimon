import React from 'react';
import { Modal, View, Text, StyleSheet, Pressable, TextInput, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';

export type Persona = {
  nickname: string;
  mbti: string;
  mood: string; // 오늘의 분위기 한 단어
  oneLiner: string; // 한 줄 소개
};

export type PersonaEditModalProps = {
  visible: boolean;
  initial?: Persona;
  onClose: () => void;
  onSave: (persona: Persona) => void;
  title?: string;
};

const DEFAULT_PERSONA: Persona = {
  nickname: '',
  mbti: '',
  mood: '',
  oneLiner: '',
};

export const PersonaEditModal: React.FC<PersonaEditModalProps> = ({
  visible,
  initial,
  onClose,
  onSave,
  title = '페르소나 설정',
}) => {
  const [form, setForm] = React.useState<Persona>(initial || DEFAULT_PERSONA);
  React.useEffect(() => {
    if (visible) setForm(initial || DEFAULT_PERSONA);
  }, [visible, initial]);

  const update = (patch: Partial<Persona>) => setForm((f) => ({ ...f, ...patch }));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.select({ ios: 'padding', android: undefined })} style={styles.backdrop}>
        <Pressable style={styles.backdrop} onPress={onClose}>
          <Pressable style={styles.sheet} onPress={() => { /* swallow */ }}>
            <Text style={styles.title}>{title}</Text>
            <ScrollView contentContainerStyle={{ paddingBottom: 8 }} showsVerticalScrollIndicator={false}>
              <View style={styles.field}>
                <Text style={styles.label}>닉네임</Text>
                <TextInput
                  value={form.nickname}
                  onChangeText={(t) => update({ nickname: t })}
                  placeholder="예: 마루"
                  style={styles.input}
                />
              </View>
              <View style={styles.row}>
                <View style={[styles.field, { flex: 1 }]}> 
                  <Text style={styles.label}>MBTI</Text>
                  <TextInput
                    value={form.mbti}
                    onChangeText={(t) => update({ mbti: t })}
                    placeholder="예: ENTP"
                    autoCapitalize="characters"
                    style={styles.input}
                  />
                </View>
                <View style={{ width: 10 }} />
                <View style={[styles.field, { flex: 1 }]}> 
                  <Text style={styles.label}>분위기</Text>
                  <TextInput
                    value={form.mood}
                    onChangeText={(t) => update({ mood: t })}
                    placeholder="예: 솔직담백"
                    style={styles.input}
                  />
                </View>
              </View>
              <View style={styles.field}>
                <Text style={styles.label}>한 줄 소개</Text>
                <TextInput
                  value={form.oneLiner}
                  onChangeText={(t) => update({ oneLiner: t })}
                  placeholder="예: 커피와 산책을 좋아해요."
                  style={[styles.input, { height: 80 }]} multiline
                />
              </View>
            </ScrollView>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable style={[styles.action, { flex: 1, backgroundColor: '#fff' }]} onPress={onClose}>
                <Text style={[styles.actionText, { color: '#1F1F1F' }]}>취소</Text>
              </Pressable>
              <Pressable
                style={[styles.action, { flex: 1, backgroundColor: '#111827' }]}
                onPress={() => onSave(form)}
              >
                <Text style={[styles.actionText, { color: '#fff' }]}>저장</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheet: {
    width: '92%',
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 16,
    maxHeight: '86%',
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    color: '#1F1F1F',
    marginBottom: 8,
  },
  row: { flexDirection: 'row' },
  field: { marginBottom: 10 },
  label: { color: '#4A5568', fontWeight: '700', marginBottom: 6, fontSize: 12 },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#111827',
  },
  action: {
    marginTop: 8,
    borderRadius: 12,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)'
  },
  actionText: {
    fontSize: 16,
    fontWeight: '800',
  },
});
