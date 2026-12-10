# 02. Literal rendering

- **Inspect**. Прочитайте [контракт](../contracts/rendering-contract.md) и проследите внешние значения через DOM, search, Leaflet tooltip create/update, card, tags, comments, feed и index.
- **Test**. Добавьте T01 с обычными символами и двумя путями tooltip, проверкой буквального текста и выбора ID.
- **Patch**. Передавайте в Leaflet безопасный DOM node, соберите внешний текст через textContent, используйте валидированный ID как property/dataset. Сохраняйте trusted icons и шаблоны с явным источником.
- **Verify**. Пройдите T01 в браузере и перечитайте remaining sinks после рефакторинга. CSP засвидетельствуйте отдельно.
- **Checkpoint**. Запишите paths, renderer owners и intent handlers, toast/tooltip/browser evidence.
