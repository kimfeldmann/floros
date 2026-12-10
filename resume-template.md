# Чекпоинт исполнителя

- SPEC path и SHA-256:
- REPO_ROOT, branch, HEAD, предыдущий HEAD, baseline object available:
- Dirty status до начала, пользовательские изменения и собственная дельта:
- Runtime, browser/version, local layout и предполагаемый static host:
- Package ID, phase, шаг, requirements IDs:
- Файлы и символы с подтверждённым evidence:
- Команды и результаты с PASS/FAIL/BLOCKED/UNVERIFIED; ссылки на логи, browser trace и fixtures:
- Важные решения, изменения data contract, owner/host blockers:
- Действия восстановления текущего пакета:
- Активный следующий пакет, оставшиеся gates и условия возобновления:

Обновляйте после каждого work package и каждого вызова browser gate. Перед продолжением проверьте применимость доказательств к текущему дереву и SHA-256 исходного ТЗ.
