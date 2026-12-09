# Design and release architecture

SELECT uses a forest-green navigation shell, warm surfaces, Golos Text and original food photography. The mobile app presents large touch targets and a four-item bottom bar. The desktop rail gives the catalog four columns at 1440 px and leaves recipe text at reading width. [Design tokens and components](../../DESIGN.md)

## Two different permissions

The application shows authorized source content for management review. The evidence still carries its original review and approval states. The interface discloses conflicting observations with the source locator, while preserving the original recipe independently of its commercial relationship. Access to the content grants no operational sign-off. The five critical conflicts remain listed in the [Phase 02 conflict register](../phase-02/06_UPDATED_CONFLICT_REGISTER.md).

## Data flow

The existing Zod-validated identity snapshot, native router, repository abstractions and IndexedDB remain in use. The management-review repository loads separately pinned content, validates schemas and checks catalog identities, card references, batch columns and asset associations. Product images use exact PLU links. The original observation journal is a separate file users can open from Documents. PDFs, full-size images and original QR assets load on demand. No frontend framework or backend was added.

The explicit asset directory is `app/review-public/review/`. The builder verifies upstream asset digests, generates WebP derivatives and copies the original QR PNGs. The build audit compares the output to the pinned release manifest and checks the exact file set and each review asset digest. Vite builds relative URLs, binds locally and leaves the original source folder unserved. Application text enters through native DOM APIs, and external source strings stay in reference text.

The receipt guide has a seven-page text-preserving PDF derivative. The captured phone, login and payment examples stay outside the release. The other 11 PDFs retain their original bytes. [Photo, QR and document validation](04_PHOTO_QR_INTEGRATION.md)
