// MeResponse.java
package com.example.chatbotpet.backend.domain.user.dto;

import com.example.chatbotpet.backend.domain.user.entity.Users;
import java.time.LocalDate;

public record MeResponse(
        Long userId,
        String username,
        String nickname,
        LocalDate birth,
        Integer gender,
        String imageUrl
) {
    public static MeResponse of(Users u) {
        return new MeResponse(
                u.getId(),
                u.getUsername(),
                u.getNickname(),
                u.getBirth(),
                u.getGender(),
                u.getImageUrl()   // ← DB에 저장된 "완전한 URL" 그대로 반환
        );
    }
}
