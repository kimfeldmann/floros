# Floros — отчёт о выполнении (implementation report)

Дата: 2026-12-13 (закрытие независимого аудита P01/R02, пакет `Floros_P01_R02_Audit_Closure`). Репозиторий: `kimfeldmann/floros`. Ветка работы: `zhenya-work`.
Секретов, токенов и персональных данных в отчёте нет. Продакшн-сайт (обслуживается из `main`) не изменён; merge/deploy/релиз не выполнялись.

> Примечание о честности: предыдущая версия этого отчёта заявляла «9/9 DONE» на `272fe4b`. Независимый аудит (`Floros_P01_R02_Independent_Audit_RU.md`, точка `272fe4bfc9661e6a705c765d3ebaf3ed6061ff53`) опроверг это: R02-02/R02-03/R02-04 падали, P01-01/P01-02/R02-06/DOC-01 были частичными. Этот отчёт закрывает замечания аудита и приводит фактические статусы.

## 1. Состояние на момент передачи (факты)

| Параметр | Значение | Проверено |
|---|---|---|
| Ветка | `zhenya-work` | `git ls-remote` |
| HEAD кода (локальный = remote) | `cd416e55f4d5c20d9085c60fdf7e720cb2129e7d` | `git rev-parse HEAD`, `git ls-remote --heads origin` |
| `main` (remote) | не изменялась | `git ls-remote` |
| URL ветки | https://github.com/kimfeldmann/floros/tree/zhenya-work | — |
| URL коммита кода | https://github.com/kimfeldmann/floros/commit/cd416e55f4d5c20d9085c60fdf7e720cb2129e7d | — |
| CI run для принятой ревизии | `49118345254` — conclusion **success**, `head_sha` = `cd416e55f4d5c20d9085c60fdf7e720cb2129e7d` (совпадает с HEAD кода) | GitHub API |
| URL CI | https://github.com/kimfeldmann/floros/actions/runs/49118345254 | — |
| Джобы CI | `validate` success, `test` success, `browser-smoke` success (внутри: test:browser, test:browser:negative, test:browser:edge, test:browser:r02, test:browser:t01-t07) | GitHub API |
| SHA отчёта | этот файл публикуется отдельным коммитом после `cd416e5`; полная приёмка привязана к ревизии кода `cd416e5` (см. выше) | `git log` |
| Пакеты инструкций | корневой `manifest.sha256` OK; `Floros_P01_R02_Fix_Bootstrap/manifest.sha256` OK; `Floros_P01_R02_Audit_Closure/manifest.sha256` 15/15 OK | `sha256sum -c` |
| Продакшн-файлы | `entries.geojson` не изменялся (read-only; правки T08 — только в изолированных копиях); `leaflet.js/css` совпадают с baseline и остаются под byte-guard | `npm test`, `git diff` |
| Локальное окружение | Node v18.19.1 (`env -u LD_LIBRARY_PATH`), puppeteer Chromium 148.0.7778.97, HTTP runner `tools/serve.js` | локально |

Коммит `ae925c7` (нормализация line endings `package-lock.json` к LF) — dev-only, проверен: меняет только `package-lock.json`; включён в baseline.

## 2. Команды и результаты (локально на `cd416e5`, те же команды зелёные в CI run `49118345254`)

| Команда | Результат |
|---|---|
| `npm test` | **PASS 12/12** (включая новый T08: валидная правка ledger проходит контракт на изолированной копии, невалидная отклоняется; исторический хеш `entries.geojson` сохранён в fixture) |
| `npm run validate` | **PASS** — 6 entries, 0 errors, прежние 4 предупреждения данных |
| `npm run test:browser` | **PASS** — Chrome/148.0.7778.97, entries HTTP 200, карта отрисована, 0 console/page errors; favicon 404 — benign (привязан к самому favicon) |
| `npm run test:browser:negative` | **PASS** — изолированная копия без `leaflet.css`: единый FAIL, JSON `"status": "FAIL"`, строка `FAIL`, exit 1 |
| `npm run test:browser:edge` | **PASS 2/2** — только favicon 404 → PASS; favicon 404 + `leaflet.js` без HTTP-ответа (`net::ERR_FAILED`) → FAIL с видимой ошибкой ресурса, favicon не виноват |
| `npm run test:browser:r02` | **PASS 28/28** — A1 теперь сверяет все поля (включая `email`, `date`, `when`, `pending`) с независимым oracle; A2 повторяет тот же отказавший submit без перерисовки; A4 + fallback |
| `npm run test:browser:t01-t07` | **PASS 31/31** — сценарии аудита T01–T07 в реальном Chromium: две вкладки с Web Locks и без (перекрытое устаревшее чтение отклоняется до опасной записи), read fault, corrupt/mixed/bad-geometry, форсированный коллизия id, legacy-запись без `local`, коллизия numeric id, отказы всех видов реакций, три сохранения + read-back fault |
| BLOCKED-проверка | smoke с несуществующим путём браузера → `BLOCKED`, exit 3 | локально |

