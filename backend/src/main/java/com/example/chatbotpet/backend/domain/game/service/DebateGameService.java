package com.example.chatbotpet.backend.domain.game.service;

import com.example.chatbotpet.backend.common.websocket.service.GlobalWebSocketService;
import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
import com.example.chatbotpet.backend.domain.community.entity.DebateTopics;
import com.example.chatbotpet.backend.domain.community.entity.RoomDebate;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisGameSessionService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisRoomStatusService;
import com.example.chatbotpet.backend.domain.community.repository.CommunityRoomRepository;
import com.example.chatbotpet.backend.domain.community.repository.DebateTopicsRepository;
import com.example.chatbotpet.backend.domain.community.repository.RoomDebateRepository;
import com.example.chatbotpet.backend.domain.game.dto.message.DebateFinishedMessage;
import com.example.chatbotpet.backend.domain.game.dto.message.DebateMessage;
import com.example.chatbotpet.backend.domain.game.entity.DebateMessages;
import com.example.chatbotpet.backend.domain.game.redis.service.RedisGameStateService;
import com.example.chatbotpet.backend.domain.game.repository.DebateMessagesRepository;
import com.example.chatbotpet.backend.domain.monster.entity.UserMonsters;
import com.example.chatbotpet.backend.domain.monster.repository.UserMonstersRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.CompletableFuture;

