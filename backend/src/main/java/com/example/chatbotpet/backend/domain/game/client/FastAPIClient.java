package com.example.chatbotpet.backend.domain.game.client;
import com.example.chatbotpet.backend.domain.game.dto.request.ArgumentRequest;
import com.example.chatbotpet.backend.domain.game.dto.request.DatingRequest;
import com.example.chatbotpet.backend.domain.game.dto.request.SessionCreateRequest;
import com.example.chatbotpet.backend.domain.game.dto.response.ArgumentResponse;
import com.example.chatbotpet.backend.domain.game.dto.response.SessionCreateResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.time.Duration;
/*
FastAPI 와의 통신을 담당하는 클라이언트
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class FastAPIClient {

    private final WebClient aiWebClient;

    /**
     * AI 세션 생성 요청
     * @param request 세션 생성 요청 데이터
     * @return 세션 ID가 포함된 응답
     */
    public Mono<SessionCreateResponse> createSession(SessionCreateRequest request) {
        log.info("🔗 FastAPI 세션 생성 요청 - 사용자: {}, 몬스터: {}", request.getUserId(), request.getMonsterId());
        try {
            // 요청 본문 디버그 로그 (민감정보 없는 범위)
            log.debug("[createSession][payload] user_id={}, monster_id={}, monster_name={}, user_nickname={}, type={}, argument={}, topic={}",
                    request.getUserId(), request.getMonsterId(), request.getMonsterName(), request.getUserNickname(),
                    request.getType(), request.getArgument(), request.getTopic());
        } catch (Exception ignore) {}

        return aiWebClient.post()
                .uri("/sessions/")
                .bodyValue(request)
                .retrieve()
                .onStatus(status -> status.is4xxClientError() || status.is5xxServerError(),
                        resp -> resp.bodyToMono(String.class).defaultIfEmpty("")
                                .flatMap(body -> {
                                    log.error("❌ 세션 생성 실패 - status={}, body={}", resp.statusCode(), body);
                                    return Mono.error(new RuntimeException("FastAPI createSession error: " + resp.statusCode() + " body=" + body));
                                })
                )
                .bodyToMono(SessionCreateResponse.class)
                .timeout(Duration.ofSeconds(30))
                .doOnSuccess(response -> log.info("✅ 세션 생성 성공 - 세션 ID: {}", response.getSessionId()))
                .doOnError(error -> log.error("❌ 세션 생성 실패: {}", error.getMessage()));
    }

    /**
     * AI 인수 전달 및 응답 요청 (토론 발언 생성)
     * @param sessionId 세션 ID
     * @param argument 전달할 인수/발언 내용
     * @return AI 응답
     */
    public Mono<ArgumentResponse> sendArgument(Long sessionId, String argument) {
        log.info("FastAPI 인수 전달 - 세션: {}, 인수 길이: {}", sessionId, argument.length());

        ArgumentRequest request = new ArgumentRequest(sessionId, argument);

        return aiWebClient.post()
                .uri("/arguments/")
                .bodyValue(request)
                .retrieve()
                .bodyToMono(ArgumentResponse.class)
                .timeout(Duration.ofSeconds(60)) // 토론 응답은 더 오래 걸릴 수 있음
                .doOnSuccess(response -> log.info("✅ AI 응답 성공 - 응답 길이: {}",
                        response.getResponse() != null ? response.getResponse().length() : 0))
                .doOnError(error -> log.error("❌ AI 응답 실패: {}", error.getMessage()));
    }


    /**
     * 소개팅 AI 대화 요청 (새로운 엔드포인트)
     */
    public Mono<ArgumentResponse> sendDatingMessage(DatingRequest request) {
        log.info("FastAPI 소개팅 메시지 전달 - 세션: {}", request.getSessionId());

        return aiWebClient.post()
                .uri("/datings/") // 소개팅 전용 엔드포인트
                .bodyValue(request)
                .retrieve()
                .bodyToMono(ArgumentResponse.class)
                .timeout(Duration.ofSeconds(60))
                .doOnSuccess(response -> log.info("✅ 소개팅 AI 응답 성공"))
                .doOnError(error -> log.error("❌ 소개팅 AI 응답 실패: {}", error.getMessage()));
    }
}