Воспроизведение на доисправленном коде (ветка = `272fe4b` по `index.html`, прогон через `git stash`): T01 — read fault затирал прежние байты и дублировал запись; T02 без locks — инъекция между чтением и записью терялась; T03 — corrupt-контейнер перезаписывался, «плохая геометрия» принималась. После фиксов те же сценарии проходят.

## 3. Статусы всех девяти ID (фактические, по аудиту)

| ID | Статус | Коммит | Доказательство |
|---|---|---|---|
| P01-01 | **PASS** | `6ff0afd` | `entries.geojson` выведен из byte-guard IMMUTABLE; vendored `leaflet.*` под guard сохранены; исторический хеш ledger остаётся в fixture (тест утверждает); T08 на изолированных копиях: валидная правка PASS, невалидная FAIL; `npm test` 12/12, CI success |
| P01-02 | **PASS** | `6ff0afd` | benign-исключение smoke привязано к самому favicon (по URL источника сообщения); ресурс без HTTP-ответа остаётся видимым (edge-харнесс 2/2); позитив PASS, negative FAIL exit 1, BLOCKED exit 3 — согласованы |
| R02-01 | **PASS** | `572c1a0` (+ `7eead9d`) | id черновика назначается при старте рисования и уникален; повтор операции идемпотентен (T04); слои/списки/поиск keyed by `rid()`, коллизия local vs published с одним numeric id изолирована |
| R02-02 | **PASS** | `7eead9d` | read-verify-write внутри lock: stale/injected snapshot отклоняется как conflict до setItem; Web Locks — две реальные вкладки, обе записи переживают reload; без locks — merge по identity, same-record conflict с двуязычным alert и редактируемой формой (T02, 9 проверок) |
| R02-03 | **PASS** | `7eead9d` | loadJSONEx различает absent/ok/partial/corrupt/read-error; read error и corrupt контейнер отклоняют запись (старые байты, UI и форма целы); partial — quarantine raw + запись здоровых; геометрия валидируется по типам (T01, T03) |
| R02-04 | **PASS** | `572c1a0` (+ `7eead9d`) | origin определяется по контейнеру (`scc-contributions` ⇒ `local:true`); legacy bare numeric ключи реакций привязываются к доказанному владельцу, неоднозначные остаются неназначенными; `#e/<id>` ведёт к опубликованному объекту (T05) |
| R02-05 | **PASS** | `7eead9d` | успешный `setItem` = подтверждённая запись, read-back — диагностика (T07: fault после write не даёт ложного FAIL); отказ записи не даёт ложного успеха, повтор той же формы создаёт одну запись (T01/T07) |
| R02-06 | **PASS** | `2330c80`, `cd416e5` | Chromium 148.0.7778.97, реальный origin, штатные UI-обработчики; независимый oracle по полям; T01–T07 (31/31) + A1–A4 (28/28) в CI на одном SHA |
| DOC-01 | **PASS** | этот файл (отдельный SHA) | ветка/SHA/CI с совпадающим `head_sha`, команды, версия браузера, статусы всех ID; приёмка привязана к коду `cd416e5` |

Коммиты пакета аудита: `40dea20` (импорт, manifest 15/15) → `7eead9d` (R02-02/03/05 + T-suite) → `572c1a0` (R02-01/04) → `6ff0afd` (P01-01/02 + edge + CI) → `2330c80` (R02-06) → `cd416e5` (flake-fix T-suite).

## 4. Предупреждения и оставшиеся блокеры

1. Предупреждения данных validate-entries (4) — прежние, не ошибки; `entries.geojson` не менялся.
2. Два ранних CI run на промежуточных коммитах (`6ff0afd`, `2330c80`) падали на browser-smoke из-за внешней задержки тайлов OSM при ожидании `load`; на финальном `cd416e5` T-suite ждёт `domcontentloaded`, run `49118345254` — success. Внешняя доступность OSM — вне контроля приложения; локальный smoke это диагностирует, а не скрывает.
3. Локально браузер ставился вручную из Chrome for Testing zip (кэшированный zip был повреждён); в CI `npm install` ставит Chromium штатно.
4. Открытых блокеров по девяти ID нет. Merge/deploy/релиз не выполнялись; `main` не тронута.

