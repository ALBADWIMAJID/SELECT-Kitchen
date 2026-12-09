"""Reproduce the local Phase 02 PDF evidence extraction and optional review renders."""

import argparse
import re
from decimal import Decimal
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

from pypdf import PdfReader

from phase2_common import ROOT, STAGING, UNAPPROVED, load, sha, source_id, write
from technical_card_transcriptions import CARDS


EXTRACTED = STAGING / "extracted"
RECEIPT = "Как_создать_чек_по_заказу_инструкция_.pdf"
PRINTER = "Инструкция создание заявок на принтер.pdf"
SANDWICH = "Мануал сэндвичи в КОК.pdf"
SHAWARMA = "Памятка по приготовлению шаурмы-шавермы.pdf"
ASSORTMENT = "Памятка_ассортимент_с_фото (1).pdf"
PICK = "Пик лист КОК.pdf"


def locator(document, page, section, **extra):
    return {"sourceId": document["sourceId"], "filename": document["filename"],
            "page": page, "section": section, **extra}


def exact_sources(folder):
    register = load(STAGING / "evidence/source-register.json")
    documents = {}
    for source in register["files"]:
        if source["type"] != "pdf":
            continue
        path = folder / source["filename"] if folder else ROOT / source["relativePath"]
        checksum = sha(path)
        if checksum != source["sha256"]:
            raise ValueError(f"{path.name}: source digest changed. Recheck the visual observations.")
        if path.name in documents:
            raise ValueError(f"Duplicate source filename: {path.name}")
        documents[path.name] = ({"sourceId": source_id(checksum), "filename": path.name,
                                 "path": source["relativePath"], "sha256": checksum}, path)
    if set(documents) != set(CARDS) | {RECEIPT, PRINTER, SANDWICH, SHAWARMA, ASSORTMENT, PICK}:
        raise ValueError("The PDF set differs from the reviewed source set")
    return documents


def mass(raw, kind, evidence):
    return {"kind": kind, "rawValue": raw, "rawUnit": "кг", "unitLabel": "kg",
            "normalizedGrams": int(Decimal(raw.replace(",", ".")) * 1000) if raw is not None else None,
            "status": "OBSERVED" if raw is not None else "BLANK_SOURCE_CELL", "locator": evidence}


def percent(raw, evidence):
    return {"rawValue": raw, "unit": "%", "normalizedValue": float(Decimal(raw[:-1].replace(",", "."))),
            "locator": evidence}


