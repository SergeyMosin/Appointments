<?php

namespace OCA\Appointments\Backend;

class HintVar
{
    public const APPT_NONE = 0;
    public const APPT_BOOK = 1;
    public const APPT_CONFIRM = 2;
    public const APPT_CANCEL = 3;
    public const APPT_SKIP = 4;
    public const APPT_TYPE_CHANGE = 5;
    public const APPT_AUTO_CANCELL = 6;

    /** @type int $hint */
    private static $hint = self::APPT_NONE;

    /**
     * When collecting, the DavListener does not send APPT_BOOK/APPT_CONFIRM
     * emails right away. It stores the email info here instead, so that one
     * combined email can be sent for a multi-slot booking.
     * @see DavListener::sendCollected()
     */
    private static bool $collecting = false;

    /** @var array<int, array> */
    private static array $collected = [];

    public static function setHint(int $hint)
    {
        self::$hint = $hint;
    }

    public static function getHint(): int
    {
        return self::$hint;
    }

    public static function startCollecting(): void
    {
        self::$collecting = true;
        self::$collected = [];
    }

    public static function isCollecting(): bool
    {
        return self::$collecting;
    }

    public static function collect(array $item): void
    {
        self::$collected[] = $item;
    }

    /**
     * Stops collecting and returns (and clears) the collected items
     * @return array<int, array>
     */
    public static function stopCollecting(): array
    {
        $items = self::$collected;
        self::$collected = [];
        self::$collecting = false;
        return $items;
    }
}
