# Порядок реализации

Порядок зависимостей приводится в колонке «После». Scope файлов условный и уточняется после P00 в текущем дереве. До каждого пакета зафиксируйте изменяемые участки, существующие изменения пользователя и сценарий восстановления. При отказе локализуйте проблему по чекпоинту и исправьте рабочую дельту текущего пакета. Собственные обратимые правки можно отменить адресно после сравнения с рабочим деревом. Release, письмо и необратимая операция требуют отдельного поручения.

| ID | Фаза | После | Scope / точки входа | Регрессии и выход | Риск и восстановление |
|---|---|---|---|---|---|
| P00 | A | — | Read-only discovery, app root/HEAD/status/AGENTS, baseline ledger/fixtures, команды проверки | Карта фактов и gap list, T00 baseline и возможность real browser | При другом HEAD сравнить без checkout/reset. Без подтверждённого root stop repo write |
| P01 | A | P00 | Dev tests/fixtures/CI, local serve, данные и каталоги | QA/CI commands, реальные baseline evidence и failing regressions по мере добавления. Существующий pass учтён | Dev-only tooling, изолировать фикстуры. Broken runner диагностировать, зависимые gates BLOCKED |
| P02 | A | P01 | Ledger validator/normalize/encoder, coordinate adapter/index seam | T05 и fixture subset T06 | Оставить public relative path, не перезаписывать ledger при переводе модели |
| P03 | A | P02 | Tooltip/DOM sinks, переход к компонентным view APIs | T01 | Legacy markup разделить по источникам, удержать текущий облик |
| P04 | A | P02 | Readers/writers draft и реакций, legacy recovery, durable outcome | T02/T03 | Версионировать данные или мигрировать совместимо, сохраните исходный snapshot до durable success |
| P05 | A | P02,P03,P04 | Bootstrap/render ordering, map anchors, selection/hash/share | T04/T00 | Сохранить #e/<id>, проверить старые ссылки и stale listeners |
| P06 | A | P02,P04 | Published selector и CSV/GeoJSON encoders | T06/T07 | Private fixture в отдельном context, сравнить выгрузку до переноса |
| P07 | A | P04,P06 | Save receipt, immediate/resume email paths и lifecycle | T02/T08 | Ручные тесты на fake contact; отправку не инициировать |
| GA | A | P03,P04,P05,P06,P07 | Phase A real browser gate | Journeys A–C, literal tooltip, legacy данные, T00–T08 применимо | При падении переоткрыть конкретный пакет. Browser skip не закрывает gate |
| P08 | B | GA | Завершение shell/styles/views/ES modules, catalogs, keyboard/mobile | T00/T09/T10 + A spot checks | Малые извлечения, сравнить до/после и удалить переходный дубликат после pass |
| P09 | B | GA,P08 | Index invalidation, visible anchors, lazy popup и benchmark | T04/T11 | Измерить на записанном baseline до оптимизации. Сравнить равенство результатов |
| P10 | B | GA,P08 | Point-of-entry disclosures, scoped clear, vendor/notices/README/curator | T12 | Изолированный origin и локальная копия ledger; release authority отдельно |
| GB | B | P09,P10 | Финальный re-run A+B на финальной статической структуре/хосте | T13, артефакт QA, итог R01–R09, решения D1–D6 | Зафиксировать отдельные незакрытые owner/host items и repo evidence |

P02–P07 извлекают ровно границы, нужные для исправления поведения. P08–P10 завершают архитектуру, доступность, масштабирование и сопровождение. Если реализация принимает иной эквивалентный порядок внутри фазы, актуализируйте зависимости и повторите затронутые тесты до ворот.