def produce_technical(documents):
    result = []
    for filename, card in CARDS.items():
        src, _ = documents[filename]
        rows = []
        for index, (plu, name, gross, cold, net, thermal, finished, kind) in enumerate(card["ingredients"], 1):
            def at(column):
                return locator(src, 1, "Состав", row=index, column=column)

            rows.append({"row": index, "kind": kind, "nameRaw": name, "ingredientPlu": plu,
                         "identifierNamespace": "TECHNICAL_COMPOSITION_PLU",
                         "locator": at("Наименование продуктов"),
                         "grossMass": mass(gross, "GROSS_INPUT_MASS", at("Масса брутто")),
                         "coldProcessingLoss": percent(cold, at("Отходы (при хол. обработке)")),
                         "netMass": mass(net, "NET_INPUT_MASS", at("Масса нетто")),
                         "thermalProcessingLoss": percent(thermal, at("Потери (при тепл. обработке)")),
                         "finishedMass": mass(finished, "FINISHED_COMPONENT_MASS", at("Масса готового изделия"))})
        raw, low, high = card["storage"]
        is_pizza = card["kind"] in {"WHOLE_PRODUCT", "INDIVIDUAL_SALES_PORTION"}
        is_wrap = card["kind"] == "SHAWARMA"
        cooking = None
        if is_pizza or is_wrap:
            cooking = {
                "temperatureRaw": "300 °C - 350 °C" if is_pizza else "200°C",
                "temperatureMinC": 300 if is_pizza else 200,
                "temperatureMaxC": 350 if is_pizza else 200,
                "durationRaw": "4,5-5 минут" if is_pizza else "30-45 секунд с двух сторон",
                "durationRangeSeconds": [270, 300] if is_pizza else [30, 45],
                "durationBasis": "OVEN_PROCESS_RANGE" if is_pizza else "TWO_SIDES_WORDING_TOTAL_OR_PER_SIDE_UNVERIFIED",
                "locator": locator(src, 1, "Технология приготовления", step="13–14" if is_pizza else 7),
            }
        cuts = []
        cut_data = (
            [(9, "Лук красный", "перья 0,3-0,5 см"), (10, "Томаты", "кубиком 1*1 см"),
             (11, "Перец зеленый", "соломкой длиной 3 см и толщиной 0,3-0,4 см"),
             (12, "Перец халапеньо", "кубиком 0,5*0,5 см")] if is_pizza else
            [(1, "Капуста", "соломкой длиной 5-7 см и шириной 0,2-0,3 см"),
             (3, "Огурцы", "длиной 2-3 см и шириной 0,2 см"), (5, "Курица", "кубиком 1*1 см")]
            if is_wrap else [(3, card["name"], "соломкой длиной 3 см и толщиной 0,3-0,4 см")]
            if card["id"].endswith("green-pepper") else [(1, card["name"], "кубиком 0,5*0,5 см")]
        )
        if card.get("plu") == "78039479":
            cut_data.insert(2, (4, "Перец халапеньо", "кубиком 0,5*0,5 см"))
        for step, material, value in cut_data:
            cuts.append({"nameRaw": material, "rawValue": value,
                         "locator": locator(src, 1, "Технология приготовления", step=step)})
        nutrients = card["nutrition"]
        result.append({
            "id": card["id"], "nameRaw": card["name"], "identityType": card["kind"],
            "plu": card.get("plu"), "filenamePluCandidate": card.get("filename_plu"),
            "source": src, "locator": locator(src, 1, "Технологическая карта"),
            "evidenceStatus": "VISUALLY_TRANSCRIBED", "approvalStatus": UNAPPROVED,
            "issuer": {"raw": 'АО "ТД "Перекресток"', "locator": locator(src, 1, "Область применения")},
            "scope": {"company": "АО «ТД Перекресток»", "storeList": None, "effectivePeriod": None},
            "sourceSigning": {"rawDate": card["date_raw"], "date": card["date"], "signatureAndStampVisible": True,
                              "locator": locator(src, 1, "Утверждаю")},
            "normativeDocument": {"raw": card["tu"], "citedTuRevision": card.get("tu_revision"),
                                  "cardRevision": None, "locator": locator(src, 1, "Нормативный документ")},
            "storage": {"rawValue": raw, "temperatureMinC": low, "temperatureMaxC": high,
                        "locator": locator(src, 1, "Условия хранения")},
            "shelfLife": {"rawValue": f"не более {card['hours']} часов", "maximumHours": card["hours"],
                          "locator": locator(src, 1, "Срок годности")},
            "manufacturingYield": mass(card["yield"], "PRODUCTION_YIELD" if card["yield_label"] else "FINISHED_MASS_TOTAL",
                                       locator(src, 1, card["yield_label"] or "Состав — итог в колонке массы готового изделия")),
            "perPortionYield": None, "salesWeight": None, "cooking": cooking, "cutting": cuts,
            "ingredients": rows,
            "steps": [{"order": i, "textRaw": step, "locator": locator(src, 1, "Технология приготовления", step=i)}
                      for i, step in enumerate(card["steps"], 1)],
            "packaging": {"compositionRows": [row["row"] for row in rows if row["kind"] == "PACKAGING"],
                          "instructionStep": 8 if is_wrap else None},
            "photograph": {"observedSubject": card["photograph"], "locator": locator(src, 1, "ФОТО")},
            "nutritionPer100g": {"rawValues": dict(zip(("carbohydrateG", "fatG", "proteinG", "kcal", "kJ"), nutrients)),
                                 "locator": locator(src, 1, "Пищевая и энергетическая ценность")} if nutrients else None,
            "notes": card["notes"],
        })
    return {"formatVersion": 1, "approvalStatus": UNAPPROVED, "records": result}


