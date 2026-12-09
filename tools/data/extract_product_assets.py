"""Extract the supplied pick-list photos and original QR symbols locally."""

import math
import re
from collections import Counter
from dataclasses import dataclass
from urllib.parse import urlsplit

import pypdfium2 as pdfium
import zxingcpp
from PIL import Image, ImageDraw, ImageFont, ImageOps
from pypdf import PdfReader

from phase2_common import ROOT, STAGING, UNAPPROVED, sha, write


PICK = "Пик лист КОК.pdf"
SANDWICH = "Мануал сэндвичи в КОК.pdf"
SHAWARMA = "Памятка по приготовлению шаурмы-шавермы.pdf"
ASSETS = STAGING / "assets"
EXTRACTED = STAGING / "extracted"
RECONCILED = STAGING / "reconciled"
ID_MATRIX = (1, 0, 0, 1, 0, 0)
PRINTED_ID = re.compile(r"[0-9]{8}")
PRODUCT_PAGES = 5
REVIEWED_PAGE_COUNTS = (13, 8, 10, 20, 15)


def input_file(filename):
    matches = sorted((ROOT / "SELECT_missing_sources").rglob(filename))
    if len(matches) != 1:
        raise ValueError(f"Expected a single {filename!r}, found {len(matches)}")
    return matches[0]


def relative(path):
    return path.relative_to(ROOT).as_posix()


@dataclass(frozen=True)
class Placement:
    name: str
    object_number: int
    bounds: tuple
    transform: tuple
    image: Image.Image

    @property
    def center(self):
        x0, y0, x1, y1 = self.bounds
        return (x0 + x1) / 2, (y0 + y1) / 2


def compose(first, second):
    a, b, c, d, x, y = first
    e, f, g, h, u, v = second
    return a * e + b * g, a * f + b * h, c * e + d * g, c * f + d * h, x * e + y * g + u, x * f + y * h + v


def placement_bounds(matrix):
    a, b, c, d, x, y = matrix
    points = [(a * u + c * v + x, b * u + d * v + y) for u, v in ((0, 0), (0, 1), (1, 0), (1, 1))]
    xs, ys = zip(*points)
    return min(xs), min(ys), max(xs), max(ys)


def placements(page):
    matrix, stack = ID_MATRIX, []
    xobjects = page["/Resources"]["/XObject"]
    for operands, opcode in page.get_contents().operations:
        if opcode == b"q":
            stack.append(matrix)
        elif opcode == b"Q":
            matrix = stack.pop()
        elif opcode == b"cm":
            matrix = compose(tuple(map(float, operands)), matrix)
        elif opcode == b"Do":
            name = operands[0]
            graphic = xobjects[name]
            if graphic["/Subtype"] != "/Image":
                raise ValueError(f"Unexpected non-image object on pick-list product page: {name}")
            yield Placement(str(name), graphic.indirect_reference.idnum, placement_bounds(matrix), matrix,
                            page.images[name].image.copy())


def image_source(path, page, bounds, placement=None):
    loc = {"filename": path.name, "sourcePath": relative(path), "pageNumber": page,
           "cropRegionPoints": [round(x, 3) for x in bounds], "coordinateSystem": "PDF bottom-left x0,y0,x1,y1 in points"}
    if placement:
        loc.update(objectName=placement.name, objectNumber=placement.object_number,
                   imageTransform=[round(x, 5) for x in placement.transform])
    return loc


def decode(symbol):
    result = zxingcpp.read_barcodes(symbol.convert("RGB"), formats=zxingcpp.BarcodeFormat.QRCode,
                                   try_rotate=True, try_downscale=True, try_invert=True)
    if len(result) > 1:
        raise ValueError("More than one QR symbol found in a reviewed product object")
    return result[0] if result else None


def normalized_label(parts):
    result = " ".join(parts)
    result = re.sub(r"\s*-\s*", "-", result)
    replacements = {"П ицца": "Пицца", "Филадель фия": "Филадельфия", "Филадельфи я": "Филадельфия"}
    for old, new in replacements.items():
        result = result.replace(old, new)
    return result


def printed_labels(page):
    labels = []

    def visit(text, current_matrix, text_matrix, font, font_size):
        label = " ".join(text.split())
        if PRINTED_ID.fullmatch(label):
            matrix = compose(text_matrix, current_matrix)
            labels.append({"plu": label, "x": matrix[4], "y": matrix[5], "parts": []})
        elif label and labels and font_size < 14:
            labels[-1]["parts"].append(label)

    page.extract_text(visitor_text=visit)
    return labels


