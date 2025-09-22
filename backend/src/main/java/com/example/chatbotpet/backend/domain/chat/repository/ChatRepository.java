// ChatRepository.java
package com.example.chatbotpet.backend.domain.chat.repository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Date;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Map;

@Repository
@RequiredArgsConstructor
public class ChatRepository {

    private final JdbcTemplate jdbc;
    private static final ZoneId KST = ZoneId.of("Asia/Seoul");

    /** 몬스터 정보 조회 */
    public Map<String,Object> getMonsterInfo(long userMonsterId) {
        String sql = """
            SELECT idx, type, level, affection
            FROM user_monsters
            WHERE idx = ?
            LIMIT 1
        """;
        var list = jdbc.queryForList(sql, userMonsterId);
        return list.isEmpty() ? null : list.get(0);
    }


    /** 몬스터 기본 정보 + 이름/특징까지 한번에 조회 */
    public Map<String, Object> getMonsterBasics(long userMonsterId) {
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

    /** 유저 표시 이름: 닉네임이 비거나 NULL이면 username으로 폴백 */
    public String getUserDisplayName(long userId) {
        String sql = """
            SELECT COALESCE(NULLIF(nickname, ''), username) AS display_name
            FROM users
            WHERE idx = ?
            LIMIT 1
        """;
        return jdbc.query(sql, rs -> rs.next() ? rs.getString("display_name") : null, userId);
    }

    /** (선택) traits만 필요할 때 */
    public String getMonsterTraits(long userMonsterId) {
        String sql = "SELECT traits FROM user_monsters WHERE idx = ? LIMIT 1";
        return jdbc.query(sql, rs -> rs.next() ? rs.getString(1) : null, userMonsterId);

    }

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

    /** AI에서 받은 session_id로 오늘 row 생성 후 idx 반환 */
    public long insertTodaySession(long userId, long monsterId, long aiSessionId) {
        LocalDate today = LocalDate.now(KST);
        String sql = """
        INSERT INTO personal_chat (users_idx, user_monsters_idx, chat_date, message_count, session_id)
        VALUES (?, ?, ?, 0, ?)
        RETURNING idx
    """;
        return jdbc.queryForObject(sql, Long.class, userId, monsterId, Date.valueOf(today), aiSessionId);
    }
}