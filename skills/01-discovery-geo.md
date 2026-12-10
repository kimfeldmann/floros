# 01. Карта кода, validator и GeoJSON

- **Inspect**. Для P00 примените [карту](../contracts/repository-map.md) и [проверки среды](../contracts/environment.md). Зафиксируйте root/HEAD/status и file:line для импортера, named fields, стадии, kind/category, projection, boundaries и URL. Проверьте исторические fixtures при доступном baseline.
- **Test**. Для P02 соберите T05 и relevant T06 по [геоконтракту](../contracts/geojson-contract.md). Снимите точные legacy defaults и все текущие shapes до изменения parse path.
- **Patch**. Добавьте одну чистую validation/normalization boundary. Переиспользуйте её в CLI и runtime с явными error outcomes. Разместите обратимую coordinate conversion и public Feature codec в data layer. Сохраните ledger URL.
- **Verify**. Сравните round trip и known Tallinn case, invalid fixture reasons, partial ledger, unknown category, reverse district line и render/data failure.
- **Checkpoint**. Приложите карту полей и diagnostics, решение о holes, наблюдаемую baseline data provenance и выбранную district semantics.
