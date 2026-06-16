<?php

namespace Dev\Catalog;

use Bitrix\Main\Loader;
use CIBlockElement;
use CRestServer;
use RestException;

/**
 * Registers a custom REST method that exports a filtered infoblock selection as
 * JSON. The `rest` module serializes the returned array to JSON and enforces
 * authorization (OAuth token / application) on its own — the method only has to
 * build the data.
 *
 * Call: dev.catalog.list?IBLOCK_ID=1&DATE_FROM=2024-01-01&page=1
 */
class RestHandler
{
    private const PAGE_SIZE = 50;

    public static function onRestServiceBuildDescription(): array
    {
        return [
            'dev' => [
                'dev.catalog.list' => [__CLASS__, 'getList'],
            ],
        ];
    }

    public static function getList(array $params, int $start, CRestServer $server): array
    {
        if (!Loader::includeModule('iblock')) {
            throw new RestException('Module "iblock" is not installed');
        }

        $iblockId = (int)($params['IBLOCK_ID'] ?? 0);
        if ($iblockId <= 0) {
            throw new RestException('IBLOCK_ID is required');
        }

        $page = max(1, (int)($params['page'] ?? 1));

        $filter = [
            'IBLOCK_ID' => $iblockId,
            'ACTIVE' => 'Y',
        ];
        if (!empty($params['DATE_FROM'])) {
            $filter['>=DATE_ACTIVE_FROM'] = self::toBitrixDate($params['DATE_FROM']);
        }
        if (!empty($params['DATE_TO'])) {
            $filter['<=DATE_ACTIVE_FROM'] = self::toBitrixDate($params['DATE_TO']);
        }

        $res = CIBlockElement::GetList(
            ['ACTIVE_FROM' => 'DESC', 'ID' => 'ASC'],
            $filter,
            false,
            ['nPageSize' => self::PAGE_SIZE, 'iNumPage' => $page],
            ['ID', 'NAME', 'CODE', 'ACTIVE_FROM', 'PREVIEW_TEXT']
        );

        $items = [];
        while ($row = $res->GetNext()) {
            $items[] = [
                'id' => (int)$row['ID'],
                'name' => $row['NAME'],
                'code' => $row['CODE'],
                'activeFrom' => $row['ACTIVE_FROM'],
                'previewText' => $row['PREVIEW_TEXT'],
            ];
        }

        return [
            'items' => $items,
            'total' => (int)$res->NavRecordCount,
            'page' => $page,
            'pageSize' => self::PAGE_SIZE,
        ];
    }

    private static function toBitrixDate(string $iso): string
    {
        $ts = strtotime($iso);
        return $ts ? ConvertTimeStamp($ts, 'SHORT') : $iso;
    }
}
