package com.example.chatbotpet.backend.domain.game.service;

import com.example.chatbotpet.backend.domain.game.client.FastAPIClient;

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

}
