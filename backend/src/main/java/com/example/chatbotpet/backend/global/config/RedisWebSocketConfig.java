package com.example.chatbotpet.backend.global.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;
//import org.springframework.data.redis.connection.RedisConnectionFactory;
/**
 * WebSocket + Redis 통합 설정
 * - Redis Pub/Sub을 통한 실시간 메시지 브로드캐스트
 * - 다중 서버 환경에서 WebSocket 메시지 동기화 지원
 */
@Configuration
public class RedisWebSocketConfig {
//
//    @Value("${spring.data.redis.host}")
//    private String redisHost;
//
//    @Value("${spring.data.redis.port}")
//    private int redisPort;
//
//    /**
//     * Redis 연결 팩토리 설정
//     * - WebSocket 메시지 브로드캐스트용 Redis 연결
//     */
//    @Bean
//    public RedisConnectionFactory redisConnectionFactory() {
//        RedisStandaloneConfiguration redisConfig = new RedisStandaloneConfiguration();
//        redisConfig.setHostName(redisHost);
//        redisConfig.setPort(redisPort);
//        return new LettuceConnectionFactory(redisConfig);
//    }
//
//    /**
//     * WebSocket 메시지 전용 RedisTemplate
//     * - JSON 직렬화로 복잡한 메시지 객체 처리
//     */
//    @Bean(name = "webSocketRedisTemplate")
//    public RedisTemplate<String, Object> webSocketRedisTemplate(RedisConnectionFactory connectionFactory) {
//        RedisTemplate<String, Object> template = new RedisTemplate<>();
//        template.setConnectionFactory(connectionFactory);
//
//        // 키는 문자열, 값은 JSON으로 직렬화
//        template.setKeySerializer(new StringRedisSerializer());
//        template.setValueSerializer(new GenericJackson2JsonRedisSerializer());
//        template.setHashKeySerializer(new StringRedisSerializer());
//        template.setHashValueSerializer(new GenericJackson2JsonRedisSerializer());
//
//        template.setDefaultSerializer(new GenericJackson2JsonRedisSerializer());
//        template.afterPropertiesSet();
//
//        return template;
//    }
//
//    /**
//     * 방별 실시간 메시지 채널 토픽
//     * - 방 상태 변경, 참가자 변화 등 브로드캐스트
//     */
//    @Bean
//    public ChannelTopic roomStatusTopic() {
//        return new ChannelTopic("room.status");
//    }
//
//    /**
//     * 게임 진행 전용 채널 토픽
//     * - 게임 시작/종료, 턴 변화, 채팅 등
//     */
//    @Bean
//    public ChannelTopic gameEventTopic() {
//        return new ChannelTopic("game.event");
//    }
//
//    /**
//     * 친구 알림 전용 채널 토픽
//     * - 친구 요청, 수락 등 개인 알림
//     */
//    @Bean
//    public ChannelTopic friendNotificationTopic() {
//        return new ChannelTopic("friend.notification");
//    }
//
//    /**
//     * Redis 메시지 리스너 컨테이너
//     * - Pub/Sub 메시지를 수신하여 WebSocket으로 브로드캐스트
//     */
//    @Bean
//    public RedisMessageListenerContainer redisMessageListenerContainer(
//            RedisConnectionFactory connectionFactory,
//            MessageListenerAdapter roomStatusListener,
//            MessageListenerAdapter gameEventListener,
//            MessageListenerAdapter friendNotificationListener) {
//
//        RedisMessageListenerContainer container = new RedisMessageListenerContainer();
//        container.setConnectionFactory(connectionFactory);
//
//        // 각 토픽별 리스너 등록
//        container.addMessageListener(roomStatusListener, roomStatusTopic());
//        container.addMessageListener(gameEventListener, gameEventTopic());
//        container.addMessageListener(friendNotificationListener, friendNotificationTopic());
//
//        return container;
//    }
//
//    /**
//     * 방 상태 변경 메시지 리스너 어댑터
//     */
//    @Bean
//    public MessageListenerAdapter roomStatusListener(RoomStatusMessageSubscriber subscriber) {
//        return new MessageListenerAdapter(subscriber, "handleRoomStatusMessage");
//    }
//
//    /**
//     * 게임 이벤트 메시지 리스너 어댑터
//     */
//    @Bean
//    public MessageListenerAdapter gameEventListener(GameEventMessageSubscriber subscriber) {
//        return new MessageListenerAdapter(subscriber, "handleGameEventMessage");
//    }
//
//    /**
//     * 친구 알림 메시지 리스너 어댑터
//     */
//    @Bean
//    public MessageListenerAdapter friendNotificationListener(FriendNotificationSubscriber subscriber) {
//        return new MessageListenerAdapter(subscriber, "handleFriendNotification");
//    }

}
