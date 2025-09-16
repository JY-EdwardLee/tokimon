package com.example.chatbotpet.backend.domain.community.dto.response;



public interface JoinRoomDetail {

    Long getRoomIdx();
    String getRoomTitle();
    Integer getCommunityType();
    String getTopicTitle();
    String getPositionA();
    String getPositionB();
    String getHostPosition();
    String getMeetingTheme();

    // communityType을 문자열로 변환하는 default 메서드
    default String getRoomType() {
        Integer type = getCommunityType();
        if (type == null) return "UNKNOWN";
        switch (type) {
            case 1: return "DEBATE";
            case 2: return "DATE";
            case 3: return "GOSSIP";
            default: return "UNKNOWN";
        }
    }
}