def assortment(src, pages):
    categories = {"ПИЦЦА", "СЕТЫ", "ПРОЧЕЕ", "ШАУРМА", "РОЛЛЫ", "ОНИГИРИ", "СОУСЫ", "ФРИТЮР"}
    highlights = {"Ролл Дракон 190г", "Ролл Филадельфия 215г", "Сет Филадельфия + Снежная Калифорния 215г"}
    clusters = []
    if len(pages) != 3:
        raise ValueError("The assortment guide no longer has the three reviewed pages")
    for page, cluster_id, text in zip(range(1, 4), ("low", "base", "high"), pages, strict=True):
        lines = [line.strip() for line in text.splitlines() if line.strip()]
        label, definition, declared, rule = lines[:4]
        declared_count = int(re.fullmatch(r"ВСЕГО: (\d+) ПОЗИЦИЙ", declared)[1])
        positions = []
        sections = {}
        section = None
        section_count = 0
        for native_index, line in enumerate(lines[4:], 5):
            if line.startswith("Памятка по ассортименту"):
                break
            if line in categories:
                section = line
                section_count = 0
                sections[section] = int(lines[native_index])
                continue
            if section_count == 0 and line.isdigit():
                continue
            if not section:
                raise ValueError(f"Unidentified assortment category on page {page}: {line}")
            section_count += 1
            weight = re.search(r"(\d+(?:[,.]\d+)?)\s*г$", line)
            grams = Decimal(weight[1].replace(",", ".")) if weight else None
            positions.append({"nameRaw": line, "category": section, "plu": None,
                              "weightRaw": weight[0] if weight else None,
                              "weightGrams": float(grams) if grams is not None and grams % 1 else int(grams) if grams is not None else None,
                              "weightMeaning": "COMMERCIAL_TITLE_MASS" if weight else None,
                              "visuallyHighlighted": line in highlights,
                              "locator": locator(src, page, section, row=section_count, nativeNonemptyLine=native_index)})
        actual = {section: sum(pos["category"] == section for pos in positions) for section in sections}
        if len(positions) != declared_count or actual != sections or len({p["nameRaw"] for p in positions}) != len(positions):
            raise ValueError(f"Assortment declaration and positioned list disagree on page {page}")
        clusters.append({"id": cluster_id, "page": page, "label": label, "definitionRaw": definition,
                         "ruleRaw": rule, "declaredCount": declared_count, "parsedCount": len(positions),
                         "categoryDeclaredCounts": sections, "positions": positions})
    low, base, high = [{pos["nameRaw"] for pos in tier["positions"]} for tier in clusters]
    return {"formatVersion": 1, "source": src, "approvalStatus": UNAPPROVED, "clusters": clusters,
            "cumulative": {"lowIncludedInBase": low <= base, "baseIncludedInHigh": base <= high,
                           "baseAdditions": sorted(base - low), "highAdditions": sorted(high - base)},
            "scope": {"storeAssignments": None, "addressProgram": None, "printedPlu": False,
                      "highlightMeaning": None, "sourceAuthority": "ASSORTMENT_GUIDE_DERIVED_FROM_CLUSTERING_TABLE"}}


