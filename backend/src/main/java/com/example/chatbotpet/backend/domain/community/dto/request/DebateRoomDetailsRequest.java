package com.example.chatbotpet.backend.domain.community.dto.request;
import io.swagger.v3.oas.annotations.media.Schema;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

// 토론방 추가 정보
@Data
@Schema(description = "토론방 추가 정보 DTO")
public class DebateRoomDetailsRequest {

    @Schema(description = "토론 방식", example = "MONSTER_FREE", required = true)
    @NotBlank(message = "토론 방식은 필수입니다")
    private String debateMode; // "MONSTER_FREE", "USER_CHOICE"

    @Schema(description = "주제 선택 방식", example = "DIRECT", required = true)
    @NotBlank(message = "주제 선택 방식은 필수입니다")
    private String topicSelectionType; // "DIRECT", "RANDOM"

    @Schema(description = "토론 주제 인덱스 (직접 선택 시 필수)", example = "10")
    private Long debateTopicIdx; // 직접 선택 시 필수

    @Schema(description = "호스트 입장 위치", example = "A", required = true)
    @NotBlank(message = "호스트 입장은 필수입니다")
    private String hostPosition; // "A", "B"
}
