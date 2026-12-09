# Photography, QR and documents

The original 74 photos have two WebP derivatives each, limited in the longest dimension to 320 and 760 pixels. Existing resolution is preserved when a source is smaller. Catalog, product, search, home, assortment, pick-list and related-product views use verified image associations. Four source photos with ambiguous mappings can be inspected in Documents. They are reserved from automatic matching.

Five products lack an exact photo in the manifest. Their PLUs are 78038426, 78038428, 78038314, 4130566 and 4130670. Missing assets show a labelled state and network failures show a different message.

All 66 original QR files are copied byte for byte. The generated codes were decoded again with zxing-cpp and matched to the printed PLU. The viewer shows the exact product name and PLU and keeps the original quiet zone with background padding. The app provides a larger native image route without interpreting QR data as a navigation target.

The document library has 12 PDF entries and 31 pages. Eleven are identical to the originals. The receipt PDF contains sign-in and transaction screenshots. Its separate seven-page reference keeps the extracted page text and omits image objects and annotations. The original stays in the source folder for local verification and Git excludes it. The launcher offers a same-origin embedded preview, an open action and a download fallback.

[Exact asset coverage by PLU](coverage-matrix.json) · [PDF provenance](../phase-02/03_PDF_EXTRACTION.md)