def best(objects, allowed, score, label):
    options = sorted(((score(item), index) for index, item in enumerate(objects) if allowed(item)), key=lambda item: item[0])
    if not options or (len(options) > 1 and options[1][0] - options[0][0] < 2):
        raise ValueError(f"Ambiguous asset placement for printed PLU {label}")
    _, index = options[0]
    return objects.pop(index)


def readable_photo(placement):
    a, b, c, d, _, _ = placement.transform
    has_alpha = "A" in placement.image.getbands() or "transparency" in placement.image.info
    photo = placement.image.convert("RGBA" if has_alpha else "RGB")
    if a * d - b * c < 0:
        photo = ImageOps.mirror(photo)
        a, b = -a, -b
    angle = math.degrees(math.atan2(b, a))
    if abs(angle) > 0.01:
        background = (255, 255, 255, 0) if has_alpha else "white"
        photo = photo.rotate(angle, resample=Image.Resampling.BICUBIC, expand=True, fillcolor=background)
    return photo


def asset_record(identity, product, filename, origin, image, method, status):
    filename.parent.mkdir(parents=True, exist_ok=True)
    image.save(filename, format="PNG", optimize=False, compress_level=9)
    return {"id": identity, "productName": product, "path": relative(filename), "source": origin,
            "pixelWidth": image.width, "pixelHeight": image.height, "sha256": sha(filename),
            "extractionMethod": method, "matchStatus": status, "approvalStatus": UNAPPROVED}


def payload_type(result):
    decoded = result.text
    try:
        if urlsplit(decoded).scheme.lower() in {"http", "https"}:
            return "URL"
    except ValueError:
        pass
    return "NUMERIC" if decoded.isascii() and decoded.isdigit() else "TEXT_OR_BINARY"


def extract_pick_list(path):
    reader = PdfReader(path)
    if len(reader.pages) != 7:
        raise ValueError("Unexpected page count for the reviewed pick list")
    products, photos, symbols = [], [], []
    page_counts = []
    for page_number, page in enumerate(reader.pages[:PRODUCT_PAGES], 1):
        labels = printed_labels(page)
        page_counts.append(len(labels))
        native = list(placements(page))
        if len(native) != len(labels) * 2:
            raise ValueError(f"Unexpected image placement count on page {page_number}")
        likely_qr = []
        likely_photo = []
        # All original QR boxes are placed in the lower half of a product cell,
        # with their center to the right of that cell's printed PLU.
        for item in native:
            cx, cy = item.center
            width = item.bounds[2] - item.bounds[0]
            height = item.bounds[3] - item.bounds[1]
            is_qr_slot = max(width, height) <= 64 and any(
                58 < cx - label["x"] < 115 and -35 < cy - label["y"] < 8 for label in labels)
            (likely_qr if is_qr_slot else likely_photo).append(item)
        if len(likely_qr) != len(labels):
            raise ValueError(f"Unexpected QR geometry on page {page_number}: {len(likely_qr)} symbols for {len(labels)} labels")
        for label in labels:
            plu, x, y = label["plu"], label["x"], label["y"]
            product = normalized_label(label["parts"])
            symbol = best(likely_qr, lambda item: 58 < item.center[0] - x < 115 and -35 < item.center[1] - y < 8,
                          lambda item: abs(item.center[0] - x - 90) + abs(item.center[1] - y + 18), plu)
            sx, sy = symbol.center
            photo = best(likely_photo, lambda item: abs(item.center[0] - x - 55) <= 36 and 55 < item.center[1] - sy < 122,
                         lambda item: abs(item.center[0] - x - 55) + abs(item.center[1] - sy - 86), plu)
            source = image_source(path, page_number, (min(x, photo.bounds[0]), symbol.bounds[1],
                                                      max(photo.bounds[2], symbol.bounds[2]), photo.bounds[3]))
            source["printedPluBaselinePoints"] = [round(x, 3), round(y, 3)]
            photo_entry = asset_record(f"photo:pick:{plu}", product, ASSETS / "products" / f"pick-{plu}.png",
                                       image_source(path, page_number, photo.bounds, photo), readable_photo(photo),
                                       "NATIVE_PDF_IMAGE_WITH_PLACEMENT_ORIENTATION", "EXACT_IDENTIFIER_MATCH")
            photo_entry.update(plu=plu, identityEvidence=source,
                               nativePixelWidth=photo.image.width, nativePixelHeight=photo.image.height)
            symbol_entry = asset_record(f"qr:pick:{plu}", product, ASSETS / "qr" / f"pick-{plu}.png",
                                        image_source(path, page_number, symbol.bounds, symbol), symbol.image.convert("RGB"),
                                        "NATIVE_PDF_IMAGE", "EXACT_IDENTIFIER_MATCH")
            result = decode(symbol.image)
            symbol_entry.update(printedPlu=plu, identityEvidence=source, decodedPayload=result.text if result else None,
                                decodedPayloadHex=result.bytes.hex() if result else None,
                                payloadType=payload_type(result) if result else None,
                                decodeStatus="DECODED" if result else "UNVERIFIED",
                                payloadEqualsPrintedPlu=result.text == plu if result else None,
                                authorization="PRIVATE_REFERENCE_ONLY")
            products.append({"plu": plu, "productName": product, "source": source,
                             "photoId": photo_entry["id"], "qrId": symbol_entry["id"]})
            photos.append(photo_entry)
            symbols.append(symbol_entry)
        if likely_photo or likely_qr:
            raise ValueError(f"Unassigned image on page {page_number}")
    if tuple(page_counts) != REVIEWED_PAGE_COUNTS or len({item["plu"] for item in products}) != len(products):
        raise ValueError("Printed product identities disagree with the reviewed page coverage")
    return products, photos, symbols, page_counts


