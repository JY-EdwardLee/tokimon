// MeResponse.java
package com.example.chatbotpet.backend.domain.user.dto;

import com.example.chatbotpet.backend.domain.user.entity.Users;
import io.swagger.v3.oas.annotations.media.Schema;

import java.time.LocalDate;

@Schema(description = "내 정보 응답 DTO")
public record MeResponse(

        @Schema(description = "사용자 고유 ID", example = "42")
        Long userId,

        @Schema(description = "로그인 아이디", example = "dayea")
        String username,

        @Schema(description = "닉네임", example = "다예")
        String nickname,

        @Schema(description = "생년월일", type = "string", format = "date", example = "2000-01-01")
        LocalDate birth,

        @Schema(description = "성별 (0=남, 1=여, 2=기타)", example = "1")
        Integer gender,

        @Schema(description = "프로필 이미지 Presigned URL",
                example = "https://a401bucket.s3.ap-northeast-2.amazonaws.com/tokimon/profile/abcd-1234.png?X-Amz-Signature=...")
        String imageUrl
) {
    public static MeResponse of(Users u, String presignedUrl) {
        return new MeResponse(
                u.getId(),
                u.getUsername(),
                u.getNickname(),
                u.getBirth(),
                u.getGender(),
                presignedUrl
        );
    }
}
