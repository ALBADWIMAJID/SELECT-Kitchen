# SELECT design system

## Identity and hierarchy

A forest-green shell marks navigation, warm ivory holds the reading surface, and neutral frames give the original food photographs room. Put the action or identifier first. Use native controls and consistent text hierarchy for short kitchen interactions.

## Colors

| Tokens | Values |
|---|---|
| Forest, accent, salmon, ivory | `#24583D`, `#72A83B`, `#D69389`, `#F7F5F0` |
| Surface, text, secondary, critical red | `#FFFFFF`, `#202820`, `#59675B`, `#B42318` |
| Rail, selected rail, rail label | `#173D2B`, `#365845`, `#D5E4D7` |
| Borders, control outline, image frame | `#DEDFD4`, `#788675`, `#EBE8DE` |
| Selected, hover, pressed, disabled | `#E4EDDD`, `#EDF2E8`, `#DCE8D5`, `#E2E4DD` |
| Review ink, review background, focus | `#63451B`, `#F6E8D2`, `#1C69A2` |

Green text on the selected surface represents selection or trusted source association. Review labels use an icon and explanatory text. Source-backed association is independent of permission to use an operational value.

## Typography

Golos Text variable Cyrillic and Latin WOFF2 is hosted in the app with its OFL license. The fallback is system-ui. At 100%, page titles are 28 px, product and recipe titles 24 px, section headings and quantities 20 px, reading text 16 px, steps 17 px, and metadata 13–14 px. Labels wrap and PLUs and quantities use tabular numbers. Text scale persists at 100%, 115% and 130%.

## Layout and geometry

Spacing uses a 4/8/12/16/20/24/32/40/48 px scale at the default text size. Radii are 8 px for small states, 10 px for controls and 14 px for cards. Surfaces use borders for separation. Product grids use one column at narrow widths, two columns from 360 px and three to four on desktop. Enlarged text can reduce the column count. Ingredient and recipe text keeps a readable measure. Wide source tables scroll within labelled regions.

Phones have a compact header with search and bottom navigation for Главная, Каталог, Рецепты and Ещё. Tablets and desktop widths from 740 px have a side rail. Navigation restores the result focus and scroll position when going back from a result. Safe-area insets protect the header and bottom navigation.

## Components and states

- Outline icons support familiar navigation and status cues. Decorative icons are hidden from assistive technology. Interactive controls have text labels or accessible names.
- Catalog photos use a stable 4:3 frame with containment. Home category photos use a shallower frame. Search uses small thumbnails, product detail uses the larger derivative, and only absent or failed assets show a placeholder.
- Cards are native links with full product names, PLU, category where available and relationship status. Product details provide PLU copy, original QR, favourite, source details and related cards.
- Search contains a labelled input, clear button, announced result count, type groups and exact-PLU badge. A matching document stays separate from a matching product.
- Form, category and assortment filters use native selects. Recipe sections and source details use headings and native disclosures. The existing controls provide the subsection behavior without a custom tab widget.
- Ingredient rows pair a readable name with the original quantity. Steps follow source order. The batch picker switches among actual source columns. Original QR codes sit in a white square frame with padding. Document rows provide local preview, native open and download.
- Loading has a short status message. Blank and missing data have contextual empty states. Invalid releases have a blocking error and retry. A compact review label appears throughout, and important conflicts are disclosed alongside the affected records.
- Primary input and button targets are at least 44 CSS pixels. Focus is visible, async status uses native live regions, and 150 ms color transitions respect reduced motion.

[Implemented components and accessibility checks](docs/phase-04/05_COMPONENT_INVENTORY.md)
