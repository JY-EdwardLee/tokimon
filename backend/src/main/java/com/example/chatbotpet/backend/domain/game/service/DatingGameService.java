package com.example.chatbotpet.backend.domain.game.service;

import com.example.chatbotpet.backend.common.websocket.service.GlobalWebSocketService;
import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
import com.example.chatbotpet.backend.domain.community.entity.MeetingTheme;
import com.example.chatbotpet.backend.domain.community.entity.RoomMeeting;
import com.example.chatbotpet.backend.domain.community.redis.dto.CharacterProfile;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisCharacterProfileService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisGameSessionService;
import com.example.chatbotpet.backend.domain.community.repository.CommunityRoomRepository;
import com.example.chatbotpet.backend.domain.community.repository.MeetingThemeRepository;
import com.example.chatbotpet.backend.domain.community.repository.RoomMeetingRepository;
import com.example.chatbotpet.backend.domain.game.dto.message.DatingFinishedMessage;
import com.example.chatbotpet.backend.domain.game.dto.message.DatingMessage;
import com.example.chatbotpet.backend.domain.game.redis.service.RedisDatingStateService;
import com.example.chatbotpet.backend.domain.monster.entity.UserMonsters;
import com.example.chatbotpet.backend.domain.monster.repository.UserMonstersRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;

@Service
@RequiredArgsConstructor
@Slf4j
public class DatingGameService {

    private final RedisGameSessionService redisGameSessionService;
    private final RedisDatingStateService redisDatingStateService;
    private final RedisCharacterProfileService redisCharacterProfileService;
    private final GlobalWebSocketService globalWebSocketService;
    private final GameAIService gameAIService;

    // Repository
    private final CommunityRoomRepository communityRoomRepository;
    private final RoomMeetingRepository roomMeetingRepository;
    private final MeetingThemeRepository meetingThemeRepository;
    private final UserMonstersRepository userMonstersRepository;

    private final ObjectMapper objectMapper;

    /**
     * 소개팅 게임 시작 진입점
     */
    @Async
    public void startDatingGame(Long roomId) {
        log.info("소개팅 게임 시작 - 방 ID: {}", roomId);

        try {
            // 1. 기본 정보 조회 및 검증
            DatingGameInitData initData = prepareDatingGameInitialization(roomId);

            // 2. AI 세션 생성 (캐릭터 프로필 포함)
            DatingSessionPair sessionPair = createDatingAISessions(initData);

            // 3. Redis 게임 상태 초기화
            initializeDatingGameState(roomId, sessionPair, initData);

            // 4. 소개팅 진행 시작 (20턴)
            conductDatingRounds(roomId, sessionPair, initData);

        } catch (Exception e) {
            log.error("❌ 소개팅 게임 시작 실패 - 방 ID: {}", roomId, e);
            globalWebSocketService.broadcastDatingEvent(roomId,
                    Map.of("type", "DATING_ERROR", "message", "게임 시작 중 오류가 발생했습니다."));
        }
    }

