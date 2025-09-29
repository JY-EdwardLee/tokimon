// src/main/java/com/example/chatbotpet/backend/domain/user/dto/UsernameCheckResponse.java
package com.example.chatbotpet.backend.domain.user.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.*;

@Getter @Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Schema(description = "아이디(username) 중복 확인 응답 DTO")
public class UsernameCheckResponse {

    @Schema(description = "요청한 아이디", example = "dayea123")
    private String username;

    @Schema(description = "사용 가능 여부 (true=사용 가능, false=이미 존재)", example = "true")
    private boolean available;
}
