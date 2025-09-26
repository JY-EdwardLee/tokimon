package com.example.chatbotpet.backend.domain.chat.controller;

import com.example.chatbotpet.backend.domain.chat.dto.FriendAskRequest;
import com.example.chatbotpet.backend.domain.chat.dto.SelfAskRequest;
import com.example.chatbotpet.backend.domain.chat.dto.SelfAskResponse;
import com.example.chatbotpet.backend.domain.chat.service.ChatService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import java.security.Principal;
import java.time.OffsetDateTime;
import java.util.concurrent.TimeoutException;

@Slf4j
@Controller
@RequiredArgsConstructor
public class ChatWebsocketController {

    private final SimpMessagingTemplate messagingTemplate;
    private final ChatService chatService;

    @MessageMapping("/chat/self.ask")
    public void handleSelfAsk(@Payload SelfAskRequest req, Principal principal) {
        // ENTRY log with request/principal/security context details
        log.info("➡️ [ENTRY] handleSelfAsk: sessionId={} · payloadUserId={} · messageId={} · contentLen={} · monsterId={} · principal={} · principalClass={}",
                req != null ? req.getSessionId() : null,
                req != null ? req.getUserId() : null,
                req != null ? req.getMessageId() : null,
                (req != null && req.getContent() != null) ? req.getContent().length() : null,
                req != null ? req.getMonsterId() : null,
                principal,
                principal != null ? principal.getClass().getName() : "null");

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null) {
            log.warn("[SECURITY] SecurityContext Authentication is null");
        } else {
            Object rawPrincipal = auth.getPrincipal();
            log.info("[SECURITY] authName={} · principalClass={} · detailsClass={} · authorities={}",
                    auth.getName(),
                    rawPrincipal != null ? rawPrincipal.getClass().getName() : "null",
                    auth.getDetails() != null ? auth.getDetails().getClass().getName() : "null",
                    auth.getAuthorities());
        }

        // 1) 필수 파라미터 검증
        if (req == null || req.getContent() == null || req.getSessionId() == null || req.getMessageId() == null) {
            log.warn("[VALIDATION] Invalid request payload: req={} (contentExists={} · sessionId={} · messageId={})",
                    req,
                    req != null && req.getContent() != null,
                    req != null ? req.getSessionId() : null,
                    req != null ? req.getMessageId() : null);
            sendError(req, "BAD_REQUEST", "요청 파라미터가 올바르지 않습니다.");
            return;
        }
        log.info("[DEBUG] Principal received at handler: {} (class={})" , principal, principal != null ? principal.getClass().getName() : "null");
        // 2) 인증 검증: StompAuthChannelInterceptor가 principal 세팅했는지 확인
        Long authedUserId = extractUserIdFromPrincipal(principal);

        if (authedUserId == null) {
            log.warn("❌ [채팅] principal이 없거나(user=null) userId 파싱 실패 principal={}", principal);
            sendError(req, "UNAUTHORIZED", "인증 정보가 없습니다.");
            return;
        }

        // 3) 클라이언트가 보낸 userId와 불일치할 경우 보호(선택: 불일치 시 FORBIDDEN, 혹은 서버 값으로 덮어쓰기)
        if (req.getUserId() != null && !authedUserId.equals(req.getUserId())) {
            log.warn("🚫 [채팅] 사용자 불일치: tokenUserId={} vs payloadUserId={}", authedUserId, req.getUserId());
            // 보안상 강하게 막고 싶으면 아래 주석 해제
            // sendError(req, "FORBIDDEN", "사용자 정보가 일치하지 않습니다.");
            // return;
        }

        // 서버 신뢰 값으로 덮어쓰기(권장)
        req.setUserId(authedUserId);

        final Long sessionId = req.getSessionId();

        // 4) 수신 로그
        log.info("📝 [채팅/요청] 세션ID={} · 사용자ID={} · 메시지ID={} · 내용길이={}",
                sessionId, req.getUserId(), req.getMessageId(),
                req.getContent() != null ? req.getContent().length() : 0);

