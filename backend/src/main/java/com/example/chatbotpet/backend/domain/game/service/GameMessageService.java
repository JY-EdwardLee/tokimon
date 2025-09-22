package com.example.chatbotpet.backend.domain.game.service;
import com.example.chatbotpet.backend.domain.game.entity.DebateMessages;
import com.example.chatbotpet.backend.domain.game.repository.DebateMessagesRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
// 3. 메시지 저장 전담 서비스
@Service
@RequiredArgsConstructor
@Slf4j
public class GameMessageService {

    private final DebateMessagesRepository debateMessagesRepository;

    /**
     * 토론 메시지 저장
     */
    @Transactional
    public void saveDebateMessage(Long roomDebateIdx, Long monsterId, String content, Integer turnNumber) {
        DebateMessages message = DebateMessages.builder()
                .roomDebateIdx(roomDebateIdx)
                .senderMonsterIdx(monsterId)
                .turnNumber(turnNumber)
                .messageType("STATEMENT")
                .content(content)
                .build();

        debateMessagesRepository.save(message);
        log.info("💾 토론 메시지 저장 완료 - 턴: {}", turnNumber);
    }
}
