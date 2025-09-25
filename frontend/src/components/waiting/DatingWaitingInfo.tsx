import React from 'react';
import { View, Text, StyleSheet, TextStyle } from 'react-native';

export type DatingWaitingInfoProps = {
  params: any;
  mapMeetingThemeLabel: (code?: string | null) => string | undefined;
  textStyle?: TextStyle;
};

export function DatingWaitingInfo({ params, mapMeetingThemeLabel, textStyle }: DatingWaitingInfoProps) {
  const theme = mapMeetingThemeLabel((params as any).meetingTheme) || (params as any).meetingTheme || '카페';
  return (
    <View>
      <Text style={[styles.infoText, textStyle]}>테마: {theme}</Text>
      <View style={{ marginTop: 6, gap: 4 }}>
        {!!(params as any).pNickname && (
          <Text style={[styles.infoText, textStyle]}>닉네임: {(params as any).pNickname}</Text>
        )}
        {!!(params as any).pGender && (
          <Text style={[styles.infoText, textStyle]}>성별: {(params as any).pGender}</Text>
        )}
        {!!(params as any).pAge && (
          <Text style={[styles.infoText, textStyle]}>나이: {(params as any).pAge}</Text>
        )}
        {!!(params as any).pJob && (
          <Text style={[styles.infoText, textStyle]}>직업: {(params as any).pJob}</Text>
        )}
        {!!(params as any).pHobby && (
          <Text style={[styles.infoText, textStyle]}>취미: {(params as any).pHobby}</Text>
        )}
        {!!(params as any).pValues && (
          <Text style={[styles.infoText, textStyle]}>가치관: {(params as any).pValues}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  infoText: { color: '#1F2937' },
});
