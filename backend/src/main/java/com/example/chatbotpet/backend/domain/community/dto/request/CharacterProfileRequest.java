package com.example.chatbotpet.backend.domain.community.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.*;
import io.swagger.v3.oas.annotations.media.Schema;

// 소개팅용 캐릭터 정보
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Schema(description = "소개팅 캐릭터 정보 요청 DTO")
public class CharacterProfileRequest {

    @Schema(description = "취미", example = "음악감상")
    @NotBlank(message = "취미는 필수입니다")
    private String hobby;

    @Schema(description = "가치관", example = "책임감")
    @NotBlank(message = "가치관은 필수입니다")
    private String values;

    @Schema(description = "직업", example = "개발자")
    @NotBlank(message = "직업은 필수입니다")
    private String job;

    @Schema(description = "나이", example = "25")
    @NotNull(message = "나이는 필수입니다")
    private Integer age;

    @Schema(description = "성별", example = "MALE")
    @NotBlank(message = "성별은 필수입니다")
    private String gender; // "MALE", "FEMALE"


}
