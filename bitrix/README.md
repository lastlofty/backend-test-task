# Bitrix

Решение блока 2.

## Структура

```
local/
├── components/dev/catalog.list/        # компонент: активные элементы инфоблока
│   ├── .description.php                #   с фильтром по дате, сортировкой
│   ├── .parameters.php                 #   и постраничной навигацией
│   ├── component.php
│   └── templates/.default/template.php
└── php_interface/
    ├── init.php                        # регистрация обработчиков событий
    └── include/dev/
        ├── IblockElementHandler.php    # email при добавлении элемента
        └── RestHandler.php             # REST-метод dev.catalog.list (экспорт в JSON)
REVIEW.md                               # блок 2б — разбор легаси
```

## 2а. Компонент и обработчики

- **Компонент `dev:catalog.list`** выбирает активные элементы инфоблока. Фильтр
  по дате (`DATE_FROM` / `DATE_TO`), сортировка и пагинация собираются для запроса
  к БД и не выполняются в PHP после выборки. Результат кешируется штатным
  механизмом компонента.
- **Email-уведомление** при добавлении элемента отправляет
  `IblockElementHandler::onAfterAdd`, привязанный в `init.php` только к событию
  `OnAfterIBlockElementAdd`. Это событие срабатывает исключительно при создании
  элемента, поэтому при обновлении существующего повторного письма не будет
  (событие `OnAfterIBlockElementUpdate` намеренно не обрабатывается).
- **REST-экспорт в JSON** — метод `dev.catalog.list`, зарегистрированный через
  `OnRestServiceBuildDescription`. Модуль `rest` сам отвечает за авторизацию
  (OAuth-токен / scope) и сериализацию ответа.

## Установка

Содержимое `local/` копируется в `local/` корня сайта Bitrix. После этого:

- компонент подключается через `$APPLICATION->IncludeComponent('dev:catalog.list', '', [...])`;
- обработчики регистрируются автоматически из `local/php_interface/init.php`;
- REST-метод доступен после установки модуля `rest`.

## 2б

Ответы на вопросы по легаси-коду — в [REVIEW.md](REVIEW.md).
