package com.example.chatbotpet.backend.domain.chat.service;

import com.example.chatbotpet.backend.domain.chat.dto.*;
import com.example.chatbotpet.backend.domain.chat.repository.ChatRepository;
import com.example.chatbotpet.backend.domain.chat.ai.service.AiRelayService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.CompletableFuture;

@Slf4j
@Service
@RequiredArgsConstructor
public class ChatService {

    private final ChatRepository repo;
    private final AiRelayService aiRelay;
    private final SimpMessagingTemplate messagingTemplate;

    private final PlatformTransactionManager txManager;
    private final ZoneId KST = ZoneId.of("Asia/Seoul");

    /** 오늘자 세션 생성/조회 */
    public CreateSessionResponse createOrGetTodaySession(CreateSessionRequest req, long authedUserId) {
        if (!Objects.equals(authedUserId, req.getUserId())) {
            throw new IllegalArgumentException("인증된 유저가 아닙니다.");
        }
        final long userId = Objects.requireNonNull(req.getUserId(), "userId is required");
        final long monsterId = Objects.requireNonNull(req.getMonsterId(), "monsterId is required");
        Objects.requireNonNull(req.getMonsterName(), "monsterName is required");

        // 1) 오늘 세션 존재여부 확인
        var existing = repo.findTodaySession(userId, monsterId);
        if (existing != null && existing.get("session_id") != null) {
            long aiSessionId = ((Number) existing.get("session_id")).longValue();

            Map<String, Object> prof = repo.getMonsterProfile(monsterId);
            Integer type = prof != null && prof.get("type") != null ? ((Number) prof.get("type")).intValue() : null;
            Integer level = prof != null && prof.get("level") != null ? ((Number) prof.get("level")).intValue() : null;
            Integer affection = prof != null && prof.get("affection") != null ? ((Number) prof.get("affection")).intValue() : null;
            String monsterName = prof != null ? (String) prof.get("monster_name") : req.getMonsterName();

            return CreateSessionResponse.builder()
                    .sessionId(aiSessionId)
                    .userMonsterId(monsterId)
                    .monsterName(monsterName)
                    .type(type)
                    .level(level)
                    .affection(affection)
                    .build();
        }

        // 2) AI 세션 생성에 필요한 프로필 조회
        final Map<String, Object> prof = repo.getMonsterProfile(monsterId);
        final String monsterName   = prof != null ? (String) prof.get("monster_name") : req.getMonsterName();
        final String monsterTraits = prof != null ? (String) prof.get("traits")       : null;
        final Integer type         = prof != null && prof.get("type")      != null ? ((Number) prof.get("type")).intValue()      : null;
        final Integer level        = prof != null && prof.get("level")     != null ? ((Number) prof.get("level")).intValue()     : null;
        final Integer affection    = prof != null && prof.get("affection") != null ? ((Number) prof.get("affection")).intValue() : null;
        final String callName      = prof != null ? (String) prof.get("call_name") : null;

        if (monsterTraits == null || monsterTraits.isBlank()) {
            throw new IllegalStateException("몬스터 traits가 비어 있습니다. monsterId=" + monsterId);
        }

        // 3) AI 서버에 세션 생성 요청
        long aiSessionId = aiRelay.createSession(userId, monsterId, monsterName, callName, monsterTraits);

        // 4) DB에 오늘 row INSERT (session_id 포함)
        try {
            repo.upsertTodaySession(userId, monsterId, aiSessionId);
        } catch (DuplicateKeyException dup) {
            log.warn("[RACE] personal_chat unique 충돌. 재조회로 대체. {}", dup.getMessage());
            var again = repo.findTodaySession(userId, monsterId);
            if (again == null || again.get("session_id") == null) {
                throw dup;
            }
            aiSessionId = ((Number) again.get("session_id")).longValue();
        }

        // 5) 응답
        return CreateSessionResponse.builder()
                .sessionId(aiSessionId)
                .userMonsterId(monsterId)
                .monsterName(monsterName)
                .type(type)
                .level(level)
                .affection(affection)
                .build();
    }

