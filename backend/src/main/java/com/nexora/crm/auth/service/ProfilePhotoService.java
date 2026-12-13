package com.nexora.crm.auth.service;

import com.nexora.crm.auth.model.User;
import com.nexora.crm.auth.model.UserProfilePhoto;
import com.nexora.crm.auth.repository.UserProfilePhotoRepository;
import com.nexora.crm.auth.repository.UserRepository;
import com.nexora.crm.common.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.ImageOutputStream;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Base64;
import java.util.Iterator;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ProfilePhotoService {
    private static final long MAX_UPLOAD_BYTES = 5L * 1024 * 1024;
    private static final int MAX_IMAGE_DIMENSION = 8_000;
    private static final long MAX_IMAGE_PIXELS = 20_000_000L;
    private static final int OUTPUT_DIMENSION = 512;
    private static final int MAX_OUTPUT_BYTES = 1024 * 1024;

    private final UserRepository userRepository;
    private final UserProfilePhotoRepository photoRepository;

    @Transactional(readOnly = true)
    public String getPhoto(String email) {
        User user = findUser(email);
        return photoRepository.findById(user.getId()).map(UserProfilePhoto::getImageData).orElse(null);
    }

    @Transactional
    public String updatePhoto(String email, MultipartFile file) {
        User user = findUser(email);
        String imageData = normalize(file);
        UUID userId = user.getId();
        UserProfilePhoto photo = photoRepository.findById(userId)
                .orElseGet(() -> UserProfilePhoto.builder().userId(userId).build());
        photo.setImageData(imageData);
        return photoRepository.save(photo).getImageData();
    }

    @Transactional
    public void deletePhoto(String email) {
        User user = findUser(email);
        photoRepository.deleteById(user.getId());
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    private String normalize(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Choose a JPEG or PNG image to upload.");
        }
        if (file.getSize() > MAX_UPLOAD_BYTES) {
            throw new IllegalArgumentException("Profile photos must be 5 MB or smaller.");
        }

        try {
            byte[] bytes = file.getBytes();
            try (ByteArrayInputStream raw = new ByteArrayInputStream(bytes);
                    ImageInputStream input = ImageIO.createImageInputStream(raw)) {
                if (input == null) {
                    throw new IllegalArgumentException("The selected file is not a supported image.");
                }
                Iterator<ImageReader> readers = ImageIO.getImageReaders(input);
                if (!readers.hasNext()) {
                    throw new IllegalArgumentException("Choose a valid JPEG or PNG image.");
                }

                ImageReader reader = readers.next();
                try {
                    reader.setInput(input, true, true);
                    String format = reader.getFormatName().toLowerCase(Locale.ROOT);
                    if (!format.equals("jpeg") && !format.equals("jpg") && !format.equals("png")) {
                        throw new IllegalArgumentException("Only JPEG and PNG profile photos are supported.");
                    }

                    int width = reader.getWidth(0);
                    int height = reader.getHeight(0);
                    if (width < 1 || height < 1
                            || width > MAX_IMAGE_DIMENSION
                            || height > MAX_IMAGE_DIMENSION
                            || (long) width * height > MAX_IMAGE_PIXELS) {
                        throw new IllegalArgumentException("The image dimensions are too large.");
                    }

                    BufferedImage image = reader.read(0);
                    if (image == null) {
                        throw new IllegalArgumentException("The selected file is not a valid image.");
                    }
                    return toJpegDataUrl(image);
                } finally {
                    reader.dispose();
                }
            }
        } catch (IOException exception) {
            throw new IllegalArgumentException("Unable to read the selected image.", exception);
        }
    }

    private String toJpegDataUrl(BufferedImage source) throws IOException {
        double scale = Math.min(1d, (double) OUTPUT_DIMENSION / Math.max(source.getWidth(), source.getHeight()));
        int width = Math.max(1, (int) Math.round(source.getWidth() * scale));
        int height = Math.max(1, (int) Math.round(source.getHeight() * scale));
        BufferedImage resized = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        Graphics2D graphics = resized.createGraphics();
        try {
            graphics.setColor(Color.WHITE);
            graphics.fillRect(0, 0, width, height);
            graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            graphics.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            graphics.drawImage(source, 0, 0, width, height, null);
        } finally {
            graphics.dispose();
        }

        Iterator<ImageWriter> writers = ImageIO.getImageWritersByFormatName("jpeg");
        if (!writers.hasNext()) {
            throw new IllegalStateException("JPEG image support is unavailable.");
        }
        ImageWriter writer = writers.next();
        try (ByteArrayOutputStream output = new ByteArrayOutputStream();
                ImageOutputStream imageOutput = ImageIO.createImageOutputStream(output)) {
            if (imageOutput == null) {
                throw new IllegalStateException("Unable to encode the profile photo.");
            }
            writer.setOutput(imageOutput);
            ImageWriteParam parameters = writer.getDefaultWriteParam();
            parameters.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            parameters.setCompressionQuality(0.82f);
            writer.write(null, new IIOImage(resized, null, null), parameters);
            imageOutput.flush();

            byte[] result = output.toByteArray();
            if (result.length > MAX_OUTPUT_BYTES) {
                throw new IllegalArgumentException("Unable to reduce this image to a supported profile photo size.");
            }
            return "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(result);
        } finally {
            writer.dispose();
        }
    }
}
