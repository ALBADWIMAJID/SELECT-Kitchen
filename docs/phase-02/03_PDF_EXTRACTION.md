# 03 · PDF extraction

The local extractor read 12 PDFs and 31 physical pages. It tried native text first, reviewed the six image-only technical cards using corrected landscape renders, and recorded a page-level inventory. The receipt pages were processed as informational reference text with example identifiers excluded. Source links were retained where documented and remained unopened. [Page inventory](../../data/staging/extracted/pdf-inspection.json), [technical cards](../../data/staging/extracted/technical-cards.json), [operational guides](../../data/staging/extracted/operational-guides.json).

| Source | Physical pages and extracted evidence |
|---|---|
| `78039348 Пицца Мексиканская 998г.pdf` | P. 1, whole recipe, 12 composition rows, 16 steps, finished mass total 0.998 kg. Header PLU and two per-portion yield fields blank. Dated 2025-11-28. |
| `78039349 Пицца Мексиканская кусок 123г.pdf` | P. 1, slice title, 12 composition rows, 16 whole-process steps, finished mass total 0.123 kg. Header PLU and two per-portion yield fields blank. The pictured subject is a whole pizza. Dated 2025-11-28. |
| `78039478 МЛ Шаурма сырная с чеддером 216г.pdf` | P. 1, printed PLU, eight composition rows, eight steps, and 0.216 kg production yield. Signed 2026-02-27. |
| `78039479 МЛ Шаурма острая с халапеньо 216г.pdf` | P. 1, printed PLU, eight composition rows, eight steps, and 0.216 kg production yield. Signed 2026-02-27. |
| `Перец зеленый сладкий зачищенный пф.pdf` | P. 1, gross 1.177 kg, net 1 kg, production yield 1 kg, cut and storage observations. Product PLU blank. Signed 2026-02-18. |
| `Перец халапеньо резаный пф.pdf` | P. 1, gross 2 kg, net 1 kg, production yield 1 kg. Code `3706452` is an input identifier. Product PLU blank. Signed 2025-11-10. |
| `Пик лист КОК.pdf` | Pp. 1–2 pizza, slices and К-пицца. P. 3 burgers and wrap variants. P. 4 rolls. P. 5 sets and other products. P. 6 label printing. P. 7 printer support. |
| `Памятка_ассортимент_с_фото (1).pdf` | Pp. 1–3 give low, base and high lists of 40, 55 and 63 positions. Printed names and list hierarchy are preserved. No printed PLUs. |
| `Мануал сэндвичи в КОК.pdf` | P. 1 sale triangle PLUs, prices, replaced positions and display. P. 2 address program and work order. P. 3 shelf ingredients. Pp. 4–5 illustrated assembly. |
| `Памятка по приготовлению шаурмы-шавермы.pdf` | P. 1 chicken and mini wraps. P. 2 cheese and spicy variants, including illustrated preparation and grill timing. |
| `Инструкция создание заявок на принтер.pdf` | P. 1 support request process. |
| `Как_создать_чек_по_заказу_инструкция_.pdf` | Pp. 1–3 scope and workflow choice, p. 4 automated route, pp. 5–6 manual route, p. 7 statuses and duplicate-receipt warning. |

The card review checked the physical p. 1 tables and their headings, preparation blocks, issuer and date fields. The technical files state company scope. Effective store coverage, an independent card revision field and authorization for the current pilot remain unavailable. TU amendments are kept as normative references. Visual transcriptions are tied to the exact source digest. Blank cells stay null. Grill timing described as `с двух сторон` remains subject to interpretation. Gross, net, component-finished mass, finished total or yield, and commercial portion mass retain their respective types. Conflicting percentages, cabbage descriptions and timing values remain evidence. [Conflict register](06_UPDATED_CONFLICT_REGISTER.md), [source recovery](01_SOURCE_RECOVERY.md).
