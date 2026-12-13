package com.nexora.crm.auth.repository;

import com.nexora.crm.auth.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByEmail(String email);
    boolean existsByEmail(String email);

    @Query(value = "SELECT nextval('user_number_seq')", nativeQuery = true)
    Long nextUserNumber();
}
