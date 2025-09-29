// PersonalChatController.java
package com.example.chatbotpet.backend.domain.chat.controller;

import com.example.chatbotpet.backend.domain.chat.dto.FriendCreateSessionRequest;
import com.example.chatbotpet.backend.domain.chat.dto.FriendCreateSessionResponse;
import com.example.chatbotpet.backend.global.security.JwtTokenProvider;

import com.example.chatbotpet.backend.domain.chat.dto.CreateSessionRequest;
import com.example.chatbotpet.backend.domain.chat.dto.CreateSessionResponse;
import com.example.chatbotpet.backend.domain.chat.service.ChatService;
import com.example.chatbotpet.backend.global.response.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.enums.ParameterIn;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.ExampleObject;

@RestController
@RequestMapping("/api/chat")
@RequiredArgsConstructor
@Tag(name = "Chatbot Personal Chat", description = "개인 챗봇 세션/히스토리 API")
public class ChatController {

    private final ChatService service;
    private final JwtTokenProvider jwtTokenProvider;

    @PostMapping("/self/session")
    @Operation(
            summary = "오늘자 세션 생성/조회",
            description = "오늘 날짜 기준 (userId, monsterId) 조합으로 개인 채팅 세션이 존재하면 반환, 없으면 AI 서버에 세션 생성 후 DB에 upsert하고 반환합니다."
    )
    @ApiResponses({
            @io.swagger.v3.oas.annotations.responses.ApiResponse(
                    responseCode = "200",
                    description = "세션 조회/생성 성공",
                    content = @Content(
                            mediaType = "application/json",
                            schema = @Schema(implementation = ApiResponse.class),
                            examples = @ExampleObject(
                                    name = "createOrGetSession-200",
                                    value = "{\n  \"success\": true,\n  \"message\": \"챗봇 채팅방이 준비되었습니다.\",\n  \"data\": {\n    \"sessionId\": 123456789,\n    \"userMonsterId\": 3,\n    \"monsterName\": \"메타몽\",\n    \"type\": 1,\n    \"level\": 5,\n    \"affection\": 42\n  },\n  \"timestamp\": \"2025-09-23T10:40:00\"\n}"
                            )
                    )
            )
    })
    public ResponseEntity<ApiResponse<CreateSessionResponse>> createOrGetSession(
            @Valid @RequestBody CreateSessionRequest req,
            @Parameter(name = "Authorization", in = ParameterIn.HEADER, required = true, description = "Bearer <JWT>")
            @RequestHeader("Authorization") String authHeader
    ) {
        String token = authHeader.replace("Bearer ", "");
        Long authedUserId = jwtTokenProvider.getUserId(token);

        CreateSessionResponse data = service.createOrGetTodaySession(req, authedUserId);
        return ResponseEntity.ok(ApiResponse.success(data, "챗봇 채팅방이 준비되었습니다."));
    }

    /** 오늘자 대화 히스토리(완료 메시지만) 조회 */
    @GetMapping("/self/history/today")
    @Operation(
            summary = "오늘자 대화 히스토리 조회",
            description = "오늘 날짜의 COMPLETED 상태 메시지들만 시간순으로 반환합니다."
    )
    @ApiResponses({
            @io.swagger.v3.oas.annotations.responses.ApiResponse(
                    responseCode = "200",
                    description = "조회 성공",
                    content = @Content(
                            mediaType = "application/json",
                            schema = @Schema(implementation = ApiResponse.class),
                            examples = @ExampleObject(
                                    name = "todayHistory-200",
                                    value = "{\n  \"success\": true,\n  \"message\": \"오늘자 대화 히스토리를 조회했습니다.\",\n  \"data\": [\n    {\n      \"idx\": 101,\n      \"user_question\": \"안녕?\",\n      \"bot_response\": \"안녕하세요! 무엇을 도와드릴까요?\",\n      \"question_time\": \"2025-09-23T09:10:12Z\",\n      \"response_time\": \"2025-09-23T09:10:13Z\",\n      \"status\": \"COMPLETED\",\n      \"ai_metadata\": {\n        \"model\": \"gpt-4o-mini\"\n      }\n    },\n    {\n      \"idx\": 102,\n      \"user_question\": \"오늘 기분 어때?\",\n      \"bot_response\": \"아주 좋아요!\",\n      \"question_time\": \"2025-09-23T09:15:00Z\",\n      \"response_time\": \"2025-09-23T09:15:01Z\",\n      \"status\": \"COMPLETED\",\n      \"ai_metadata\": null\n    }\n  ],\n  \"timestamp\": \"2025-09-23T10:40:00\"\n}"
                            )
                    )
            )
    })
    public ResponseEntity<ApiResponse<java.util.List<java.util.Map<String, Object>>>> todayHistory(
            @Parameter(description = "사용자 몬스터 ID", required = true)
            @RequestParam("monsterId") Long monsterId,
            @Parameter(name = "Authorization", in = ParameterIn.HEADER, required = true, description = "Bearer <JWT>")
            @RequestHeader("Authorization") String authHeader
    ) {
        String token = authHeader.replace("Bearer ", "");
        Long authedUserId = jwtTokenProvider.getUserId(token);

        var data = service.historyTodayCompleted(authedUserId, monsterId);
        return ResponseEntity.ok(ApiResponse.success(data, "오늘자 대화 히스토리를 조회했습니다."));
    }