PAGE_TOPICS = {
    PRINTER: ["Термопринтер — выбор темы заявки, вида и типа оборудования, ссылка поддержки"],
    RECEIPT: [
        "Назначение инструкции и предварительные условия",
        "Приёмка заказа и момент создания чека",
        "Выбор автоматического или ручного способа",
        "Автоматический способ в официальном интерфейсе",
        "Ручной способ — создание чека в официальном интерфейсе",
        "Ручной способ — отправка ссылки на проверку",
        "Статусы, проблемы и предупреждение о дублировании чека",
    ],
    SANDWICH: [
        "Четыре продажных PLU, цены, заменяемые позиции, выкладка и примерная дата ввода",
        "Адресная программа из 21 магазина и очередность работы",
        "Полочные ингредиенты, их SAP и правила после вскрытия",
        "Памятки с рецептурными выходами и сборкой — тунец и индейка",
        "Памятки с рецептурными выходами и сборкой — курица с пепперони и курица с моцареллой",
    ],
    SHAWARMA: [
        "Шаурма/шаверма с курицей 220 г и мини 170 г. Состав и сборка",
        "Шаурма/шаверма острая 216 г и сырная 216 г. Состав, сборка и 15 секунд с каждой стороны",
    ],
    ASSORTMENT: ["Низкий кластер", "Базовый кластер", "Высокий кластер"],
    PICK: ["Пицца 40 см и первые позиции по кускам", "Остальные куски пиццы и К-пицца", "Бургеры, шаурма и шаверма", "Роллы",
           "Сеты и прочая продукция", "Печать этикеток для продукции", "Создание заявок на термопринтер"],
}


def guide_record(document, internal_id, title, category, purpose, scope, steps, warnings=(), **extra):
    source = {"source": document, "approvalStatus": UNAPPROVED, "availability": "PRIVATE_REFERENCE_ONLY"}
    return {"id": f"guide:{internal_id}", "title": title, "category": category, "purpose": purpose, "scope": scope,
            **source, "steps": [{"order": i, "text": text, "locator": locator(document, page, section)}
                                for i, (page, section, text) in enumerate(steps, 1)],
            "warnings": [{"text": text, "locator": locator(document, page, section)}
                         for page, section, text in warnings], **extra}


def official_links(document, reader):
    links = []
    for physical_page, page in enumerate(reader.pages, 1):
        for index, ref in enumerate(page.get("/Annots", []), 1):
            annotation = ref.get_object()
            action = annotation.get("/A")
            uri = str(action.get("/URI", "")) if action else ""
            if not uri:
                continue
            parts = urlsplit(uri)
            if parts.scheme != "https" or parts.hostname not in {"infocenter.x5.ru", "support.x5.ru"}:
                continue
            links.append({"url": urlunsplit((parts.scheme, parts.netloc, parts.path, "", "")),
                          "queryOrFragmentOmitted": bool(parts.query or parts.fragment),
                          "accessStatus": "REFERENCE_ONLY_NOT_OPENED",
                          "locator": locator(document, physical_page, "PDF link annotation", annotation=index)})
    return links


