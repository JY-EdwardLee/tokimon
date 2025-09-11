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
        String imageUrl // presigned URL을 담을 필드
) {
    // presignedUrl을 함께 받아서 내려주도록 시그니처 수정
    public static MeResponse of(Users u, String presignedUrl) {
        return new MeResponse(
                u.getId(),
                u.getUsername(),
                u.getNickname(),
                u.getBirth(),
                u.getGender(),
                presignedUrl // DB Key 대신 presigned URL 내려줌
        );
    }
}
