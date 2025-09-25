package com.example.chatbotpet.backend.domain.game.client;
import com.example.chatbotpet.backend.domain.game.dto.request.ArgumentRequest;
import com.example.chatbotpet.backend.domain.game.dto.request.DatingRequest;
import com.example.chatbotpet.backend.domain.game.dto.request.SessionCreateRequest;
import com.example.chatbotpet.backend.domain.game.dto.response.ArgumentResponse;
import com.example.chatbotpet.backend.domain.game.dto.response.SessionCreateResponse;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
    private final ObjectMapper objectMapper;

    /**
     * AI 세션 생성 요청
     * @param request 세션 생성 요청 데이터
     * @return 세션 ID가 포함된 응답
     */
    public Mono<SessionCreateResponse> createSession(SessionCreateRequest request) {
        log.info("🔗 FastAPI 세션 생성 요청 - 사용자: {}, 몬스터: {}", request.getUserId(), request.getMonsterId());
        try {
            // 요청 본문 디버그 로그 (민감정보 없는 범위)
            log.info("[createSession][payload] user_id={}, monster_id={}, monster_name={}, user_nickname={}, type={}, argument={}, topic={}",
                    request.getUserId(), request.getMonsterId(), request.getMonsterName(), request.getUserNickname(),
                    request.getType(), request.getArgument(), request.getTopic());
        } catch (Exception ignore) {}

        // 대부분 필드를 query param으로 전달, blind_date일 때만 character_profile을 JSON body로 전달
        boolean isDating = "blind_date".equalsIgnoreCase(nullToEmpty(request.getType()));

        WebClient.RequestHeadersSpec<?> spec = aiWebClient.post()
                .uri(uriBuilder -> {
                    var b = uriBuilder.path("/sessions/");
                    // 필수/옵션 쿼리 파라미터 세팅
                    addQueryIfPresent(b, "user_id", request.getUserId());
                    addQueryIfPresent(b, "monster_id", request.getMonsterId());
                    addQueryIfPresent(b, "monster_name", request.getMonsterName());
                    addQueryIfPresent(b, "user_nickname", request.getUserNickname());
                    addQueryIfPresent(b, "monster_traits", request.getMonsterTraits());
                    addQueryIfPresent(b, "type", request.getType());
                    addQueryIfPresent(b, "argument", request.getArgument());
                    addQueryIfPresent(b, "topic", request.getTopic());
                    // theme은 있으면 추가 (현재 요청 모델엔 없지만 향후 대비)
                    // addQueryIfPresent(b, "theme", request.getTheme());
                    return b.build();
                });

        if (isDating && request.getCharacterProfile() != null) {
            spec = ((WebClient.RequestBodySpec) spec).bodyValue(request.getCharacterProfile());
        }

        return spec.retrieve()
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

    private static String nullToEmpty(String s) {
        return s == null ? "" : s;
    }

    private static void addQueryIfPresent(org.springframework.web.util.UriBuilder b, String name, Object value) {
        if (value == null) return;
        if (value instanceof String s && s.isBlank()) return;
        b.queryParam(name, value);
    }

    /**
     * AI 인수 전달 및 응답 요청 (토론 발언 생성)
     * @param sessionId 세션 ID
     * @param argument 전달할 인수/발언 내용
     * @return AI 응답
     */
    public Mono<ArgumentResponse> sendArgument(Long sessionId, String argument) {
        String preview = argument == null ? "" : (argument.length() > 80 ? argument.substring(0, 80) + "..." : argument);
        log.info("FastAPI 인수 전달 - 세션: {}, 인수(미리보기): {}", sessionId, preview);

        return aiWebClient.post()
                .uri(uriBuilder -> uriBuilder
                        .path("/arguments/")
                        .queryParam("session_id", sessionId)
                        .queryParam("argument", argument)
                        .build())
                .retrieve()
                .onStatus(status -> status.is4xxClientError() || status.is5xxServerError(),
                        resp -> resp.bodyToMono(String.class).defaultIfEmpty("")
                                .flatMap(body -> {
                                    log.error("❌ AI 응답 실패 - status={}, body={}", resp.statusCode(), body);
                                    return Mono.error(new RuntimeException("FastAPI sendArgument error: " + resp.statusCode() + " body=" + body));
                                })
                )
                .bodyToMono(String.class)
                .map(raw -> {
                    String rawPreview = raw == null ? "null" : (raw.length() > 200 ? raw.substring(0, 200) + "..." : raw);
                    log.info("✅ AI 원시 응답 수신 - 길이: {}, 미리보기: {}", raw != null ? raw.length() : 0, rawPreview);

                    try {
                        if (raw == null || raw.isBlank()) {
                            return new ArgumentResponse();
                        }
                        JsonNode node = objectMapper.readTree(raw);
                        String resp = null;
                        if (node.hasNonNull("response")) {
                            resp = node.path("response").asText();
                        } else if (node.hasNonNull("message")) {
                            resp = node.path("message").asText();
                        } else if (node.hasNonNull("content")) {
                            resp = node.path("content").asText();
                        } else if (node.hasNonNull("argument")) {
                            resp = node.path("argument").asText();
                        } else if (node.hasNonNull("ment")) {
                            resp = node.path("ment").asText();
                        }
                        ArgumentResponse ar = new ArgumentResponse();
                        ar.setResponse(resp);
                        return ar;
                    } catch (Exception e) {
                        log.warn("AI 응답 파싱 실패. 원시 응답 사용 불가 - {}", e.getMessage());
                        return new ArgumentResponse();
                    }
                })
                .doOnSuccess(response -> log.info("✅ AI 응답 파싱 완료 - 응답 길이: {}",
                        response.getResponse() != null ? response.getResponse().length() : 0))
                .doOnError(error -> log.error("❌ AI 응답 실패: {}", error.getMessage()));
    }


    /**
     * 소개팅 AI 대화 요청 (새로운 엔드포인트)
     */
    public Mono<ArgumentResponse> sendDatingMessage(DatingRequest request) {
        log.info("FastAPI 소개팅 메시지 전달 - 세션: {}", request.getSessionId());

        return aiWebClient.post()
                .uri(uriBuilder -> uriBuilder
                        .path("/ment/") // 소개팅 전용 엔드포인트
                        .queryParam("session_id", request.getSessionId())
                        .queryParam("ment", request.getMent())
                        // .queryParam("content", request.getMent())
                        // .queryParam("role", "user")
                        .build())
                .retrieve()
                .onStatus(status -> status.is4xxClientError() || status.is5xxServerError(),
                        resp -> resp.bodyToMono(String.class).defaultIfEmpty("")
                                .flatMap(body -> {
                                    log.error("❌ 소개팅 AI 응답 실패 - status={}, body={}", resp.statusCode(), body);
                                    return Mono.error(new RuntimeException("FastAPI sendDatingMessage error: " + resp.statusCode() + " body=" + body));
                                })
                )
                .bodyToMono(String.class)
                .map(raw -> {
                    String rawPreview = raw == null ? "null" : (raw.length() > 200 ? raw.substring(0, 200) + "..." : raw);
                    log.info("✅ 소개팅 AI 원시 응답 수신 - 길이: {}, 미리보기: {}", raw != null ? raw.length() : 0, rawPreview);

                    try {
                        if (raw == null || raw.isBlank()) {
                            return new ArgumentResponse();
                        }
                        JsonNode node = objectMapper.readTree(raw);
                        String resp = null;
                        if (node.hasNonNull("response")) {
                            resp = node.path("response").asText();
                        } else if (node.hasNonNull("message")) {
                            resp = node.path("message").asText();
                        } else if (node.hasNonNull("content")) {
                            resp = node.path("content").asText();
                        } else if (node.hasNonNull("argument")) {
                            resp = node.path("argument").asText();
                        } else if (node.hasNonNull("ment")) {
                            resp = node.path("ment").asText();
                        }
                        ArgumentResponse ar = new ArgumentResponse();
                        ar.setResponse(resp);
                        return ar;
                    } catch (Exception e) {
                        log.warn("소개팅 AI 응답 파싱 실패. 원시 응답 사용 불가 - {}", e.getMessage());
                        return new ArgumentResponse();
                    }
                })
                .timeout(Duration.ofSeconds(60))
                .doOnSuccess(response -> log.info("✅ 소개팅 AI 응답 파싱 완료 - 응답 길이: {}",
                        response.getResponse() != null ? response.getResponse().length() : 0))
                .doOnError(error -> log.error("❌ 소개팅 AI 응답 실패: {}", error.getMessage()));
    }
}
