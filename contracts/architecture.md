# Владение и извлечение границ

Имена модулей ниже рекомендованы §2. Публичный entrypoint, относительные URL, zero-build и Leaflet 1.9.4 обязательны. Сохраняйте UI, пиктограммы стадий, mobile drawing и существующие опубликованные URL.

| Owner | Вход → выход | Ошибки и события |
|---|---|---|
| main | Захват fragment → загрузка ledger и storage → mount views/map → resolve once → подписки | Сообщает состояние загрузки public и local раздельно, повторный mount контролирует lifecycle обработчиков |
| entries | GeoJSON или plain draft → нормализованные модели, diagnostics и ID/group indexes | Dataset revision при изменении ID, группы, source fields для поиска; возвращает частичный ledger для однозначных записей |
| drafts | Plain данные формы и текущий durable envelope → commit outcome | Возвращает saved/error/conflict, публикует обновлённый snapshot после записи |
| navigation | Исходный fragment или intent с identity → selection | Один владелец URL. Ошибка недоступной записи читаема, карта остаётся рабочей |
| map | Snapshot видимости, selected identity → anchors и Leaflet handles | Хранит Leaflet объекты локально. Переиздаёт anchor map при смене видимости. Событие несёт effective ID и проверяемую версию видимости |
| views | Plain presentation model → DOM и intent | Card/index/feed/forms: render без записи в storage и URL. Инициация пользовательской операции отдельна от render |
| review | Один сохранённый draft → reviewer body, feature, варианты передачи | Общий public encoder, report о доступности clipboard/webmail; сохранение, открытие клиента и отправка имеют разный смысл |
| exports | Published snapshot + фильтр/формат → serialized bytes | Общий codec, строгая разрешённая область поля, диагностируемая ошибка |
| i18n | locale, key, params → UI label | Проверяемая parity. Authored content передаётся непосредственно в view |

Main связывает компоненты. `entries` ничего не знает о DOM и Leaflet. Review и exports используют encoder из data boundary. View сообщает intent наверх через callback, навигация возвращает новое состояние main. Индексация зависит от dataset, map visibility от фильтров и dataset, выбранная запись от navigation. Изменение языка обновляет подписи и view, сохраняя canonical identity. При извлечении boundary временный адаптер поддерживает действующие вызовы; после прохода соответствующего регресса удалите дублирующий путь.
