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

    public CompletableFuture<String> ask(
            String content,
            Long userId,
            Long monsterId,
            Long sessionId,
            String messageId
    ) {
        final String correlationId = (messageId != null && !messageId.isBlank())
                ? messageId : UUID.randomUUID().toString();

        AiAskRequest body = AiAskRequest.builder()
                .sessionId(sessionId)
                .content(content)
                .build();

        Mono<String> pipeline = aiWebClient.post()
                .uri("/messages")
                .contentType(MediaType.APPLICATION_JSON)
                .accept(MediaType.APPLICATION_JSON)
                .header("X-Message-Id", correlationId)
                .header("X-Session-Id", String.valueOf(sessionId))
                .header("X-User-Id", userId != null ? String.valueOf(userId) : "")
                .header("X-Monster-Id", monsterId != null ? String.valueOf(monsterId) : "")
                .bodyValue(body)
                .retrieve()
                .bodyToMono(AiAskResponse.class)

                // ✅ 1) 빈 바디(204/디코더 빈 결과)면 즉시 에러로 전환
                .switchIfEmpty(Mono.error(new IllegalStateException("AI 응답 바디가 비었습니다.")))

                // ✅ 2) null/빈 문자열 방어 (여기서 반드시 유효성 보증)
                .map(resp -> {
                    if (resp == null) {
                        throw new IllegalStateException("AI 응답 객체가 null입니다.");
                    }
                    String ans = resp.getResponse();
                    if (ans == null || ans.isBlank()) {
                        throw new IllegalStateException("AI 응답에 response(text/answer)가 없습니다.");
                    }
                    return ans;
                })

                .doOnSubscribe(s -> log.info("[AI] → 요청 보냄 | sessionId={} | messageId={} | userId={} | monsterId={}",
                        sessionId, correlationId, userId, monsterId))

                // ✅ 3) 여기서 더는 NPE 날 수 없음 (ans는 위에서 검증됨)
                .doOnSuccess(ans -> log.info("[AI] ← 응답 OK | sessionId={} | messageId={} | len={}",
                        sessionId, correlationId, ans.length()))

                .doOnError(ex -> log.error("[AI] 오류 | sessionId={} | messageId={} | err={}",
                        sessionId, correlationId, ex.toString()));

        return pipeline.toFuture();
    }
}
