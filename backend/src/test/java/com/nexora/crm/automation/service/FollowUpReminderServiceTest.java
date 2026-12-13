package com.nexora.crm.automation.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class FollowUpReminderServiceTest {

    @Test
    void acceptsReminderIntervalsWithinSupportedRange() {
        assertEquals(3, FollowUpReminderService.validateDays(3, "Lead reminder threshold"));
        assertEquals(90, FollowUpReminderService.validateDays("90", "Reminder repeat interval"));
    }

    @Test
    void rejectsReminderIntervalsOutsideSupportedRange() {
        assertThrows(IllegalArgumentException.class,
                () -> FollowUpReminderService.validateDays(0, "Lead reminder threshold"));
        assertThrows(IllegalArgumentException.class,
                () -> FollowUpReminderService.validateDays("91", "Deal reminder threshold"));
        assertThrows(IllegalArgumentException.class,
                () -> FollowUpReminderService.validateDays("weekly", "Reminder repeat interval"));
    }
}
