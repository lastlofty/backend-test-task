<?php

use Bitrix\Main\EventManager;

require_once __DIR__ . '/include/dev/IblockElementHandler.php';
require_once __DIR__ . '/include/dev/RestHandler.php';

$eventManager = EventManager::getInstance();

// Email notification on element creation only (not on update).
$eventManager->addEventHandler(
    'iblock',
    'OnAfterIBlockElementAdd',
    [\Dev\Catalog\IblockElementHandler::class, 'onAfterAdd']
);

// Custom REST method dev.catalog.list (requires the "rest" module).
$eventManager->addEventHandler(
    'rest',
    'OnRestServiceBuildDescription',
    [\Dev\Catalog\RestHandler::class, 'onRestServiceBuildDescription']
);
