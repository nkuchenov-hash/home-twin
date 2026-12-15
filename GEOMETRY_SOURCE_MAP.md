# Карта действующих источников геометрии Home Twin (A01–A03 / C03)

Это техническое доказательство инвентаризации, не второй мастер-план и не второй источник геометрии. Состояние кода: `c6036a8dfdb71104322635e51b89b66f7dfca975`. Обновлять при изменении архитектуры; управление задачами остаётся в [HOME_TWIN_MASTER_PLAN.md](HOME_TWIN_MASTER_PLAN.md).

## 1. Фактический поток данных

```text
index.html → office-update-loader.js → apartment-db.json + working-model.js
  → openDatabase(D, db) → последовательные изменения db.records
  → D.engineering / D.working / D.models / D.canonical / D.photo_layer
  → SVG, развёртки, WebGL, измерения, ведомости, режимы видимости

Пилот: обмеры кабинета → resolved_geometry.solids (8 тел)
  → verticalPrismTriangles → architecture → working.surfaces → 3D
  → verticalPrismSection → architecturalPlan → границы плана
```

- `apartment-db.json`: единственный редактируемый источник квартиры, смешанные исходные и производные поля пока необходимо разделить. Не редактировать резервный encrypted snapshot как живую геометрию.
- `index.html`: защищённая оболочка и встроенный исторический код; загружает `office-update-loader.js`. Исторические защищённые mesh/материалы используются для ассетов. Наличие архива в оболочке не даёт ему приоритет над текущими обмерами.
- `office-update-loader.js`: load() параллельно запрашивает JSON и JS с cache:no-store, проверяет schema/version/unit; встраивает текущий движок и данные. Патчит HTML/JS для `engineeringLayer`, render, 3D групп, мебели/материалов и UI. Есть отдельный явный entryProject A/B/C для временных проектных вариантов. Это не фактическое состояние. Риск: строковые подстановки рендера и локальные процедурные части (meshFixture) требуют отдельного разбора по H13/I01, особенно их физические координаты. Cache:no-store не является общей атомарной версией JSON/JS.
- `working-model.js`: живой вычислительный путь `openDatabase`; `makeDatabase` и `compile` — дополнительные исторические/совместимые пути, их reachability и выводы ещё проверяются. `calculateDatabase` — расчёт ведомостей; `rightWallSurfaces` — отдельная 3D-экструзия правой стены, требует интеграции.
- `preview-v10.html`, `preview-v10-renderer.js`: отдельный исторический маршрут/рендерер, назначение и фактическую доступность сверить; пока не доказано, что исключён из активной фактической модели.
- `office-sheet.js`, `office-workspace.js`: компоненты чертежей/рабочего пространства, прямых запросов основной базы в первичном поиске не найдено; карту вызовов и физические координаты проверить.
- `walk-camera.js`: навигация и коллизии; отдельно проверить входы физической геометрии. `lighting-preview.mjs`: проектный/визуальный рендер, читает D.working.surfaces, не канонический источник размеров.
- `materials/`, `model-v3-*.enc`, `office-update-v1.enc.json`, `office-v2.enc.json`: материалы, защищённые архивные ассеты/исторические данные, не независимая редактируемая база. Не публиковать защищённые оригиналы/ключи.
- `inspection-references/`: эталонные материалы и документация фотопроверки; отсутствие полного утверждённого фото-манифеста остаётся ограничением.
- `.nojekyll`: статическая публикация; точную конфигурацию Pages и проверенный SHA установить отдельно в N01/N05.

## 2. Очередь live-преобразований

Ниже — фактический порядок прямых вызовов openDatabase. Назначение описано по просмотренному коду. Список коллекций — **лексически найденные обращения**, не доказанная карта всех записей и чтений; алиасы, вложенные функции и побочные изменения требуют ручной классификации A02. Номера строк могут меняться, используйте имена функций.

