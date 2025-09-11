package com.example.chatbotpet.backend.domain.community.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.*;

// 소개팅용 캐릭터 정보
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CharacterProfileRequest {

    @NotBlank(message = "취미는 필수입니다")
    private String hobby;

    @NotBlank(message = "가치관은 필수입니다")
    private String values;

    @NotBlank(message = "직업은 필수입니다")
    private String job;

    @NotNull(message = "나이는 필수입니다")
    private Integer age;

    @NotBlank(message = "성별은 필수입니다")
    private String gender; // "MALE", "FEMALE"


}
