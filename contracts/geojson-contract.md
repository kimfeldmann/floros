# Ledger и геометрия

| Вход | Правило |
|---|---|
| Корень | FeatureCollection с массивом Feature. Диагностика указывает ID и/или index и field path, ожидаемое правило и причину |
| ID | Единственное каноническое поле определить по ledger. Число Number.isSafeInteger, уникальность на уровне коллекции. Для коллизии пометить обе конфликтующие записи, валидные соседи доступны |
| Properties | До изменения кода перечислить обязательные и опциональные typed поля, stages, kind, category, dates и curated tags по реальным fixture. Legacy initiative without status и category fallback взять из текущего поведения, закрепить fixture |
| Position | Finite longitude в [-180,180], latitude в [-90,90]. GeoJSON [lon,lat], Leaflet [lat,lon]. Одна обратимая граница проекции. Сохраняйте поддерживаемую точность и семантику реальных данных |
| Point / LineString | Один position / минимум два положения с корректной вложенностью |
| Polygon | Каждый поддерживаемый ring замкнут и содержит минимум четыре положения. Базовый выбор для holes: сохранить при подтверждённой сквозной поддержке, иначе явно отклонить с `geometry.coordinates[1]`, предварительно сверив реальный ledger |
| Прочее | Отклонить unsupported geometry и явно описать допустимую размерность positions на основе ledger |

Missing/unreadable file либо invalid root → отдельный public load state. Parseable ledger с invalid rows → доступные валидные соседи и сообщение о неполноте. Render failure → отдельный diagnostic и доступность текстового пути. Строгий CLI отклоняет весь кандидат на выпуск при любой ошибке контракта.

Anchor district вычисляется на первой позиции (Point, первая вершина линии или внешнего кольца). UI, CSV и GeoJSON явно указывают semantics при наличии соответствующего поля; outside обрабатывается явно. Submission rectangle служит eligibility, simplified polygons — вычислению anchor district. Выявление swapped axes ограничено географическим диапазоном или заявленными локальными bounds, если применимы. Известный Tallinn fixture с ожидаемой позицией проверяет порядок осей. Для пересекающей районы линии проверьте оба порядка вершин и предсказуемое изменение anchor district.
