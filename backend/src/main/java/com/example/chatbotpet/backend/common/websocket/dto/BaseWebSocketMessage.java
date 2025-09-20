package com.example.chatbotpet.backend.common.websocket.dto;
// 기본 메시지 구조

import lombok.*;

import java.time.LocalDateTime;

/**
 * WebSocket 메시지 기본 구조
 * - 모든 WebSocket 메시지의 공통 필드 정의
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class BaseWebSocketMessage {

    private String type;           // 메시지 타입 (PARTICIPANT_JOINED, GAME_STARTED 등)
    private Long roomId;           // 방 ID (nullable, 전역 메시지인 경우)
    private Long senderId;         // 발신자 ID
    private Object payload;        // 실제 데이터 내용
    private LocalDateTime timestamp; // 메시지 생성 시간

    /**
     * 메시지 타입 열거형
     * - 새로운 이벤트 타입이 생기면 여기에 추가
     */
    public static class MessageType {
        // 방 관련 이벤트
        public static final String PARTICIPANT_JOINED = "PARTICIPANT_JOINED";
        public static final String PARTICIPANT_LEFT = "PARTICIPANT_LEFT";
        public static final String READY_TOGGLED = "READY_TOGGLED";
        public static final String ROOM_UPDATED = "ROOM_UPDATED";
        public static final String PARTICIPANT_UPDATED = "PARTICIPANT_UPDATED";
        public static final String ROOM_DELETED = "ROOM_DELETED";

        // 게임 관련 이벤트
        public static final String GAME_STARTED = "GAME_STARTED";
        public static final String GAME_ENDED = "GAME_ENDED";
        public static final String TURN_CHANGED = "TURN_CHANGED";
        public static final String CHAT_MESSAGE = "CHAT_MESSAGE";

        // 친구 관련 이벤트
        public static final String FRIEND_REQUEST_RECEIVED = "FRIEND_REQUEST_RECEIVED";
        public static final String FRIEND_REQUEST_ACCEPTED = "FRIEND_REQUEST_ACCEPTED";

        // 챗봇 채팅 관련 이벤트 ( 나 - 챗봇 / 친구 - 챗봇 )
        public static final String CHATBOT_MY_MSG_RECEIVED = "CHATBOT_MY_MSG_RECEIVED";

        public static final String CHATBOT_FRIEND_MSG_RECEIVED = "CHATBOT_FRIEND_MSG_RECEIVED";

        //  토론 게임 전용 이벤트
        public static final String DEBATE_MESSAGE = "DEBATE_MESSAGE";
        public static final String DEBATE_FINISHED = "DEBATE_FINISHED";

        // 소개팅 게임 전용 이벤트
        public static final String DATING_MESSAGE = "DATING_MESSAGE";
        public static final String DATING_EVALUATION = "DATING_EVALUATION";
        public static final String DATING_FINISHED = "DATING_FINISHED";

        // 뒷담 게임 전용 이벤트
        public static final String GOSSIP_MESSAGE = "GOSSIP_MESSAGE";
        public static final String GOSSIP_FINISHED = "GOSSIP_FINISHED";

    }


}
