"""Read the SELECT assortment workbook locally and preserve cell evidence."""

import argparse
from collections import Counter, defaultdict
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from posixpath import normpath
import re
import sys
from xml.etree import ElementTree as XML
from zipfile import BadZipFile, ZipFile

from phase2_common import ROOT, source_id, write

WORKBOOK_NAME = "Кластеризация_итог_ С ассортиментом по УА.xlsx"
PRODUCT_HEADER = ("PLU", "Наименование", "Ассортиментный кластер", "Низкий", "Базовый", "Высокий", "Тип", "УИ4")
STORE_HEADER = ("Код СМ", "СМ название", "Кол-во витрин")
NS = {"x": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
REL_ID = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"
CELL_ADDRESS = re.compile(r"([A-Z]+)([1-9][0-9]*)")
GRAM_SUFFIX = re.compile(r"(?<![0-9.,])([0-9]+)\s*(гр|г)\.?\s*$", re.IGNORECASE)


def workspace_path(path):
    return (ROOT / path).resolve()


def input_path(argument):
    if argument is not None:
        return workspace_path(argument)
    matches = sorted(ROOT.rglob(WORKBOOK_NAME))
    if len(matches) != 1:
        raise ValueError(f"Expected one {WORKBOOK_NAME!r}, found {len(matches)}. Use --workbook to select it.")
    return matches[0]


def xml(archive, member):
    return XML.fromstring(archive.read(member))


def display_text(element):
    """Join base text and rich-text runs, excluding phonetic annotations."""
    return "".join(node.text or "" for node in element.findall("x:t", NS) + element.findall("x:r/x:t", NS))


def column_index(label):
    index = 0
    for character in label:
        index = 26 * index + ord(character) - ord("A") + 1
    return index


def read_cell(element, strings, number_formats):
    address = element.attrib["r"]
    storage_type = element.get("t", "n")
    style_index = int(element.get("s", "0"))
    raw_xml_value = element.findtext("x:v", namespaces=NS)
    formula = element.find("x:f", NS)
    value = raw_xml_value
    if value is not None and storage_type == "s":
        value = strings[int(value)]
    if storage_type == "inlineStr":
        value = display_text(element.find("x:is", NS))
    result = {
        "cell": address,
        "valueRaw": value,
        "xmlValue": raw_xml_value,
        "storageType": storage_type,
        "styleIndex": style_index,
        "numberFormatId": number_formats[style_index],
    }
    if formula is not None:
        result["formula"] = formula.text or ""
        result["formulaAttributes"] = dict(formula.attrib)
        result["cachedValueRaw"] = value
    return result


def read_sheet(archive, member, properties, strings, formats):
    worksheet = xml(archive, member)
    rows = {}
    hidden_rows = []
    style_only_rows = []
    populated = []
    formula_cells = []
    hidden_columns = []
    for col in worksheet.findall("x:cols/x:col", NS):
        if col.get("hidden") in ("1", "true"):
            hidden_columns.append({"firstIndex": int(col.attrib["min"]), "lastIndex": int(col.attrib["max"])})
    for element in worksheet.findall("x:sheetData/x:row", NS):
        row = int(element.attrib["r"])
        if element.get("hidden") in ("1", "true"):
            hidden_rows.append(row)
        cells = {}
        for cell in element.findall("x:c", NS):
            record = read_cell(cell, strings, formats)
            match = CELL_ADDRESS.fullmatch(record["cell"])
            if not match or int(match.group(2)) != row:
                raise ValueError(f"Unexpected address {record['cell']} in row {row}")
            if record["valueRaw"] is not None or "formula" in record:
                cells[match.group(1)] = record
                populated.append((column_index(match.group(1)), row, match.group(1)))
            if "formula" in record:
                formula_cells.append(record)
        rows[row] = cells
        if len(cells) == 0:
            style_only_rows.append(row)

    populated_range = None
    if populated:
        first_column = min(populated)[2]
        last_column = max(populated)[2]
        first_row = min(point[1] for point in populated)
        last_row = max(point[1] for point in populated)
        populated_range = f"{first_column}{first_row}:{last_column}{last_row}"
    metadata = {
        "name": properties.attrib["name"],
        "sheetId": properties.attrib["sheetId"],
        "visibility": properties.get("state", "visible"),
        "ooxmlPart": member,
        "declaredRange": worksheet.find("x:dimension", NS).get("ref"),
        "actualPopulatedRange": populated_range,
        "populatedRowCount": len(rows) - len(style_only_rows),
        "populatedCellCount": len(populated),
        "styleOnlyRows": style_only_rows,
        "hiddenRows": hidden_rows,
        "hiddenColumns": hidden_columns,
        "mergedRanges": [element.attrib["ref"] for element in worksheet.findall("x:mergeCells/x:mergeCell", NS)],
        "formulaCells": formula_cells,
        "uncachedFormulaCells": [record["cell"] for record in formula_cells if record["cachedValueRaw"] is None],
        "headerRow": 1,
        "headers": list(rows.get(1, {}).values()),
    }
    return metadata, rows


def read_workbook(data):
    with ZipFile(BytesIO(data)) as archive:
        files = set(archive.namelist())
        strings = []
        if "xl/sharedStrings.xml" in files:
            strings = [display_text(element) for element in xml(archive, "xl/sharedStrings.xml")]
        number_formats = [int(style.attrib["numFmtId"]) for style in xml(archive, "xl/styles.xml").findall("x:cellXfs/x:xf", NS)]
        relationships = {
            element.attrib["Id"]: element.attrib["Target"]
            for element in xml(archive, "xl/_rels/workbook.xml.rels")
            if element.get("TargetMode") != "External"
        }
        workbook = xml(archive, "xl/workbook.xml")
        for properties in workbook.findall("x:sheets/x:sheet", NS):
            target = relationships[properties.attrib[REL_ID]]
            member = target.lstrip("/") if target.startswith("/") else normpath(f"xl/{target}")
            yield read_sheet(archive, member, properties, strings, number_formats)


def observed(cells, column):
    return cells.get(column, {}).get("valueRaw")


def locator(filename, sheet, row, end_column):
    return {"filename": filename, "sheet": sheet, "row": row, "range": f"A{row}:{end_column}{row}"}


def product_record(source, sheet, row, cells):
    name = observed(cells, "B")
    match = GRAM_SUFFIX.search(name or "")
    mass = None
    if match:
        mass = {"valueRaw": match.group(0), "unitRaw": match.group(2), "grams": int(match.group(1)), "cell": f"B{row}"}
    return {
        "sourceId": source["id"],
        "plu": observed(cells, "A"),
        "name": name,
        "assortmentCluster": observed(cells, "C"),
        "priceObservations": [
            {"label": label, "valueRaw": observed(cells, column), "cell": f"{column}{row}",
             "currency": None, "effectiveDate": None, "status": "UNVERIFIED_PRICE_INTERPRETATION"}
            for column, label in zip("DEF", PRODUCT_HEADER[3:6])
        ],
        "category": observed(cells, "G"),
        "ui4": observed(cells, "H"),
        "massInName": mass,
        "salesWeight": None,
        "locator": locator(source["filename"], sheet, row, "H"),
        "cells": cells,
    }


def store_record(source, sheet, row, cells):
    raw_count = observed(cells, "C")
    display_count = int(raw_count) if raw_count and re.fullmatch(r"[0-9]+", raw_count) else None
    return {
        "sourceId": source["id"],
        "storeCode": observed(cells, "A"),
        "sapCode": None,
        "name": observed(cells, "B"),
        "displayCabinetCount": display_count,
        "cluster": None,
        "addressProgramEligibility": None,
        "locator": locator(source["filename"], sheet, row, "C"),
        "cells": cells,
    }


def distinct_counts(records, identifier):
    frequencies = Counter(record[identifier] for record in records if record[identifier] is not None)
    return len(frequencies), {key: count for key, count in sorted(frequencies.items()) if count > 1}


def summarize_stores(stores):
    counts = Counter(record["displayCabinetCount"] for record in stores)
    distinct_count, duplicates = distinct_counts(stores, "storeCode")
    by_code = defaultdict(list)
    row_frequencies = Counter()
    for record in stores:
        value_key = (record["storeCode"], record["name"], record["displayCabinetCount"])
        row_frequencies[value_key] += 1
        by_code[record["storeCode"]].append(record)

    cabinet_conflicts = []
    name_conflict_codes = []
    for code, observations in sorted(by_code.items(), key=lambda item: item[0] or ""):
        if len({record["name"] for record in observations}) > 1:
            name_conflict_codes.append(code)
        if len({record["displayCabinetCount"] for record in observations}) > 1:
            cabinet_conflicts.append({
                "storeCode": code,
                "observations": [{"value": row["displayCabinetCount"], "locator": row["locator"], "cell": row["cells"]["C"]["cell"]}
                                 for row in observations],
            })

    return {
        "rows": len(stores),
        "uniqueStoreCodes": distinct_count,
        "repeatedStoreCodes": duplicates,
        "repeatedRowGroups": sum(count > 1 for count in row_frequencies.values()),
        "repeatRowsAfterFirst": sum(count - 1 for count in row_frequencies.values()),
        "sameCodeDifferentName": name_conflict_codes,
        "sameCodeDifferentCabinetCount": cabinet_conflicts,
        "cabinetCountFrequencyByRow": dict(sorted(counts.items(), key=lambda item: item[0] if item[0] is not None else -1)),
    }


def generate(path):
    data = path.read_bytes()
    checksum = sha256(data).hexdigest()
    source = {
        "id": source_id(checksum),
        "filename": path.name,
        "path": path.relative_to(ROOT).as_posix(),
        "sha256": checksum,
        "sizeBytes": len(data),
    }
    worksheets = []
    tables = {}
    for sheet, rows in read_workbook(data):
        fields = tuple(cell["valueRaw"] for cell in sheet["headers"])
        if fields == PRODUCT_HEADER:
            table, end, builder = "products", "H", product_record
        elif fields == STORE_HEADER:
            table, end, builder = "stores", "C", store_record
        else:
            raise ValueError(f"Unexpected worksheet header in {sheet['name']!r}: {fields!r}")
        if table in tables:
            raise ValueError(f"Multiple worksheets match {table!r}")
        body = [(row, cells) for row, cells in sorted(rows.items()) if row != 1 and cells]
        sheet["dataRowCount"] = len(body)
        sheet["missingDataCells"] = [f"{column}{row}" for row, cells in body for column in "ABCDEFGH"[:column_index(end)]
                                     if observed(cells, column) in (None, "")]
        sheet["cellStorageCountsByColumn"] = {
            f"{column}:{kind}": count for (column, kind), count in sorted(Counter(
                (column, cell["storageType"]) for _, cells in body for column, cell in cells.items()
            ).items())
        }
        tables[table] = [builder(source, sheet["name"], row, cells) for row, cells in body]
        worksheets.append(sheet)

    if set(tables) != {"products", "stores"}:
        raise ValueError(f"Expected product and store worksheets. Found {sorted(tables)}")
    products = tables["products"]
    stores = tables["stores"]
    product_count, duplicates = distinct_counts(products, "plu")
    inspection = {
        "schemaVersion": 1,
        "source": source,
        "worksheets": worksheets,
        "products": {
            "rows": len(products),
            "uniquePlu": product_count,
            "repeatedPlu": duplicates,
            "classifications": dict(sorted(Counter(product["assortmentCluster"] for product in products).items())),
            "categories": dict(sorted(Counter(product["category"] for product in products).items())),
            "rowsWithoutGramSuffix": [product["locator"] for product in products if product["massInName"] is None],
        },
        "stores": summarize_stores(stores),
    }
    return {
        "products.json": {"schemaVersion": 1, "source": source, "records": products},
        "stores.json": {"schemaVersion": 1, "source": source, "records": stores},
        "workbook-inspection.json": inspection,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--workbook", type=Path, help="Workspace-relative input workbook")
    parser.add_argument("--output-dir", type=Path, default=Path("data/staging/extracted"), help="Local staging output directory")
    args = parser.parse_args()
    try:
        outputs = generate(input_path(args.workbook))
        output_dir = workspace_path(args.output_dir)
        for filename, payload in outputs.items():
            write(output_dir / filename, payload)
        inspection = outputs["workbook-inspection.json"]
        print(f"Inspected {len(inspection['worksheets'])} worksheets. Extracted {inspection['products']['rows']} product rows and {inspection['stores']['rows']} store rows.")
    except (BadZipFile, KeyError, IndexError, OSError, TypeError, ValueError, XML.ParseError) as error:
        parser.exit(1, f"Workbook extraction failed: {error}\n")


if __name__ == "__main__":
    sys.exit(main())
