package com.nexora.crm.auth.service;

import com.nexora.crm.auth.model.User;
import com.nexora.crm.auth.model.UserProfilePhoto;
import com.nexora.crm.auth.repository.UserProfilePhotoRepository;
import com.nexora.crm.auth.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;
import org.springframework.mock.web.MockMultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.Base64;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ProfilePhotoServiceTest {
    private final UserRepository userRepository = Mockito.mock(UserRepository.class);
    private final UserProfilePhotoRepository photoRepository = Mockito.mock(UserProfilePhotoRepository.class);
    private final ProfilePhotoService service = new ProfilePhotoService(userRepository, photoRepository);

    @Test
    void storesNormalizedJpegForAuthenticatedUser() throws Exception {
        UUID userId = UUID.randomUUID();
        when(userRepository.findByEmail("person@example.com"))
                .thenReturn(Optional.of(User.builder().id(userId).email("person@example.com").build()));
        when(photoRepository.findById(userId)).thenReturn(Optional.empty());
        when(photoRepository.save(any(UserProfilePhoto.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        BufferedImage image = new BufferedImage(640, 480, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        ImageIO.write(image, "png", bytes);
        MockMultipartFile file = new MockMultipartFile("photo", "profile.png", "image/png", bytes.toByteArray());

        String result = service.updatePhoto("person@example.com", file);

        assertTrue(result.startsWith("data:image/jpeg;base64,"));
        byte[] jpeg = Base64.getDecoder().decode(result.substring("data:image/jpeg;base64,".length()));
        assertEquals((byte) 0xff, jpeg[0]);
        assertEquals((byte) 0xd8, jpeg[1]);
        ArgumentCaptor<UserProfilePhoto> saved = ArgumentCaptor.forClass(UserProfilePhoto.class);
        verify(photoRepository).save(saved.capture());
        assertEquals(userId, saved.getValue().getUserId());
    }

    @Test
    void rejectsNonImageUploadsWithoutSaving() {
        when(userRepository.findByEmail("person@example.com"))
                .thenReturn(Optional.of(User.builder().id(UUID.randomUUID()).email("person@example.com").build()));
        MockMultipartFile file = new MockMultipartFile(
                "photo", "profile.txt", "text/plain", "not an image".getBytes());

        assertThrows(IllegalArgumentException.class, () -> service.updatePhoto("person@example.com", file));
        verify(photoRepository, never()).save(any(UserProfilePhoto.class));
    }
}
