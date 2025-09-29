import React from 'react';
import { View, TextInput, Pressable, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export type ChatFieldProps = {
  onSend?: (text: string) => void;
  placeholder?: string;
  style?: ViewStyle;
  disabled?: boolean;
};

export const ChatField: React.FC<ChatFieldProps> = ({ onSend, placeholder = '메시지를 입력하세요', style, disabled = false }) => {
  const [value, setValue] = React.useState('');

  const handleSend = () => {
    if (disabled) return;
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
        editable={!disabled}
      />
      <Pressable onPress={handleSend} style={[styles.sendBtn, disabled && { opacity: 0.4 }]} accessibilityLabel="메시지 보내기" disabled={disabled}>
        <Ionicons name="arrow-undo" size={20} color={disabled ? '#9CA3AF' : '#111827'} />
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
    fontSize: 13,
    fontFamily: 'Poppins_400Regular',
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