| № | Функция | Роль | Прямые коллекции records | Найденные вызовы других функций |
|---:|---|---|---|---|
| 1 | `restoreBathroomFloor` | Восстанавливает границу пола из прежних поверхностей; генерация пола и размерных записей. | `rooms`, `floors`, `segments`, `architecture`, `measurements` | `triangulateFace` |
| 2 | `restoreBathroomPartition` | Восстанавливает перегородку; план и поверхности изменяются совместно, но отдельными массивами. | `segments`, `walls`, `architecture`, `uncertain_walls` | `triangulateFace`, `missingWallSides` |
| 3 | `applyBathroomShaftSurvey` | Ограничения обмера шахты; синхронизация ванной. | `bathroom_shaft_survey`, `rooms`, `floors`, `walls`, `architecture`, `segments`, `measurements` | `syncBathroomMeasuredAssembly` |
| 4 | `alignBathroomFixtures` | Привязки сантехники к комнате. | `rooms`, `segments`, `photo_objects`, `architecture` | `rectangleOutline` |
| 5 | `completeOfficeDetails` | Обмеры кабинета → локальные координаты, окна, стены, отделка; вызывает пилот объёмов. | `rooms`, `architecture`, `elevations`, `windows`, `plan_features`, `objects`, `photo_objects` | `triangulateFace`, `windowFaces`, `applyRoomPhotoSurvey`, `officeFurnitureProjections`, `completeOfficeCeiling`, `completeOfficeExterior`, `completeOfficePhotoFinish`, `completeOfficeRadiatorConnections` |
| 6 | `removeUnsupportedWardrobeLining` | Удаление неподтверждённой облицовки; сохраняет историю. | `rooms`, `uncertain_walls`, `architecture`, `geometry_corrections`, `elevations` | — |
| 7 | `ensureCanonicalRoomFloors` | Заполнение пола из комнат/архивных границ. | `rooms`, `segments`, `floors`, `architecture` | `triangulateFace` |
| 8 | `reconcileEntryCupboard` | Ограничения ширины входа, глубины и плоскости шкафа. | `rooms`, `floors`, `living_wardrobe_geometry_audit`, `architecture`, `photo_objects`, `walls`, `uncertain_walls`, `segments`, `elevations` | `entryConstraints`, `triangulateFace` |
| 9 | `anchorWardrobeToLivingCorner` | Привязка длины и прохода гардеробной к физическому углу; затрагивает общий узел. | `rooms`, `architecture`, `uncertain_walls`, `segments`, `measurements`, `living_wardrobe_geometry_audit`, `floors`, `photo_objects`, `elevations`, `lighting` | `triangulateFace` |
| 10 | `reconcileEntryFloor` | Триангуляция актуального пола коридора. | `rooms`, `floors`, `architecture` | `triangulateFace` |
| 11 | `completeCupboardJunction` | Примыкание боковины шкафа и фасадной плоскости. | `rooms`, `living_wardrobe_geometry_audit`, `architecture`, `walls`, `photo_objects`, `segments`, `floors` | `triangulateFace` |
| 12 | `syncEntryMeasurements` | Обмер входной зоны → производные размеры и отделка. | `rooms`, `floor_finishes` | `entryConstraints` |
| 13 | `syncEntryProjections` | Проекции входной зоны, грани и развёртки. | `rooms`, `architecture`, `segments`, `faces`, `elevations` | — |
| 14 | `completeBathroomDetails` | Объёмы/отделка ванной, оборудование, проёмы. | `rooms`, `floors`, `architecture`, `photo_objects`, `elevations`, `measurements`, `bathroom_shaft_survey`, `objects`, `wall_finishes`, `bathroom_tile_profile`, `floor_finishes`, `windows`, `plan_features` | `triangulateFace` |
| 15 | `reconstructBathroomTub` | Процедурная геометрия ванны из записи объекта; уточнить косвенные вызовы. | Косвенные ссылки; уточнить | — |
| 16 | `reconstructBathroomDoor` | Профиль и полотно ванной. | `objects`, `rooms`, `architecture` | — |
| 17 | `reconstructLivingDoor` | Полотно/профиль гостиной. | `rooms`, `plan_features`, `architecture` | — |
| 18 | `reconstructBedroomDoor` | Профиль и полотно спальни. | `rooms`, `architecture`, `plan_features` | `sharedInteriorDoorProfile` |
| 19 | `instantiateSharedInteriorDoors` | Индивидуальные дверные детали по общему шаблону и проёмам. | `rooms`, `architecture`, `plan_features`, `objects`, `interior_door_standard`, `floors`, `local_door_rebate_audit`, `interior_door_template` | `sharedInteriorDoorProfile` |
| 20 | `alignLivingEntranceFront` | Общая плоскость входа; перемещает связанные записи. | `living_wardrobe_geometry_audit`, `architecture`, `rooms`, `walls`, `segments`, `objects`, `plan_features`, `floors`, `living_entrance_front_audit` | `triangulateFace` |
| 21 | `reconcileBedroomEastPartition` | Ортогонализация границ спальни по рабочей привязке. | `rooms`, `floors`, `segments`, `exterior_wall_template`, `windows`, `walls`, `uncertain_walls`, `architecture`, `measurements`, `faces`, `bedroom_east_partition_audit` | — |
| 22 | `reconcileLivingNorthPartition` | Согласование северной плоскости фасада с кабинетом. | `rooms`, `floors`, `exterior_wall_template`, `architecture`, `walls`, `uncertain_walls`, `segments`, `measurements`, `living_north_partition_audit`, `living_wardrobe_geometry_audit`, `lighting` | — |
| 23 | `completeSharedWoodFloor` | Генерация общего покрытия. | `floor_finishes`, `architecture`, `rooms`, `floors` | `triangulateFace`, `entryConstraints`, `entryTileModule` |
| 24 | `completeDoorwayFloorTransitions` | Переходы покрытия и пороги. | `rooms`, `floors`, `architecture`, `doorway_floor_policy`, `floor_finishes`, `doorway_floor_transitions` | — |
| 25 | `completeEntryBaseboards` | Плинтусы входной зоны. | `floor_finishes`, `architecture`, `rooms`, `floors`, `photo_objects`, `objects` | `entryConstraints` |
| 26 | `syncSharedExteriorWalls` | Общий профиль наружных стен и окон, архивные грани/новые внешние поверхности. | `exterior_wall_template`, `rooms`, `architecture`, `walls`, `windows`, `photo_objects` | `rectangleOutline` |
| 27 | `reconcileKitchenEastWall` | Сопряжение восточной стены кухни по граням и полу. | `rooms`, `floors`, `architecture`, `walls`, `uncertain_walls`, `kitchen_east_wall_audit` | — |
| 28 | `reconcileMeasuredWallCuts` | Вывод сечений по существующим противоположным 3D-граням; пока отдельные записи. | `walls`, `architecture`, `rooms` | — |
| 29 | `reconcileNorthFacadeJunction` | Общий узел наружных стен кабинета и гостиной. | `walls`, `architecture`, `north_facade_junction_audit` | — |
| 30 | `reconcileJunctionCuts` | Коррекция сечений узлов по граням и дверям. | `plan_features`, `walls`, `architecture` | — |
| 31 | `reconcileLivingRightWallSection` | Синхронизация сечения правой стены гостиной с существующей геометрией. | `uncertain_walls`, `architecture`, `elevations`, `living_right_wall_section_audit` | — |
| 32 | `enforceSurveyedClearSpace` | Ограничение свободного объёма кабинета для архивных стен/поверхностей. | `rooms`, `walls`, `uncertain_walls`, `architecture`, `surveyed_clear_space_audit` | `triangulateFace` |
| 33 | `syncDoorConstructionSections` | Из 3D рам/наличников вычисляет 2D сечения. | `plan_features`, `architecture`, `door_return_fit_audit`, `rooms`, `photo_objects` | `fitExistingDoorReturns`, `fitEntranceDoorSection` |
| 34 | `fitDoorCasingsAndLeafSections` | Подгоняет детали по существующим конструктивным сечениям. | `plan_features`, `architecture`, `door_casing_fit_audit` | `architecturalPlan` |
| 35 | `completeCommonBaseboards` | Плинтусы общих комнат по полу и проёмам. | `baseboard_standard`, `rooms`, `floors`, `architecture`, `interior_door_standard`, `photo_objects`, `objects`, `living_wardrobe_geometry_audit` | — |
| 36 | `reconcileFinalRoomAreas` | Расчёт площадей по итоговым контурам и отдельная интеграция мешей. | `rooms`, `floors`, `architecture`, `final_room_area_audit`, `living_wardrobe_geometry_audit` | — |
| 37 | `syncFinalElevationSchedules` | Производные ведомости развёрток. | `elevations`, `rooms` | — |
| 38 | `syncLivingCeilingCornice` | Производная фактическая отделка потолка. | `lighting` | — |
| 39 | `inventoryApartment` | Инвентаризация и аудит ванной. | `rooms`, `floors`, `objects`, `photo_objects`, `inventory`, `bathroom_geometry_audit` | `bathroomGeometryAudit` |
| 40 | `auditLivingMeasuredDepth` | Отдельная задача другого пакета; диагностирует независимый обмер. | `rooms`, `floors`, `measurements`, `living_measured_depth_audit` | — |

