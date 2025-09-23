package com.example.chatbotpet.backend.domain.community.redis.dto;

import com.example.chatbotpet.backend.domain.community.dto.request.CharacterProfileRequest;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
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
@JsonIgnoreProperties(ignoreUnknown = true)
public class CharacterProfile implements Serializable {

    private static final long serialVersionUID = 1L;

    @JsonProperty("hobby")
    private String hobby;
    
    @JsonProperty("values")
    private String values;
    
    @JsonProperty("job")
    private String job;
    
    @JsonProperty("age")
    private Integer age;
    
    @JsonProperty("gender")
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
