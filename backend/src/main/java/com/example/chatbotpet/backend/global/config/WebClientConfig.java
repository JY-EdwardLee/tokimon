package com.example.chatbotpet.backend.global.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.reactive.ReactorClientHttpConnector;
import org.springframework.web.reactive.function.client.ExchangeStrategies;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.netty.http.client.HttpClient;
import reactor.netty.resources.ConnectionProvider;

import java.time.Duration;

@Configuration
public class WebClientConfig {

    @Bean(name = "aiWebClient")
    public WebClient aiWebClient() {
        var provider = ConnectionProvider.builder("ai-client-pool")
                .maxConnections(200)
                .pendingAcquireMaxCount(1000)
                .build();

        var httpClient = HttpClient.create(provider)
                .responseTimeout(Duration.ofSeconds(120)) // 타임아웃 하드코딩
                .compress(true);

        return WebClient.builder()
                .baseUrl("https://j13a401a.p.ssafy.io/api/v1")
                .clientConnector(new ReactorClientHttpConnector(httpClient))
                .exchangeStrategies(ExchangeStrategies.builder()
                        .codecs(cfg -> cfg.defaultCodecs().maxInMemorySize(4 * 1024 * 1024))
                        .build())
                .build();
    }
}
