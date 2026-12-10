# 03. Черновики и реакции

- **Inspect**. Найдите чтение/запись scc keys и preferences, устойчивость ID, volatile state и места появления receipt. Примените [контракт хранения](../contracts/persistence-contract.md).
- **Test**. Соберите legacy storage fixtures, T02 и T03, включая concurrent tabs, collision, malformed siblings, blocked/quota/serialization.
- **Patch**. Вынесите plain whitelist и outcome. Совместимо нормализуйте legacy. Сериализуйте cross-tab durable writes проверенным механизмом. Commit memory и clear только после успешной записи. Сохраните retry и correct identity.
- **Verify**. Создайте два drafts, reload, третий и reload, сравните поля. При ошибках проверьте форму и reactions. Проверьте две вкладки и scoped storage effects.
- **Checkpoint**. Запишите key/shape map, migration/recovery decision, concurrency evidence, browser errors и ссылки на fixtures.
