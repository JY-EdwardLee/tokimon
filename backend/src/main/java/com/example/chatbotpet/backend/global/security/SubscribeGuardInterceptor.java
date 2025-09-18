package com.example.chatbotpet.backend.global.security;

import org.springframework.messaging.*;
import org.springframework.messaging.simp.stomp.*;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

@Component
public class SubscribeGuardInterceptor implements ChannelInterceptor {
    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        var acc = StompHeaderAccessor.wrap(message);
        if (StompCommand.SUBSCRIBE.equals(acc.getCommand())) {
            Authentication auth = (Authentication) acc.getUser();
            String dest = acc.getDestination(); // /queue/chat/self/user/{id}
            if (auth != null && dest != null && dest.startsWith("/queue/chat/self/user/")) {
                Long me = (Long) auth.getPrincipal();
                Long pathId = Long.valueOf(dest.substring("/queue/chat/self/user/".length()));
                if (!me.equals(pathId)) throw new AccessDeniedException("Not your personal queue");
            }
        }
        return message;
    }
}
