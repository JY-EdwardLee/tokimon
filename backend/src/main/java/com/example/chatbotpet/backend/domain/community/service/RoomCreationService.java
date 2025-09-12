package com.example.chatbotpet.backend.domain.community.service;

import com.example.chatbotpet.backend.domain.community.dto.request.CreateRoomRequest;
import com.example.chatbotpet.backend.domain.community.dto.response.CreateRoomResponse;
import com.example.chatbotpet.backend.domain.community.service.strategy.RoomCreationStrategy;
import com.example.chatbotpet.backend.domain.community.service.strategy.RoomCreationStrategyFactory;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/*
방 생성 서비스 - 전략 패턴의 context역할
타입에 따라 적절한 전략 선택후 실행 위임
 */
@Service
@Slf4j
public class RoomCreationService {

    private final RoomCreationStrategyFactory strategyFactory;

    public RoomCreationService(RoomCreationStrategyFactory strategyFactory) {
        this.strategyFactory = strategyFactory;
    }

    /**
     * 커뮤니티 타입별 방 생성 처리
     * @param request - 방 생성 요청 정보
     * @return 생성 결과
     */
    public CreateRoomResponse createRoom(CreateRoomRequest request) {

        log.info("방 생성 요청 - 타입: {}, 제목: {}",
                request.getCommunityType(), request.getRoomTitle());

        // 1. 커뮤니티 타입에 맞는 전략 조회
        RoomCreationStrategy strategy = strategyFactory.getStrategy(request.getCommunityType());

        // 2. 선택된 전략으로 방 생성 실행
        CreateRoomResponse response = strategy.createRoom(request, request.getAdditionalInfo());

        log.info("방 생성 완료 - 방 ID: {}", response.getRoomIdx());

        return response;
    }

}
