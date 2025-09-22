package com.example.chatbotpet.backend.domain.game.service;
import com.example.chatbotpet.backend.domain.community.entity.RoomDebate;
import com.example.chatbotpet.backend.domain.game.entity.DebateMessages;
import com.example.chatbotpet.backend.domain.game.entity.DebateResult;
import com.example.chatbotpet.backend.domain.game.repository.DebateResultRepository;
import com.example.chatbotpet.backend.domain.monster.entity.UserMonsters;
import com.example.chatbotpet.backend.domain.monster.repository.UserMonstersRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.reactive.function.client.WebClient;

import java.util.List;
import java.util.Map;
import java.util.Random;

// 2. 게임 결과 평가 전담 서비스
@Service
@RequiredArgsConstructor
@Slf4j
public class GameEvaluationService {

    private final DebateResultRepository debateResultRepository;
    private final UserMonstersRepository userMonstersRepository;
    private final WebClient aiWebClient;
    private final ObjectMapper objectMapper;

    @Value("${openai.api.key:}")
    private String openaiApiKey;

    @PostConstruct
    public void checkApiKey() {
        if (openaiApiKey == null || openaiApiKey.isEmpty()) {
            log.warn("⚠️ OpenAI API 키가 설정되지 않음. 기본 평가 모드로 동작합니다.");
        } else {
            log.info("✅ OpenAI API 키 설정 완료: ****-{}", openaiApiKey.substring(Math.max(0, openaiApiKey.length() - 4)));
        }
    }

    /**
     * GPT를 사용한 토론 평가
     */
    public Map<String, Object> evaluateDebateWithGPT(List<DebateMessages> messages,
                                                     Long monster1Id, Long monster2Id) {
        log.info("🤖 GPT 토론 판정 시작 - 몬스터1: {}, 몬스터2: {}", monster1Id, monster2Id);

        // API 키 체크
        if (openaiApiKey == null || openaiApiKey.trim().isEmpty()) {
            log.warn("⚠️ OpenAI API 키가 없음. 기본 평가로 대체합니다.");
            return createDefaultEvaluation(monster1Id, monster2Id);
        }

        // 대화 내용 구성
        StringBuilder conversationBuilder = new StringBuilder();
        conversationBuilder.append("[대화]\n");

        for (DebateMessages message : messages) {
            String speaker = message.getSenderMonsterIdx().equals(monster1Id) ? "A" : "B";
            conversationBuilder.append(String.format("%s: %s\n", speaker, message.getContent()));
        }

        // GPT 요청 구성 (팀원 프롬프트 적용)
        Map<String, Object> requestBody = Map.of(
                "model", "gpt-5-nano",
                "messages", List.of(
                        Map.of("role", "developer",
                                "content", "너는 두 사람의 대화를 평가하는 심판이다. 아래 스키마를 정확히 준수해 오직 하나의 JSON 객체만 출력하라.\n\n" +
                                        "스키마/규칙:\n" +
                                        "- room_debate_idx: 요청에 포함된 값을 그대로 복사해 넣는다(정수).\n" +
                                        "- analysis_result: 참가자별 키는 monster_111, monster_222와 같이 호출자가 지정한 식별자를 그대로 사용한다.\n" +
                                        "- 각 참가자 객체 필드:\n" +
                                        "  - wit, engagement, persuasion, persona: 모두 50~100 정수만 허용(단위/기호 금지).\n" +
                                        "  - total: 50~100 정수. 계산식은 total = round(wit*0.30 + engagement*0.25 + persuasion*0.25 + persona*0.20).\n" +
                                        "  - analysis_detail.strengths / weaknesses: 한국어 짧은 구 1~3개 배열.\n" +
                                        "- winner: 우승자 식별자의 숫자 부분만 정수로 기입(예: monster_222 -> 222).\n" +
                                        "- 프리텍스트/설명/코드펜스 절대 금지. JSON 외 텍스트 금지."),
                        Map.of("role", "user",
                                "content", String.format("room_debate_idx: %d\n" +
                                                "participants:\n" +
                                                "  A -> monster_%d\n" +
                                                "  B -> monster_%d\n\n%s",
                                        0L, monster1Id, monster2Id, conversationBuilder.toString()))
                )
        );

        try {
            String response = aiWebClient.post()
                    .uri("https://gms.ssafy.io/gmsapi/api.openai.com/v1/chat/completions")
                    .header("Authorization", "Bearer " + openaiApiKey)
                    .header("Content-Type", "application/json")
                    .bodyValue(requestBody)
                    .retrieve()
                    .bodyToMono(String.class)
                    .block();

            log.info("✅ GPT 응답 받음: {}", response);
            return parseGPTResponse(response, monster1Id, monster2Id);

        } catch (Exception e) {
            log.error("❌ GPT 평가 실패: {}", e.getMessage());
            return createDefaultEvaluation(monster1Id, monster2Id);
        }
    }

    /**
     * 토론 결과 DB 저장 및 몬스터 승패 기록 업데이트
     */
    @Transactional
    public void saveGameResults(RoomDebate roomDebate, Map<String, Object> evaluation,
                                Long monster1Id, Long monster2Id) {
        // 결과 저장
        saveDebateResults(roomDebate, evaluation, monster1Id, monster2Id);

        // 승패 기록 업데이트
        Long winnerId = (Long) evaluation.get("winnerMonsterId");
        updateMonsterWinLoss(winnerId, monster1Id, monster2Id);
    }

