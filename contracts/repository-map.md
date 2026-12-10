# Карта начала работы с кодом

**OBSERVED**. Текущий каталог содержит ZIP builder и материалы проекта. `git rev-parse --show-toplevel` из него не обнаружил рабочее дерево. По имени Floros, `entries.geojson` и границам Git выполнен локальный поиск в доступном окружении. Для двух обнаруженных рабочих деревьев проверено имя origin. Они относятся к другому проекту. Путь Floros, его HEAD и локальные изменения остаются UNVERIFIED. Remote автоматически не клонировался.

**Историческое свидетельство из ТЗ §1**. Baseline `72caae43dadf019e5f9a4a810fa1680cf30c6881` в `kimfeldmann/floros`. Аудит описывает дерево из четырёх tracked-файлов и `index.html` из 3 130 строк. Это описание используйте как подсказку поиска. Текущие файлы, строки, дефекты и уже имеющиеся исправления требуют локальной сверки.

| Зона | Точка чтения | Что записать с путём, строкой и символом |
|---|---|---|
| Старт | README и HTML entrypoint | HTTP/layout, Leaflet loader, загрузка ledger, первый redraw и восстановление URL |
| Данные | `entries.geojson`, импорт, defaults | Имена и типы полей, первая координата, district bounds, стадии, kind/category, сортировка, форматы ID |
| Рендер | Вызовы Leaflet tooltip/popup, шаблоны, список, карточка, feed, поиск | Пути передачи внешних значений и текущие DOM-приёмники |
| Устройство | `localStorage`, ключи `scc-*` | Shapes и readers/writers, ключи настроек, схема IDs, независимость реакций |
| Маршрут | `location.hash`, History API, map handlers, share | Порядок start/resolve, группировка, слушатели и stale closures |
| Review/экспорт | `mailto`, clipboard/webmail, CSV/GeoJSON downloads | Обе точки входа, границы данных, preview/receipt, фильтры |
| Язык и UX | dict, globe, dialog, drawer, draw | Динамические строки, фокус, mobile interaction, EN/ET review evidence |
| Тесты и выпуск | manifest/lockfile, tests, CI, vendor, README | Доступные команды, ассеты, лицензии/источники, static host, rollback |

После discovery свяжите каждую строку матрицы с `EXISTING`, `GAP`, `UNVERIFIED` или `BLOCKED`. Для `EXISTING` передайте проверку, которой будете защищать существующее поведение. При изменении HEAD пересмотрите только зависимые work packages и сохраняйте уже внесённые изменения.
