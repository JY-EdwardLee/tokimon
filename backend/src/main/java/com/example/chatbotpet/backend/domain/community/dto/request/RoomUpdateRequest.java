package com.example.chatbotpet.backend.domain.community.dto.request;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import io.swagger.v3.oas.annotations.media.Schema;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RoomUpdateRequest {

    // 요청자 구분
    private String requestType; // "HOST" or "PARTICIPANT"

    // === 공통 수정 가능 항목 ===
    private Long participantMonstersIdx; // 출전 몬스터 (모든 타입, 모든 역할)

    // === 방장만 수정 가능 항목 ===
    private String roomTitle;           // 채팅방 제목
    private String roomDetail;          // 채팅방 설명
    private Boolean isPrivate;          // 비밀방 여부
    private String password;            // 비밀번호

    // === 토론방 방장 전용 ===
    private String debateMode;          // 토론 방식
    private String topicSelectionType;  // 주제 선택 방식
    private Long debateTopicIdx;        // 토론 주제
    private String hostPosition;        // 방장 입장 (A/B)

    // === 소개팅방 방장 전용 ===
    private Long meetingThemeIdx;       // 소개팅 테마

    // === 소개팅방 전용 (방장/참가자 모두) ===
    private CharacterProfileRequest characterProfile; // 몬스터 페르소나
}
