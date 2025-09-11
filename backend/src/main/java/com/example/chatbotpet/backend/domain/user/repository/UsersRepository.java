package com.example.chatbotpet.backend.domain.user.repository;

import com.example.chatbotpet.backend.domain.user.entity.Users;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
public interface UsersRepository extends JpaRepository<Users, Long> {
    boolean existsByUsername(String username);
    boolean existsByNickname(String nickname);
    Optional<Users> findByUsername(String username);
}
