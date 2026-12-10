<?php

namespace OCA\Appointments\MultiSlot;

/**
 * Helpers for multi-slot bookings (several time slots in one form submission)
 */
class SlotSet
{
    /**
     * Checks a list of time slots: valid ranges, no duplicates and no overlaps.
     * Ranges are half-open: [start, end), so back-to-back slots are allowed.
     *
     * @param array $slots [['start' => int, 'end' => int], ...]
     */
    public static function isValid(array $slots): bool
    {
        if (count($slots) === 0) {
            return false;
        }
        $ranges = [];
        foreach ($slots as $slot) {
            if (!isset($slot['start'], $slot['end']) || $slot['end'] <= $slot['start']) {
                return false;
            }
            $ranges[] = [(int)$slot['start'], (int)$slot['end']];
        }
        usort($ranges, function ($a, $b) {
            return ($a[0] <=> $b[0]) ?: ($a[1] <=> $b[1]);
        });
        for ($i = 1, $l = count($ranges); $i < $l; $i++) {
            if ($ranges[$i][0] < $ranges[$i - 1][1]) {
                // overlapping (or identical) time slots
                return false;
            }
        }
        return true;
    }
}
