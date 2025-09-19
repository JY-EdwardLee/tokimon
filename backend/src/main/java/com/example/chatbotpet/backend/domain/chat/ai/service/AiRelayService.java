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
                .uri("/messages") // -> https://j13a401a.p.ssafy.io/api/v1/messages
                .contentType(MediaType.APPLICATION_JSON)
                .accept(MediaType.APPLICATION_JSON)
                .header("X-Message-Id", correlationId)
                .header("X-Session-Id", String.valueOf(sessionId))
                .header("X-User-Id", userId != null ? String.valueOf(userId) : "")
                .header("X-Monster-Id", monsterId != null ? String.valueOf(monsterId) : "")
                .bodyValue(body)
                .retrieve()
                .bodyToMono(AiAskResponse.class)
                .map(resp -> {
                    if (resp == null || resp.getResponse() == null) {
                        throw new IllegalStateException("AI 응답에 response가 없습니다.");
                    }
                    // 선택: 서버가 내려준 message_id와 우리 correlationId를 비교해 로그만 남김
                    if (resp.getMessageId() != null && !String.valueOf(resp.getMessageId()).equals(correlationId)) {
                        log.debug("[AI] message_id 불일치 (ai={}, ours={})", resp.getMessageId(), correlationId);
                    }
                    return resp.getResponse(); // 여기서 response만 추출
                })
                .doOnSubscribe(s -> log.info("[AI] → 요청 보냄 | sessionId={} | messageId={} | userId={} | monsterId={}",
                        sessionId, correlationId, userId, monsterId))
                .doOnSuccess(ans -> log.info("[AI] ← 응답 받음 | sessionId={} | messageId={} | 응답길이={}",
                        sessionId, correlationId, ans.length()))
                .doOnError(ex -> log.error("[AI] 오류 | sessionId={} | messageId={} | err={}",
                        sessionId, correlationId, ex.toString()));

        return pipeline.toFuture();
    }
}
