# Письмо куратору и стадии

Send now и send later получают один сохранённый draft по identity и вызывают один builder. Date/stage/templates должны давать сопоставимый результат для одинаковых saved inputs до и после reload. Письмо содержит contact, выбранные geometry/category/tags и climate rationale для proposal либо schedule для initiative. Вставляемый/прикладываемый Feature проходит public allowlist. Clipboard и webmail остаются доступными ручными путями, переход/копирование инициирует пользователь. Receipt подтверждает локальную durable запись, а открытие webmail не меняет статус review само по себе.

| Событие | Review | Real-world stage | Дата/событие |
|---|---|---|---|
| Сохранить уже действующую инициативу | Private pending | Её фактическая стадия из enum | Дата локальной записи |
| Подготовить или возобновить письмо | Private pending | Та же стадия | Передача письма под контролем пользователя |
| Куратор вносит запись в ledger | Published | Текущая реальная стадия | Публичные даты по контракту ledger |
| Два последующих movement updates | Published | Стадия актуализируется | Только последняя recorded movement; примеры явно labelled sample |

Канонические четыре стадии и default initiative подтвердите из текущих fixtures. Receipt, popup, index, feed и exports берут общее вычисление label state. В публичной выгрузке private review state не переносится. Сравните immediate/resumed пары для tagged proposal и initiative после reload, проверьте contact only in body и даты двух movement updates.