def produce_guides(documents, readers):
    src = {key: pair[0] for key, pair in documents.items()}
    printer_sections = [
        (1, "1", "В разделе поддержки для мобильного/лейбл-принтера выберите тему неисправности."),
        (1, "2", "Для случая «Не печатает принтер» укажите вид «Стационарный термопринтер» и тип «Много Лосося»."),
        (1, "3", "Для случая «Зависает принтер» укажите те же вид и тип оборудования."),
    ]
    label_sections = [
        (6, "1. Открыть крышку чекового принтера", "Зажмите две зелёные кнопки по бокам принтера."),
        (6, "2. Вставьте чековую ленту", "Раздвиньте крепление, вставьте лентой вверх, закройте крышку и нажмите кнопку печати для проверки."),
        (6, "3. Печать этикетки, 1–4", "В UNO последовательно откройте «Все процессы», «Производство», «Много лосося»."),
        (6, "3. Печать этикетки, 5–6", "Отсканируйте оригинальный QR или введите PLU и количество изготовленной продукции."),
        (6, "3. Печать этикетки, 7–8", "Укажите время приготовления в строке «Дата производства» и время выноса в зал."),
        (6, "3. Печать этикетки, 9–10", "Сохраните и наклейте этикетку на упаковку по стандарту."),
    ]
    guide_workflow = [
        (1, "Выкладка в кафе и подача гостю", "Используйте бумажные треугольники при выкладке в кондитерской витрине и подаче гостю."),
        (2, "Общая информация, порядок действий", "Сначала приготовьте всю партию и нарежьте сэндвичи. Затем замените перчатки и упакуйте партию в треугольники."),
        (2, "Общая информация, 3", "При трёх сотрудниках шаурмист сначала готовит сэндвичи, затем шаурму и бургеры при наличии."),
        (2, "Общая информация, 3", "При двух сотрудниках пиццер-шаурмист сначала накрывает витрину пиццы, затем сэндвичи не позднее 10:00, затем шаурму и бургеры при наличии."),
        (2, "Важно — заготовки", "Подготовьте соусы Альфредо и Майонезный для шапок заранее и возьмите полочные ингредиенты с вечера исходя из планируемых продаж."),
        (3, "Важно — полочные ингредиенты", "Для ингредиентов с полки предусмотрено отражение в РХ по отдельной инструкции."),
        (4, "Важно — памятки", "Распечатайте и передайте поварам графические памятки. На странице показана сборка с тунцом и индейкой."),
        (5, "Важно — памятки", "На странице показана сборка с курицей, пепперони и ветчиной и сборка с курицей и моцареллой."),
    ]
    receipt_steps = [
        (2, "Когда нужен чек", "Откройте принятый заказ после перехода в статус «Нужен чек»."),
        (3, "Шаг 1", "Нажмите «Создать чек» и выберите автоматический или ручной способ."),
        (4, "Способ А", "Завершите подтверждение в официальном интерфейсе «Мой налог» и дождитесь создания чека."),
        (5, "Способ Б, создание", "Скопируйте поля из официального окна заказа. В «Мой налог» выберите «Продажа» и получателя «Юридическому лицу или ИП», затем сверьте сведения и выдайте чек."),
        (6, "Способ Б, отправка", "В официальном интерфейсе скопируйте ссылку на выданный чек, вернитесь в Рокет Ворк и отправьте ссылку на проверку."),
        (7, "Что дальше", "Просмотрите статус заказа или раздел «Документы». При отклонении исправьте причину, указанную в заказе, либо обратитесь в поддержку."),
    ]
    sandwich_storage = [
        ("Горчица Французская Маркет, Натурово Зернистая (вскрытая)", "+2°C +6°C", "7 суток"),
        ("Ветчина/Колбаса из мяса индейки Индилайт (вскрытая)", "+2°C +6°C", "5 суток"),
        ("Тунец консервированный (вскрытый)", "+2°C +6°C", "24 часа"),
        ("Хлеб тостовый (вскрытый)", "+2°C +25°C", "72 часа"),
    ]
    sandwich_yields = [
        (4, "Клаб сэндвич с тунцом и свежими огурцами", 208),
        (4, "Клаб сэндвич с индейкой и томатами", 220),
        (5, "Клаб сэндвич с курицей, пепперони и ветчиной", 240),
        (5, "Клаб сэндвич с курицей и моцареллой", 230),
    ]
    records = [
        guide_record(src[PRINTER], "printer-support", "Создание заявок на термопринтер", "EQUIPMENT_SUPPORT",
                     "Историческая инструкция по заявке для неисправного принтера этикеток.",
                     "Описанный стационарный термопринтер и существующий интерфейс поддержки.",
                     printer_sections,
                     [(1, "Важно", "Для других неисправностей заявки создаются аналогично.")],
                     issuer="SELECT", documentRevision=None, effectivePeriod=None,
                     additionalSource=[locator(src[PICK], 7, "Повтор инструкции")],
                     officialLinks=official_links(src[PRINTER], readers[PRINTER])),
        guide_record(src[PICK], "label-printing", "Печать этикеток для продукции", "LABEL_REFERENCE",
                     "Памятка по установке ленты и формированию этикетки через существующий интерфейс.",
                     "Чековый принтер и авторизованный процесс UNO, Много лосося.",
                     label_sections,
                     [(6, "Печать этикетки, 1", "В памятке указан доступ с учётной записи ЛТЗ/МК.")],
                     issuer="Перекрёсток | X5Group", documentRevision=None, effectivePeriod=None,
                     officialLinks=[]),
        guide_record(src[RECEIPT], "order-receipt", "Как создать чек по заказу", "CONTRACTOR_REFERENCE",
                     "Справочная инструкция для исполнителей по получению и передаче чека.",
                     "Рокет Ворк и «Мой налог» по описанному в документе процессу.",
                     receipt_steps,
                     [(7, "FAQ", "Создание второго чека для уже отправленного заказа может продублировать доход.")],
                     issueMonth="2026-10", issuer=None, documentRevision=None, effectivePeriod=None,
                     officialLinks=[{"hostText": "lknpd.nalog.ru", "accessStatus": "DOMAIN_ONLY_FROM_GUIDE",
                                      "locator": locator(src[RECEIPT], 6, "Способ Б")}],
                     redaction="Example account, receipt and transaction values are omitted. Source screenshots are excluded from exports."),
        guide_record(src[SANDWICH], "sandwich-preparation-and-display", "Приготовление сэндвичей в КОК",
                     "KITCHEN_WORKFLOW", "Адресная замена четырёх позиций и порядок приготовления, упаковки и выкладки.",
                     "Адресная программа из 21 магазина, указанная на слайде 2.",
                     guide_workflow,
                     [(1, "Выкладка в кафе и подача гостю", "Памятка запрещает обжаривание сэндвичей в гриле."),
                      (3, "Важно — стеклянные банки", "В памятке предусмотрена многослойная обмотка стеклянных банок с горчицей плёнкой.")],
                     issuer=None, documentRevision=None, tentativeIntroDate="2026-07-13", effectivePeriod=None,
                     productionYieldObservations=[{"nameRaw": name, "massKind": "ASSEMBLY_YIELD", "grams": grams,
                                                   "rawValue": f"Выход: {grams} г",
                                                   "locator": locator(src[SANDWICH], page, "Памятка по приготовлению")}
                                                  for page, name, grams in sandwich_yields],
                     openedIngredientObservations=[{"nameRaw": name, "conditionRaw": condition, "durationRaw": duration,
                                                    "locator": locator(src[SANDWICH], 3, "Сроки годности вскрытых ингредиентов с полки", row=i)}
                                                   for i, (name, condition, duration) in enumerate(sandwich_storage, 1)],
                     officialLinks=official_links(src[SANDWICH], readers[SANDWICH])),
        guide_record(src[SHAWARMA], "shawarma-preparation-reference", "Памятка по приготовлению шаурмы-шавермы",
                     "PREPARATION_REFERENCE", "Иллюстрированная памятка по сборке четырёх вариантов.",
                     "Четыре совместно названных варианта Шаурма/шаверма без конкретных PLU.",
                     [(1, "Технология приготовления — курица и мини", "В памятке показаны состав, порядок сборки и упаковка базовых вариантов."),
                      (2, "Технология приготовления — острая и сырная", "В памятке показаны состав, сборка и упаковка вариантов 216 г.")],
                     [],
                     issuer=None, documentRevision=None, effectivePeriod=None, officialLinks=[],
                     observedGrill={"temperatureRaw": "200°C", "durationRaw": "15 секунд с каждой стороны",
                                    "locators": [locator(src[SHAWARMA], n, "Технология приготовления") for n in (1, 2)]}),
    ]
    return {"formatVersion": 1, "approvalStatus": UNAPPROVED, "records": records}


