package com.example.chatbotpet.backend.domain.chat.service;

import com.example.chatbotpet.backend.domain.chat.ai.dto.AiCreateSessionResponse;
import com.example.chatbotpet.backend.domain.chat.dto.CreateSessionRequest;
import com.example.chatbotpet.backend.domain.chat.dto.CreateSessionResponse;
import com.example.chatbotpet.backend.domain.chat.repository.ChatRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.reactive.function.client.WebClientResponseException;

import java.time.ZoneId;
import java.util.Map;
import java.util.Objects;

@Slf4j
@Service
@RequiredArgsConstructor
public class ChatService {

    private final ChatRepository repo;

    @Qualifier("aiWebClient")
    private final WebClient aiWebClient;

    private static final ZoneId KST = ZoneId.of("Asia/Seoul");

    /**
     * 오늘자 (user, monster) 세션을 생성/조회하여 AI의 session_id를 반환한다.
     * - 있으면 DB 값 바로 반환
     * - 없으면 AI에 생성 요청 → 응답 session_id를 personal_chat에 INSERT 후 반환
     */
    @Transactional
    public CreateSessionResponse createOrGetTodaySession(CreateSessionRequest req, long authedUserId) {
        // 0) 인증 사용자 검증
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
            // 표시용 몬스터 정보
            Map<String, Object> basics = repo.getMonsterBasics(monsterId);
            Integer type = basics != null && basics.get("type") != null ? ((Number) basics.get("type")).intValue() : null;
            Integer level = basics != null && basics.get("level") != null ? ((Number) basics.get("level")).intValue() : null;
            Integer affection = basics != null && basics.get("affection") != null ? ((Number) basics.get("affection")).intValue() : null;
            String monsterName = basics != null ? (String) basics.get("monster_name") : req.getMonsterName();

            return CreateSessionResponse.builder()
                    .sessionId(aiSessionId)
                    .userMonsterId(monsterId)
                    .monsterName(monsterName)
                    .type(type)                       // 클라 표시용
                    .level(level)
                    .affection(affection)
                    .build();
        }

        // 2) 없으면 AI 생성에 필요한 부가정보 조회
        final Map<String, Object> basics = repo.getMonsterBasics(monsterId);
        final String monsterName   = basics != null ? (String) basics.get("monster_name") : req.getMonsterName();
        final String monsterTraits = basics != null ? (String) basics.get("traits")       : null;
        final Integer type         = basics != null && basics.get("type")      != null ? ((Number) basics.get("type")).intValue()      : null;
        final Integer level        = basics != null && basics.get("level")     != null ? ((Number) basics.get("level")).intValue()     : null;
        final Integer affection    = basics != null && basics.get("affection") != null ? ((Number) basics.get("affection")).intValue() : null;

        String userDisplayName = repo.getUserDisplayName(userId);
        if (userDisplayName == null || userDisplayName.isBlank()) {
            throw new IllegalStateException("사용자 표시 이름이 비어 있습니다. userId=" + userId);
        }
        if (monsterTraits == null || monsterTraits.isBlank()) {
            throw new IllegalStateException("몬스터 traits가 비어 있습니다. monsterId=" + monsterId);
        }

        // 3) AI 서버에 세션 생성 요청(동기)
        String aiSessionIdStr = requestAiSessionId(userId, monsterId, monsterName, userDisplayName, monsterTraits);
        long aiSessionId;
        try {
            aiSessionId = Long.parseLong(aiSessionIdStr);
        } catch (NumberFormatException e) {
            throw new IllegalStateException("AI session_id가 숫자가 아닙니다: " + aiSessionIdStr, e);
        }

        // 4) DB에 오늘 row INSERT (session_id 포함)
        try {
            repo.insertTodaySession(userId, monsterId, aiSessionId);
        } catch (DuplicateKeyException dup) {
            // 동시성(중복 진입) 대비: 유니크 충돌 시 다시 조회
            log.warn("[RACE] personal_chat unique 충돌. 재조회로 대체. {}", dup.getMessage());
            var again = repo.findTodaySession(userId, monsterId);
            if (again == null || again.get("session_id") == null) {
                throw dup; // 정말 이상할 때만 전파
            }
            aiSessionId = ((Number) again.get("session_id")).longValue();
        }

        // 5) 응답 (표시용 필드 포함)
        return CreateSessionResponse.builder()
                .sessionId(aiSessionId)
                .userMonsterId(monsterId)
                .monsterName(monsterName)
                .type(type)
                .level(level)
                .affection(affection)
                .build();
    }

    /** AI 서버 /api/v1/sessions: 세션 생성 후 session_id(string) 반환 */
    private String requestAiSessionId(long userId, long monsterId, String monsterName,
                                      String userNickname, String monsterTraits) {
        try {
            AiCreateSessionResponse res = aiWebClient.post()
                    .uri(b -> b.path("/sessions/")
                            .queryParam("user_id", userId)
                            .queryParam("monster_id", monsterId)
                            .queryParam("monster_name", monsterName)
                            .queryParam("user_nickname", userNickname)
                            .queryParam("monster_traits", monsterTraits)
                            // type/argument/topic 은 미전달
                            .build())
                    .retrieve()
                    .bodyToMono(AiCreateSessionResponse.class)
                    .block(); // 반드시 받아야 하므로 동기

            if (res == null || res.getSession_id() == null || res.getSession_id().isBlank()) {
                throw new IllegalStateException("AI 응답에 session_id 없음");
            }
            log.info("[AI] /sessions OK, session_id={}", res.getSession_id());
            return res.getSession_id();
        } catch (WebClientResponseException e) {
            log.error("[AI] /sessions {} {}: {}", e.getStatusCode().value(), e.getStatusText(), e.getResponseBodyAsString());
            throw e;
        }
    }
}
