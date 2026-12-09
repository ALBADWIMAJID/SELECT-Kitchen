# 08 – Product images and QR codes

**VERIFIED.** The single available HTML source contains zero embedded product photographs and zero identified QR symbols or payload fields. The recursive workspace inventory found zero standalone image files and zero PDFs. Therefore zero product photo locations, zero PDF page regions and zero QR payloads could be verified. Local QR decoding had no candidate input. [Source inventory](01_SOURCE_INVENTORY.md).

| Asset or expected source | Product and PLU | Location | Extraction feasibility | QR status |
| --- | --- | --- | --- | --- |
| SELECT clover brand mark | Branding | `pamyatka-povara (6).html`, lines 169 and 1044 | Same inline vector design at both locations. Extractable as a vector if approved for reuse. | No QR symbol |
| Catalog and recipe emojis | Category and card symbols with no PLU attribute | HTML lines 217–225 and 228–649 | Unicode characters whose glyph appearance depends on the platform. | No QR symbol |
| Recipe directions referencing photos | Examples include rolls and baked rolls | HTML lines 210, 212, 429, 437, 461, 469 and 474 | Referenced visuals are absent from the HTML. | No available artifact to inspect |
| `Памятка_ассортимент_с_фото (1).pdf` | Product coverage and PLUs unknown | Missing PDF, page and region unknown | **UNVERIFIED.** Source resolution and format are unknown. | **UNVERIFIED.** Presence and payload unknown. |
| Remaining 11 expected PDFs | Unknown visual coverage. Four title-only product code candidates are listed in the [PDF register](06_PDF_SOURCE_ANALYSIS.md). | Missing PDFs | **UNVERIFIED.** | **UNVERIFIED.** |

## Inspection scope

The source inspection checked markup and script templates for image, SVG, canvas and iframe tags, image URI and CSS background references, and QR terminology. The two SVG occurrences are the SELECT clover. The iframe at HTML line 1239 points to a locally created blob URL and can show a PDF after a user imports it. It has no factory attachment. See HTML lines 1188–1246 and 1281–1291.

Once PDFs are available, record the exact filename, physical page, region or object identifier, pixel dimensions, product and verified PLU. Compare native image extraction with rendered cropping at intended display size. Use a local decoder on visible QR candidates, record decode confidence and whether the payload is a code, text, URL, or other format, and leave internal destinations unopened. Exclude unrelated screenshot contents from exports and keep protected payloads in the approved audit location.
