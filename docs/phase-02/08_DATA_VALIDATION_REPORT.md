# 08 · Data validation

The local pipeline and the recorded validation command both exited **0**. The suite executed **24** automated checks with **24 PASS**, **0 FAIL**, and **2 SKIP**. V25 and V26 require current store assignment evidence and documented owner approval. The stage gate rechecked all 14 original file digests and 15 Phase 01 report digests. It validated parseability, route identity preservation, source locators, material scope, commercial identifiers, assortment set inclusion, all 140 asset paths and hashes, the critical conflict exclusions and pilot digest. V23 regenerated the legacy and derived JSON and compared bytes. A second full run confirmed byte equality for all 22 staging JSONs. The final gate also parsed the two JSON reports, checked Python syntax, verified Phase 02 report links and reconciled physical pages with the source register. [Executed results](validation-results.json), [machine-readable phase summary](phase-02-summary.json).

## Reproduce the pipeline

From the workspace root, run the following command. Python 3.13 and Node 24 were used locally. `pypdf` 6.4.2 reads the PDFs. The private asset refresh uses `pypdfium2` 5.15.2, Pillow 12.1.0 and `zxing-cpp` 3.2.1. The workbook extractor uses Python's standard library.

```powershell
python -B tools/data/run_phase2.py
```

The runner discovers and verifies the registered source paths, runs the legacy, workbook and PDF extraction, verifies or refreshes product assets, reconciles identities and conflicts, builds evidence and the pilot, and records the validation and summary. `--refresh-assets` forces fresh asset extraction. A failed stage returns a nonzero exit code and identifies the failing command.

The completed execution ran the following stage commands. The first verification was also run directly. PDF extraction, catalog reconciliation, evidence generation and validation were also run directly before the full pipeline. The verified asset reuse path ran in the full pipeline.

```powershell
python -B tools/data/source_recovery.py --verify
node tools/data/extract-legacy.cjs
python -B tools/data/extract_workbook.py
python -B tools/data/extract_pdfs.py
python -B tools/data/reconcile_catalog.py
python -B tools/data/review_conflicts.py
python -B tools/data/build_evidence.py
python -B tests/data/validate_phase2.py --record
```

`extract_pdfs.py --render-to` can create corrected, private review renders. The receipt examples are excluded from render export. `technical_card_transcriptions.py` provides reviewed data to the PDF script. `phase2_common.py` provides shared local I/O. `extract_product_assets.py` creates the private asset manifests, source crops, and contact sheet if refresh is required.

Phase 02.1 added `run_phase2.py` to handle stage ordering, nonzero exits, verified asset reuse, and the JSON summary. The PDF extractor's pick-list page labels were corrected against the physical pages. The existing validation thresholds and source checks were retained. No tested condition establishes current commercial eligibility or authorization to use preparation or safety values.