    /**
     * 소개팅 게임 초기화 데이터 준비
     */
    private DatingGameInitData prepareDatingGameInitialization(Long roomId) {
        CommunityRoom room = communityRoomRepository.findById(roomId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 방입니다."));

        RoomMeeting roomMeeting = roomMeetingRepository.findByCommunityRoomIdx(roomId)
                .orElseThrow(() -> new IllegalArgumentException("소개팅 설정을 찾을 수 없습니다."));

        // 참가자 정보 조회
        Map<Object, Object> participants = redisGameSessionService.getParticipants(roomId);
        if (participants.size() != 2) {
            throw new IllegalArgumentException("소개팅 게임은 정확히 2명의 참가자가 필요합니다.");
        }

        List<Map<String, Object>> participantList = new ArrayList<>();
        for (Object participantData : participants.values()) {
            if (participantData instanceof Map) {
                participantList.add((Map<String, Object>) participantData);
            }
        }

        // 캐릭터 프로필 조회 (Redis에서)
        Map<String, CharacterProfile> characterProfiles = redisCharacterProfileService.getAllCharacterProfilesInRoom(roomId);

        return new DatingGameInitData(room, roomMeeting, participantList, characterProfiles);
    }

    /**
     * 소개팅 AI 세션 생성 (캐릭터 프로필 포함)
     */
    private DatingSessionPair createDatingAISessions(DatingGameInitData initData) throws Exception {
        // 방장(userId == room.usersIdx)이 첫 발화자가 되도록 정렬
        Long hostUserId = initData.room.getUsersIdx();
        Map<String, Object> p0 = initData.participantList.get(0);
        Map<String, Object> p1 = initData.participantList.get(1);
        Map<String, Object> hostP = toLongSafe(p0.get("userId")) != null && toLongSafe(p0.get("userId")).equals(hostUserId) ? p0 : p1;
        Map<String, Object> guestP = hostP == p0 ? p1 : p0;

        // 각 참가자별 캐릭터 프로필 조회
        CharacterProfile profileHost = getCharacterProfileForParticipant(
                initData.characterProfiles, hostP, initData.room.getIdx());
        CharacterProfile profileGuest = getCharacterProfileForParticipant(
                initData.characterProfiles, guestP, initData.room.getIdx());

        log.info("소개팅 AI 세션 생성 - HostUserId: {}, HostProfile: {}, GuestProfile: {}",
                hostUserId, profileHost, profileGuest);

        CompletableFuture<Long> sessionHostFuture = gameAIService.createDatingSessionAsync(
                hostP, "blind_date", profileHost);
        CompletableFuture<Long> sessionGuestFuture = gameAIService.createDatingSessionAsync(
                guestP, "blind_date", profileGuest);

        CompletableFuture.allOf(sessionHostFuture, sessionGuestFuture).join();

        return new DatingSessionPair(sessionHostFuture.get(), sessionGuestFuture.get(), hostP, guestP);
    }

    /**
     * Redis에서 참가자의 캐릭터 프로필 조회
     */
    private CharacterProfile getCharacterProfileForParticipant(
            Map<String, CharacterProfile> profiles, Map<String, Object> participant, Long roomId) {

        Long userId = toLongSafe(participant.get("userId"));

        // 참가자 키로 시도
        String profileKey = RedisCharacterProfileService.generateParticipantCharacterKey(roomId, userId);
        CharacterProfile profile = profiles.get(profileKey);

        // 없으면 호스트 키로 시도
        if (profile == null) {
            profileKey = RedisCharacterProfileService.generateHostCharacterKey(roomId);
            profile = profiles.get(profileKey);
        }

        // 없으면 기본값
        if (profile == null) {
            log.warn("⚠️ 캐릭터 프로필 없음 - 사용자: {}, 기본값 사용", userId);
        }

        return profile;
    }

    /**
     * 소개팅 8턴 진행 (조언을 ment에 합쳐서 전달)
     */
    @Async
    public void conductDatingRounds(Long roomId, DatingSessionPair sessionPair, DatingGameInitData initData) {
        try {
            String currentMent = "안녕하세요! 만나서 반가워요.";

            for (int turn = 1; turn <= 8; turn++) {
                boolean isMonster1Turn = (turn % 2 == 1);
                Map<String, Object> currentParticipant = isMonster1Turn ? sessionPair.participant1 : sessionPair.participant2;
                Long currentSessionId = isMonster1Turn ? sessionPair.sessionId1 : sessionPair.sessionId2;
                Long currentMonsterId = getMonsterIdFromParticipant(currentParticipant);

                // 5~6턴은 조언 타임: 30초 대기 후 이전 응답 + '<advice> 조언'을 합쳐 전송. 없으면 이전 응답만 전송
                String finalMent = currentMent; // 기본값
                if (turn == 5 || turn == 6) {
                    String currentMonsterName = getMonsterName(currentMonsterId);
                    Long currentUserId = getUserIdFromParticipant(currentParticipant);
                    broadcastAdviceTime(roomId, currentUserId, currentMonsterId, currentMonsterName, turn);
                    // 사용자 조언 입력 대기 시간
                    Thread.sleep(30000);
                    try {
                        String advice = redisDatingStateService.getAdvice(roomId, currentUserId);
                        if (advice != null && !advice.trim().isEmpty()) {
                            // 이전 턴 응답(currentMent) + 조언을 합성해서 전송 (점수는 부여하지 않음)
                            finalMent = (currentMent != null ? currentMent : "") + " <advice> " + advice.trim();
                        }
                    } catch (Exception e) {
                        log.warn("조언 구성 중 오류 - 턴: {}, 이유: {}", turn, e.getMessage());
                    }
                }

                // AI 응답 요청
                String response = gameAIService.sendDatingMessage(currentSessionId, finalMent);

                if (response == null || response.trim().isEmpty()) {
                    log.warn("⚠️ AI 응답이 비어있음 - 턴: {}", turn);
                }
                // 저장 및 브로드캐스트
                redisDatingStateService.addDatingMessage(roomId, response, currentMonsterId, turn);
                redisDatingStateService.incrementTurn(roomId);
                broadcastDatingMessage(roomId, currentParticipant, currentMonsterId, response, turn, initData);

                currentMent = response;

                Thread.sleep(3000);
            }

            finalizeDatingResult(roomId, initData, sessionPair);

        } catch (Exception e) {
            log.error("❌ 소개팅 진행 실패", e);
        }
    }

    private Long getMonsterIdFromParticipant(Map<String, Object> participant) {
        return toLongSafe(participant.get("monsterId"));
    }

    private Long getUserIdFromParticipant(Map<String, Object> participant) {
        return toLongSafe(participant.get("userId"));
    }

    // Redis 역직렬화 산출물(예: ["java.lang.Long", 18]) 혹은 숫자/문자열 케이스까지 안전 파싱
    private Long toLongSafe(Object value) {
        try {
            if (value == null) return null;
            if (value instanceof Number n) return n.longValue();
            if (value instanceof java.util.List<?> list) {
                if (list.size() >= 2 && list.get(1) instanceof Number n2) return n2.longValue();
                if (list.size() >= 2) {
                    String s = String.valueOf(list.get(1));
                    return Long.parseLong(s.trim());
                }
            }
            String s = value.toString();
            // 형태: [java.lang.Long, 18]
            int comma = s.indexOf(',');
            if (s.startsWith("[") && comma > 0) {
                int end = s.lastIndexOf(']');
                String second = s.substring(comma + 1, end >= 0 ? end : s.length()).trim();
                return Long.parseLong(second);
            }
            return Long.parseLong(s.trim());
        } catch (Exception e) {
            log.warn("toLongSafe 변환 실패 - value: {}", value);
            return null;
        }
    }

    /**
     * Redis 소개팅 상태 초기화
     */
    private void initializeDatingGameState(Long roomId, DatingSessionPair sessionPair, DatingGameInitData initData) {
        Long monster1Id = toLongSafe(sessionPair.participant1.get("monsterId"));
        Long monster2Id = toLongSafe(sessionPair.participant2.get("monsterId"));
        log.info("소개팅 상태 초기화 - participant1(userId={}): monsterId={}, participant2(userId={}): monsterId={}",
                toLongSafe(sessionPair.participant1.get("userId")), monster1Id,
                toLongSafe(sessionPair.participant2.get("userId")), monster2Id);

        // 실제 테마 이름 조회
        String themeName = "";
        try {
            MeetingTheme theme = meetingThemeRepository.findById(initData.roomMeeting.getMeetingThemeIdx())
                    .orElse(null);
            if (theme != null) {
                themeName = theme.getThemeName();
            }
        } catch (Exception e) {
            log.warn("⚠️ 테마 조회 실패, 기본값 사용", e);
        }

        redisDatingStateService.saveDatingState(
                roomId,
                sessionPair.sessionId1,
                sessionPair.sessionId2,
                monster1Id,
                monster2Id,
                themeName);
    }

    /**
     * 소개팅 메시지 브로드캐스트
     */
    private void broadcastDatingMessage(Long roomId, Map<String, Object> participant, Long monsterId, String response,
                                        int turn, DatingGameInitData  initData) {
        // UserMonsters 조회해서 몬스터 이름 가져오기
        String monsterName = getMonsterName(monsterId);
        // 요구사항: characterProfile을 페이로드에서 제거 → null로 전달하여 JSON에서 생략
        DatingMessage datingMessage = DatingMessage.create(roomId, monsterId, monsterName,
                response, turn, null);
        globalWebSocketService.broadcastDatingEvent(roomId, datingMessage);

        log.info("소개팅 메시지 브로드캐스트 - 턴: {}, 몬스터: {}", turn, monsterName);
    }

    /**
     * 조언 타임 알림 브로드캐스트
     */
    private void broadcastAdviceTime(Long roomId, Long userId, Long monsterId, String monsterName, int turnNumber) {
        globalWebSocketService.broadcastDatingEvent(roomId,
                Map.of(
                        "type", "ADVICE_TIME",
                        "message", "조언 타임! 30초 동안 몬스터에게 조언을 남겨주세요.",
                        "userId", userId,
                        "monsterId", monsterId,
                        "monsterName", monsterName,
                        "turnNumber", turnNumber
                ));
    }

    /**
     * 소개팅 결과 최종 처리 (점수 기반 성공/실패 판정)
     */
    @Async
    public void finalizeDatingResult(Long roomId, DatingGameInitData initData, DatingSessionPair sessionPair) {
        log.info("소개팅 결과 처리 시작 - 방 ID: {}", roomId);

        try {
            // 최종 점수 조회
            Map<String, Integer> finalScores = redisDatingStateService.getFinalScores(roomId);

            Long monster1Id = Long.parseLong(sessionPair.participant1.get("monsterId").toString());
            Long monster2Id = Long.parseLong(sessionPair.participant2.get("monsterId").toString());


            int monster1Score = finalScores.get("monster1Score");
            int monster2Score = finalScores.get("monster2Score");

            String monster1Name = getMonsterName(monster1Id);
            String monster2Name = getMonsterName(monster2Id);

            // 70점 이상 성공 판정
            boolean monster1Passed = monster1Score >= 70;
            boolean monster2Passed = monster2Score >= 70;
            boolean isSuccess = monster1Passed && monster2Passed;

            // 결과 메시지 생성
            DatingFinishedMessage.DatingResult result1 = new DatingFinishedMessage.DatingResult(
                    monster1Id, monster1Name, monster1Score, monster1Passed);
            DatingFinishedMessage.DatingResult result2 = new DatingFinishedMessage.DatingResult(
                    monster2Id, monster2Name, monster2Score, monster2Passed);

            String resultMessage = isSuccess ? "소개팅 성공!" : "소개팅 실패... ";

            DatingFinishedMessage finishedMessage = new DatingFinishedMessage(
                    roomId, isSuccess, result1, result2, resultMessage);

            // 최종 결과 브로드캐스트
            globalWebSocketService.broadcastDatingEvent(roomId, finishedMessage);

            log.info("소개팅 게임 완료 - 성공: {}, 점수: {}vs{}", isSuccess, monster1Score, monster2Score);

        } catch (Exception e) {
            log.error("❌ 소개팅 결과 처리 실패", e);
        } finally {
            redisDatingStateService.clearDatingState(roomId);
        }
    }

    //몬스터 이름 조회 필드
    private String getMonsterName(Long monsterId) {
        try {
            UserMonsters monster = userMonstersRepository.findByIdxAndIsDeletedFalse(monsterId).orElse(null);
            return monster != null ? monster.getMonsterName() : "몬스터" + monsterId;
        } catch (Exception e) {
            log.warn("⚠️ 몬스터 이름 조회 실패: {}", e.getMessage());
            return "몬스터" + monsterId;
        }
    }

    // === 내부 데이터 클래스들 ===
    private record DatingGameInitData(CommunityRoom room,
                                      RoomMeeting roomMeeting,
                                      List<Map<String, Object>> participantList,
                                      Map<String, CharacterProfile> characterProfiles) {
    }

    private record DatingSessionPair(Long sessionId1,
                                     Long sessionId2,
                                     Map<String, Object> participant1,
                                     Map<String, Object> participant2) {
    }
}
