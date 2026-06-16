# Code Review — разбор легаси

Исходный фрагмент:

```php
<?
$GLOBALS["USER"]->IsAdmin();
$arFilter = array("IBLOCK_ID" => $_GET["id"], "ACTIVE" => "Y");
$res = CIBlockElement::GetList(array(), $arFilter);
$arResult = array();
while($ob = $res->GetNextElement()) {
    $arFields = $ob->GetFields();
    $arProps  = $ob->GetProperties();
    $price    = CPrice::GetBasePrice($arFields["ID"]);
    if(strpos($arFields["NAME"], $_GET["search"]) !== false) {
        $arResult[] = $arFields;
    }
}
echo json_encode($arResult);
?>
```

## 1. Проблемы

### Безопасность

1. **Проверка прав отсутствует.** `$GLOBALS["USER"]->IsAdmin()` вызывается, но результат
   не используется — доступ к данным получает кто угодно. Если задумана проверка
   администратора, она должна влиять на выполнение (ранний выход при `false`).
2. **Нет проверки подключения модуля** `iblock` (`Loader::includeModule`). При
   отсутствии модуля — фатальная ошибка вместо контролируемого ответа.
3. **Входные данные не валидируются.** `$_GET["id"]` уходит в фильтр без приведения
   к `int`; при отсутствии параметра `IBLOCK_ID` пустой — выборка идёт по всем
   инфоблокам. `$_GET["search"]` используется без проверки типа (может прийти
   массив и сломать `strpos`).
4. **Утечка данных.** В ответ отдаются все поля элемента (`GetFields`), включая
   служебные. Состав ответа должен быть явным белым списком полей.
5. **Нет заголовка** `Content-Type: application/json` и завершения скрипта — ответ
   может смешаться с остальным выводом страницы.
6. **Короткий тег** `<?` зависит от `short_open_tag` и непереносим.

### Производительность

1. **Фильтрация в PHP, а не в БД.** Из базы выбираются *все* активные элементы
   инфоблока, и только потом `strpos` отсеивает их в цикле. На большом инфоблоке
   это выгружает всю таблицу в память. Поиск обязан выполняться на уровне SQL.
2. **N+1 запросы.** `GetProperties()` и `CPrice::GetBasePrice()` дёргаются для
   каждого элемента — по запросу на итерацию. При этом `$arProps` и `$price`
   нигде не используются — это чистый мёртвый код, генерирующий нагрузку.
3. **Нет пагинации.** Результат не ограничен — и по выборке из БД, и по объёму
   JSON в ответе.
4. **Пустой `$arSelect`** в `GetList` тянет лишние поля (включая `*_TEXT`).
5. **Нет кеширования** при том, что выборка кандидат на кеш.

### Корректность

1. **`IsAdmin()` без эффекта** — логическая ошибка (см. выше).
2. **Пустой `search`.** `strpos($name, "")` возвращает `0`, а `0 !== false` —
   истина, поэтому при пустом поиске возвращаются все элементы. Поведение
   случайное, а не спроектированное.
3. **Регистр и подстрока.** `strpos` чувствителен к регистру и ищет подстроку в
   любом месте — обычно для поиска это не то, что ожидается.
4. **`$_GET["id"]` без проверки наличия** — при отсутствии параметра выборка по
   всем инфоблокам (см. выше).
5. **Кириллица в JSON** экранируется (`\uXXXX`) — нет `JSON_UNESCAPED_UNICODE`.

## 2. Переписанный вариант (D7, поиск на уровне БД)

Ключевое изменение — поиск уходит в фильтр `CIBlockElement::GetList`
(`%NAME` = `LIKE`), добавлены проверка прав, валидация входа, пагинация, явный
список полей и единый запрос без `GetProperties`/`GetBasePrice` в цикле.