        // 5) 비즈니스 로직: 서비스에 위임 (저장→AI호출→응답푸시까지 서비스에서 처리)
        chatService.askAndRelay(authedUserId, req.getMonsterId(), req.getContent(), req.getMessageId());
        log.info("[DISPATCHED] askAndRelay invoked: sessionId={} · userId={} · clientMessageId={}", sessionId, authedUserId, req.getMessageId());
    }

    /**
     * Principal에서 userId(Long)를 파싱.
     * StompAuthChannelInterceptor에서 UsernamePasswordAuthenticationToken의 principal로 userId(숫자 또는 문자열)를 넣었다는 가정.
     */
    private Long extractUserIdFromPrincipal(Principal principal) {
        log.info("Principal :{} (class={})", principal, principal != null ? principal.getClass().getName() : "null");
        if (principal == null) return null;
        try {
            // UsernamePasswordAuthenticationToken.getName()은 principal의 문자열 표현을 반환
            String name = principal.getName();
            log.info("getName 이름 :{}", name);
            if (name == null) return null;
            return Long.parseLong(name);
        } catch (Exception e) {
            // 혹시 principal이 Long인 경우 등 다양한 케이스 대비
            try {
                Object raw = (principal instanceof org.springframework.security.core.Authentication)
                        ? ((org.springframework.security.core.Authentication) principal).getPrincipal()
                        : null;
                if (raw instanceof Long) return (Long) raw;
                if (raw instanceof String) return Long.parseLong((String) raw);
            } catch (Exception ignore) {}
            log.warn("⚠️ principal에서 userId 변환 실패: principal={}", principal, e);
            return null;
        }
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

        if (timeout) {
            log.warn("⏳ [채팅/타임아웃] 세션ID={} · 메시지ID={} · 사유={}",
                    req.getSessionId(), req.getMessageId(), msg);
        } else {
            log.error("❌ [채팅/오류] 세션ID={} · 메시지ID={} · 사유={} · 예외={}",
                    req.getSessionId(), req.getMessageId(), msg, ex.toString());
        }
    }

    @MessageMapping("/chat/friend.ask")
    public void handleFriendAsk(@Payload FriendAskRequest req, Principal principal) {
        // ENTRY log with request/principal/security context details
        log.info("➡️ [ENTRY] handleFriendAsk: sessionId={} · principal={} · principalClass={}",
                req != null ? req.getSessionId() : null,
                (req != null && req.getContent() != null) ? req.getContent().length() : null,
                principal,
                principal != null ? principal.getClass().getName() : "null");

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null) {
            log.warn("[SECURITY] SecurityContext Authentication is null");
        } else {
            Object rawPrincipal = auth.getPrincipal();
            log.info("[SECURITY] authName={} · principalClass={} · detailsClass={} · authorities={}",
                    auth.getName(),
                    rawPrincipal != null ? rawPrincipal.getClass().getName() : "null",
                    auth.getDetails() != null ? auth.getDetails().getClass().getName() : "null",
                    auth.getAuthorities());
        }

        // 1) 필수 파라미터 검증
        if (req == null || req.getContent() == null || req.getSessionId() == null) {
            log.warn("[VALIDATION] Invalid request payload: req={} (contentExists={} · sessionId={})",
                    req,
                    req != null && req.getContent() != null,
                    req != null ? req.getSessionId() : null);
            return;
        }
        log.info("[DEBUG] Principal received at handler: {} (class={})" , principal, principal != null ? principal.getClass().getName() : "null");
        // 2) 인증 검증: StompAuthChannelInterceptor가 principal 세팅했는지 확인
        Long authedUserId = extractUserIdFromPrincipal(principal);

        if (authedUserId == null) {
            log.warn("❌ [채팅] principal이 없거나(user=null) userId 파싱 실패 principal={}", principal);
            return;
        }

        final Long sessionId = req.getSessionId();

        // 4) 수신 로그
        log.info("📝 [채팅/요청] 세션ID={} ·  내용길이={}",
                sessionId,
                req.getContent() != null ? req.getContent().length() : 0);

        // 5) 비즈니스 로직: 서비스에 위임 (저장→AI호출→응답푸시까지 서비스에서 처리)
        chatService.askFriend(req.getSessionId(), req.getContent());
        log.info("[DISPATCHED] askAndRelay invoked: sessionId={} · userId={}", sessionId, authedUserId);
    }

}