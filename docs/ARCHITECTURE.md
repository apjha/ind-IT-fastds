# Architecture

## Principles

1. **Static and offline.** Plain HTML, CSS and JavaScript as classic `<script>` tags. Opens from `file://` or GitHub Pages with no build step. That rules out ES modules and `fetch()` of local JSON, so data is kept in `.js` files that set globals.
2. **Private by construction.** No server, analytics, CDN or runtime network calls. Uploaded files are read with `FileReader` and kept only in memory.
3. **Rules are data, cited.** Tax rules (slabs, thresholds, deadlines, FAST-DS conditions) live in `data/` and each rule lists the ids of its sources in `data/sources.js`. The UI renders those as links, with an "unverified" badge until someone has checked the link.
4. **Explain everything.** Every section has a "What is this?" help panel (`<details class="help">`) and a worked example.

## Folders

| Path | What it holds |
| --- | --- |
| `index.html` | Landing page |
| `fastds/` | FAST-DS 2026 guide, eligibility checker, past-ITR checker |
| `calculator/` | Income tax calculator, Form 16 pre-fill, advance tax planner |
| `assets/css/style.css` | Shared styles (light and dark) |
| `assets/js/common.js` | `window.TaxUI`: source links, file reading, rupee formatting |
| `data/sources.js` | `window.TAX_SOURCES`: registry of official sources |
| `data/sources-tax.js` | Adds the calculator's sources to `window.TAX_SOURCES` |
| `data/tax-2026-27.js` | `window.TAX_RULES_2026_27`: slabs, rebate, surcharge, deductions, capital gains, advance tax, with source ids |
| `assets/js/tax-engine.js` | `window.TaxEngine`: pure tax computation (both regimes), capital gains classification and loss set-off, advance tax and interest |
| `assets/js/form16-parse.js` | `window.Form16`: reads a Form 16 PDF in the browser (built-in `DecompressionStream`, no library) and finds amounts by label |
| `holdings/` | Share and mutual fund holdings page: reads a CAS (NSDL or CDSL), shows totals by type and account |
| `assets/js/cas-parse.js` | `window.CAS`: opens a CAS PDF (including password-protected) with PDF.js and reads holdings from the text lines |
| `assets/js/holdings.js` | `window.Holdings`: holdings file format, validation and summaries (see `docs/HOLDINGS-FORMAT.md`) |
| `assets/vendor/pdfjs/` | Mozilla PDF.js 3.11.174 legacy build, vendored unchanged (Apache-2.0). Only the holdings page loads it |
| `data/sources-holdings.js` | Adds CAS sources (SEBI, NSDL, CDSL) to `window.TAX_SOURCES` |
| `calculator/app.js` | Calculator page wiring: 7-step wizard, live ledger, segmented choices |
| `assets/css/theme-dusk.css`, `assets/js/wizard.js` | Shared Dusk theme and `window.Wizard` (stepper, step panels, segmented controls, sticky ledger / phone bottom sheet), used by both tool pages |
| `data/fastds-2026.js` | `window.FASTDS_RULES`: FAST-DS limits, rates, dates, with source ids |
| `assets/js/fastds-logic.js` | `window.FastDS`: pure FAST-DS logic (classification, totals, ITR JSON parsing) |
| `fastds/app.js` | FAST-DS page wiring |
| `data/shares-2026.js` | `window.SHARE_CHECKER`: made-up share examples, common situations, where to find figures, CA questions. Used by the page and the spreadsheet |
| `downloads/foreign-shares-fastds-checker.xlsx` | Excel version of the share checks, linked at the top of `fastds/`. Built by `scripts/build_shares_workbook.py`; never edit it by hand |
| `tests/` | Logic tests and fake fixtures. Run `node tests/fastds-logic.test.js`, `node tests/tax-engine.test.js`, `node tests/form16-parse.test.js`, `node tests/cas-parse.test.js`, `node tests/workbook.test.js` (Node 18+) |

## Reading password-protected PDFs

