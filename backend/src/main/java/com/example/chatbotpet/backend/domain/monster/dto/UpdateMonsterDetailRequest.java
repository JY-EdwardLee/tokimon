package com.example.chatbotpet.backend.domain.monster.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import jakarta.validation.constraints.*;

import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Schema(description = "몬스터 상세정보 수정 요청 DTO")
public class UpdateMonsterDetailRequest {

    @Schema(description = "몬스터 이름", example = "금동이", maxLength = 8)
    @NotBlank(message = "monsterName은 필수입니다")
    @Size(max = 8, message = "monsterName은 최대 8자")
    private String monsterName;

    @Schema(description = "말투 스타일", example = "1")
    @NotNull(message = "speechStyle은 필수입니다")
    private Integer speechStyle;

}