    /** 특정 날짜 대화 히스토리(완료 메시지만) 조회 - 캘린더 */
    @GetMapping("/self/history/{date}")
    @Operation(
            summary = "특정 날짜 대화 히스토리 조회",
            description = "yyyy-MM-dd 형식의 날짜에 해당하는 COMPLETED 상태 메시지들만 시간순으로 반환합니다."
    )
    @ApiResponses({
            @io.swagger.v3.oas.annotations.responses.ApiResponse(
                    responseCode = "200",
                    description = "조회 성공",
                    content = @Content(
                            mediaType = "application/json",
                            schema = @Schema(implementation = ApiResponse.class),
                            examples = @ExampleObject(
                                    name = "historyByDate-200",
                                    value = "{\n  \"success\": true,\n  \"message\": \"선택한 날짜의 대화 히스토리를 조회했습니다.\",\n  \"data\": [\n    {\n      \"idx\": 77,\n      \"user_question\": \"어제 뭐했어?\",\n      \"bot_response\": \"너 생각했지!\",\n      \"question_time\": \"2025-09-22T12:00:00Z\",\n      \"response_time\": \"2025-09-22T12:00:01Z\",\n      \"status\": \"COMPLETED\",\n      \"ai_metadata\": null\n    }\n  ],\n  \"timestamp\": \"2025-09-23T10:40:00\"\n}"
                            )
                    )
            )
    })
    public ResponseEntity<ApiResponse<java.util.List<java.util.Map<String, Object>>>> historyByDate(
            @Parameter(description = "조회할 날짜 (yyyy-MM-dd)", required = true)
            @PathVariable("date") String dateIso, // yyyy-MM-dd
            @Parameter(description = "사용자 몬스터 ID", required = true)
            @RequestParam("monsterId") Long monsterId,
            @Parameter(name = "Authorization", in = ParameterIn.HEADER, required = true, description = "Bearer <JWT>")
            @RequestHeader("Authorization") String authHeader
    ) {
        String token = authHeader.replace("Bearer ", "");
        Long authedUserId = jwtTokenProvider.getUserId(token);

        LocalDate date = LocalDate.parse(dateIso);
        var data = service.historyByDateCompleted(authedUserId, monsterId, date);
        return ResponseEntity.ok(ApiResponse.success(data, "선택한 날짜의 대화 히스토리를 조회했습니다."));
    }

    @PostMapping("friend/session")
    public ResponseEntity<ApiResponse<FriendCreateSessionResponse>> createFriendSession(
            @Valid @RequestBody FriendCreateSessionRequest req,
            @RequestHeader("Authorization") String authHeader
    ) {
        String token = authHeader.replace("Bearer ", "");
        Long authedUserId = jwtTokenProvider.getUserId(token);

        FriendCreateSessionResponse data = service.createFriendSession(req);
        return ResponseEntity.ok(ApiResponse.success(data, "챗봇 채팅방이 준비되었습니다."));
    }}