После этой очереди строятся `derived_dimensions`, карты room_geometry/room_measurements/roomWork, D.models, D.engineering, D.photo_layer и D.working. D.working.surfaces формируется из активных треугольников architecture плюс rightWallSurfaces, затем uniqueRenderTriangles. ArchitecturalPlan использует отдельно legacy-стеновые сечения, окна и дверные проёмы; пилотные тела нарезаются напрямую. Wall-floor intersection audit выполняется после расчёта плана. Функции `fitDoorCasingsAndLeafSections` и `architecturalPlan` образуют направленную зависимость от предварительного сечения к финальному сечению; проверить, какие поля могут создавать скрытый порядок-зависимый результат.

## 3. Классификация источников (контракт перехода, частично)

| Класс | Сейчас | Правило |
|---|---|---|
| Факты | survey, owner_measured/owner_confirmed в rooms.measurement, photo_surveys, observed_mm | Не перезаписывать вычисленным значением. Неизвестное null. Источник, дата, привязка. |
| Ограничения | geometry_corrections, exterior_wall_template, interior_door_standard, doorway_floor_policy, baseboard_standard, измеренные цепочки | Проверить, какие записи факт/допущение; не делать шаблон подтверждённым обмером. |
| Гипотезы | uncertain_walls, field_verified:false, рабочие оценки и архивные привязки | Явный статус и зависимость от подтверждённых источников; не скрывать конфликт. |
| Производные физические | walls/uncertain_walls.rings, architecture.triangles, floors.rings, segments, windows.rings, room.geometry/working, части объектов | Для legacy пока смешанный статус; мигрировать каждую сущность в один физический контракт. Пилот `resolved_geometry.solids` — runtime output, не новый редактируемый JSON. |
| Производные графические | plan_features, wall_boundary, размеры/выноски, elevations, derived_dimensions, цвет/слои/видимость | Должны ссылаться на физическую сущность; не корректируют её координаты. |
| Архив | source_records, meta, защищённые CAD/mesh/photo ассеты, старые id | Сохранить; проверять, что не рисуются как второй активный конструктив. |
| Проектные | lighting.designs, planned_not_delivered, design_option, entryProject | Изолированы от фактического состояния; никаких изменений актуальных размеров при переключении. |