def inspection(documents, readers, all_text):
    records = []
    for filename, (doc, _) in documents.items():
        reader = readers[filename]
        card = filename in CARDS
        topics = ["Состав, выход, технология, температура, срок и подпись"] if card else PAGE_TOPICS[filename]
        pages = []
        expected_count = len(topics)
        if len(reader.pages) != expected_count:
            raise ValueError(f"{filename}: {len(reader.pages)} pages, {expected_count} reviewed page entries")
        for i, (page, raw, topic) in enumerate(zip(reader.pages, all_text[filename], topics, strict=True), 1):
            native = bool(raw.strip())
            mode = "VISUAL_TRANSCRIPTION" if card or filename == PICK and i == 6 else "NATIVE_TEXT_AND_VISUAL"
            if filename == RECEIPT:
                mode = "NATIVE_TEXT_REDACTED_EXAMPLE_VALUES"
            if filename == PICK and i in {1, 2, 3, 4, 5}:
                mode = "NATIVE_TEXT_AND_ASSET_LAYOUT_REVIEW"
            pages.append({
                "page": i, "titleOrTopic": topic, "pageRotationMetadataDegrees": page.rotation,
                "reviewExtraCounterclockwiseDegrees": 90 if card else 0,
                "inspectionStatus": "INSPECTED", "extractionMode": mode, "nativeTextPresent": native,
                "nativeNonemptyCharacters": len(raw.strip()), "imageObjectCount": len(page.images),
                "locator": locator(doc, i, "Physical page"),
            })
        records.append({**doc, "pageCount": len(pages), "pages": pages})
    return {"formatVersion": 1, "approvalStatus": UNAPPROVED, "documents": records,
            "pageCount": sum(row["pageCount"] for row in records)}


