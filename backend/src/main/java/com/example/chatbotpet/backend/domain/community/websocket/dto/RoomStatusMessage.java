package com.example.chatbotpet.backend.domain.community.websocket.dto;

import com.example.chatbotpet.backend.common.websocket.dto.BaseWebSocketMessage;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDateTime;
import java.util.Map;
/**
 * 방 상태 변경 메시지 DTO
 * - 참가자 입장/퇴장, 준비상태 변경, 방 설정 수정 등
 */

@Data
@EqualsAndHashCode(callSuper = true)
public class RoomStatusMessage extends BaseWebSocketMessage {

    public RoomStatusMessage(String type, Long roomId, Long senderId, Object payload) {
        super(type, roomId, senderId, payload, LocalDateTime.now());
    }

    /**
     * 참가자 입장 메시지 생성 (상세 정보 + 전체 스냅샷 포함)
     * participant: {
     *   userId, userName, monsterId, monsterName, type, level,
     *   characterProfile?: { hobby, values, job, age, gender }
     *   * }
     */
    public static RoomStatusMessage participantJoinedWithSnapshot(Long roomId,
                                                                  Long userId,
                                                                  String userName,
                                                                  Integer currentPlayers,
                                                                  Map<String, Object> participant,
                                                                  Map<String, Object> allParticipants) {
        Map<String, Object> payload = Map.of(
                "userName", userName,
                "currentPlayers", currentPlayers,
                "maxPlayers", 2,
                "participant", participant,
                "allParticipants", allParticipants
        );
        return new RoomStatusMessage(MessageType.PARTICIPANT_JOINED, roomId, userId, payload);
    }

    /**
     * 참가자 퇴장 메시지 생성 (Redis 상태 연동)
     */
    public static RoomStatusMessage participantLeft(Long roomId, Long userId, String userName,
                                                    Integer remainingPlayers, String newRoomStatus) {
        Map<String, Object> payload = Map.of(
                "userName", userName,
                "remainingPlayers", remainingPlayers,
                "roomStatus", newRoomStatus,                    // 실제 Redis 상태 반영
                "backToRecruiting", "WAITING".equals(newRoomStatus)  // Redis 상태 기반 판단
        );
        return new RoomStatusMessage(MessageType.PARTICIPANT_LEFT, roomId, userId, payload);
    }

    /**
     * 준비 상태 변경 메시지 생성
     */
    public static RoomStatusMessage readyToggled(Long roomId, Long userId, boolean ready, boolean canStart) {
        Map<String, Object> payload = Map.of(
                "ready", ready,
                "canStart", canStart
        );
        return new RoomStatusMessage(MessageType.READY_TOGGLED, roomId, userId, payload);
    }

    /**
     * 방 생성 메시지
     */
    public static RoomStatusMessage roomCreated(Long roomId, Long userId, String roomTitle) {
        Map<String, Object> payload = Map.of(
                "roomTitle", roomTitle,
                "createdBy", userId
        );
        return new RoomStatusMessage("ROOM_CREATED", roomId, userId, payload);
    }

    /**
     * 방 삭제 (REST API → WebSocket 알림)
     */
    public static RoomStatusMessage roomDeleted(Long roomId, Long userId) {
        Map<String, Object> payload = Map.of(
                "deletedBy", userId,
                "reason", "HOST_DELETED"
        );
        return new RoomStatusMessage(MessageType.ROOM_DELETED, roomId, userId, payload);
    }

    /**
     * 방 설정 수정 + 전체 참가자 스냅샷 포함 (WebSocket 전용)
     */
    public static RoomStatusMessage roomSettingsUpdatedWithSnapshot(Long roomId,
                                                                    Long userId,
                                                                    Object changes,
                                                                    Object fullRoomInfo,
                                                                    Object allParticipants) {
        Map<String, Object> payload = Map.of(
                "changes", changes,
                "fullRoomInfo", fullRoomInfo,
                "allParticipants", allParticipants,
                "updatedBy", userId,
                "updatedAt", LocalDateTime.now()
        );
        return new RoomStatusMessage(MessageType.ROOM_UPDATED, roomId, userId, payload);
    }

    /**
     * 참가자 정보 수정 (WebSocket 전용)
     */
    public static RoomStatusMessage participantUpdatedWithFullInfo(Long roomId, Long userId, Object changes,
                                                       Object allParticipants) {
        Map<String, Object> payload = Map.of(
                "changes", changes,
                "allParticipants", allParticipants,
                "updatedAt", LocalDateTime.now(),
                "updatedBy",userId
        );
        return new RoomStatusMessage(MessageType.PARTICIPANT_UPDATED, roomId, userId, payload);
    }

    // 확장: hostMonster도 함께 포함하는 PARTICIPANT_UPDATED
    public static RoomStatusMessage participantUpdatedWithFullInfo(Long roomId, Long userId, Object changes,
                                                                  Object allParticipants, Object hostMonster) {
        Map<String, Object> payload = Map.of(
                "changes", changes,
                "allParticipants", allParticipants,
                "hostMonster", hostMonster,
                "updatedAt", LocalDateTime.now(),
                "updatedBy", userId
        );
        return new RoomStatusMessage(MessageType.PARTICIPANT_UPDATED, roomId, userId, payload);
    }

    /**
     * 게임 시작 메시지 (토론방 전용)
     * - 요구사항: gameType, hostMonster 제외. participants만 포함
     */
    public static RoomStatusMessage gameStartedDebate(Long roomId, Long userId, Object participants) {
        Map<String, Object> payload = Map.of(
                "startedBy", userId,
                "startedAt", LocalDateTime.now(),
                "participants", participants
        );
        return new RoomStatusMessage(MessageType.GAME_STARTED, roomId, userId, payload);
    }

    /**
     * 게임 시작 메시지 (소개팅방 전용)
     * - 요구사항: participants(각 항목에 characterProfile 포함)
     */
    public static RoomStatusMessage gameStartedDating(Long roomId, Long userId, Object participants) {
        Map<String, Object> payload = Map.of(
                "startedBy", userId,
                "startedAt", LocalDateTime.now(),
                "participants", participants
        );
        return new RoomStatusMessage(MessageType.GAME_STARTED, roomId, userId, payload);
    }

    // Backward-compat (사용 자제): 기존 확장 버전 유지
    public static RoomStatusMessage gameStarted(Long roomId, Long userId, Integer gameType,
                                                Object hostMonster, Object participants) {
        Map<String, Object> payload = Map.of(
                "startedBy", userId,
                "gameType", gameType,
                "startedAt", LocalDateTime.now(),
                "hostMonster", hostMonster,
                "participants", participants
        );
        return new RoomStatusMessage(MessageType.GAME_STARTED, roomId, userId, payload);
    }
}
