package com.example.chatbotpet.backend.domain.community.service;

import com.example.chatbotpet.backend.domain.community.redis.service.RedisCharacterProfileService;
import com.example.chatbotpet.backend.domain.community.redis.dto.CharacterProfile;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * 소개팅방 나이 제한 검증 서비스
 */
@Service
@Slf4j
public class AgeValidationService {

    private final RedisCharacterProfileService redisCharacterProfileService;

    public AgeValidationService(RedisCharacterProfileService redisCharacterProfileService) {
        this.redisCharacterProfileService = redisCharacterProfileService;
    }

    /**
     * 소개팅방 나이 제한 검증
     * - 방장이 19세 이하 → 참가자도 19세 이하만 가능
     * - 방장이 20세 이상 → 참가자도 20세 이상만 가능
     */
    public void validateAgeRestriction(Long roomIdx, Integer participantAge) {

        // 1. Redis에서 방장의 캐릭터 프로필 조회
        String hostCharacterKey = RedisCharacterProfileService.generateHostCharacterKey(roomIdx);
        CharacterProfile hostProfile = redisCharacterProfileService.getCharacterProfile(hostCharacterKey);

        if (hostProfile == null) {
            throw new IllegalStateException("방장의 캐릭터 정보를 찾을 수 없습니다.");
        }

        Integer hostAge = hostProfile.getAge();

        // 2. 나이 제한 검증
        boolean hostIsMinor = hostAge <= 19;
        boolean participantIsMinor = participantAge <= 19;

        if (hostIsMinor && !participantIsMinor) {
            throw new IllegalArgumentException(
                    String.format("방장이 미성년자(%d세)이므로 20세 이상은 참가할 수 없습니다.", hostAge));
        }

        if (!hostIsMinor && participantIsMinor) {
            throw new IllegalArgumentException(
                    String.format("방장이 성인(%d세)이므로 19세 이하는 참가할 수 없습니다.", hostAge));
        }

        log.info("나이 제한 검증 통과 - 방장: {}세, 참가자: {}세", hostAge, participantAge);
    }

}
