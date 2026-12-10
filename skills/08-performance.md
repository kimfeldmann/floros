# 08. Search, indexes и popup

- **Inspect**. Прочитайте [протокол измерений](../contracts/performance-plan.md). До оптимизации запишите исходный benchmark plan и снимите baseline на доступной версии.
- **Test**. Подготовьте T11 и T04 для той же последовательности и двух размеров dataset.
- **Patch**. Держите ID/group lookup рядом с normalized data, перестраивайте при relevant changes. Разрешайте visible anchor по готовой membership. Стройте popup по необходимости.
- **Verify**. Выполните repeats на одинаковых browser/device, сверьте result IDs, grouped selection, timings/counters и отсутствие полного rebuild от обычного ввода.
- **Checkpoint**. Сохраните dataset/seed/commands, raw results и ограничения сравнения.