Количество записей в исходных коллекциях на указанном HEAD:

| Коллекция | Количество |
|---|---:|
| `interior_door_standard` | объект |
| `rooms` | 9 |
| `walls` | 26 |
| `uncertain_walls` | 7 |
| `elevations` | 325 |
| `windows` | 8 |
| `floors` | 9 |
| `objects` | 80 |
| `photo_objects` | 74 |
| `measurements` | 100 |
| `segments` | 178 |
| `context` | 284 |
| `faces` | 329 |
| `architecture` | 752 |
| `engineering_observations` | 2 |
| `plan_features` | 14 |
| `lighting` | объект |
| `geometry_corrections` | 28 |
| `inventory` | объект |
| `bathroom_geometry_audit` | объект |
| `living_wardrobe_geometry_audit` | объект |
| `wall_finishes` | 8 |
| `bathroom_photo_review` | объект |
| `floor_finishes` | 3 |
| `bathroom_shaft_survey` | объект |
| `kitchen_geometry_audit` | объект |
| `bathroom_tile_profile` | объект |
| `doorway_floor_policy` | объект |
| `exterior_wall_template` | объект |
| `baseboard_standard` | объект |

## 4. Обнаруженные точки рассогласования

- Раздельные определения стеновых колец и активных 3D-граней сохраняются. Нельзя считать 3D-меш замкнутым телом только по наличию треугольников. На предыдущем прогоне 46 стеновых секций, только 11 имеют совпадающий ID активного 3D-сечения; геометрические кандидаты для остальных формирует независимый отчёт.
- Многократные изменения одних и тех же collections (особенно walls/architecture/floors/measurements) делают результат зависимым от порядка. Требуется детальный граф чтения/записи и перенос ограничений в единый solver.
- Участок wall-section-12: архивные кольца и их разбиение дают длинные границы без совпадающей активной 3D-грани в зоне примыкания кабинета/коридора. Проверять физический узел и источник колец, не удалять произвольную часть лишь для улучшения метрики.
- Участок wall-section-0: мелкие расхождения и длинные участки на несовпадающих координатах; нужны исходные грани, реальные границы и проёмы.
- unverified-section-0: часть внешнего контура длиннее 3D-поверхности кухни; проверить границу кухни и балкона с реальными внешними плоскостями. Не достраивать стену без доказательства.
- Множество совпадающих или внутренних граней может быть намеренным (стык материалов, профили), поэтому unmatched raw mesh length — диагностический показатель, не автоматически ошибка.
- В текущем пилоте тело и оба представления связаны по ID, есть проверка против независимого позднего изменения. В общей схеме нужно перейти от отдельных тел к единой булевой топологии, общей идентичности физических стен и проёмов. Замкнутость mesh на уровне топологии и отсутствие внутренних граней пока не доказаны.