def render_review(documents, folder):
    try:
        import pypdfium2 as pdfium
        from PIL import Image
    except ImportError as error:
        raise ValueError("Visual rendering requires pypdfium2 and Pillow") from error
    folder = folder.resolve()
    if folder.is_relative_to(ROOT) and not folder.is_relative_to(STAGING):
        raise ValueError("Render review pages to a temporary directory or the private staging tree")
    folder.mkdir(parents=True, exist_ok=True)
    for filename, (source, path) in documents.items():
        # The receipt guide's sensitive examples are intentionally outside visual export.
        if filename == RECEIPT:
            continue
        pdf = pdfium.PdfDocument(path)
        try:
            for index in range(len(pdf)):
                page = pdf[index]
                bitmap = page.render(scale=3 if filename in CARDS else 1.7)
                try:
                    image = bitmap.to_pil().convert("RGB")
                    if filename in CARDS:
                        image = image.transpose(Image.Transpose.ROTATE_90)
                    image.save(folder / f"{source['sourceId'].replace(':', '-')}-p{index + 1:02d}.png")
                finally:
                    bitmap.close()
                    page.close()
        finally:
            pdf.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, help="directory with the same reviewed PDF bytes")
    parser.add_argument("--render-to", type=Path, help="optional private local page render destination")
    args = parser.parse_args()
    documents = exact_sources(args.source_dir)
    readers = {name: PdfReader(path) for name, (_, path) in documents.items()}
    all_text = {name: [page.extract_text() for page in reader.pages] for name, reader in readers.items()}
    outputs = {
        "technical-cards.json": produce_technical(documents),
        "operational-guides.json": produce_guides(documents, readers),
        "assortment.json": assortment(documents[ASSORTMENT][0], all_text[ASSORTMENT]),
        "pdf-inspection.json": inspection(documents, readers, all_text),
    }
    if args.render_to:
        render_review(documents, args.render_to)
    for filename, value in outputs.items():
        write(EXTRACTED / filename, value)
    print(f"Inspected {len(readers)} PDFs / {outputs['pdf-inspection.json']['pageCount']} pages")
    print(f"Staged {len(CARDS)} technical cards, {len(outputs['operational-guides.json']['records'])} guides, "
          f"cluster positions {[row['parsedCount'] for row in outputs['assortment.json']['clusters']]}")


if __name__ == "__main__":
    main()
