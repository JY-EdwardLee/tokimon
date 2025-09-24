package com.example.chatbotpet.backend.domain.notification.repository;

import com.example.chatbotpet.backend.domain.notification.entity.Notification;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface NotificationRepository extends JpaRepository<Notification, Long> {
    List<Notification> findTop50ByUserIdAndReadOrderByCreatedAtAsc(Long userId, boolean read);
}
