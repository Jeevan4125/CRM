package com.nexora.crm.auth.repository;

import com.nexora.crm.auth.model.UserProfilePhoto;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface UserProfilePhotoRepository extends JpaRepository<UserProfilePhoto, UUID> {
}
