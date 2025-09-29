package com.example.chatbotpet.backend.domain.community.service.strategy;

import org.springframework.stereotype.Component;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/*
방 생성 전략 팩토리
커뮤니티 타입에 따른 전략 구현체 반환
 */
@Component
public class RoomCreationStrategyFactory {

    // 타입별 전략 저장(타입번호 -> 전략 구현체)
    private final Map<Integer, RoomCreationStrategy> strategies;

    /**
     * Spring이 자동으로 모든 RoomCreationStrategy 구현체들을 주입
     * 각 구현체의 getSupportedType()으로 타입별 매핑 생성
     */
    public RoomCreationStrategyFactory(List<RoomCreationStrategy> strategyList) {
        this.strategies = strategyList.stream()
                .collect(Collectors.toMap(
                        RoomCreationStrategy::getSupportedType,  // 키: 지원 타입 (1, 2, 3)
                        Function.identity()                      // 값: 전략 객체 자체
                ));
    }

    /**
     * 커뮤니티 타입에 맞는 전략 반환
     * @param communityType - 1:debate, 2:date, 3:gossip
     * @return 해당 타입을 처리할 수 있는 전략 구현체
     */
    public RoomCreationStrategy getStrategy(Integer communityType) {
        RoomCreationStrategy strategy = strategies.get(communityType);

        if (strategy == null) {
            throw new IllegalArgumentException(
                    String.format("지원하지 않는 커뮤니티 타입입니다: %d", communityType));
        }

        return strategy;
    }


}
