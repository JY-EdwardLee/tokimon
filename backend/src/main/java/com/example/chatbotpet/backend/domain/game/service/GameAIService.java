package com.example.chatbotpet.backend.domain.game.service;

import com.example.chatbotpet.backend.domain.community.redis.dto.CharacterProfile;
import com.example.chatbotpet.backend.domain.game.client.FastAPIClient;

import com.example.chatbotpet.backend.domain.game.dto.request.DatingRequest;
import com.example.chatbotpet.backend.domain.game.dto.request.SessionCreateRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Value;
import reactor.util.retry.Retry;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.CompletableFuture;

// 1. AI 통신 전담 서비스
@Service
@RequiredArgsConstructor
@Slf4j
public class GameAIService {

    private final FastAPIClient fastAPIClient;

    @Value("${ai.timeout.seconds:120}")
    private int aiTimeoutSeconds;

    @Value("${ai.retry.count:2}")
    private int aiRetryCount;

    @Value("${ai.retry.backoff.seconds:3}")
    private int aiRetryBackoffSeconds;

    /**
     * AI 세션 생성 (비동기)
     */
    public CompletableFuture<Long> createSessionAsync(Map<String, Object> participant,
                                                        String type, String position, String topic) {
        return CompletableFuture.supplyAsync(() -> {
            Long userId = asLong(participant.get("userId"));
            Long monsterId = asLong(participant.get("monsterId"));
            String monsterName = String.valueOf(participant.get("monsterName"));
            String userNickname = String.valueOf(participant.get("userNickname"));

            SessionCreateRequest request = new SessionCreateRequest(
                    userId,
                    monsterId,
                    monsterName,
                    userNickname,
                    null, // monster_traits
                    type, position, topic
            );

            return fastAPIClient.createSession(request)
                    .block() // 동기 변환 (CompletableFuture 내부이므로 안전)
                    .getSessionId();// Long 타입 반환
        });
    }

    // Redis 직렬화 형태(["java.lang.Long", 20] 등)까지 포괄적으로 Long으로 변환
    private Long asLong(Object value) {
        if (value == null) return null;
        if (value instanceof Number) return ((Number) value).longValue();
        if (value instanceof String) {
            String s = ((String) value).trim();
            // [java.lang.Long, 20] 같은 형식 방어: 뒤의 숫자만 추출
            if (s.startsWith("[") && s.endsWith("]") && s.contains(",")) {
                try {
                    String tail = s.substring(s.lastIndexOf(',') + 1, s.length() - 1).trim();
                    return Long.parseLong(tail);
                } catch (Exception ignored) {}
            }
            return Long.parseLong(s);
        }
        if (value instanceof java.util.List<?> list && list.size() >= 2) {
            // ["java.lang.Long", 20]
            Object second = list.get(1);
            return asLong(second);
        }
        if (value.getClass().isArray()) {
            Object[] arr = (Object[]) value;
            if (arr.length >= 2) return asLong(arr[1]);
        }
        // 기타 형태는 문자열로 파싱 시도
        return Long.parseLong(String.valueOf(value));
    }

    /**
     * AI 인수 전달 (동기)
     */
    public String sendArgument(Long sessionId, String argument) {
        return fastAPIClient.sendArgument(sessionId, argument)
                .timeout(Duration.ofSeconds(aiTimeoutSeconds))
                .retryWhen(
                        Retry.backoff(aiRetryCount, Duration.ofSeconds(aiRetryBackoffSeconds))
                                .doBeforeRetry(signal -> log.warn("🔁 FastAPI 재시도 - attempt={}, reason={}",
                                        signal.totalRetries() + 1, signal.failure().getMessage()))
                )
                .doOnError(error -> log.error("❌ FastAPI 응답 실패(최종): {}", error.getMessage()))
                .map(resp -> resp != null && resp.getResponse() != null ? resp.getResponse() : "")
                .defaultIfEmpty("")
                .block(); //  동기 대기 (다음 턴을 위해 필요)
    }

    /**
     * 소개팅용 AI 세션 생성 (캐릭터 프로필 포함)
     */
    public CompletableFuture<Long> createDatingSessionAsync(Map<String, Object> participant,
                                                            String type, CharacterProfile characterProfile) {
        return CompletableFuture.supplyAsync(() -> {
            Long userId = asLong(participant.get("userId"));
            Long monsterId = asLong(participant.get("monsterId"));
            String monsterName = String.valueOf(participant.get("monsterName"));
            String userNickname = String.valueOf(participant.get("userNickname"));

            SessionCreateRequest request = new SessionCreateRequest(
                    userId,
                    monsterId,
                    monsterName,
                    userNickname,
                    characterProfile, // 🔥 캐릭터 프로필 JSON 전달
                    type // "blind_date"
            );

            return fastAPIClient.createSession(request)
                    .block()
                    .getSessionId();
        });
    }

    /**
     * 소개팅용 AI 대화 요청 (/api/v1/datings/ 엔드포인트 사용)
     */
    public String sendDatingMessage(Long sessionId, String ment) {
        DatingRequest request = new DatingRequest(sessionId, ment);

        return fastAPIClient.sendDatingMessage(request)
                .timeout(Duration.ofSeconds(aiTimeoutSeconds))
                .retryWhen(
                        Retry.backoff(aiRetryCount, Duration.ofSeconds(aiRetryBackoffSeconds))
                                .doBeforeRetry(signal -> log.warn("🔁 FastAPI 재시도(소개팅) - attempt={}, reason={}",
                                        signal.totalRetries() + 1, signal.failure().getMessage()))
                )
                .map(resp -> resp != null && resp.getResponse() != null ? resp.getResponse() : "")
                .defaultIfEmpty("")
                .block();
    }

}