    private void saveDebateResults(RoomDebate roomDebate, Map<String, Object> evaluation,
                                   Long monster1Id, Long monster2Id) {
        Map<String, Object> monster1Result = (Map<String, Object>) evaluation.get("monster1");
        Map<String, Object> monster2Result = (Map<String, Object>) evaluation.get("monster2");

        // 몬스터1 결과 저장
        DebateResult result1 = DebateResult.builder()
                .roomDebateIdx(roomDebate.getIdx())
                .userMonstersIdx(monster1Id)
                .wit((Integer) monster1Result.get("wit"))
                .engagement((Integer) monster1Result.get("engagement"))
                .persuasion((Integer) monster1Result.get("persuasion"))
                .persona((Integer) monster1Result.get("persona"))
                .total((Integer) monster1Result.get("total"))
                .build();
        debateResultRepository.save(result1);

        // 몬스터2 결과 저장
        DebateResult result2 = DebateResult.builder()
                .roomDebateIdx(roomDebate.getIdx())
                .userMonstersIdx(monster2Id)
                .wit((Integer) monster2Result.get("wit"))
                .engagement((Integer) monster2Result.get("engagement"))
                .persuasion((Integer) monster2Result.get("persuasion"))
                .persona((Integer) monster2Result.get("persona"))
                .total((Integer) monster2Result.get("total"))
                .build();
        debateResultRepository.save(result2);

        log.info("💾 토론 결과 저장 완료");
    }

    private void updateMonsterWinLoss(Long winnerId, Long monster1Id, Long monster2Id) {
        UserMonsters winner = userMonstersRepository.findByIdxAndIsDeletedFalse(winnerId).orElse(null);
        UserMonsters loser = userMonstersRepository.findByIdxAndIsDeletedFalse(winnerId.equals(monster1Id) ? monster2Id : monster1Id).orElse(null);

        if (winner != null) {
            winner.recordWin(); // 엔티티에 있는 메서드 사용
            userMonstersRepository.save(winner);
        }

        if (loser != null) {
            loser.recordDefeat(); // 엔티티에 있는 메서드 사용
            userMonstersRepository.save(loser);
        }

        log.info("🏆 몬스터 승패 기록 업데이트 완료");
    }

    /**
     * GPT 응답 파싱 (새로운 스키마 적용)
     */
    private Map<String, Object> parseGPTResponse(String response, Long monster1Id, Long monster2Id) {
        try {
            // GPT 응답에서 choices[0].message.content 추출
            JsonNode responseJson = objectMapper.readTree(response);
            String content = responseJson.path("choices").get(0).path("message").path("content").asText();

            log.info("📋 GPT 평가 내용: {}", content);

            // JSON 파싱
            JsonNode evaluationJson = objectMapper.readTree(content);
            JsonNode analysisResult = evaluationJson.path("analysis_result");

            // 결과 구성
            JsonNode monster1Result = analysisResult.path("monster_" + monster1Id);
            JsonNode monster2Result = analysisResult.path("monster_" + monster2Id);
            Long winnerId = evaluationJson.path("winner").asLong();

            return Map.of(
                    "monster1", Map.of(
                            "wit", monster1Result.path("wit").asInt(),
                            "engagement", monster1Result.path("engagement").asInt(),
                            "persuasion", monster1Result.path("persuasion").asInt(),
                            "persona", monster1Result.path("persona").asInt(),
                            "total", monster1Result.path("total").asInt()
                    ),
                    "monster2", Map.of(
                            "wit", monster2Result.path("wit").asInt(),
                            "engagement", monster2Result.path("engagement").asInt(),
                            "persuasion", monster2Result.path("persuasion").asInt(),
                            "persona", monster2Result.path("persona").asInt(),
                            "total", monster2Result.path("total").asInt()
                    ),
                    "winnerMonsterId", winnerId,
                    "winnerPosition", winnerId.equals(monster1Id) ? "A" : "B",
                    "reason", "GPT 평가 결과"
            );

        } catch (Exception e) {
            log.error("❌ GPT 응답 파싱 실패: {}", e.getMessage());
            return createDefaultEvaluation(monster1Id, monster2Id);
        }
    }

    /**
     * 기본 평가 생성 (GPT 실패 시)
     */
    private Map<String, Object> createDefaultEvaluation(Long monster1Id, Long monster2Id) {
        Random random = new Random();
        Long winnerId = random.nextBoolean() ? monster1Id : monster2Id;

        return Map.of(
                "monster1", Map.of("wit", 75, "engagement", 80, "persuasion", 78, "persona", 82, "total", 315),
                "monster2", Map.of("wit", 82, "engagement", 77, "persuasion", 80, "persona", 75, "total", 314),
                "winnerMonsterId", winnerId,
                "winnerPosition", winnerId.equals(monster1Id) ? "A" : "B",
                "reason", "기본 평가 (GPT 응답 실패)"
        );
    }

}
