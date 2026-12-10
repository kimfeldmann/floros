# Приватность и работа куратора

| Граница | Контракт и проверка |
|---|---|
| Ввод | Объяснить local storage и локальность votes/comments/follows, какие поля из формы попадут в email/body и публичный Feature |
| Устройство | Contact хранится лишь для возобновления submission. Предложить явно ограниченный Floros clear с перечислением удаляемых drafts/reactions/preferences согласно принятому UX. Сторонние данные origin должны сохраниться |
| Email | Reviewer contact только в body, отправку инициирует житель. Проверять clipboard/webmail локально без отправки |
| Public ledger | Только поля allowlist. Объяснить correction и withdrawal после согласования |
| External map | Указать фактический tile provider и исходящие запросы, проверить tile failure отдельно от invalid/missing ledger |

Инвентарь должен фиксировать версию Leaflet 1.9.4, upstream и checksum vendored bytes, notices и процедуру обновления. Проверьте image URLs из Leaflet CSS, поставьте используемые enabled assets и запишите судьбу defaults. Добавьте provenance и статус подтверждения для icons, fonts, boundary geometry и public ledger. Фиксируйте фактические hosting headers, rollback role и внешние условия, которые удалось подтвердить.

Curator rehearsal: служить через HTTP, изменить копию одного ledger, получить точную причину отказа для bad edit, исправить, провалидировать, провести local release под вложенным relative path, открыть свежий permalink и экспорт, провести correction/withdrawal и восстановить сохранённую версию, подтвердив результат. Перед реальным выпуском запишите хост, право и фактический rollback path. Независимый куратор должен пройти README. Реальная публикация и удаление требуют отдельного поручения.
