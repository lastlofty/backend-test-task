<?php

if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true) {
    die();
}

use Bitrix\Main\Loader;
use Bitrix\Main\Type\DateTime;

if (!Loader::includeModule('iblock')) {
    ShowError('Модуль "iblock" не установлен');
    return;
}

if (!function_exists('devCatalogToBitrixDate')) {
    /**
     * Converts an ISO date (YYYY-MM-DD) coming from a parameter into the site
     * date format expected by CIBlockElement::GetList.
     */
    function devCatalogToBitrixDate(string $iso): string
    {
        $ts = strtotime($iso);
        return $ts ? ConvertTimeStamp($ts, 'SHORT') : $iso;
    }
}

$iblockId = (int)($arParams['IBLOCK_ID'] ?? 0);
if ($iblockId <= 0) {
    ShowError('Не задан ID инфоблока');
    return;
}

$sortField = $arParams['ELEMENT_SORT_FIELD'] ?: 'ACTIVE_FROM';
$sortOrder = strtoupper($arParams['ELEMENT_SORT_ORDER']) === 'ASC' ? 'ASC' : 'DESC';
$pageSize = max(1, (int)($arParams['PAGE_SIZE'] ?? 20));

// Current page is part of the cache key, otherwise every page would share one
// cached result.
$nav = new \Bitrix\Main\UI\PageNavigation('nav');
$nav->allowAllRecords(false)->setPageSize($pageSize)->initFromUri();
$pageNum = $nav->getCurrentPage();

$cacheKeys = [$iblockId, $sortField, $sortOrder, $pageSize, $pageNum, $arParams['DATE_FROM'], $arParams['DATE_TO']];

if ($this->startResultCache(false, $cacheKeys)) {
    // Filter is assembled for the database, not applied in PHP after fetching.
    $filter = [
        'IBLOCK_ID' => $iblockId,
        'ACTIVE' => 'Y',
    ];

    if (!empty($arParams['DATE_FROM'])) {
        $filter['>=DATE_ACTIVE_FROM'] = devCatalogToBitrixDate($arParams['DATE_FROM']);
    }
    if (!empty($arParams['DATE_TO'])) {
        $filter['<=DATE_ACTIVE_FROM'] = devCatalogToBitrixDate($arParams['DATE_TO']);
    }

    $select = ['ID', 'IBLOCK_ID', 'NAME', 'CODE', 'PREVIEW_TEXT', 'ACTIVE_FROM', 'DETAIL_PAGE_URL'];

    $res = \CIBlockElement::GetList(
        [$sortField => $sortOrder, 'ID' => 'ASC'],
        $filter,
        false,
        ['nPageSize' => $pageSize, 'iNumPage' => $pageNum],
        $select
    );

    $items = [];
    while ($row = $res->GetNext()) {
        $items[] = $row;
    }

    $arResult = [
        'ITEMS' => $items,
        'NAV_OBJECT' => $res,
        'TOTAL' => (int)$res->NavRecordCount,
        'PAGE' => $pageNum,
        'PAGE_SIZE' => $pageSize,
    ];

    $this->arResult = $arResult;
    $this->setResultCacheKeys(['ITEMS', 'TOTAL', 'PAGE', 'PAGE_SIZE']);
    $this->includeComponentTemplate();
}

return $arResult;
