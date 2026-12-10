# Реестр требований

Нормативный источник — [ТЗ](Floros-Implementation-Specification-EN.md). Scope и критерии ниже; соответствие коду и тестовое доказательство — в [матрице](acceptance-matrix.md).

| ID | Источник | Обязательство или критерий |
|---|---|---|
| S1.1 | §1 | Static zero-build: HTML/CSS/JS ES modules, vendored Leaflet 1.9.4 и relative entries.geojson на вложенном пути |
| S1.2 | §1 | Сохранить опубликованные numeric ID, #e/<id>, старые drafts/reactions, EN/ET, mobile drawing и ручную модерацию |
| S1.3 | §1 | Удержать границы static приложения, без backend, framework, автоматической отправки и соседней интеграции |
| S2.1 | §2 | Shell, подсистема данных, storage/index, карта, navigation и views имеют описанные обязанности; render без side effects |
| S2.2 | §2 | Review и exports используют общий encoder; i18n/vendor/ledger, tests/readme/CI выделены по ответственности |
| R01.a | R01 | DOM element и textContent для обычного Leaflet tooltip |
| R01.b | R01 | DOM element и textContent для обновляемого grouped tooltip |
| R01.c | R01 | Внешние text fields в карточке, тегах, комментариях, feed, index и search отображаются буквально |
| R01.d | R01 | Валидируемый ID, DOM property/dataset, инвентарь динамического HTML, доверенные шаблоны и hosting CSP при доступности |
| R01.e | R01 Accept | Обычные символы < >, кавычки и & отображаются буквально; поиск и выбор по записи сохраняются |
| R02.a | R02 | Явный plain draft shape, durable write до commit memory/receipt/clear формы |
| R02.b | R02 | Сбой serialization/quota/blocked storage оставляет форму и retry; ошибки реакций указаны точно |
| R02.c | R02 | Проверять JSON и shapes по записи, восстанавливать legacy и valid siblings |
| R02.d | R02 | Совместимость всех scc keys и language/onboarding preferences |
| R02.e | R02 | Слияние независимых добавлений или conflict с формой, защита identity и привязок reactions |
| R02.f | R02 Accept | Два drafts и третий после reload с исходными полями; legacy fixture, write fail и две вкладки |
| R03.a | R03 | Capture fragment до redraw, resolve после readiness; URL меняет deliberate selection |
| R03.b | R03 | Grouped sibling использует content ID и shared anchor, stale handler не выбирает чужую запись |
| R03.c | R03 | Unknown/unavailable показывается понятно, карта/список остаются рабочими, public share только published |
| R03.d | R03 Accept | Cold first/middle/last/non-anchor/unknown, card ID/title, redraw/search/mount без смены selection, link в clean context |
| R04.a | R04 | Executable schema: FeatureCollection, unique safe integer ID, typed fields, stages/kind/dates/tags и finite ranges |
| R04.b | R04 | Legacy initiative default и current category fallback видны во всех представлениях |
| R04.c | R04 | Point/LineString/Polygon, vertex counts, closure, holes policy, unsupported geometry и lon/lat |
| R04.d | R04 | Curator ID/index + field diagnostics; missing/invalid/render различаются, валидные соседи доступны |
| R04.e | R04 | Anchor district, outside и явная подпись; rectangle eligibility и district polygons имеют разные назначения |
| R04.f | R04 Accept | Mixed fixtures из ТЗ включая duplicate, missing, stage, swapped/range, short line, hole, unknown category, legacy и cross-district reverse plus known Tallinn |
| R05.a | R05 | Published selection до фильтра/serialization, provenance seed отдельно от pending, exclude contact/reactions/device |
| R05.b | R05 | Public allowlist с geo/provenance/kind/category/stage/dates/title/description/details/tags |
| R05.c | R05 | Отдельная политика и действие для backup, только если добавление одобрено |
| R05.d | R05 | Lossless round trip с legacy defaults; CSV field map/omissions/quotes/newlines/spreadsheet text |
| R05.e | R05 Accept | Шесть геометрий, пять seed flags, группа ID 102, реальные fixture tags; clean vs draft contact, all/single district, literal spreadsheet |
| R06.a | R06 | Общий builder для send now/later по saved draft; geometry/category/tags/contact + kind detail |
| R06.b | R06 | Contact только в review body, Feature allowlist, clipboard/webmail и ручная отправка |
| R06.c | R06 | Receipt отражает durable local save, review независимо от четырёх стадий, общие labels |
| R06.d | R06 | Samples помечены, только latest recorded movement при одном moved date |
| R06.e | R06 Accept | Tagged proposal/initiative now/resume после reload; pending active → publish → два movements во всех relevant views |
| R07.a | R07 | Stable EN/ET keys и params, globe, saved language, document.lang |
| R07.b | R07 | Dynamic/errors/modals/status/tooltip/placeholders/a11y переведены; authored content literal; CI parity, native review отдельно |
| R07.c | R07 | Dialogs accessible names и фокус, dismissal/restore, text index, доступный keyboard path выбора геометрии |
| R07.d | R07 Accept | EN rename stable key, switch ET, authored title совпадает с UI, keyboard review и contribution, mobile drawer/draw/save/undo/cancel/receipt |
| R08.a | R08 | ID/group index once per relevant dataset change и корректная invalidation |
| R08.b | R08 | Reuse для search/route/popup, правильный visible anchor, lazy DOM/handlers, без search infrastructure |
| R08.c | R08 Accept | 6 и ~1000 grouped, same browser/device/input, repeats и counts, эквивалентность поиска/выбора, без rebuild per key/popup per item |
| R09.a | R09 | Entry disclosure device/email/public, contact minimization и scoped clear |
| R09.b | R09 | Внешние tiles, локальность реакций, подтверждённые claims |
| R09.c | R09 | Leaflet version/source/checksum/upgrade, CSS image assets, notices/provenance Leaflet/icons/fonts/boundaries/data |
| R09.d | R09 | Maintainer licences, hosting headers, rollback role и unknowns |
| R09.e | R09 Accept | Куратор независимо служит HTTP, validate/publish/verify/rollback/correct/withdraw; tile/data errors отдельно и intended hosting |
| S4.1 | §4 | Local validation/browser commands совпадают с CI на code/data/translations; рабочий browser, skipped виден |
| S4.2 | §4 | Contract suite: clean/mixed/legacy/coordinate/provenance/spreadsheet/parity |
| S4.3 | §4 Journey A | Два save, reload, review equivalence, третий save и retention при ошибке |
| S4.4 | §4 Journey B | Cold grouped routes, query/redraw, private share отсутствует |
| S4.5 | §4 Journey C | Public export в clean/private context, district/tags/provenance |
| S4.6 | §4 | Tooltip paths, языки, authored text, focus и mobile smoke |
| S4.7 | §4 | Release evidence commit, commands, browser/version, fixtures, результаты/ограничения, benchmark и curator smoke |
| S5.1 | §5 Phase A | Baseline regressions, CI early, минимальная extraction R01–R06, real browser + legacy gate |
| S5.2 | §5 Phase B | Компоненты, EN/ET/a11y, search/operations/benchmark, rerun A на final host layout |
| S5.3 | §5 Done | Curator release/reversal, change view/label with automated feedback, resident save/reopen/share, R01–R09 evidence и owner decisions |