/**
 * 토론 게임 진행을 관리하는 서비스
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class DebateGameService {

    private final RedisGameSessionService redisGameSessionService;
    private final RedisGameStateService redisGameStateService;
    private final GlobalWebSocketService globalWebSocketService;
    private final GameAIService gameAIService;
    private final GameEvaluationService gameEvaluationService;
    private final GameMessageService gameMessageService;
    private final RedisRoomStatusService redisRoomStatusService;

    // repository
    private final CommunityRoomRepository communityRoomRepository;
    private final RoomDebateRepository roomDebateRepository;
    private final DebateMessagesRepository debateMessagesRepository;
    private final UserMonstersRepository userMonstersRepository;
    private final DebateTopicsRepository debateTopicsRepository; // 추가

    /**
     * 토론 게임 시작 진입점
     */
    @Async
    @Transactional
    public void startDebateGame(Long roomId) {
        log.info("🗣️ 토론 게임 시작 - 방 ID: {}", roomId);

        try {
            // 1. 기본 정보 조회 및 검증
            GameInitData initData = prepareGameInitialization(roomId);

            // 2. AI 세션 생성 (병렬 처리)
            SessionPair sessionPair = createAISessions(initData);

            // 3. Redis 게임 상태 초기화
            initializeGameState(roomId, sessionPair, initData);

            // 4. 토론 진행 시작
            conductDebateRounds(roomId, sessionPair, initData);

        } catch (Exception e) {
            log.error("❌ 토론 게임 시작 실패 - 방 ID: {}", roomId, e);
            globalWebSocketService.broadcastDebateEvent(roomId,
                    Map.of("type", "DEBATE_ERROR", "message", "게임 시작 중 오류가 발생했습니다."));
        }
    }

    /**
     * 게임 초기화 데이터 준비
     */
    private GameInitData prepareGameInitialization(Long roomId) {
        CommunityRoom room = communityRoomRepository.findById(roomId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 방입니다."));

        RoomDebate roomDebate = roomDebateRepository.findByCommunityRoomIdx(roomId)
                .orElseThrow(() -> new IllegalArgumentException("토론 설정을 찾을 수 없습니다."));

        // 토론 주제 조회 추가
        DebateTopics debateTopics = debateTopicsRepository.findById(roomDebate.getDebateTopicIdx())
                .orElseThrow(() -> new IllegalArgumentException("토론 주제를 찾을 수 없습니다."));

        Map<Object, Object> participants = redisGameSessionService.getParticipants(roomId);
        if (participants.size() != 2) {
            throw new IllegalArgumentException("토론 게임은 정확히 2명의 참가자가 필요합니다.");
        }

        List<Map<String, Object>> participantList = new ArrayList<>();
        for (Object participantData : participants.values()) {
            if (participantData instanceof Map) {
                participantList.add((Map<String, Object>) participantData);
            }
        }

        return new GameInitData(room, roomDebate,debateTopics, participantList);
    }

    /**
     * AI 세션 생성 (병렬 처리)
     */
    private SessionPair createAISessions(GameInitData initData) throws Exception {
        String hostPosition = initData.roomDebate.getHostPosition();
        String position1Name = hostPosition.equals("A") ? initData.getPositionA() : initData.getPositionB();
        String position2Name = hostPosition.equals("A") ? initData.getPositionB() : initData.getPositionA();
        String topic = initData.getTopic();
        log.info("🎯 AI 세션 생성 - 주제: {}, 포지션1: {}, 포지션2: {}", topic, position1Name, position2Name);


        CompletableFuture<Long> session1Future = gameAIService.createSessionAsync(
                initData.participantList.get(0), "debate", position1Name, topic);
        CompletableFuture<Long> session2Future = gameAIService.createSessionAsync(
                initData.participantList.get(1), "debate", position2Name, topic);

        CompletableFuture.allOf(session1Future, session2Future).join();

        return new SessionPair(session1Future.get(), session2Future.get(),
                initData.participantList.get(0), initData.participantList.get(1),
                position1Name, position2Name);
    }

    /**
     * Redis 게임 상태 초기화
     */
    private void initializeGameState(Long roomId, SessionPair sessionPair, GameInitData initData) {
        Long monster1Id = Long.parseLong(sessionPair.participant1.get("monsterId").toString());
        Long monster2Id = Long.parseLong(sessionPair.participant2.get("monsterId").toString());

        redisGameStateService.saveDebateState(
                roomId, sessionPair.sessionId1, sessionPair.sessionId2,
                monster1Id, monster2Id, initData.getTopic(),
                sessionPair.position1Name,  // "물복" 저장
                sessionPair.position2Name   // "딱복" 저장
        );
    }

    /**
     * 토론6턴 진행 - 순차적 처리가 필수
     *
     * 중요: 토론은 "대화"이므로 순차적 처리가 반드시 필요합니다.
     * - 몬스터A가 발언 → 몬스터B가 그 발언에 대해 반박 → 몬스터A가 다시 반박...
     * - 이전 발언 내용이 다음 발언의 입력이 되므로 병렬 처리 불가
     */
    @Async
    public void conductDebateRounds(Long roomId, SessionPair sessionPair, GameInitData initData) {
        log.info("🎯 토론 라운드 시작 - 방 ID: {}", roomId);

        try {
            // Step 1: 초기 토론 시작 문구
            String currentArgument = String.format(
                    "토론을 시작합니다. 주제: %s. 당신은 '%s' 입장을 지지해야 합니다. '%s' vs '%s'에서 '%s'의 우수성을 주장해주세요.",
                    initData.getTopic(),
                    sessionPair.position1Name,  // 첫 번째 몬스터는 position1
                    sessionPair.position1Name,  // "물복"
                    sessionPair.position2Name,  // "딱복"
                    sessionPair.position1Name   // 첫 턴이므로 position1 지지
            );

            // Step 2: 총 6턴(3쌍) 순차 진행 (병렬 처리하면 안 되는 이유)
            for (int turn = 1; turn <= 6; turn++) {
                log.info("🔄 토론 {}턴 시작 (총 6턴 중)", turn);

                // 🔥 Step 2-1: 현재 턴의 몬스터 결정 (홀수턴: 몬스터1, 짝수턴: 몬스터2)
                boolean isMonster1Turn = (turn % 2 == 1);
                Long currentSessionId = isMonster1Turn ? sessionPair.sessionId1 : sessionPair.sessionId2;
                Map<String, Object> currentParticipant = isMonster1Turn ? sessionPair.participant1 : sessionPair.participant2;
                Long currentMonsterId = Long.parseLong(currentParticipant.get("monsterId").toString());

                // 현재 몬스터의 포지션 이름
                String currentPositionName = isMonster1Turn ? sessionPair.position1Name : sessionPair.position2Name;
                int monsterTurnCount = (turn + 1) / 2; // 해당 몬스터의 몇 번째 발언인지 (총 3회)

                log.info("🗣️ {}번째 발언 - 몬스터: {}, 포지션: {} ({}번째 발언)",
                        turn, currentMonsterId, currentPositionName, monsterTurnCount);
                // 🔥 Step 2-2: FastAPI에 동기적 요청 (block() 사용하는 이유)
                /*
                 * ❓ 왜 .block()을 사용하나요?
                 * ✅ 답: 다음 턴이 현재 턴의 응답에 의존하기 때문입니다!
                 *
                 * 비동기로 처리하면:
                 * - 턴1 요청 발송 → 턴2 요청 발송 → 턴3 요청 발송...
                 * - 이렇게 되면 AI가 이전 발언을 모르는 상태로 대답하게 됨
                 *
                 * 동기로 처리하면:
                 * - 턴1 요청 → 응답 받음 → 그 응답을 턴2 입력으로 사용 → 턴2 요청...
                 * - 연속된 대화가 자연스럽게 이어짐
                 */
                String response = gameAIService.sendArgument(currentSessionId, currentArgument);

                //  Step 2-3: 응답 검증
                if (response == null || response.trim().isEmpty()) {
                    log.warn("⚠️ AI 응답이 비어있음 - 턴: {}", turn);
                    continue;
                }

                // Step 2-4: DB에 메시지 저장 (각 턴마다 즉시 저장)
                gameMessageService.saveDebateMessage(initData.roomDebate.getIdx(), currentMonsterId, response, turn);

                // Step 2-5: 실시간 WebSocket 브로드캐스트 (참가자들이 실시간으로 토론 확인)
                broadcastDebateMessage(roomId, currentMonsterId, response, turn, currentPositionName);

                // Step 2-6: Redis 상태 업데이트 (현재 진행상황 저장)
                redisGameStateService.addDebateMessage(roomId, response, currentMonsterId, turn);
                redisGameStateService.incrementTurn(roomId);

                // Step 2-7: 다음 턴을 위한 준비
                /*
                 *  핵심 포인트: 이전 응답이 다음 입력이 됨!
                 * - currentArgument = response;
                 * - 이것이 "대화"가 이어지게 만드는 핵심 로직
                 */
                String nextPositionName = isMonster1Turn ? sessionPair.position2Name : sessionPair.position1Name;
                currentArgument = String.format(
                        "이전 발언: \"%s\"\n\n위 발언에 대해 '%s' 입장에서 반박해주세요. '%s'이 더 우수한 이유를 들어 논리적으로 반박하세요.",
                        response, nextPositionName, nextPositionName
                );

                // 🔥 Step 2-8: 턴 간 딜레이 (너무 빠른 연속 요청 방지 + 실시간성 연출)
                /*
                 * ❓ 왜 딜레이가 필요한가요?
                 * ✅ 답:
                 * 1) FastAPI 서버 부하 방지
                 * 2) 사용자들이 실시간으로 토론을 읽을 시간 확보
                 * 3) 자연스러운 대화 속도 연출
                 */
                Thread.sleep(0); // 턴 간 딜레이(2초 대기)-> 없애기 테스트
            }

            log.info("✅ 토론 완료 - 총 6턴(3쌍) ");
            // Step 3: 6턴 완료 후 결과 처리
            finalizeDebateResult(roomId, initData, sessionPair);

        } catch (InterruptedException e) {
            log.error("❌ 토론 진행 중단됨: {}", e.getMessage());
            Thread.currentThread().interrupt(); // 인터럽트 상태 복원
        } catch (Exception e) {
            log.error("❌ 토론 라운드 진행 실패", e);
            globalWebSocketService.broadcastDebateEvent(roomId,
                    Map.of("type", "DEBATE_ERROR", "message", "토론 진행 중 오류가 발생했습니다."));
        }
    }

    /**
     * WebSocket 메시지 브로드캐스트
     */
    /**
     * WebSocket 메시지 브로드캐스트 (실제 포지션 이름 사용)
     */
    private void broadcastDebateMessage(Long roomId, Long monsterId, String response, int turn, String positionName) {
        UserMonsters monster = userMonstersRepository.findById(monsterId).orElse(null);
        String monsterName = monster != null ? monster.getMonsterName() : "Unknown";

        // 실제 포지션 이름을 직접 사용 ("물복" 또는 "딱복")
        DebateMessage debateMessage = DebateMessage.create(roomId, monsterId, monsterName, response, turn, positionName);
        globalWebSocketService.broadcastDebateEvent(roomId, debateMessage);

        log.info("📢 토론 메시지 브로드캐스트 - 턴: {}, 몬스터: {}, 포지션: {}", turn, monsterName, positionName);
    }

    /**
     * 토론 결과 최종 처리
     */
    @Async
    public void finalizeDebateResult(Long roomId, GameInitData initData ,SessionPair sessionPair) {
        log.info("🏆 토론 결과 처리 시작 - 방 ID: {}", roomId);

        try {
            // 1. 메시지 조회
            List<DebateMessages> messages = debateMessagesRepository.findByRoomDebateIdxOrderByTurnNumber(initData.roomDebate.getIdx());
            log.info("📊 DB 메시지 조회 - roomDebateIdx: {}, 개수: {}", initData.roomDebate.getIdx(), messages != null ? messages.size() : 0);

            // Fallback: DB가 비어있으면 Redis에서 임시로 읽어 평가에만 사용
            if (messages == null || messages.isEmpty()) {
                log.warn("⚠️ DB에 저장된 토론 메시지가 없습니다. Redis 메시지를 평가용으로 사용합니다.");
                List<Object> redisMessages = redisGameStateService.getDebateMessages(roomId);
                log.info("📦 Redis 메시지 조회 - 키: debate:room:{}:messages, 개수: {}", roomId, redisMessages != null ? redisMessages.size() : 0);

                if (redisMessages != null && !redisMessages.isEmpty()) {
                    List<DebateMessages> reconstructed = new ArrayList<>();
                    for (Object item : redisMessages) {
                        try {
                            // 각 아이템은 JSON 문자열
                            String json = String.valueOf(item);
                            // 간단 파싱: 필요한 필드만 추출 (content, monsterIdx, turnNumber)
                            // ObjectMapper를 쓰면 좋지만, 의존 없이 최소 파싱
                            String content = extractJsonString(json, "content");
                            Long monsterIdx = extractJsonLong(json, "monsterIdx");
                            Integer turnNumber = extractJsonInt(json, "turnNumber");

                            DebateMessages dm = DebateMessages.builder()
                                    .roomDebateIdx(initData.roomDebate.getIdx())
                                    .senderMonsterIdx(monsterIdx)
                                    .turnNumber(turnNumber)
                                    .messageType("STATEMENT")
                                    .content(content)
                                    .build();
                            reconstructed.add(dm);
                        } catch (Exception ie) {
                            log.warn("Redis 메시지 파싱 실패: {}", ie.getMessage());
                        }
                    }
                    // 턴 순으로 정렬 보장
                    reconstructed.sort(Comparator.comparing(DebateMessages::getTurnNumber));
                    messages = reconstructed;
                }
            }

            Long monster1Id = Long.parseLong(initData.participantList.get(0).get("monsterId").toString());
            Long monster2Id = Long.parseLong(initData.participantList.get(1).get("monsterId").toString());

            // 2. GPT 평가
            Map<String, Object> evaluation = gameEvaluationService.evaluateDebateWithGPT(messages, monster1Id, monster2Id);

            // 3. 결과 저장
            gameEvaluationService.saveGameResults(initData.roomDebate, evaluation, monster1Id, monster2Id);

            // 4. DB 상태 업데이트
            updateRoomDebateStatus(initData.roomDebate, evaluation);

            // 5. 최종 결과 브로드캐스트
            broadcastFinalResult(roomId, evaluation, sessionPair);
            
            // 6. 방 상태를 FINISHED로 업데이트 (커뮤니티 목록에서 제외되도록)
            try {
                redisRoomStatusService.updateRoomStatus(roomId, "IN_PROGRESS", "FINISHED");
            } catch (Exception ex) {
                log.warn("방 상태 FINISHED 업데이트 실패(토론) - roomId: {}, err: {}", roomId, ex.getMessage());
            }

        } catch (Exception e) {
            log.error("❌ 토론 결과 처리 실패", e);
        } finally {
            redisGameStateService.clearGameState(roomId);
        }
    }

    // 간단한 JSON 파싱 유틸 (외부 의존 없이 최소 구현)
    private static String extractJsonString(String json, String field) {
        String pattern = "\"" + field + "\"\s*:\s*\""; // "field":"
        int start = json.indexOf(pattern);
        if (start < 0) return null;
        start += pattern.length();
        int end = json.indexOf("\"", start);
        if (end < 0) return null;
        return json.substring(start, end);
    }

    private static Long extractJsonLong(String json, String field) {
        String pattern = "\"" + field + "\"\s*:\s*"; // "field":
        int start = json.indexOf(pattern);
        if (start < 0) return null;
        start += pattern.length();
        int end = findNumberEnd(json, start);
        return Long.parseLong(json.substring(start, end).trim());
    }

    private static Integer extractJsonInt(String json, String field) {
        Long val = extractJsonLong(json, field);
        return val != null ? val.intValue() : null;
    }

    private static int findNumberEnd(String s, int start) {
        int i = start;
        while (i < s.length()) {
            char c = s.charAt(i);
            if ((c >= '0' && c <= '9')) { i++; continue; }
            break;
        }
        return i;
    }

    @Transactional
    public void updateRoomDebateStatus(RoomDebate roomDebate, Map<String, Object> evaluation) {
        Long winnerId = (Long) evaluation.get("winnerMonsterId");
        roomDebate.setGameStatus("FINISHED");
        roomDebate.setWinnerMonsterIdx(winnerId);
        roomDebate.setFinishedAt(LocalDateTime.now());
        roomDebateRepository.save(roomDebate);
    }

    private void broadcastFinalResult(Long roomId, Map<String, Object> evaluation,SessionPair sessionPair) {
        Long winnerMonsterId = (Long) evaluation.get("winnerMonsterId");
        UserMonsters winnerMonster = userMonstersRepository.findById(winnerMonsterId).orElse(null);
        String winnerMonsterName = winnerMonster != null ? winnerMonster.getMonsterName() : "Unknown";
//        String winnerPosition = evaluation.get("winnerPosition").toString();

        // 승리한 몬스터의 실제 포지션 이름 결정
        Long monster1Id = Long.parseLong(sessionPair.participant1.get("monsterId").toString());
        String winnerPositionName = winnerMonsterId.equals(monster1Id)
                ? sessionPair.position1Name   // "물복"
                : sessionPair.position2Name;  // "딱복"

        DebateFinishedMessage finishedMessage = new DebateFinishedMessage(
                roomId, winnerMonsterId, winnerMonsterName, winnerPositionName, evaluation
        );

        globalWebSocketService.broadcastDebateEvent(roomId, finishedMessage);
        log.info("🎉 토론 게임 완료 - 승리자: {} ({})", winnerMonsterName, winnerPositionName);
    }

    // 내부 데이터 클래스들
    private record GameInitData(CommunityRoom room,
                                RoomDebate roomDebate,
                                DebateTopics debateTopics,
                                List<Map<String, Object>> participantList) {
        /**
         * 토론 주제를 가져오는 메서드
         */
        public String getTopic() {
            return debateTopics.getTopicTitle();
        }

        /**
         * A 포지션 이름
         */
        public String getPositionA() {
            return debateTopics.getPositionA();
        }

        /**
         * B 포지션 이름
         */
        public String getPositionB() {
            return debateTopics.getPositionB();
        }
    }
    private record SessionPair(Long sessionId1,
                               Long sessionId2,
                               Map<String, Object> participant1,
                               Map<String, Object> participant2,
                               String position1Name,    // "물복"
                               String position2Name ) {

    }


}
