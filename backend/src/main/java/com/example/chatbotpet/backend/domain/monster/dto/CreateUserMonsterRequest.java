// src/main/java/com/example/chatbotpet/backend/domain/monster/dto/CreateUserMonsterRequest.java
package com.example.chatbotpet.backend.domain.monster.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;

@Getter
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "몬스터 생성 요청 DTO")
public class CreateUserMonsterRequest {

    @NotBlank(message = "monsterName은 필수입니다")
    @Size(max = 8, message = "monsterName은 최대 8자")
    @Schema(description = "몬스터 이름", example = "백꿍")
    private String monsterName;

    @NotBlank(message = "callName은 필수입니다")
    @Size(max = 8, message = "callName은 최대 8자")
    @Schema(description = "몬스터가 사용자를 부르는 호칭", example = "웅니")
    private String callName;

    @NotNull(message = "speechStyle은 필수입니다")
    @Schema(description = "말투 스타일", example = "1")
    private Integer speechStyle;

    @NotBlank(message = "trait은 필수입니다")
    @Size(max = 500, message = "trait은 최대 500자")
    @Schema(description = "몬스터의 특성/성격", example = "밝고 귀여움")
    private String trait;
}
