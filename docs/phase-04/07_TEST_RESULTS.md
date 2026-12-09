# Validation results

Executed on Windows with Node 24.11.1 and Chromium 145.0.7632.6. TypeScript, lint, deterministic review generation, original checksum verification, production build and the asset allowlist audit passed.

| Suite | Passed | Failed | Skipped |
|---|---:|---:|---:|
| Phase 02 source and data validation | 24 | 0 | 2 |
| Vitest contracts, migration, search and persistence | 41 | 0 | 0 |
| Playwright product, reference and accessibility flows | 24 | 0 | 0 |
| Total | 89 | 0 | 2 |

The existing skips require owner approval and current store assignment evidence. All 14 source digests and 15 Phase 01 report digests matched. During the work, two original PDFs disappeared from the workspace. The printer original was restored from the byte-identical release copy and the receipt original was restored from the verified download. Both matched the recorded intake digests.

The Phase 03 checks that rejected malformed identity data, tested persisted scale, exercised all original routes and kept raw workspace paths outside Vite remain covered. The old browser expectation that recipe details were unavailable was replaced with exact route, source step, review-state and identity assertions. The persistent identity snapshot still has the same strict policy. Authorized content uses the separate pinned management release. Candidate metadata and operational approval remain distinct. The build audit now checks a specific authorized asset manifest rather than requiring a four-file metadata-only build.

## Accessibility

Axe WCAG 2.2 AA checks found zero violations across nine screens at both 390 and 1440 px. Keyboard tests covered the skip link, search focus, clear, result navigation and back focus/scroll. Layout checks covered 320, 360, 375, 390, 414, 430, 768, 1024 and 1440 px, 100/115/130% scaling and a 200% reflow check at 320 px. Contrast samples include 13.91:1 body text, 5.97:1 secondary text on white, 8.27:1 primary action, 7.25:1 review text, 5.37:1 focus on ivory and 3.84:1 control borders on white. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

## Performance and output

| Metric | Phase 03 | Phase 04 |
|---|---:|---:|
| Full production assets | 136,049 B | 11,409,817 B |
| Indexed records | 174 | 192 |
| Local search p50, same workstation and ten queries | 0.0192 ms | 0.0404 ms |
| Local search p95 | 0.0407 ms | 0.0762 ms |
| Home first paint, 390 / 1440 px | 104 / 44 ms | 104 / 32 ms |
| Home LCP, 390 / 1440 px | 152 / 128 ms | 308 / 224 ms |
| Observed home layout shift | 0 / 0 | 0 / 0 |

The 235-file output contains 152,548 B JS, 17,746 B CSS, 59,948 B fonts, 1,315,684 B WebP, 64,540 B PNG QR, 6,355,280 B PDF, 3,438,640 B JSON and 5,431 B HTML and license. Images and documents dominate the growth and load as needed. One cold capture per width observed 312,332 bytes of transfer for the new home. The fixed-size frames had no observed layout shifts. Search timings use 20,000 calls after 1,000 warm-up calls. Startup figures are workstation observations. Build emitted the existing Zod optimizer annotation warnings.

All 66 exported QR PNGs decoded to their printed identifiers. All 12 PDF URLs responded and passed byte and file-type checks. A build served at `/kitchen/` loaded the actual photo, QR and document URLs. No public deployment or installed-PWA tests occurred.