The CAS is encrypted with a password. Decrypting needs a real PDF engine, so the holdings page loads the vendored
PDF.js. Two details keep it working from `file://`:

- the 3.x **legacy** build is a classic script (4.x is ES modules only, which `file://` blocks);
- `pdf.worker.min.js` is loaded with a normal `<script>` tag, so PDF.js runs its parser on the page instead of
  fetching a Web Worker file.

The password is typed into a `type="password"` field, passed once to `pdfjsLib.getDocument`, then the field is
cleared. It is never stored, logged or put in a URL.

Browser check before changing the PDF reader: make a fake CAS PDF from `tests/fixtures/sample-cas-nsdl.txt`, encrypt
it (for example with Python `pypdf`, both `AES-256` and `RC4-128`), open `holdings/index.html` from disk, and confirm
that a wrong password is refused, the right one shows six holdings that match the statement totals, and the page
makes no network requests.

## Citing a source in a page

```html
<p data-sources="fastds-faq-cbdt notification-114-2026"></p>
```

`common.js` fills that element with links on page load. Add a pinpoint after a colon to cite a question, rule or form (underscores become spaces):

```html
<p data-sources="fastds-faq-cbdt:Q24,Q25 notification-114-2026:Rule_3"></p>
```

When you check a source, set `"verified": true` and `"checkedOn"` in `data/sources.js`.

## Share prices in other currencies

`FASTDS_RULES.currencies` in `data/fastds-2026.js` holds the rupees for **one** unit of each currency, with the source of the rate. The RSU and ESPP calculator uses one currency for all its lots. A currency without a published rate must be typed in: `FastDS.rupeeRate` returns 0 for it and never falls back to the dollar rate.

Saved entry files are version 2, which adds `lotPrice` (currency, high, low and rate). Version 1 files still load and are read as US dollars, including their `salePerShareUsd` field.

Version 3 adds each lot's type, funding and Schedule FA answers, and for income the currency, rate, amount reported, amount reinvested and Form 67. The old yes or no `offeredToTax` still loads.

## The page and the spreadsheet

Both decide in the same order:

- **Lots:** untaxed money (Category A) → in Schedule FA every year (nothing) → first bought in 2026 (not due yet) → only the AY 2026-27 return is wrong (revise it) → otherwise Category B.
- **Income:** nothing missing → FY 2025-26 (revise) → untaxed share benefit (ask a CA) → otherwise Category A.

After changing a rule, a rate or the examples:

1. Change `assets/js/fastds-logic.js` and the matching formulas in `scripts/build_shares_workbook.py`.
2. Run `python3 scripts/build_shares_workbook.py` (needs Node, `openpyxl` and LibreOffice).
3. Run `node tests/workbook.test.js`. It compares the spreadsheet's saved results with the page's logic and checks that the file holds only the examples.

The repository is public: never save a spreadsheet with real figures over this file.

## Labels on guide text

- `badge-unverified`: the rule or source has not been confirmed from an official publication.
- `badge-seen`: how the e-filing portal behaved when someone used it, with the month. It is not a rule.

## Which Act applies

- FY 2026-27 onwards: Income-tax Act, 2025.
- Past years (for example ITRs for AY 2024-25 to AY 2026-27): Income-tax Act, 1961.

Always name the Act next to a section number.

## Roadmap

1. Repository scaffold (this change)
2. FAST-DS 2026 guide, eligibility checker and past-ITR (Schedule FA / FSI) checker
3. FY 2026-27 income tax calculator with old vs new regime (done)
4. Form 16 pre-fill and advance tax planner (done)
5. Share and mutual fund holdings from the CAS (done)
6. Next: monthly salary grid, carried-forward losses, business income, relief under s. 157 (old 89)

## Adding a new tax year

Copy `data/tax-2026-27.js` to `data/tax-YYYY-YY.js`, change only what the Finance Act changed, cite the new sources, and add tests in `tests/tax-engine.test.js` with hand-worked examples.
