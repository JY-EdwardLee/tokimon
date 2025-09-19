package com.example.chatbotpet.backend.global.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketTransportRegistration;


import com.example.chatbotpet.backend.global.security.StompAuthChannelInterceptor;
import com.example.chatbotpet.backend.global.security.SubscribeGuardInterceptor;
import org.springframework.web.socket.server.support.HttpSessionHandshakeInterceptor;

import java.util.Map;

/**
 * 전역 WebSocket 설정
 * - STOMP 프로토콜 사용
 * - SockJS fallback 지원
 * - 모든 도메인(community, friends, chatbot)에서 공통 사용
 */
@Configuration
@EnableWebSocketMessageBroker
@RequiredArgsConstructor
@Slf4j
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private final StompAuthChannelInterceptor authInterceptor;
    private final SubscribeGuardInterceptor subscribeGuardInterceptor;

    /**
     * WebSocket 연결 엔드포인트 등록
     * 클라이언트는 /ws로 연결
     */
    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws")                    // WebSocket 연결 엔드포인트
                .addInterceptors(new HttpSessionHandshakeInterceptor() {
                    @Override
                    public boolean beforeHandshake(ServerHttpRequest request,
                                                   ServerHttpResponse response,
                                                   WebSocketHandler wsHandler,
                                                   Map<String, Object> attributes) throws Exception {

                        // 🔥 쿼리 파라미터에서 토큰 추출
                        String query = request.getURI().getQuery();
                        if (query != null && query.startsWith("token=")) {
                            String token = query.substring(6);
                            attributes.put("jwt_token", token);
                            log.info("✅ 쿼리 파라미터에서 토큰 추출: {}", token.substring(0, 20) + "...");
                        }

                        return super.beforeHandshake(request, response, wsHandler, attributes);
                    }
                })
                .setAllowedOriginPatterns("*")         // CORS 허용 (개발용, 운영시 제한 필요)
                .withSockJS();                         // SockJS fallback 지원
    }

    /**
     * 메시지 브로커 설정
     * /app: 클라이언트→서버 메시지 prefix
     * /topic: 브로드캐스트 메시지 (1:N)
     * /queue: 개인 메시지 (1:1)
     */
    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.setApplicationDestinationPrefixes("/app");    // 클라이언트가 서버로 메시지 보낼 때
        registry.enableSimpleBroker("/topic", "/queue");       // 서버가 클라이언트로 메시지 보낼 때
    }


//    CONNECT/SUBSCRIBE 프레임을 인터셉터가 가로챔
    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(authInterceptor, subscribeGuardInterceptor);
    }

}