    /**  질문 저장 → SENT → AI 전달(비동기) → 응답 수신 시 COMPLETED + WebSocket 푸시 */
    public long askAndRelay(long usersIdx, long userMonstersIdx, String content, String clientMessageId) {
        var session = repo.findTodaySession(usersIdx, userMonstersIdx);
        if (session == null) {
            // 방어: 혹시 프론트가 세션 확보 안하고 들어오면 자동 생성
            long sid = aiRelay.createSession(usersIdx, userMonstersIdx,
                    (String)Objects.requireNonNull(repo.getMonsterProfile(userMonstersIdx)).get("monster_name"),
                    (String)repo.getMonsterProfile(userMonstersIdx).get("call_name"),
                    (String)repo.getMonsterProfile(userMonstersIdx).get("traits"));
            session = repo.upsertTodaySession(usersIdx, userMonstersIdx, sid);
        }

        long personalChatIdx = ((Number) session.get("idx")).longValue();
        long sessionId       = ((Number) session.get("session_id")).longValue();

        // 1) 메시지 저장(PENDING)
        long messageId = repo.insertUserQuestion(personalChatIdx, content);
        // 2) 전송 성공 가정하여 SENT
        repo.markSent(messageId);

        // 3) AI로 전달 (응답 오면 COMPLETE 처리)
        CompletableFuture<String> fut = aiRelay.ask(content, usersIdx, userMonstersIdx, sessionId, String.valueOf(messageId));
        fut.thenAccept(ans -> {
                    try {
                        completeMessage(messageId, ans, null);
                    } finally {
                        // WebSocket 응답 푸시
                        SelfAskResponse reply = SelfAskResponse.builder()
                                .type("CHATBOT_MY_MSG_RECEIVED")
                                .sessionId(sessionId)
                                .senderId(usersIdx)
                                .payload(SelfAskResponse.Payload.builder()
                                        .messageId(clientMessageId)
                                        .text(ans)
                                        .build())
                                .timestamp(OffsetDateTime.now().toString())
                                .build();
                        String dest = "/queue/chat/self/" + sessionId;
                        log.info("[SEND][SERVICE] destination={} · clientMessageId={} · answerLen={}", dest, clientMessageId, ans != null ? ans.length() : 0);
                        messagingTemplate.convertAndSend(dest, reply);
                    }
                })
                .exceptionally(ex -> {
                    log.error("[AI] ask 실패: {}", ex.toString());
                    // 에러 응답도 푸시
                    SelfAskResponse err = SelfAskResponse.builder()
                            .type("CHATBOT_MY_MSG_ERROR")
                            .sessionId(sessionId)
                            .senderId(usersIdx)
                            .payload(SelfAskResponse.Payload.builder()
                                    .messageId(clientMessageId)
                                    .errorCode("AI_DOWNSTREAM_ERROR")
                                    .errorMessage("AI 서버 호출 중 오류가 발생했습니다.")
                                    .build())
                            .timestamp(OffsetDateTime.now().toString())
                            .build();
                    messagingTemplate.convertAndSend("/queue/chat/self/" + sessionId, err);
                    return null;
                });

        return messageId;
    }


    // 친구 세션 생성
    public FriendCreateSessionResponse createFriendSession(FriendCreateSessionRequest req) {

        final Long monsterId = req.getMonsterId();
        final Long userId = req.getUserId();
        final String monsterName = req.getMonsterName();
        final String userNickname = req.getUserNickname();

        // 3) AI 서버에 세션 생성 요청
        long aiSessionId = aiRelay.createFriendSession(userId, monsterId, monsterName, userNickname);

        // 5) 응답
        return FriendCreateSessionResponse.builder()
                .sessionId(aiSessionId)
                .build();
    }

    // 친구 대화 요청
    public void askFriend(long sessionId, String content) {

        CompletableFuture<String> fut = aiRelay.askFriend(content, sessionId);
        fut.thenAccept(ans -> {
                    // WebSocket 응답 푸시
                    SelfAskResponse reply = SelfAskResponse.builder()
                            .type("CHATBOT_FRIEND_MSG_RECEIVED")
                            .sessionId(sessionId)
                            .payload(SelfAskResponse.Payload.builder()
                                    .text(ans)
                                    .build())
                            .timestamp(OffsetDateTime.now().toString())
                            .build();
                    String dest = "/queue/chat/friend/" + sessionId;
                    log.info("[SEND][FRIEND] destination={} · answerLen={}", dest, ans != null ? ans.length() : 0);
                    messagingTemplate.convertAndSend(dest, reply);
                })
                .exceptionally(ex -> {
                    log.error("[AI] askFriend 실패: {}", ex.toString());
                    // 에러 응답도 푸시
                    SelfAskResponse err = SelfAskResponse.builder()
                            .type("CHATBOT_FRIEND_MSG_ERROR")
                            .sessionId(sessionId)
                            .payload(SelfAskResponse.Payload.builder()
                                    .errorCode("AI_DOWNSTREAM_ERROR")
                                    .errorMessage("AI 서버 호출 중 오류가 발생했습니다.")
                                    .build())
                            .timestamp(OffsetDateTime.now().toString())
                            .build();
                    messagingTemplate.convertAndSend("/queue/chat/friend/" + sessionId, err);
                    return null;
                });
    }


