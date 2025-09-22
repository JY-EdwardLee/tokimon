package com.example.chatbotpet.backend.domain.community.redis.service;

import com.example.chatbotpet.backend.domain.community.redis.dto.CharacterProfile;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;

/**
 * Redis를 사용한 캐릭터 프로필 관리 서비스
 * 소개팅방의 캐릭터 정보를 임시 저장/조회/삭제
 */
@Service
@Slf4j
public class RedisCharacterProfileService {

    private final RedisTemplate<String, Object> redisTemplate;

    public RedisCharacterProfileService(RedisTemplate<String, Object> redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    /**
     * 캐릭터 프로필 저장 (24시간 TTL)
     * @param key - Redis 키 (예: "room:123:host:character")
     * @param profile - 저장할 캐릭터 프로필
     */
    public void saveCharacterProfile(String key, CharacterProfile profile) {
        try {
            redisTemplate.opsForValue().set(key, profile, Duration.ofHours(24));
            log.info("캐릭터 프로필 저장 성공 - Key: {}, Profile: {}", key, profile);
        } catch (Exception e) {
            log.error("캐릭터 프로필 저장 실패 - Key: {}", key, e);
            throw new RuntimeException("캐릭터 프로필 저장 실패: " + e.getMessage(), e);
        }
    }

    /**
     * 캐릭터 프로필 조회
     * @param key - Redis 키
     * @return 캐릭터 프로필 (없으면 null)
     */
    public CharacterProfile getCharacterProfile(String key) {
        try {
            Object data = redisTemplate.opsForValue().get(key);
            if (data instanceof CharacterProfile) {
                log.info("캐릭터 프로필 조회 성공 - Key: {}", key);
                return (CharacterProfile) data;
            }
            log.info("캐릭터 프로필 없음 - Key: {}", key);
            return null;
        } catch (Exception e) {
            log.error("캐릭터 프로필 조회 실패 - Key: {}", key, e);
            throw new RuntimeException("캐릭터 프로필 조회 실패: " + e.getMessage(), e);
        }
    }

    /**
     * 캐릭터 프로필 삭제
     * @param key - Redis 키
     */
    public void deleteCharacterProfile(String key) {
        try {
            Boolean deleted = redisTemplate.delete(key);
            log.info("캐릭터 프로필 삭제 - Key: {}, 삭제됨: {}", key, deleted);
        } catch (Exception e) {
            log.error("캐릭터 프로필 삭제 실패 - Key: {}", key, e);
            throw new RuntimeException("캐릭터 프로필 삭제 실패: " + e.getMessage(), e);
        }
    }

    /**
     * 방의 모든 캐릭터 프로필 조회 (호스트 + 참가자들)
     * @param roomIdx - 방 ID
     * @return 캐릭터 프로필 맵 (키 → 프로필)
     */
    public Map<String, CharacterProfile> getAllCharacterProfilesInRoom(Long roomIdx) {
//        try {
//            String pattern = String.format("room:%d:*:character", roomIdx);
//            Set<String> keys = redisTemplate.keys(pattern);
//
//            Map<String, CharacterProfile> profiles = new HashMap<>();
//            if (keys != null) {
//                for (String key : keys) {
//                    CharacterProfile profile = getCharacterProfile(key);
//                    if (profile != null) {
//                        profiles.put(key, profile);
//                    }
//                }
//            }
//
//            log.info("방 {}의 캐릭터 프로필 전체 조회 완료 - 개수: {}", roomIdx, profiles.size());
//            return profiles;
//        } catch (Exception e) {
//            log.error("방 캐릭터 프로필 전체 조회 실패 - 방 ID: {}", roomIdx, e);
//            throw new RuntimeException("방 캐릭터 프로필 전체 조회 실패: " + e.getMessage(), e);
//        }
        try {
            Map<String, CharacterProfile> profiles = new HashMap<>();

            // 호스트 캐릭터 직접 조회
            String hostKey = generateHostCharacterKey(roomIdx);
            CharacterProfile hostProfile = getCharacterProfile(hostKey);
            if (hostProfile != null) {
                profiles.put(hostKey, hostProfile);
                log.info("호스트 캐릭터 프로필 조회 성공: {}", hostProfile);
            }

            // 참가자들 키도 시도 (사용자 ID는 알 수 없으므로 패턴으로)
            String pattern = String.format("room:%d:user:*:character", roomIdx);
            Set<String> keys = redisTemplate.keys(pattern);

            if (keys != null) {
                for (String key : keys) {
                    CharacterProfile profile = getCharacterProfile(key);
                    if (profile != null) {
                        profiles.put(key, profile);
                    }
                }
            }

            log.info("방 {}의 캐릭터 프로필 전체 조회 완료 - 개수: {}", roomIdx, profiles.size());
            return profiles;
        } catch (Exception e) {
            log.error("방 캐릭터 프로필 전체 조회 실패 - 방 ID: {}", roomIdx, e);
            return new HashMap<>(); // 예외 대신 빈 맵 반환
        }
    }

    /**
     * Redis 키 패턴 생성 헬퍼 메서드들
     */
    public static String generateHostCharacterKey(Long roomIdx) {
        return String.format("room:%d:host:character", roomIdx);
    }

    public static String generateParticipantCharacterKey(Long roomIdx, Long userId) {
        return String.format("room:%d:user:%d:character", roomIdx, userId);
    }



}
