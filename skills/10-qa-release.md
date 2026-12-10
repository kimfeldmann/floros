# 10. QA, CI и передача

- **Inspect**. Сверьте текущие test entrypoints, browser readiness, fixtures и изменение HEAD с [QA планом](../contracts/qa-plan.md) и [матрицей](../acceptance-matrix.md).
- **Test**. Снимите baseline smoke и целевые failing regressions. Для GA запустите реальные Phase A journeys, для GB повторите A на финальном layout плюс Phase B проверки.
- **Patch**. В P01 подключите validation/browser commands в README и CI, установку supported browser в CI. На воротах при fail восстановите runner или переоткройте затронутый work package.
- **Verify**. Запишите tested commit, commands, actual browser/version, fixture counts, logs/results, performance и curator evidence. Skip остаётся видимым blocker. Проверьте intended static hosting в рамках доступных полномочий.
- **Checkpoint**. Свяжите каждое R и §4–5 с evidence. Укажите GA/GB, open decisions и актуальный handoff по [шаблону](../resume-template.md).
