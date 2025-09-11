package com.example.chatbotpet.backend.domain.community.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

// 토론방 추가 정보
@Data
public class DebateRoomDetailsRequest {

    @NotBlank(message = "토론 방식은 필수입니다")
    private String debateMode; // "MONSTER_FREE", "USER_CHOICE"

    @NotBlank(message = "주제 선택 방식은 필수입니다")
    private String topicSelectionType; // "DIRECT", "RANDOM"

    private Long debateTopicIdx; // 직접 선택 시 필수

    @NotBlank(message = "호스트 입장은 필수입니다")
    private String hostPosition; // "A", "B"
}
