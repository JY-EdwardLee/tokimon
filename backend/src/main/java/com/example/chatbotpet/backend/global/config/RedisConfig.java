package com.example.chatbotpet.backend.global.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.connection.RedisStandaloneConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.serializer.GenericJackson2JsonRedisSerializer;
import org.springframework.data.redis.serializer.StringRedisSerializer;

import java.nio.charset.StandardCharsets;


/**
 * Redis 설정 클래스 - EC2 Redis 연결용
 */
@Configuration
public class RedisConfig {

    @Value("${spring.redis.host}")
    private String redisHost;

    @Value("${spring.redis.port}")
    private int redisPort;

    @Value("${spring.redis.password:}")
    private String redisPassword;

    /**
     * Redis 연결 팩토리 - 명시적으로 호스트/포트 설정
     */
    @Bean
    public LettuceConnectionFactory redisConnectionFactory() {
        RedisStandaloneConfiguration config = new RedisStandaloneConfiguration();
        config.setHostName(redisHost);  // EC2 IP 주소 설정
        config.setPort(redisPort);      // 6379 포트 설정

        // 비밀번호가 있는 경우에만 설정
        if (redisPassword != null && !redisPassword.isEmpty()) {
            config.setPassword(redisPassword);
        }

        return new LettuceConnectionFactory(config);
    }

    /**
     * RedisTemplate 설정 - 직렬화 방식 지정
     */
    @Bean
    public RedisTemplate<String, Object> redisTemplate() {
        RedisTemplate<String, Object> template = new RedisTemplate<>();

        // 연결 팩토리 설정
        template.setConnectionFactory(redisConnectionFactory());

        // 키 직렬화: String
        template.setKeySerializer(new StringRedisSerializer(StandardCharsets.UTF_8));
        template.setHashKeySerializer(new StringRedisSerializer(StandardCharsets.UTF_8));

        // 값 직렬화: JSON
        GenericJackson2JsonRedisSerializer jsonSerializer =
                new GenericJackson2JsonRedisSerializer();
        template.setValueSerializer(jsonSerializer);
        template.setHashValueSerializer(jsonSerializer);

        // 설정 적용
        template.afterPropertiesSet();

        return template;
    }


}
