<?php

declare(strict_types=1);

namespace Unit;

use OCA\Appointments\MultiSlot\SlotSet;
use PHPUnit\Framework\TestCase;

class SlotSetTest extends TestCase
{
    public function testEmptyIsInvalid(): void
    {
        $this->assertFalse(SlotSet::isValid([]));
    }

    public function testSeparateSlotsAreValid(): void
    {
        $this->assertTrue(SlotSet::isValid([
            ['start' => 3600, 'end' => 7200],
            ['start' => 86400, 'end' => 90000],
            ['start' => 10800, 'end' => 14400],
        ]));
    }

    public function testBackToBackSlotsAreValid(): void
    {
        $this->assertTrue(SlotSet::isValid([
            ['start' => 3600, 'end' => 7200],
            ['start' => 7200, 'end' => 10800],
        ]));
    }

    public function testDuplicateSlotsAreInvalid(): void
    {
        $this->assertFalse(SlotSet::isValid([
            ['start' => 3600, 'end' => 7200],
            ['start' => 3600, 'end' => 7200],
        ]));
    }

    public function testOverlappingSlotsAreInvalid(): void
    {
        // same start, different duration (multiple durations template slot)
        $this->assertFalse(SlotSet::isValid([
            ['start' => 3600, 'end' => 5400],
            ['start' => 3600, 'end' => 7200],
        ]));
        // partial overlap, unsorted input
        $this->assertFalse(SlotSet::isValid([
            ['start' => 6000, 'end' => 9000],
            ['start' => 3600, 'end' => 7200],
        ]));
    }

    public function testBadRangesAreInvalid(): void
    {
        $this->assertFalse(SlotSet::isValid([['start' => 7200, 'end' => 7200]]));
        $this->assertFalse(SlotSet::isValid([['start' => 7200, 'end' => 3600]]));
        $this->assertFalse(SlotSet::isValid([['start' => 7200]]));
        $this->assertFalse(SlotSet::isValid([['start' => null, 'end' => 3600]]));
    }
}
