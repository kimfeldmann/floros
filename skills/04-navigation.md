# 04. Навигация и permalinks

- **Inspect**. Проследите capture hash, redraw, group anchors, selected content, URL writes/share и stale map callbacks по [контракту](../contracts/navigation-contract.md).
- **Test**. Подготовьте T04 как browser journeys с oracle URL + actual ID/title + anchor, используя опубликованные ID актуального ledger.
- **Patch**. Захватите fragment до render, разрешите один раз после readiness, оставьте ровно одного owner URL. Дайте grouped sibling его собственный content ID, применяйте generation check на callbacks. Public link только для published.
- **Verify**. Cold opens, unknown, copied link в clean context, search/filter/redraw, back/forward и stale event. Повторите T00 на вложенном пути.
- **Checkpoint**. Сохраните state transitions, список проверенных маршрутов и browser trace.
