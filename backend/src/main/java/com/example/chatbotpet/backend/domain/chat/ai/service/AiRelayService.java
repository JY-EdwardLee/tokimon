package com.example.chatbotpet.backend.domain.chat.ai.service;

import com.example.chatbotpet.backend.domain.chat.ai.dto.AiCreateSessionResponse;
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

    /** ✅ AI 서버 세션 생성하고 session_id(long) 반환 */
    public long createSession(long userId, long monsterId, String monsterName, String callName, String monsterTraits) {
        AiCreateSessionResponse res = aiWebClient.post()
                .uri(b -> b.path("/sessions/")
                        .queryParam("user_id", userId)
                        .queryParam("monster_id", monsterId)
                        .queryParam("monster_name", monsterName)
                        .queryParam("user_nickname", callName)
                        .queryParam("monster_traits", monsterTraits)
                        .build())
                .retrieve()
                .bodyToMono(AiCreateSessionResponse.class)
                .block(); // 세션 생성은 동기적으로 받아야 안정적

        if (res == null || res.getSession_id() == null || res.getSession_id().isBlank()) {
            throw new IllegalStateException("AI 응답에 session_id 없음");
        }
        try {
            long sid = Long.parseLong(res.getSession_id());
            log.info("[AI] /sessions OK, session_id={}", sid);
            return sid;
        } catch (NumberFormatException e) {
            throw new IllegalStateException("AI session_id가 숫자가 아님: " + res.getSession_id(), e);
        }
    }

    // 친구 세션 생성
    public long createFriendSession(long userId, long monsterId, String monsterName, String userNickname) {
        AiCreateSessionResponse res = aiWebClient.post()
                .uri(b -> b.path("/sessions/")
                        .queryParam("user_id", userId)
                        .queryParam("monster_id", monsterId)
                        .queryParam("monster_name", monsterName)
                        .queryParam("user_nickname", userNickname)
                        .queryParam("type", "FRIEND")
                        .build())
                .retrieve()
                .bodyToMono(AiCreateSessionResponse.class)
                .block(); // 세션 생성은 동기적으로 받아야 안정적

        if (res == null || res.getSession_id() == null || res.getSession_id().isBlank()) {
            throw new IllegalStateException("AI 응답에 session_id 없음");
        }
        try {
            long sid = Long.parseLong(res.getSession_id());
            log.info("[AI] /sessions OK, session_id={}", sid);
            return sid;
        } catch (NumberFormatException e) {
            throw new IllegalStateException("AI session_id가 숫자가 아님: " + res.getSession_id(), e);
        }
    }


    // AI 서버 메시지 API 호출
    public CompletableFuture<String> ask(String content, Long userId, Long monsterId, Long sessionId, String messageId) {
        final String correlationId = (messageId != null && !messageId.isBlank())
                ? messageId : UUID.randomUUID().toString();

        Mono<String> pipeline = aiWebClient.post()
                .uri(uriBuilder -> uriBuilder
                        .path("/messages/")
                        .queryParam("session_id", sessionId)
                        .queryParam("content", content)
                        .queryParam("role", "user")
                        .build())
                .accept(MediaType.APPLICATION_JSON)
                .header("X-Message-Id", correlationId)
                .header("X-Session-Id", String.valueOf(sessionId))
                .header("X-User-Id", userId != null ? String.valueOf(userId) : "")
                .header("X-Monster-Id", monsterId != null ? String.valueOf(monsterId) : "")
                .retrieve()
                .bodyToMono(AiAskResponse.class)
                .switchIfEmpty(Mono.error(new IllegalStateException("AI 응답 바디가 비었습니다.")))
                .map(resp -> {
                    if (resp == null) throw new IllegalStateException("AI 응답 객체가 null입니다.");
                    String ans = resp.getResponse();
                    if (ans == null || ans.isBlank())
                        throw new IllegalStateException("AI 응답에 response가 없습니다.");
                    return ans;
                })
                .doOnSubscribe(s -> log.info("[AI] → 요청 | sessionId={} | messageId={} | userId={} | monsterId={}",
                        sessionId, correlationId, userId, monsterId))
                .doOnSuccess(ans -> log.info("[AI] ← 응답 OK | sessionId={} | messageId={} | len={}",
                        sessionId, correlationId, ans.length()))
                .doOnError(ex -> log.error("[AI] 오류 | sessionId={} | messageId={} | err={}",
                        sessionId, correlationId, ex.toString()));

        return pipeline.toFuture();
    }

    // AI 서버 메시지 API 호출 ( Friend )
    public CompletableFuture<String> askFriend(String content, Long sessionId) {

        Mono<String> pipeline = aiWebClient.post()
                .uri(uriBuilder -> uriBuilder
                        .path("/messages/")
                        .queryParam("session_id", sessionId)
                        .queryParam("content", content)
                        .queryParam("role", "user")
                        .build())
                .accept(MediaType.APPLICATION_JSON)
                .header("X-Session-Id", String.valueOf(sessionId))
                .retrieve()
                .bodyToMono(AiAskResponse.class)
                .switchIfEmpty(Mono.error(new IllegalStateException("AI 응답 바디가 비었습니다.")))
                .map(resp -> {
                    if (resp == null) throw new IllegalStateException("AI 응답 객체가 null입니다.");
                    String ans = resp.getResponse();
                    if (ans == null || ans.isBlank())
                        throw new IllegalStateException("AI 응답에 response가 없습니다.");
                    return ans;
                })
                .doOnSubscribe(s -> log.info("[AI] → 요청 | sessionId={}",
                        sessionId))
                .doOnSuccess(ans -> log.info("[AI] ← 응답 OK | sessionId={} | len={}",
                        sessionId,  ans.length()))
                .doOnError(ex -> log.error("[AI] 오류 | sessionId={} | err={}",
                        sessionId, ex.toString()));

        return pipeline.toFuture();
    }

}
