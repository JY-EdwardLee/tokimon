package com.example.chatbotpet.backend.domain.community.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Data;

@Data
@Schema(description = "참가자용 참가 정보 수정 DTO")
public class ParticipantUpdateRequest {

    @Schema(description = "출전 몬스터 인덱스", example = "5")
    private Long monsterId;

    @Schema(description = "소개팅 몬스터 페르소나 (소개팅방만 적용)", nullable = true)
    private CharacterProfileRequest characterProfile;
}
