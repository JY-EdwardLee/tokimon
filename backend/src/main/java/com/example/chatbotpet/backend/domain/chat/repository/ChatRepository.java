package com.example.chatbotpet.backend.domain.chat.repository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Date;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;

@Repository
@RequiredArgsConstructor
public class ChatRepository {

    private final JdbcTemplate jdbc;
    private static final ZoneId KST = ZoneId.of("Asia/Seoul");

    // 몬스터 정보
    public Map<String, Object> getMonsterProfile(long userMonsterId) {
        String sql = """
        SELECT idx,
               monster_name,
               traits,
               type,
               level,
               affection,
               call_name
          FROM user_monsters
         WHERE idx = ?
         LIMIT 1
    """;
        var rows = jdbc.queryForList(sql, userMonsterId);
        return rows.isEmpty() ? null : rows.get(0);
    }

    // 오늘 세션 upsert (없으면 생성, 있으면 그대로 반환)
    public Map<String, Object> upsertTodaySession(long userId, long monsterId, long aiSessionId) {
        LocalDate today = LocalDate.now(KST);
        String sql = """
            INSERT INTO personal_chat (users_idx, user_monsters_idx, chat_date, message_count, session_id)
            VALUES (?, ?, ?, 0, ?)
            ON CONFLICT (users_idx, user_monsters_idx, chat_date)
            DO UPDATE SET created_at = personal_chat.created_at
            RETURNING idx, session_id
        """;
        return jdbc.queryForMap(sql, userId, monsterId, Date.valueOf(today), aiSessionId);
    }

    // 오늘 세션 조회만
    public Map<String, Object> findTodaySession(long userId, long monsterId) {
        LocalDate today = LocalDate.now(KST);
        String sql = """
            SELECT idx, session_id
              FROM personal_chat
             WHERE users_idx = ? AND user_monsters_idx = ? AND chat_date = ?
             LIMIT 1
        """;
        var rows = jdbc.queryForList(sql, userId, monsterId, Date.valueOf(today));
        return rows.isEmpty() ? null : rows.get(0);
    }

    // 유저 질문 INSERT (PENDING)
    public long insertUserQuestion(long personalChatIdx, String question) {
        String sql = """
            INSERT INTO personal_chat_messages
                (personal_chat_idx, user_question, question_time, status)
            VALUES (?, ?, now(), 'PENDING')
            RETURNING idx
        """;
        return jdbc.queryForObject(sql, Long.class, personalChatIdx, question);
    }

    // AI 전송 성공 → SENT (이미 COMPLETED면 건드리지 않음)
    public int markSent(long messageId) {
        String sql = """
            UPDATE personal_chat_messages
               SET status = 'SENT'
             WHERE idx = ?
               AND status = 'PENDING'
        """;
        return jdbc.update(sql, messageId);
    }

    // 응답 완료: COMPLETED로 처음 전이될 때만 personal_chat_idx 반환
    public Long completeWithResponseAndGetChatId(long messageId, String botResponse, String aiMetadataJsonNullable) {
        String sql = """
            UPDATE personal_chat_messages
               SET bot_response = ?,
                   response_time = now(),
                   status = 'COMPLETED',
                   ai_metadata = CAST(? AS JSONB)
             WHERE idx = ?
               AND status = 'SENT'
            RETURNING personal_chat_idx
        """;
        var rows = jdbc.queryForList(sql, botResponse, aiMetadataJsonNullable, messageId);
        return rows.isEmpty() ? null : ((Number) rows.get(0).get("personal_chat_idx")).longValue();
    }

    // message_count +1
    public int bumpMessageCount(long personalChatIdx) {
        String sql = "UPDATE personal_chat SET message_count = message_count + 1 WHERE idx = ?";
        return jdbc.update(sql, personalChatIdx);
    }


    // 특정 날짜(캘린더) 대화 히스토리 조회
    public List<Map<String, Object>> getHistoryByDate(long usersIdx, long userMonstersIdx, LocalDate date) {
        String sql = """
        SELECT m.idx,
               m.user_question,
               m.bot_response,
               m.question_time,
               m.response_time,
               m.status,
               m.ai_metadata
          FROM personal_chat pc
          JOIN personal_chat_messages m
            ON m.personal_chat_idx = pc.idx
         WHERE pc.users_idx = ?
           AND pc.user_monsters_idx = ?
           AND pc.chat_date = ?
         ORDER BY m.question_time ASC
    """;
        return jdbc.queryForList(sql, usersIdx, userMonstersIdx, Date.valueOf(date));
    }

    // 특정 날짜의 COMPLETED 메시지 히스토리만 조회
    public List<Map<String, Object>> getCompletedHistoryByDate(long usersIdx, long userMonstersIdx, LocalDate date) {
        String sql = """
        SELECT m.idx,
               m.user_question,
               m.bot_response,
               m.question_time,
               m.response_time,
               m.status,
               m.ai_metadata
          FROM personal_chat pc
          JOIN personal_chat_messages m
            ON m.personal_chat_idx = pc.idx
         WHERE pc.users_idx = ?
           AND pc.user_monsters_idx = ?
           AND pc.chat_date = ?
           AND m.status = 'COMPLETED'
         ORDER BY m.question_time ASC
    """;
        return jdbc.queryForList(sql, usersIdx, userMonstersIdx, Date.valueOf(date));
    }

    public Long findUserMonsterIdByChatId(long personalChatId) {
        String sql = "SELECT user_monsters_idx FROM personal_chat WHERE idx = ?";
        var rows = jdbc.queryForList(sql, personalChatId);
        return rows.isEmpty() ? null : ((Number) rows.get(0).get("user_monsters_idx")).longValue();
    }

    public Map<String, Object> findAffectionAndLevelByUserMonsterId(long userMonsterId) {
        String sql = "SELECT affection, level FROM user_monsters WHERE idx = ?";
        var rows = jdbc.queryForList(sql, userMonsterId);
        return rows.isEmpty() ? null : rows.get(0);
    }

    public int updateAffectionAndLevelByUserMonsterId(long userMonsterId, int affection, int level) {
        String sql = "UPDATE user_monsters SET affection = ?, level = ? WHERE idx = ?";
        return jdbc.update(sql, affection, level, userMonsterId);
    }

}
