package com.example.chatbotpet.backend.domain.community.service.strategy;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

@Component
public class RoomUpdateStrategyFactory {
    private DateRoomUpdateStrategy dateRoomUpdateStrategy;
    private DebateRoomUpdateStrategy debateRoomUpdateStrategy;
    private GossipRoomUpdateStrategy gossipRoomUpdateStrategy;

    public RoomUpdateStrategyFactory(DateRoomUpdateStrategy dateRoomUpdateStrategy,
                                     DebateRoomUpdateStrategy debateRoomUpdateStrategy,
                                     GossipRoomUpdateStrategy gossipRoomUpdateStrategy) {

        this.dateRoomUpdateStrategy = dateRoomUpdateStrategy;
        this.debateRoomUpdateStrategy = debateRoomUpdateStrategy;
        this.gossipRoomUpdateStrategy = gossipRoomUpdateStrategy;
    }

    public RoomUpdateStrategy getStrategy(int communityType) {
        switch (communityType) {
            case 1: return debateRoomUpdateStrategy;
            case 2: return dateRoomUpdateStrategy;
            case 3: return gossipRoomUpdateStrategy;
            default: throw new IllegalArgumentException("지원하지 않는 커뮤니티 타입");
        }
    }
}
