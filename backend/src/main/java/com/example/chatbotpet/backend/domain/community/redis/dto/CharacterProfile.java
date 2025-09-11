package com.example.chatbotpet.backend.domain.community.redis.dto;

import com.example.chatbotpet.backend.domain.community.dto.request.CharacterProfileRequest;
import lombok.*;
import java.io.Serializable;

/**
 * Redis에 저장되는 캐릭터 프로필 정보
 * Serializable 구현으로 직렬화 지원
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CharacterProfile {

    private static final long serialVersionUID = 1L;

    private String hobby;
    private String values;
    private String job;
    private Integer age;
    private String gender;
    /**
     * CharacterProfileRequest에서 CharacterProfile로 변환
     */
    public static CharacterProfile from(CharacterProfileRequest request) {
        return CharacterProfile.builder()
                .hobby(request.getHobby())
                .values(request.getValues())
                .job(request.getJob())
                .age(request.getAge())
                .gender(request.getGender())
                .build();
    }

}
