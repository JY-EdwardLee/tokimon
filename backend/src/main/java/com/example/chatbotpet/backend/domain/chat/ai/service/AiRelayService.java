package com.example.chatbotpet.backend.domain.chat.ai.service;

import com.example.chatbotpet.backend.domain.chat.ai.dto.AiAskRequest;
import com.example.chatbotpet.backend.domain.chat.ai.dto.AiAskResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.util.UUID;
import java.util.concurrent.CompletableFuture;

@Slf4j
@Service
@RequiredArgsConstructor
public class AiRelayService {

    @Qualifier("aiWebClient")
    private final WebClient aiWebClient;

    public CompletableFuture<String> ask(String content, Long userId, Long monsterId, Long sessionId, String messageId) {
        final String correlationId = (messageId != null && !messageId.isBlank())
                ? messageId : UUID.randomUUID().toString();

        Mono<String> pipeline = aiWebClient.post()
                .uri(uriBuilder -> uriBuilder
                        .path("/messages/")
                        .queryParam("session_id", sessionId)      // swagger와 동일
                        .queryParam("content", content)           // uriBuilder가 자동 인코딩
                        .queryParam("role", "user")
                        .build())
                .accept(MediaType.APPLICATION_JSON)
                .header("X-Message-Id", correlationId)
                .header("X-Session-Id", String.valueOf(sessionId))
                .header("X-User-Id", userId != null ? String.valueOf(userId) : "")
                .header("X-Monster-Id", monsterId != null ? String.valueOf(monsterId) : "")
                .retrieve()
                // (선택) non-2xx 원문 에러 바디 로깅
                .onStatus(s -> !s.is2xxSuccessful(), resp ->
                        resp.bodyToMono(String.class).defaultIfEmpty("")
                                .doOnNext(body -> log.error("[AI] non-2xx | status={} | body={}", resp.statusCode(), body))
                                .then(Mono.error(new IllegalStateException("AI 상태 비정상: " + resp.statusCode().value())))
                )
                .bodyToMono(AiAskResponse.class)
                .switchIfEmpty(Mono.error(new IllegalStateException("AI 응답 바디가 비었습니다.")))
                .map(resp -> {
                    if (resp == null) throw new IllegalStateException("AI 응답 객체가 null입니다.");
                    String ans = resp.getResponse();
                    if (ans == null || ans.isBlank())
                        throw new IllegalStateException("AI 응답에 response(text/answer)가 없습니다.");
                    return ans;
                })
                .doOnSubscribe(s -> log.info("[AI] → 요청 보냄 | sessionId={} | messageId={} | userId={} | monsterId={}",
                        sessionId, correlationId, userId, monsterId))
                .doOnSuccess(ans -> log.info("[AI] ← 응답 OK | sessionId={} | messageId={} | len={}",
                        sessionId, correlationId, ans.length()))
                .doOnError(ex -> log.error("[AI] 오류 | sessionId={} | messageId={} | err={}",
                        sessionId, correlationId, ex.toString()));

        return pipeline.toFuture();
    }
}

