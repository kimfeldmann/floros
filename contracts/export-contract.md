# Публичный экспорт и provenance

`Published snapshot → anchor district filter → shared public encoder → GeoJSON or CSV`. Global scope включает outside. GeoJSON и review paste используют общую явную кодировку public fields. Уже опубликованные curated records с `seed` — public; device drafts с pending — private. GeoJSON round trip сравнивает ID и все public field values, структуру и порядок координат, тип геометрии, отсутствующие/default поля по документированному правилу нормализации, независимо от порядка ключей объекта.

| Поле | GeoJSON | CSV | Review |
|---|---|---|---|
| ID, seed, group, kind, category, stage/status, dates | Сохранять семантику | Отдельные колонки | Public feature использует тот же codec и текущий контракт ID |
| Геометрия, anchor district | Исходная геометрия, явная district semantics для производного поля | geometry type + сериализованные coordinates либо документированное ограничение, отдельная anchor district | GeoJSON feature |
| Title/description, tags, kind-specific details | Полный public allowlist | Колонки, вложенные значения в документированном представлении | Public feature + читаемый review body |
| Contact | Исключён | Исключён | Только reviewer body |
| Votes/comments/follows/browser state | Исключены | Исключены | Исключены |

Поля allowlist подтвердите с актуальным ledger. В CSV экранируйте delimiter, quotes, CR/LF. Текст с формульным префиксом после leading whitespace/control обработайте как spreadsheet text на уровне CSV, затем примените quoting. Изменение представления CSV не вмешивается в canonical GeoJSON. Для ручной проверки используйте безвредное `=1+1` и варианты с пробелами/табом, зафиксируйте literal display в согласованном клиенте. Проверьте ровно шесть исторических геометрий, пять seed flags и group ID 102 при наличии baseline и отдельно tagged fixture. Для all/single district сравните clean и draft-bearing contexts с synthetic contact. Возможный private backup требует отдельного явно согласованного действия, имени, provenance и contact policy.
