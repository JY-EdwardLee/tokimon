// ChatService.java
package com.example.chatbotpet.backend.domain.chat.service;

import com.example.chatbotpet.backend.domain.chat.dto.CreateSessionRequest;
import com.example.chatbotpet.backend.domain.chat.dto.CreateSessionResponse;
import com.example.chatbotpet.backend.domain.chat.repository.ChatRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.ZoneId;
import java.util.Map;
import java.util.Objects;

@Slf4j
@Service
@RequiredArgsConstructor
public class ChatService {

    private final ChatRepository repo;
    private static final ZoneId KST = ZoneId.of("Asia/Seoul");

    @Transactional
    public CreateSessionResponse createOrGetTodaySession(CreateSessionRequest req, long authedUserId) {
        // 보안: 인증된 사용자와 요청 body의 userId 일치 확인
        if (!Objects.equals(authedUserId, req.getUserId())) {
            throw new IllegalArgumentException("인증된 유저가 아닙니다.");
        }

        Long userId = req.getUserId();
        Long monsterId = req.getMonsterId();
        String monsterName = req.getMonsterName();

        Objects.requireNonNull(userId, "userId is required");
        Objects.requireNonNull(monsterId, "monsterId is required");
        Objects.requireNonNull(monsterName, "monsterName is required");

        // 있으면 기존 세션 idx, 없으면 새로 만들고 idx 반환
        long sessionId = repo.upsertTodaySession(userId, monsterId);

        //  몬스터 정보
        Map<String,Object> mp = repo.getMonsterInfo(monsterId);
        Integer type = mp != null && mp.get("type") != null ? ((Number) mp.get("type")).intValue() : null;
        Integer level = mp != null && mp.get("level") != null ? ((Number) mp.get("level")).intValue() : null;
        Integer affection = mp != null && mp.get("affection") != null ? ((Number) mp.get("affection")).intValue() : null;

        return CreateSessionResponse.builder()
                .sessionId(sessionId)
                .userMonsterId(monsterId)
                .monsterName(monsterName)
                .type(type)
                .level(level)
                .affection(affection)
                .build();
    }
}
