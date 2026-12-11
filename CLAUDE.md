# ind-IT-fastds: working rules

This is a **public** repository. It holds a generic, free Indian income tax calculator and a FAST-DS 2026 guide for the general public.

## Hard rules

1. **No personal data, ever.** No real names, PANs, Aadhaar numbers, salaries, account numbers, ITR files, Form 16s or screenshots of them. Personal data lives only in the private repo `ind-IT-fastds-AJ`. Test fixtures must be obviously fake (PAN `ABCDE1234F`, name "Sample Taxpayer").
2. **Browser-only.** No backend, no analytics, no external network calls at runtime, no CDN scripts. Every uploaded file (ITR JSON, Form 16 PDF) is parsed in the browser and never leaves the device.
3. **Every rule has a source.** Each tax rate, threshold, deadline or eligibility condition must link to its source (Act section, rule, CBDT notification or circular, official FAQ) via an entry in `data/sources.js`. If a source can't be verified, mark the entry `"verified": false` and show a visible "unverified" badge in the UI.
4. **Plain language first.** Write for someone who is not a tax expert. Every section gets a short "What is this?" help panel and an example.
5. **Not tax advice.** Keep the disclaimer on every page.

## Layout

- `index.html` landing page
- `fastds/` FAST-DS 2026 guide, eligibility checker and past-ITR checker
- `calculator/` income tax calculator (FY 2026-27 onwards)
- `assets/` shared CSS and JS (help panels, source links, file loading)
- `data/` rules and sources as `.js` data files, one file per tax year where rules change
- `docs/` architecture and contributor notes

## Tech

Plain HTML, CSS and vanilla JavaScript loaded as classic `<script>` tags. No build step: the site must work by opening `index.html` straight from a local folder (file://) or from GitHub Pages. Browsers block ES modules and `fetch()` of local files over file://, so data lives in `.js` files that set globals (for example `window.TAX_SOURCES`), not in `.json` files.

## Law references

From 1 April 2026 the Income-tax Act, 2025 replaces the Income-tax Act, 1961. FY 2026-27 calculations follow the 2025 Act; past-year checks (for example ITRs for AY 2024-25 to AY 2026-27) follow the 1961 Act. Always say which Act a section number belongs to.
