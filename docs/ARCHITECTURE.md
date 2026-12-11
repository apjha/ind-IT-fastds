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
| `data/fastds-2026.js` | `window.FASTDS_RULES`: FAST-DS limits, rates, dates, with source ids |
| `assets/js/fastds-logic.js` | `window.FastDS`: pure FAST-DS logic (classification, totals, ITR JSON parsing) |
| `fastds/app.js` | FAST-DS page wiring |
| `tests/` | Logic tests and fake fixtures. Run `node tests/fastds-logic.test.js` |

## Citing a source in a page

```html
<p data-sources="fastds-faq-cbdt notification-114-2026"></p>
```

`common.js` fills that element with links on page load. Add a pinpoint after a colon to cite a question, rule or form (underscores become spaces):

```html
<p data-sources="fastds-faq-cbdt:Q24,Q25 notification-114-2026:Rule_3"></p>
```

When you check a source, set `"verified": true` and `"checkedOn"` in `data/sources.js`.

## Which Act applies

- FY 2026-27 onwards: Income-tax Act, 2025.
- Past years (for example ITRs for AY 2024-25 to AY 2026-27): Income-tax Act, 1961.

Always name the Act next to a section number.

## Roadmap

1. Repository scaffold (this change)
2. FAST-DS 2026 guide, eligibility checker and past-ITR (Schedule FA / FSI) checker
3. FY 2026-27 income tax calculator with old vs new regime
4. Form 16 pre-fill and advance tax planner
