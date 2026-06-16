<?php

if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true) {
    die();
}

$arComponentParameters = [
    'GROUPS' => [],
    'PARAMETERS' => [
        'IBLOCK_ID' => [
            'PARENT' => 'BASE',
            'NAME' => 'ID инфоблока',
            'TYPE' => 'STRING',
            'DEFAULT' => '',
        ],
        'ELEMENT_SORT_FIELD' => [
            'PARENT' => 'BASE',
            'NAME' => 'Поле сортировки',
            'TYPE' => 'STRING',
            'DEFAULT' => 'ACTIVE_FROM',
        ],
        'ELEMENT_SORT_ORDER' => [
            'PARENT' => 'BASE',
            'NAME' => 'Направление сортировки',
            'TYPE' => 'LIST',
            'VALUES' => ['ASC' => 'ASC', 'DESC' => 'DESC'],
            'DEFAULT' => 'DESC',
        ],
        'PAGE_SIZE' => [
            'PARENT' => 'BASE',
            'NAME' => 'Элементов на странице',
            'TYPE' => 'STRING',
            'DEFAULT' => '20',
        ],
        'DATE_FROM' => [
            'PARENT' => 'BASE',
            'NAME' => 'Дата активности с (YYYY-MM-DD)',
            'TYPE' => 'STRING',
            'DEFAULT' => '',
        ],
        'DATE_TO' => [
            'PARENT' => 'BASE',
            'NAME' => 'Дата активности по (YYYY-MM-DD)',
            'TYPE' => 'STRING',
            'DEFAULT' => '',
        ],
        'CACHE_TIME' => ['DEFAULT' => 3600],
    ],
];