def extract_sandwich_catalog(path):
    reader = PdfReader(path)
    introduction = reader.pages[0].extract_text()
    body = introduction[introduction.index("Продажная PLU"):introduction.index("Ингредиенты\nВсю")]
    rows = list(re.finditer(r"(?m)^([0-9]{8})\s+([^\n]*(?:\n[^0-9\n][^\n]*)*?)\s+(\d+г)\s+(\d+)\s+([0-9]{8})\s+(.+?)(?=\n[0-9]{8} |\Z)",
                           body, flags=re.DOTALL))
    if len(rows) != 4:
        raise ValueError(f"Expected four sandwich introduction rows, extracted {len(rows)}")
    products = []
    for row_number, row in enumerate(rows, 1):
        plu, title, mass, price, replaced_plu, replaced_name = row.groups()
        products.append({"plu": plu, "productName": " ".join((title + " " + mass).split()),
                         "salesMassObservation": {"raw": mass, "unit": "g", "grams": int(mass.removesuffix("г")), "basis": "SALE_NAME_HEADER"},
                         "salePriceObservation": {"raw": price, "value": int(price), "currency": "RUB", "currentPriceVerified": False},
                         "replacesPrintedPlu": replaced_plu, "replacedProductRaw": " ".join(replaced_name.split()),
                         "source": {"filename": path.name, "sourcePath": relative(path), "pageNumber": 1,
                                    "section": "Вводимый ассортимент", "row": row_number},
                         "approvalStatus": UNAPPROVED})
    program_page = reader.pages[1].extract_text().split("SAP Название\n", 1)[1].split("Приготовление сэндвичей", 1)[0].strip()
    store_rows = re.findall(r"(?m)^([A-Z]?[0-9]{3,4}) ([\s\S]*?)(?=\n[A-Z]?[0-9]{3,4} |\Z)", program_page)
    if len(store_rows) != 21 or len({code for code, _ in store_rows}) != 21:
        raise ValueError("The address-program list does not contain the 21 reviewed distinct SAP rows")
    stores = [{"sapCode": code, "storeName": " ".join(name.split()), "scope": "SANDWICH_ADDRESS_PROGRAM",
               "clusterMembership": None, "currentEligibilityVerified": False,
               "source": {"filename": path.name, "sourcePath": relative(path), "pageNumber": 2,
                          "section": "Адресная программа", "row": index}}
              for index, (code, name) in enumerate(store_rows, 1)]
    return {"formatVersion": 1, "approvalStatus": UNAPPROVED, "records": products, "addressProgramStores": stores,
            "introductionDateObservation": {"raw": "ориентировочно с 13 июля 2026", "date": "2026-07-13", "status": "TENTATIVE_SOURCE_DATE"}}


def rendered_crop(page, rectangle):
    # Crop data use a page-top origin, matching the original visual review.
    x0, top, x1, bottom = rectangle
    width, height = page.get_size()
    image = page.render(scale=3, crop=(x0, height - bottom, width - x1, top)).to_pil()
    return image.convert("RGB"), (x0, height - bottom, x1, height - top)


