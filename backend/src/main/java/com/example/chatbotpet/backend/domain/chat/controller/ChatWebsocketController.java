package com.example.chatbotpet.backend.domain.chat.controller;

import com.example.chatbotpet.backend.domain.chat.ai.service.AiRelayService;
import com.example.chatbotpet.backend.domain.chat.dto.SelfAskRequest;
import com.example.chatbotpet.backend.domain.chat.dto.SelfAskResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.security.Principal;
import java.time.OffsetDateTime;
import java.util.concurrent.TimeoutException;

@Slf4j
@Controller
@RequiredArgsConstructor
public class ChatWebsocketController {

    private final SimpMessagingTemplate messagingTemplate;
    private final AiRelayService aiRelayService;

    @MessageMapping("/chat/self.ask")
    public void handleSelfAsk(@Payload SelfAskRequest req, Principal principal) {
        // 필수 필드 체크
        if (req == null || req.getContent() == null || req.getSessionId() == null || req.getMessageId() == null) {
            sendError(req, "BAD_REQUEST", "요청 파라미터가 올바르지 않습니다.");
            return;
        }
        if (principal == null || principal.getName() == null) {
            log.info("요청 처리 시작: principal={}", principal);
            // principal 자체는 객체 출력이라 null 여부만 확인됨
            log.info("principal 닉네임={}", (principal != null ? principal.getName() : "null"));
            sendError(req, "UNAUTHORIZED", "인증 정보가 없습니다.");
            return;
        }

        final Long sessionId = req.getSessionId();

        // 수신 로그 (요약)
        log.info("📝 [채팅/요청] 세션ID={} · 사용자ID={} · 메시지ID={} · 내용길이={}",
                sessionId, req.getUserId(), req.getMessageId(),
                req.getContent() != null ? req.getContent().length() : 0);

        aiRelayService.ask(req.getContent(), req.getUserId(), req.getMonsterId(), sessionId, req.getMessageId())
                .whenComplete((answer, ex) -> {
                    if (ex != null) {
                        sendTimeoutOrError(req, ex);
                        return;
                    }

                    // 성공 응답 전송
                    SelfAskResponse reply = SelfAskResponse.builder()
                            .type("CHATBOT_MY_MSG_RECEIVED")
                            .sessionId(sessionId)
                            .senderId(req.getUserId())
                            .payload(SelfAskResponse.Payload.builder()
                                    .messageId(req.getMessageId())
                                    .text(answer)
                                    .build())
                            .timestamp(OffsetDateTime.now().toString())
                            .build();

                    messagingTemplate.convertAndSend("/queue/chat/self/" + sessionId, reply);

                    //  성공 로그
                    log.info("✅ [채팅/응답] 세션ID={} · 메시지ID={} · 응답길이={}",
                            sessionId, req.getMessageId(), answer != null ? answer.length() : 0);
                });
    }

    private void sendError(SelfAskRequest req, String code, String msg) {
        Long sessionId = req != null ? req.getSessionId() : null;

        SelfAskResponse err = SelfAskResponse.builder()
                .type("CHATBOT_MY_MSG_ERROR")
                .sessionId(sessionId)
                .senderId(req != null ? req.getUserId() : null)
                .payload(SelfAskResponse.Payload.builder()
                        .messageId(req != null ? req.getMessageId() : null)
                        .errorCode(code)
                        .errorMessage(msg) // 클라이언트에도 한국어 사유 전달
                        .build())
                .timestamp(OffsetDateTime.now().toString())
                .build();

        if (sessionId != null) {
            messagingTemplate.convertAndSend("/queue/chat/self/" + sessionId, err);
        }

        // ⚠️ 검증 실패 로그
        log.warn("⚠️ [채팅/오류] 세션ID={} · 메시지ID={} · 코드={} · 사유={}",
                sessionId, req != null ? req.getMessageId() : null, code, msg);
    }

    private void sendTimeoutOrError(SelfAskRequest req, Throwable ex) {
        boolean timeout = ex instanceof TimeoutException;
        String type = timeout ? "CHATBOT_MY_MSG_TIMEOUT" : "CHATBOT_MY_MSG_ERROR";
        String code = timeout ? "TIMEOUT" : "AI_DOWNSTREAM_ERROR";
        String msg  = timeout ? "AI 응답 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요."
                : "AI 서버 호출 중 오류가 발생했습니다.";

        SelfAskResponse err = SelfAskResponse.builder()
                .type(type)
                .sessionId(req.getSessionId())
                .senderId(req.getUserId())
                .payload(SelfAskResponse.Payload.builder()
                        .messageId(req.getMessageId())
                        .errorCode(code)
                        .errorMessage(msg) // 한국어 사유
                        .build())
                .timestamp(OffsetDateTime.now().toString())
                .build();

        messagingTemplate.convertAndSend("/queue/chat/self/" + req.getSessionId(), err);

        // 에러 로그 (타임아웃은 warn, 기타 오류는 error)
        if (timeout) {
            log.warn("⏳ [채팅/타임아웃] 세션ID={} · 메시지ID={} · 사유={}",
                    req.getSessionId(), req.getMessageId(), msg);
        } else {
            log.error("❌ [채팅/오류] 세션ID={} · 메시지ID={} · 사유={} · 예외={}",
                    req.getSessionId(), req.getMessageId(), msg, ex.toString());
        }
    }
}
