import React from 'react';
import { View, Text, StyleSheet, TextStyle } from 'react-native';

export type DebateWaitingInfoProps = {
  debateInfo: { topic?: string; positionA?: string; positionB?: string; hostPosition?: 'A'|'B'|string | undefined; mode?: 'user_guided'|'monster_free'|string | undefined };
  params: any;
  textStyle?: TextStyle;
};

export function DebateWaitingInfo({ debateInfo, params, textStyle }: DebateWaitingInfoProps) {
  const topic = debateInfo.topic || (params as any).topic || ((params as any).topicMode === 'random' ? '랜덤 주제' : '미정');
  const modeLabel = (debateInfo.mode || (params as any).mode) === 'user_guided' ? '사용자 응답 선택' : '몬스터 자유 토론';
  const posA = debateInfo.positionA || (params as any).positionA;
  const posB = debateInfo.positionB || (params as any).positionB;
  const hostPos = debateInfo.hostPosition || (params as any).hostPosition;
  return (
    <View>
      <Text style={[styles.infoText, textStyle]}>주제: {topic}</Text>
      <Text style={[styles.infoText, textStyle]}>방식: {modeLabel}</Text>
      {!!posA && <Text style={[styles.infoText, { color: '#6B7280' }, textStyle]}>A: {posA}</Text>}
      {!!posB && <Text style={[styles.infoText, { color: '#6B7280' }, textStyle]}>B: {posB}</Text>}
      {!!hostPos && <Text style={[styles.infoText, { color: '#6B7280' }, textStyle]}>호스트 포지션: {hostPos}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  infoText: { color: '#1F2937' },
});