## 5. Следующий шаг

Аудит P01/R02 закрыт на `zhenya-work` @ `cd416e55f4d5c20d9085c60fdf7e720cb2129e7d` с зелёным CI `49118345254`. Дальнейшая работа (остальной roadmap, GA/GB) — по отдельной команде владельца.

---

# Дополнение: архитектурный пакет `Floros_Architecture_CODE` v1.0 (2026-12-16)

Пакет Zhenya от 14 Dec (аудит архитектуры) исполнен по его собственному процессу (bootstrap → этапы 1–7, ворота G0–G6). Импортирован как отдельная папка `Floros_Architecture_CODE/` (свой manifest, `sha256sum -c` 14/14 OK), commit `93c648b`. Журнал исполнения — вне репозитория. Секретов/персональных данных нет; `entries.geojson` не изменялся (все проверки данных — на fixtures и изолированных копиях); `main` не тронута; merge/deploy/релиз не выполнялись.

## A. Состояние на момент передачи (факты)

| Параметр | Значение |
|---|---|
| Ветка | `zhenya-work` |
| HEAD кода (локальный = remote) | `38cb5895edddecf01d21ff71e6fc98fab963117f` |
| Аудированная точка | `cd416e55f4d5c20d9085c60fdf7e720cb2129e7d`; на старте HEAD был `bf13490` (отличие — только отчёт); `ae925c7` и прочие owner-коммиты проверены и включены в baseline |
| URL ветки | https://github.com/kimfeldmann/floros/tree/zhenya-work |
| URL коммита кода | https://github.com/kimfeldmann/floros/commit/38cb5895edddecf01d21ff71e6fc98fab963117f |
| CI для кода | run `49900213065` — **success**, `head_sha` = `38cb5895edddecf01d21ff71e6fc98fab963117f` (совпадает): https://github.com/kimfeldmann/floros/actions/runs/49900213065 (validate, test, browser-smoke со всеми arch-сюитами — зелёные) |
| Промежуточный CI | run `49898958721` на `b2757f3` — failure в `test:browser:negative` (харнесс не копировал новые `js/`-мoдули в изолированную копию); исправлено в `38cb589`, повторный run зелёный |
| SHA этого отчёта | публикуется отдельным коммитом после `38cb589` |
| Локальное окружение | Node v18.19.1 (`env -u LD_LIBRARY_PATH`), Chromium 148.0.7778.97 (puppeteer, `--no-sandbox`), `tools/serve.js` |
| Базовые проверки на старте | `npm test` 12/12, `npm run validate` 0 errors / 4 warnings (как в аудите) |

## B. Команды и результаты на финальном коде `38cb589` (локально)

| Команда | Результат |
|---|---|
| `npm test` | **PASS 17/17** (включая новый `test/arch-t09.test.js`: CLI vs runtime vs codec на общих fixtures, round trip, ring policy, относительные пути с корня и из вложенного пути) |
| `npm run validate` | **PASS** — 0 errors, прежние 4 предупреждения |
| `npm run test:browser:arch-t01` | **PASS 6/6** (T01) |
| `npm run test:browser:arch-t02-t04` | **PASS 11/11** (T02, T03, T04) |
| `npm run test:browser:arch-t05-t06` | **PASS 10/10** (T05, T06) |
| `npm run test:browser:arch-t07-t08` | **PASS 10/10** (T07, T08) |
| `npm run test:browser:arch-t10` | **PASS 6/6** (T10, включая boot из вложенного пути) |
| `npm run test:browser`, `:negative`, `:edge`, `:r02`, `:t01-t07` | **PASS** (smoke ok; negative — ожидаемый FAIL exit 1; edge 2/2; r02 28/28; t01-t07 31/31) |

## C. Статусы всех восьми ARCH-ID (фактические)