```php
<?php

use Bitrix\Main\Loader;
use Bitrix\Main\Context;

if (!Loader::includeModule('iblock')) {
    http_response_code(500);
    echo json_encode(['error' => 'iblock module is not installed']);
    return;
}

global $USER;
if (!$USER->IsAdmin()) {
    http_response_code(403);
    echo json_encode(['error' => 'Access denied']);
    return;
}

$request = Context::getCurrent()->getRequest();
$iblockId = (int)$request->get('id');
$search = trim((string)$request->get('search'));
$page = max(1, (int)$request->get('page'));
$pageSize = 50;

if ($iblockId <= 0) {
    http_response_code(400);
    echo json_encode(['error' => 'Parameter "id" is required']);
    return;
}

$filter = [
    'IBLOCK_ID' => $iblockId,
    'ACTIVE' => 'Y',
];
if ($search !== '') {
    // Поиск выполняется на стороне БД (LIKE), а не в PHP.
    $filter['%NAME'] = $search;
}

$res = CIBlockElement::GetList(
    ['SORT' => 'ASC', 'ID' => 'ASC'],
    $filter,
    false,
    ['nPageSize' => $pageSize, 'iNumPage' => $page],
    ['ID', 'NAME', 'CODE', 'ACTIVE_FROM', 'PREVIEW_TEXT']
);

$items = [];
while ($row = $res->GetNext()) {
    $items[] = [
        'id' => (int)$row['ID'],
        'name' => $row['NAME'],
        'code' => $row['CODE'],
        'activeFrom' => $row['ACTIVE_FROM'],
    ];
}

header('Content-Type: application/json; charset=utf-8');
echo json_encode([
    'items' => $items,
    'total' => (int)$res->NavRecordCount,
    'page' => $page,
    'pageSize' => $pageSize,
], JSON_UNESCAPED_UNICODE);
```

То же самое на ORM D7 (`\Bitrix\Iblock\Iblock`/`ElementTable`), если нужно уйти от
`CIBlockElement` полностью:

```php
$entity = \Bitrix\Iblock\Iblock::wakeUp($iblockId)->getEntityDataClass();

$query = $entity::query()
    ->setSelect(['ID', 'NAME', 'CODE', 'ACTIVE_FROM'])
    ->where('ACTIVE', 'Y')
    ->setLimit($pageSize)
    ->setOffset(($page - 1) * $pageSize)
    ->countTotal(true);

if ($search !== '') {
    $query->whereLike('NAME', '%' . $search . '%');
}

$result = $query->exec();
$items = $result->fetchAll();
$total = $result->getCount();
```

Если нужны цены — их следует получать пакетно (один запрос на все ID через модуль
`catalog`/`\Bitrix\Catalog\PriceTable`), а не вызовом в цикле.

## 3. Перенос в REST-обработчик с авторизацией Битрикса

Подход — зарегистрировать собственный REST-метод через модуль `rest`, отдав ему
саму авторизацию и сериализацию:

1. **Регистрация метода.** Повесить обработчик на событие
   `rest / OnRestServiceBuildDescription` и вернуть карту методов, например
   `dev.catalog.list => [Handler::class, 'getList']`. Реализация уже лежит рядом:
   [`local/php_interface/include/dev/RestHandler.php`](local/php_interface/include/dev/RestHandler.php).
2. **Авторизация.** Доступ к методу контролирует сам модуль `rest`: вызов идёт с
   OAuth-токеном приложения, привязанным к scope. Метод регистрируется в нужном
   scope, и без валидного токена/приложения запрос не пройдёт — отдельную проверку
   `IsAdmin()` писать не нужно. При необходимости более тонких прав — проверять
   их внутри метода и кидать `RestException` / `AccessException`.
3. **Вход и выход.** Параметры приходят в `$params` (валидируются и приводятся к
   типам внутри метода), результат возвращается обычным массивом — модуль `rest`
   сам сериализует его в JSON и проставляет заголовки. Ошибки — через
   `RestException` с кодом и сообщением.
4. **Производительность и эксплуатация.** Обязательная пагинация (`start`/`page`),
   фильтрация на уровне БД, белый список полей; при необходимости — кеш выборки и
   логирование вызовов.

Альтернатива, если REST-приложения не нужны, — контроллер на
`\Bitrix\Main\Engine\Controller` с `configureActions()` и префильтрами
(`Authentication`, `Csrf`, `HttpMethod`), доступный по `/rest/` или ajax-роуту.
Это тот же подход «данные строит метод, авторизацию обеспечивает фреймворк».