    /** 응답 반영: 처음 COMPLETED 시에만 message_count +1 */
    public boolean completeMessage(long messageId, String botResponse, String aiMetadataJsonNullable) {
        TransactionTemplate tx = new TransactionTemplate(txManager);
        return tx.execute(status -> {
            // 1. 메시지 상태를 COMPLETED로 변경하고, 채팅 ID를 가져옴
            Long chatId = repo.completeWithResponseAndGetChatId(messageId, botResponse, aiMetadataJsonNullable);
            if (chatId == null) return false; // 이미 처리된 메시지면 종료

            // 2. 채팅 횟수(message_count) 1 증가
            int updated = repo.bumpMessageCount(chatId);
            if (updated != 1) throw new IllegalStateException("message_count bump 실패 chatId=" + chatId);

            // 3. 애정도 및 레벨업 처리
            try {
                handleAffectionAndLevelUp(chatId);
            } catch (Exception e) {
                log.error("[Affection] 애정도 및 레벨업 처리 중 오류 발생 - chatId: {}, error: {}", chatId, e.getMessage());
                // 여기서 트랜잭션을 롤백할지, 또는 로깅만 하고 넘어갈지 정책에 따라 결정할 수 있습니다.
                // 지금은 로깅만 하고 넘어갑니다.
            }

            return true;
        });
    }

    private void handleAffectionAndLevelUp(long chatId) {
        // 1. 채팅 ID로 몬스터 ID 조회
        Long userMonsterId = repo.findUserMonsterIdByChatId(chatId);
        if (userMonsterId == null) {
            log.warn("[Affection] 몬스터 ID를 찾을 수 없습니다. chatId: {}", chatId);
            return;
        }

        // 2. 현재 애정도와 레벨 조회
        Map<String, Object> monsterStats = repo.findAffectionAndLevelByUserMonsterId(userMonsterId);
        if (monsterStats == null) {
            log.warn("[Affection] 몬스터 정보를 찾을 수 없습니다. userMonsterId: {}", userMonsterId);
            return;
        }

        int currentAffection = ((Number) monsterStats.get("affection")).intValue();
        int currentLevel = ((Number) monsterStats.get("level")).intValue();

        // 3. 애정도 1 증가
        int newAffection = currentAffection + 1;
        int newLevel = currentLevel;

        // 4. 레벨업 조건 확인
        if (newAffection >= 15 && currentLevel < 3) {
            newLevel = 3;
        } else if (newAffection >= 10 && currentLevel < 2) {
            newLevel = 2;
        } else if (newAffection >= 5 && currentLevel < 1) {
            newLevel = 1;
        }

        // 5. 변경된 애정도와 레벨을 DB에 저장
        repo.updateAffectionAndLevelByUserMonsterId(userMonsterId, newAffection, newLevel);
        log.info("[Affection] 몬스터 상태 업데이트 완료 - monsterId: {}, newAffection: {}, newLevel: {}", userMonsterId, newAffection, newLevel);
    }

    /** 날짜 기반 히스토리 */
    public java.util.List<java.util.Map<String, Object>> historyByDate(long usersIdx, long userMonstersIdx, LocalDate date) {
        return repo.getHistoryByDate(usersIdx, userMonstersIdx, date);
    }

    /** 날짜 기반 히스토리(완료된 메시지만) */
    public java.util.List<java.util.Map<String, Object>> historyByDateCompleted(long usersIdx, long userMonstersIdx, LocalDate date) {
        return repo.getCompletedHistoryByDate(usersIdx, userMonstersIdx, date);
    }

    /** 오늘 기준 히스토리(완료된 메시지만) */
    public java.util.List<java.util.Map<String, Object>> historyTodayCompleted(long usersIdx, long userMonstersIdx) {
        LocalDate today = LocalDate.now(KST);
        return repo.getCompletedHistoryByDate(usersIdx, userMonstersIdx, today);
    }
}
