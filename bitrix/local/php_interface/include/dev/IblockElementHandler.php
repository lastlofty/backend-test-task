<?php

namespace Dev\Catalog;

use Bitrix\Main\Mail\Mail;

/**
 * Sends an email notification when a new element is added to a watched
 * infoblock.
 *
 * The handler is bound to OnAfterIBlockElementAdd only. That event fires
 * exclusively when an element is created, so editing an existing element does
 * not trigger a repeat notification — which is the requirement here. The Update
 * event is deliberately not handled.
 */
class IblockElementHandler
{
    /** Infoblocks to watch. Empty array means "all". */
    private const WATCHED_IBLOCKS = [];

    private const RECIPIENT = 'manager@example.com';

    public static function onAfterAdd(array &$fields): void
    {
        // The element is only really created when an integer ID came back.
        $elementId = (int)($fields['ID'] ?? 0);
        if ($elementId <= 0) {
            return;
        }

        $iblockId = (int)($fields['IBLOCK_ID'] ?? 0);
        if (self::WATCHED_IBLOCKS && !in_array($iblockId, self::WATCHED_IBLOCKS, true)) {
            return;
        }

        $name = (string)($fields['NAME'] ?? '');

        Mail::send([
            'TO' => self::RECIPIENT,
            'SUBJECT' => "Новый элемент инфоблока: {$name}",
            'BODY' => sprintf(
                "Добавлен новый элемент.\nID: %d\nИнфоблок: %d\nНазвание: %s",
                $elementId,
                $iblockId,
                $name
            ),
            'CONTENT_TYPE' => 'text',
        ]);
    }
}
