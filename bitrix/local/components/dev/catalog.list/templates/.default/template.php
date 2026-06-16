<?php

if (!defined('B_PROLOG_INCLUDED') || B_PROLOG_INCLUDED !== true) {
    die();
}

/** @var array $arResult */
/** @var array $arParams */
?>

<?php if (empty($arResult['ITEMS'])): ?>
    <p>Элементы не найдены.</p>
<?php else: ?>
    <ul class="catalog-list">
        <?php foreach ($arResult['ITEMS'] as $item): ?>
            <li class="catalog-list__item">
                <a href="<?= htmlspecialcharsbx($item['DETAIL_PAGE_URL']) ?>">
                    <?= htmlspecialcharsbx($item['NAME']) ?>
                </a>
                <?php if (!empty($item['ACTIVE_FROM'])): ?>
                    <span class="catalog-list__date">
                        <?= htmlspecialcharsbx($item['ACTIVE_FROM']) ?>
                    </span>
                <?php endif; ?>
                <?php if (!empty($item['PREVIEW_TEXT'])): ?>
                    <div class="catalog-list__text">
                        <?= htmlspecialcharsbx($item['PREVIEW_TEXT']) ?>
                    </div>
                <?php endif; ?>
            </li>
        <?php endforeach; ?>
    </ul>

    <div class="catalog-list__total">
        Всего: <?= (int)$arResult['TOTAL'] ?>, страница <?= (int)$arResult['PAGE'] ?>
    </div>
<?php endif; ?>
