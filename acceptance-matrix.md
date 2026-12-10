# Трассировка и приёмка

До discovery все строки UNVERIFIED. Заполните фактическое свидетельство локального кода и отдельно результат выполнения теста. Пути контрактов задают проектное намерение.

| ID | Источник | Свидетельство текущего кода | Контракт | Тест | Работа / фаза | Skill | Статус |
|---|---|---|---|---|---|---|---|
| S1.1 | §1 | Checkout требуется | [architecture](contracts/architecture.md) | T00 | P00,P08 / A/B | [01](skills/01-discovery-geo.md), [07](skills/07-components-locale-a11y.md) | UNVERIFIED |
| S1.2 | §1 | Checkout требуется | [architecture](contracts/architecture.md) | T02,T04,T08,T09,T10 | P04,P05,P07,P08 / A/B | [03](skills/03-persistence.md), [04](skills/04-navigation.md), [06](skills/06-review.md), [07](skills/07-components-locale-a11y.md) | UNVERIFIED |
| S1.3 | §1 | Checkout требуется | [architecture](contracts/architecture.md) | T00,T08 | P00,GB / A/B | [01](skills/01-discovery-geo.md), [10](skills/10-qa-release.md) | UNVERIFIED |
| S2.1 | §2 | Checkout требуется | [architecture](contracts/architecture.md) | T00,T02,T04 | P02,P05,P08 / A/B | [01](skills/01-discovery-geo.md), [04](skills/04-navigation.md), [07](skills/07-components-locale-a11y.md) | UNVERIFIED |
| S2.2 | §2 | Checkout требуется | [architecture](contracts/architecture.md) | T06,T08,T09,T13 | P01,P06,P07,P08,P10 / A/B | [05](skills/05-export.md), [06](skills/06-review.md), [07](skills/07-components-locale-a11y.md), [09](skills/09-operations.md), [10](skills/10-qa-release.md) | UNVERIFIED |
| R01.a | R01 | Checkout требуется | [rendering-contract](contracts/rendering-contract.md) | T01 | P03 / A | [02](skills/02-rendering.md) | UNVERIFIED |
| R01.b | R01 | Checkout требуется | [rendering-contract](contracts/rendering-contract.md) | T01 | P03 / A | [02](skills/02-rendering.md) | UNVERIFIED |
| R01.c | R01 | Checkout требуется | [rendering-contract](contracts/rendering-contract.md) | T01 | P03 / A | [02](skills/02-rendering.md) | UNVERIFIED |
| R01.d | R01 | Checkout требуется | [rendering-contract](contracts/rendering-contract.md) | T01,T12 | P03,P10 / A/B | [02](skills/02-rendering.md), [09](skills/09-operations.md) | UNVERIFIED |
| R01.e | R01 Accept | Checkout требуется | [rendering-contract](contracts/rendering-contract.md) | T01 | P03 / A | [02](skills/02-rendering.md) | UNVERIFIED |
| R02.a | R02 | Checkout требуется | [persistence-contract](contracts/persistence-contract.md) | T02 | P04 / A | [03](skills/03-persistence.md) | UNVERIFIED |
| R02.b | R02 | Checkout требуется | [persistence-contract](contracts/persistence-contract.md) | T02 | P04 / A | [03](skills/03-persistence.md) | UNVERIFIED |
| R02.c | R02 | Checkout требуется | [persistence-contract](contracts/persistence-contract.md) | T02 | P04 / A | [03](skills/03-persistence.md) | UNVERIFIED |
| R02.d | R02 | Checkout требуется | [persistence-contract](contracts/persistence-contract.md) | T02,T09 | P04,P08 / A/B | [03](skills/03-persistence.md), [07](skills/07-components-locale-a11y.md) | UNVERIFIED |
| R02.e | R02 | Checkout требуется | [persistence-contract](contracts/persistence-contract.md) | T03 | P04 / A | [03](skills/03-persistence.md) | UNVERIFIED |
| R02.f | R02 Accept | Checkout требуется | [persistence-contract](contracts/persistence-contract.md) | T02,T03 | P04,GA / A | [03](skills/03-persistence.md), [10](skills/10-qa-release.md) | UNVERIFIED |
| R03.a | R03 | Checkout требуется | [navigation-contract](contracts/navigation-contract.md) | T04 | P05 / A | [04](skills/04-navigation.md) | UNVERIFIED |
| R03.b | R03 | Checkout требуется | [navigation-contract](contracts/navigation-contract.md) | T04 | P05 / A | [04](skills/04-navigation.md) | UNVERIFIED |
| R03.c | R03 | Checkout требуется | [navigation-contract](contracts/navigation-contract.md) | T04 | P05 / A | [04](skills/04-navigation.md) | UNVERIFIED |
| R03.d | R03 Accept | Checkout требуется | [navigation-contract](contracts/navigation-contract.md) | T04 | P05,GA / A | [04](skills/04-navigation.md), [10](skills/10-qa-release.md) | UNVERIFIED |
| R04.a | R04 | Checkout требуется | [geojson-contract](contracts/geojson-contract.md) | T05 | P02 / A | [01](skills/01-discovery-geo.md) | UNVERIFIED |
| R04.b | R04 | Checkout требуется | [geojson-contract](contracts/geojson-contract.md) | T05,T06 | P02,P06 / A | [01](skills/01-discovery-geo.md), [05](skills/05-export.md) | UNVERIFIED |
| R04.c | R04 | Checkout требуется | [geojson-contract](contracts/geojson-contract.md) | T05 | P02 / A | [01](skills/01-discovery-geo.md) | UNVERIFIED |
| R04.d | R04 | Checkout требуется | [geojson-contract](contracts/geojson-contract.md) | T05,T12 | P02,P10 / A/B | [01](skills/01-discovery-geo.md), [09](skills/09-operations.md) | UNVERIFIED |
| R04.e | R04 | Checkout требуется | [geojson-contract](contracts/geojson-contract.md) | T05,T06 | P02,P06 / A | [01](skills/01-discovery-geo.md), [05](skills/05-export.md) | UNVERIFIED |
| R04.f | R04 Accept | Checkout требуется | [geojson-contract](contracts/geojson-contract.md) | T05 | P02,GA / A | [01](skills/01-discovery-geo.md), [10](skills/10-qa-release.md) | UNVERIFIED |
| R05.a | R05 | Checkout требуется | [export-contract](contracts/export-contract.md) | T06 | P06 / A | [05](skills/05-export.md) | UNVERIFIED |
| R05.b | R05 | Checkout требуется | [export-contract](contracts/export-contract.md) | T06,T08 | P06,P07 / A | [05](skills/05-export.md), [06](skills/06-review.md) | UNVERIFIED |
| R05.c | R05 | Checkout требуется | [export-contract](contracts/export-contract.md) | T06 | P06 / A | [05](skills/05-export.md) | UNVERIFIED |
| R05.d | R05 | Checkout требуется | [export-contract](contracts/export-contract.md) | T06,T07 | P06 / A | [05](skills/05-export.md) | UNVERIFIED |
| R05.e | R05 Accept | Checkout требуется | [export-contract](contracts/export-contract.md) | T06,T07 | P06,GA / A | [05](skills/05-export.md), [10](skills/10-qa-release.md) | UNVERIFIED |
| R06.a | R06 | Checkout требуется | [review-contract](contracts/review-contract.md) | T08 | P07 / A | [06](skills/06-review.md) | UNVERIFIED |
| R06.b | R06 | Checkout требуется | [review-contract](contracts/review-contract.md) | T08 | P07 / A | [06](skills/06-review.md) | UNVERIFIED |
| R06.c | R06 | Checkout требуется | [review-contract](contracts/review-contract.md) | T02,T08 | P07 / A | [06](skills/06-review.md) | UNVERIFIED |
| R06.d | R06 | Checkout требуется | [review-contract](contracts/review-contract.md) | T08 | P07 / A | [06](skills/06-review.md) | UNVERIFIED |
| R06.e | R06 Accept | Checkout требуется | [review-contract](contracts/review-contract.md) | T08 | P07,GA / A | [06](skills/06-review.md), [10](skills/10-qa-release.md) | UNVERIFIED |
| R07.a | R07 | Checkout требуется | [locale-a11y-contract](contracts/locale-a11y-contract.md) | T09 | P08 / B | [07](skills/07-components-locale-a11y.md) | UNVERIFIED |
| R07.b | R07 | Checkout требуется | [locale-a11y-contract](contracts/locale-a11y-contract.md) | T09 | P01,P08 / A/B | [07](skills/07-components-locale-a11y.md), [10](skills/10-qa-release.md) | UNVERIFIED |
| R07.c | R07 | Checkout требуется | [locale-a11y-contract](contracts/locale-a11y-contract.md) | T10 | P08 / B | [07](skills/07-components-locale-a11y.md) | UNVERIFIED |
| R07.d | R07 Accept | Checkout требуется | [locale-a11y-contract](contracts/locale-a11y-contract.md) | T09,T10 | P08,GB / B | [07](skills/07-components-locale-a11y.md), [10](skills/10-qa-release.md) | UNVERIFIED |
| R08.a | R08 | Checkout требуется | [performance-plan](contracts/performance-plan.md) | T11 | P09 / B | [08](skills/08-performance.md) | UNVERIFIED |
| R08.b | R08 | Checkout требуется | [performance-plan](contracts/performance-plan.md) | T04,T11 | P09 / B | [08](skills/08-performance.md) | UNVERIFIED |
| R08.c | R08 Accept | Checkout требуется | [performance-plan](contracts/performance-plan.md) | T11 | P09,GB / B | [08](skills/08-performance.md), [10](skills/10-qa-release.md) | UNVERIFIED |
| R09.a | R09 | Checkout требуется | [operations-contract](contracts/operations-contract.md) | T12 | P10 / B | [09](skills/09-operations.md) | UNVERIFIED |
| R09.b | R09 | Checkout требуется | [operations-contract](contracts/operations-contract.md) | T12 | P10 / B | [09](skills/09-operations.md) | UNVERIFIED |
| R09.c | R09 | Checkout требуется | [operations-contract](contracts/operations-contract.md) | T12 | P10 / B | [09](skills/09-operations.md) | UNVERIFIED |
| R09.d | R09 | Checkout требуется | [operations-contract](contracts/operations-contract.md) | T12,T13 | P10,GB / B | [09](skills/09-operations.md), [10](skills/10-qa-release.md) | UNVERIFIED |
| R09.e | R09 Accept | Checkout требуется | [operations-contract](contracts/operations-contract.md) | T12,T13 | P10,GB / B | [09](skills/09-operations.md), [10](skills/10-qa-release.md) | UNVERIFIED |
| S4.1 | §4 | Checkout требуется | [qa-plan](contracts/qa-plan.md) | T00,T13 | P01,GB / A/B | [10](skills/10-qa-release.md) | UNVERIFIED |
| S4.2 | §4 | Checkout требуется | [qa-plan](contracts/qa-plan.md) | T02,T05,T06,T07,T09 | P01,GB / A/B | [10](skills/10-qa-release.md) | UNVERIFIED |
| S4.3 | §4 Journey A | Checkout требуется | [qa-plan](contracts/qa-plan.md) | T02,T08 | GA,GB / A/B | [03](skills/03-persistence.md), [06](skills/06-review.md), [10](skills/10-qa-release.md) | UNVERIFIED |
| S4.4 | §4 Journey B | Checkout требуется | [qa-plan](contracts/qa-plan.md) | T04 | GA,GB / A/B | [04](skills/04-navigation.md), [10](skills/10-qa-release.md) | UNVERIFIED |
| S4.5 | §4 Journey C | Checkout требуется | [qa-plan](contracts/qa-plan.md) | T06 | GA,GB / A/B | [05](skills/05-export.md), [10](skills/10-qa-release.md) | UNVERIFIED |
| S4.6 | §4 | Checkout требуется | [qa-plan](contracts/qa-plan.md) | T01,T09,T10 | GA,GB / A/B | [02](skills/02-rendering.md), [07](skills/07-components-locale-a11y.md), [10](skills/10-qa-release.md) | UNVERIFIED |
| S4.7 | §4 | Checkout требуется | [qa-plan](contracts/qa-plan.md) | T11,T12,T13 | GB / B | [08](skills/08-performance.md), [09](skills/09-operations.md), [10](skills/10-qa-release.md) | UNVERIFIED |
| S5.1 | §5 Phase A | Checkout требуется | [qa-plan](contracts/qa-plan.md) | T00,T01,T02,T03,T04,T05,T06,T07,T08 | GA / A | [10](skills/10-qa-release.md) | UNVERIFIED |
| S5.2 | §5 Phase B | Checkout требуется | [qa-plan](contracts/qa-plan.md) | T00,T09,T10,T11,T12,T13 | GB / B | [07](skills/07-components-locale-a11y.md), [08](skills/08-performance.md), [09](skills/09-operations.md), [10](skills/10-qa-release.md) | UNVERIFIED |
| S5.3 | §5 Done | Checkout требуется | [qa-plan](contracts/qa-plan.md) | T00,T04,T09,T12,T13 | GB / B | [10](skills/10-qa-release.md) | UNVERIFIED |