## 5. Воспроизводимые команды и инфраструктура

`node scripts/geometry-section-audit.mjs > geometry-section-audit.json` — независимый разрез активных структурных поверхностей (architecture/wall/reveal) и сравнение длин границ сечения плана; JSON содержит координаты, кандидаты ID, близкие помещения. Порог 0,05 мм — только диагностический, не допуск обмера. Отчёт по всем девяти помещениям; proximity 600 мм для поиска, не владение. Дополнительные высоты пока дают сравнение тел пилота и счётчики legacy mesh, не полноценное сечение всей квартиры.
`node tests/database-consistency.mjs --strict` — обязательная строгая проверка известных измерений; ошибки не подавлять.
`node tests/architectural-plan.mjs`, `node tests/shared-exterior-walls.mjs`, `node tests/canonical-apartment.mjs` — существующие регрессии, не доказательство полного соответствия.

Найденные тесты:
- `tests/architectural-plan.mjs`
- `tests/bath-tile-photo-profile.mjs`
- `tests/bathroom-measured-assembly.mjs`
- `tests/canonical-apartment.mjs`
- `tests/database-consistency.mjs`
- `tests/live-visual-inspection.mjs`
- `tests/published-doors.mjs`
- `tests/shared-exterior-walls.mjs`
- `tests/visual-inspection.mjs`
- `tests/visual-reference.mjs`
- `tests/visual-reference.test.mjs`
- `tests/walk-browser.mjs`
- `tests/walk-camera.mjs`

Найденные workflows:
- `.github/workflows/canonical-apartment.yml`
- `.github/workflows/door-publication.yml`
- `.github/workflows/entry-furniture-backs.yml`
- `.github/workflows/entry-furniture-preview.yml`
- `.github/workflows/living-cycles.yml`
- `.github/workflows/pages-door-publication.yml`
- `.github/workflows/ui-inspector.yml`
- `.github/workflows/visual-inspection.yml`
- `.github/workflows/walk-browser.yml`

Вспомогательные скрипты:
- `scripts/build-entry-catalog-options.mjs`
- `scripts/catalog-entry-furniture.mjs`
- `scripts/geometry-section-audit.mjs`
- `scripts/install-entry-catalog-view.mjs`
- `scripts/propose-entry-furniture.mjs`
- `scripts/refine-entry-furniture.mjs`
- `scripts/render_living_cycles.py`

## 6. Что ещё требуется для закрытия A01–A03/C03

- Карта транзитивных зависимостей каждого пути, чтения/записи и фактической reachability устаревших UI/архивов, полные источники фото и материалы; не утверждать, что всё выше уже исчерпывает приложение.
- Пообъектный реестр wall_id → обе стороны, rooms, источник, все активные mesh ID, допустимые отверстия и объёмы. Геометрические кандидаты из JSON-отчёта проверить вручную по фактам. Изолировать отсутствующие/дублирующиеся.
- Аудит версий и кеша; визуальные проверки опубликованной версии и покрытие реальных фото.
- Миграция следующей группы общих стен после проверки коллизий. Следующее техническое решение: выявить физическую границу в wall-section-12, не переносить архивные самопересечения в новый контракт. Пилот наружного контура кабинета уже даёт переиспользуемое сечение/меш.
