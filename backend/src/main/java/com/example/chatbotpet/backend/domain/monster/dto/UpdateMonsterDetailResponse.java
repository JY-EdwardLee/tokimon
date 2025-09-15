package com.example.chatbotpet.backend.domain.monster.dto;

import java.time.LocalDateTime;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Schema(description = "몬스터 상세 정보 수정 응답 DTO")
public class UpdateMonsterDetailResponse {

    @Schema(description = "유저의 보유 몬스터 ID", example = "1")
    private Long userMonsterId;

    @Schema(description = "수정된 몬스터 이름", example = "금동이")
    private String monsterName;

    @Schema(description = "수정된 말투 스타일 ", example = "4")
    private Integer speechStyle;

    @Schema(description = "상세 정보가 수정된 시각", example = "2025-09-13T17:11:49.055482")
    private LocalDateTime updatedAt;
}
