package com.nexora.crm.common.security;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class MessageEncryptionServiceTest {
    private final MessageEncryptionService encryption = new MessageEncryptionService("test-secret");

    @Test
    void encryptsAndDecryptsMessage() {
        String ciphertext = encryption.encrypt("Invitation content");

        assertTrue(ciphertext.startsWith("ENC:v1:"));
        assertNotEquals("Invitation content", ciphertext);
        assertEquals("Invitation content", encryption.decrypt(ciphertext));
    }

    @Test
    void rejectsTamperedCiphertext() {
        String ciphertext = encryption.encrypt("Invitation content");
        int cipherSeparator = ciphertext.indexOf(':', "ENC:v1:".length());
        char replacement = ciphertext.charAt(cipherSeparator + 1) == 'A' ? 'B' : 'A';
        String tampered = ciphertext.substring(0, cipherSeparator + 1) + replacement
                + ciphertext.substring(cipherSeparator + 2);

        assertThrows(IllegalStateException.class, () -> encryption.decrypt(tampered));
    }

    @Test
    void leavesLegacyPlaintextReadable() {
        assertEquals("Legacy message", encryption.decrypt("Legacy message"));
    }
}
