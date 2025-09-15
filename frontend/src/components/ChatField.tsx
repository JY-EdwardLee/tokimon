import React from 'react';
import { View, TextInput, Pressable, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export type ChatFieldProps = {
  onSend?: (text: string) => void;
  placeholder?: string;
  style?: ViewStyle;
};

export const ChatField: React.FC<ChatFieldProps> = ({ onSend, placeholder = '메시지를 입력하세요', style }) => {
  const [value, setValue] = React.useState('');

  const handleSend = () => {
    const text = value.trim();
    if (!text) return;
    onSend?.(text);
    setValue('');
  };

  return (
    <View style={[styles.wrap, style]}> 
      <TextInput
        value={value}
        onChangeText={setValue}
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        style={styles.input}
        returnKeyType="send"
        onSubmitEditing={handleSend}
      />
      <Pressable onPress={handleSend} style={styles.sendBtn} accessibilityLabel="메시지 보내기">
        <Ionicons name="arrow-undo" size={20} color="#111827" />
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
    paddingLeft: 16,
    height: 48,
  },
  input: {
    flex: 1,
    color: '#111827',
    fontSize: 15,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 2,
  },
});