def extract_manual_photos(sandwich_path, shawarma_path, sandwich):
    products = {item["plu"]: item["productName"] for item in sandwich["records"]}
    selections = {
        sandwich_path: [(4, (241, 115, 368, 178), "78038277", []), (4, (707, 107, 841, 169), "78038274", []),
                        (5, (248, 111, 378, 177), "78038276", []), (5, (704, 110, 838, 173), "78038275", [])],
        shawarma_path: [(1, (38, 42, 127, 165), "chicken", ["78037930", "78037929"]),
                        (1, (27, 463, 154, 578), "mini", ["78037928", "78037927"]),
                        (2, (29, 49, 162, 174), "spicy", ["78039479", "78039481"]),
                        (2, (29, 510, 157, 628), "cheese", ["78039478", "78039480"])],
    }
    variants = {"chicken": "Шаурма/шаверма с курицей, 220 гр", "mini": "Шаурма/шаверма мини, 170 гр",
                "spicy": "Шаурма/шаверма острая с халапеньо, 216 гр", "cheese": "Шаурма/шаверма сырная с чеддером, 216 гр"}
    rows = []
    for path, group in selections.items():
        with pdfium.PdfDocument(path) as reader:
            for page_number, box, identifier, candidates in group:
                page = reader[page_number - 1]
                try:
                    photo, bounds = rendered_crop(page, box)
                finally:
                    page.close()
                exact = identifier in products
                row = asset_record(f"photo:manual:{identifier}", products.get(identifier) or variants[identifier],
                                   ASSETS / "products" / f"manual-{identifier}.png", image_source(path, page_number, bounds),
                                   photo, "LOCAL_RENDER_CROP", "SOURCE_SUPPORTED_MATCH" if exact else "AMBIGUOUS_MATCH")
                row.update(plu=identifier if exact else None, candidatePlus=candidates,
                           identityEvidence="Manual p1 introduction table and same named recipe panel" if exact
                           else "Combined Шаурма/шаверма heading; two distinct pick-list PLUs")
                rows.append(row)
    return rows


def create_contact_sheet(photos):
    columns, tile_width, tile_height = 7, 180, 135
    rows = math.ceil(len(photos) / columns)
    sheet = Image.new("RGB", (columns * tile_width, rows * tile_height), "#ffffff")
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.load_default(size=13)
    for index, photo in enumerate(photos):
        left, top = index % columns * tile_width, index // columns * tile_height
        with Image.open(ROOT / photo["path"]) as original:
            thumb = ImageOps.contain(original, (tile_width - 12, 96), Image.Resampling.LANCZOS)
            sheet.paste(thumb, (left + (tile_width - thumb.width) // 2, top + (96 - thumb.height) // 2 + 5),
                        thumb.getchannel("A") if "A" in thumb.getbands() else None)
        label = photo.get("plu") or " / ".join(photo["candidatePlus"])
        draw.text((left + 6, top + 104), label, font=font, fill="#17212d")
        badge = "manual (candidate)" if photo["matchStatus"] == "AMBIGUOUS_MATCH" else f"PDF p{photo['source']['pageNumber']}"
        draw.text((left + 6, top + 118), badge, font=font, fill="#425169")
    path = ASSETS / "product-photo-contact-sheet.png"
    sheet.save(path, format="PNG", optimize=False, compress_level=9)
    return {"path": relative(path), "sha256": sha(path), "pixelWidth": sheet.width, "pixelHeight": sheet.height}


def main():
    pick_path, sandwich_path, shawarma_path = map(input_file, (PICK, SANDWICH, SHAWARMA))
    products, photos, symbols, page_counts = extract_pick_list(pick_path)
    sandwich = extract_sandwich_catalog(sandwich_path)
    photos.extend(extract_manual_photos(sandwich_path, shawarma_path, sandwich))
    contact = create_contact_sheet(photos)
    write(EXTRACTED / "pick-list.json", {"formatVersion": 1, "approvalStatus": UNAPPROVED,
          "productRowsByPage": dict(enumerate(page_counts + [0, 0], 1)), "records": products})
    write(EXTRACTED / "sandwich-products.json", sandwich)
    write(RECONCILED / "image-manifest.json", {"formatVersion": 1, "approvalStatus": UNAPPROVED,
          "contactSheet": contact, "summary": {"photos": len(photos), "verifiedPhotoPlus": len({row['plu'] for row in photos if row['plu']}),
          "matchStatuses": dict(Counter(row["matchStatus"] for row in photos))}, "records": photos})
    write(RECONCILED / "qr-manifest.json", {"formatVersion": 1, "approvalStatus": UNAPPROVED,
          "authorization": "PRIVATE_REFERENCE_ONLY", "summary": {"symbols": len(symbols),
          "decodeStatuses": dict(Counter(row["decodeStatus"] for row in symbols)),
          "payloadTypes": dict(Counter(str(row["payloadType"]) for row in symbols)),
          "matchesPrintedPlu": sum(row["payloadEqualsPrintedPlu"] is True for row in symbols)}, "records": symbols})
    print(f"Extracted {len(products)} pick-list rows, {len(sandwich['records'])} sandwich sale records, "
          f"{len(sandwich['addressProgramStores'])} program rows, {len(photos)} photos, and {len(symbols)} original QR symbols")


if __name__ == "__main__":
    main()
