package com.example.chatbotpet.backend.domain.game.service;

import com.example.chatbotpet.backend.domain.community.redis.dto.CharacterProfile;
import com.example.chatbotpet.backend.domain.game.client.FastAPIClient;

import com.example.chatbotpet.backend.domain.game.dto.request.DatingRequest;
import com.example.chatbotpet.backend.domain.game.dto.request.SessionCreateRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.CompletableFuture;

// 1. AI 통신 전담 서비스
@Service
@RequiredArgsConstructor
@Slf4j
public class GameAIService {

    private final FastAPIClient fastAPIClient;

    /**
     * AI 세션 생성 (비동기)
     */
    public CompletableFuture<Long> createSessionAsync(Map<String, Object> participant,
                                                        String type, String position, String topic) {
        return CompletableFuture.supplyAsync(() -> {
            SessionCreateRequest request = new SessionCreateRequest(
                    Long.parseLong(participant.get("userId").toString()),
                    Long.parseLong(participant.get("monsterId").toString()),
                    participant.get("monsterName").toString(),
                    participant.get("userNickname").toString(),
                    null, // monster_traits
                    type, position, topic
            );

            return fastAPIClient.createSession(request)
                    .block() // 동기 변환 (CompletableFuture 내부이므로 안전)
                    .getSessionId();// Long 타입 반환
        });
    }

    /**
     * AI 인수 전달 (동기)
     */
    public String sendArgument(Long sessionId, String argument) {
        return fastAPIClient.sendArgument(sessionId, argument)
                .timeout(Duration.ofSeconds(60))  // 🔥 60초 타임아웃 설정
                .doOnError(error -> {
                    log.error("❌ FastAPI 응답 실패: {}", error.getMessage());
                    // 실패 시 기본 응답 또는 재시도 로직 가능
                })
                .map(response -> response.getResponse())
                .block(); //  동기 대기 (다음 턴을 위해 필요)
    }

    /**
     * 소개팅용 AI 세션 생성 (캐릭터 프로필 포함)
     */
    public CompletableFuture<Long> createDatingSessionAsync(Map<String, Object> participant,
                                                            String type, CharacterProfile characterProfile,
                                                            String theme) {
        return CompletableFuture.supplyAsync(() -> {
            SessionCreateRequest request = new SessionCreateRequest(
                    Long.parseLong(participant.get("userId").toString()),
                    Long.parseLong(participant.get("monsterId").toString()),
                    participant.get("monsterName").toString(),
                    participant.get("userNickname").toString(),
                    characterProfile, // 🔥 캐릭터 프로필 JSON 전달
                    type, // "blind_date"
                    theme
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
                .timeout(Duration.ofSeconds(60))
//                .onErrorReturn("죄송합니다. 응답을 생성할 수 없습니다.")
                .map(response -> response.getResponse())
                .block();
    }

}