| ID | Статус | Коммит | Команда / сценарий | Ожидалось → наблюдено | Артефакт |
|---|---|---|---|---|---|
| ARCH-01 | **PASS** | `0c99bd2` | `npm run test:browser:arch-t01` (T01: tooltip/grouped/card/unknown-cat/search) | заголовок с `<>&"'` буквально, DOM не меняется, поиск и выбор работают → 6/6 | `tools/browser-arch-t01.js` |
| ARCH-02 | **PASS** (уже исправлен R02, доказано по тому же критерию) | `b986498` (доказательство; фикс — `7eead9d`) | `test:browser:arch-t02-t04` (T02 две страницы с locks и без; T03 read/write/read-back faults) | обе допустимые записи сохраняются под locks; без locks — явный отказ до мутации, байты и ввод целы; read-back fault после confirmed write не даёт ложного FAIL → 11/11 | `tools/browser-arch-t02-t04.js` |
| ARCH-03 | **PASS** | `bb729ee` (+доказательство `b986498`) | T04: quarantine save заблокирован, main key доступен | отказ до перезаписи, байты main key прежние; после снятия отказа оригинал подтверждённо в quarantine, данные переживают reload → PASS | `tools/browser-arch-t02-t04.js` |
| ARCH-04 | **PASS** | `fca08b5` | `test:browser:arch-t05-t06` (T05: чистый профиль vs профиль с черновиком, all+район, GeoJSON/CSV) | публичные наборы идентичны, черновик и email отсутствуют, allowlist полей, CSV: кавычки/переносы + formula-neutralization → 10/10 | `tools/browser-arch-t05-t06.js` |
| ARCH-05 | **PASS** | `ef26957` | T06: legacy коллизия 101 (draft+published), seed-only 102, другая подписка, запись + reload | неоднозначный хранится как `ambiguous:101` (валидатор-стабильно, не назначается карточке); однозначные сохраняют связи → PASS | `tools/browser-arch-t05-t06.js` |
| ARCH-06 | **PASS** | `4cc302c` | `test:browser:arch-t07-t08` (T07: cold start с задержанным ledger, поиск/фильтры, неякорный участник группы, unknown id, коллизия id) | hash захвачен до первого redraw и не затирается; URL пишет только route owner; deep link на участника группы без слоя открывает его карточку; published выигрывает коллизию → 10/10 | `tools/browser-arch-t07-t08.js` |
| ARCH-07 | **PASS** | `9e4a25c` | T08: первый и повторный пакеты после reload | пакеты байт-идентичны, contact есть в тексте письма и отсутствует в публичном Feature → PASS | `tools/browser-arch-t07-t08.js` |
| ARCH-08 | **PASS** | `b2757f3` (+CI-harness `38cb589`) | `npm test` (T09: общие fixtures, CLI отклоняет с id/индексом/полем, round trip seed/group, кольца, относительные пути) + `test:browser:arch-t10` (T10 интеграция на извлечённой структуре) | валидные соседи переживают невалидную запись с диагностикой; модули `js/floros-contract.js` + `js/floros-store.js` грузятся статически с корня и из вложенного пути → 17/17 и 6/6 | `test/arch-t09.test.js`, `tools/browser-arch-t10.js`, `js/` |

Коммиты пакета: `93c648b` (импорт) → `0c99bd2` (ARCH-01) → `bb729ee` (ARCH-03) → `b986498` (ARCH-02 evidence) → `fca08b5` (ARCH-04) → `ef26957` (ARCH-05) → `4cc302c` (ARCH-06) → `9e4a25c` (ARCH-07) → `b2757f3` (ARCH-08) → `38cb589` (CI-harness + arch-сьюты в check.yml).

## D. Решения и оставшиеся блокеры

1. Кольца Polygon: выбрано **согласованное отклонение с диагностикой** (в данных дыр нет): runtime держит внешнее кольцо + console-диагностика, CLI — warning, экспорт пишет внешнее кольцо. зафиксировано в T09.
2. ARCH-02 без Web Locks: утверждённый owner-ом вариант — отказ небезопасной записи (двуязычный alert, форма остаётся редактируемой); с Web Locks весь цикл под одним lock. Доказано T02/T03.
3. Модули — минимальные classic scripts с относительными путями, без build step; page грузит `js/floros-contract.js` и `js/floros-store.js` до inline-скрипта, Node-тесты require'ят те же файлы.
4. CI run `49898958721` на `b2757f3` упал в negative-smoke из-за харнесса (не копировал `js/`); исправлено в `38cb589`, run `49900213065` зелёный с совпадающим `head_sha`.
5. Открытых блокеров по восьми ARCH-ID нет. CI run `49901296240` на коммите отчёта `11e49eb` сначала упал на flaky-шаге `browser-r02` (popup timeout; код идентичен зелёному `38cb589`); после rerun failed job — success, `head_sha` = `11e49eb0e305a317e1717b4d3386d7290ac5d294`. Merge/deploy/релиз не выполнялись; `main` не изменена.
