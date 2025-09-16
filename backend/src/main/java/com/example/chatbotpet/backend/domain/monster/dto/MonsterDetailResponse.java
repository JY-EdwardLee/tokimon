package com.example.chatbotpet.backend.domain.monster.dto;

import java.time.LocalDateTime;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.*;

@Getter
@Setter
@Builder
@AllArgsConstructor
@NoArgsConstructor
@Schema(description = "몬스터 상세 조회 응답 DTO")
public class MonsterDetailResponse {

    @Schema(description = "몬스터 이름", example = "마루")
    private String monsterName;

    @Schema(description = "몬스터 레벨", example = "3")
    private int level;

    @Schema(description = "말투 스타일 ", example = "1")
    private int speechStyle;

    @Schema(description = "애정도", example = "210")
    private int affection;

    @Schema(description = "몬스터 타입", example = "1")
    private int type;

    @Schema(description = "승리 횟수", example = "2")
    private int wins;

    @Schema(description = "패배 횟수", example = "3")
    private int defeats;

    @Schema(description = "생성 일시", example = "2025-09-09T12:50:00")
    private LocalDateTime createdAt;
}
