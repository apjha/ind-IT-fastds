# Income Tax FAST-DS (Beta)

A free, open-source, plain-language helper for individual taxpayers in India with primary aim to help with FAST-DS 2026 and also a generic Income Tax Calculator:

- **FAST-DS 2026 guide**: does the Foreign Assets of Small Taxpayers Disclosure Scheme, 2026 apply to your RSUs, ESPP shares, foreign bank or brokerage accounts, property abroad, insurance, pensions or other foreign assets? What must you disclose and what would you pay? A past-ITR checker reads your ITR JSON files and shows, year by year, whether each foreign asset was already declared in Schedule FA.
- **Excel version for shares**: [`downloads/foreign-shares-fastds-checker.xlsx`](downloads/foreign-shares-fastds-checker.xlsx) applies the same rules to RSU, ESPP and other listed foreign shares. It holds made-up examples only.
- **Income tax calculator**: FY 2026-27 under the Income-tax Act, 2025, old vs new regime, Form 16 pre-fill and an advance tax planner.
- **Holdings**: open the monthly Consolidated Account Statement (CAS) from NSDL or CDSL, even password-protected, and see all your shares and mutual funds across brokers in one view.

Every rate, threshold and deadline links to its official source (Act section, CBDT notification, circular or FAQ).

## Privacy

There is no server. Everything runs in your browser, and files you pick are never uploaded anywhere. You can download this repository and open `index.html` offline.

## Use it

- Online: via GitHub Pages (link to be added once enabled).
- Offline: download or clone this repository and open `index.html` in any modern browser. No install or build step.

## Disclaimer

This tool gives estimates to help you understand your position. It is not tax or legal advice. Check important decisions with a chartered accountant or the Income Tax Department before you file or pay.

## Credits

Inspired by the free Excel [Income Tax Calculator by Nithyanand Yeswanth](http://taxcalc.ynithya.com/). This project is an independent HTML reimplementation built from the law and official guidance, and is not affiliated with that work.

## Contributing

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Never commit real personal data (PAN, names, salaries, ITR or Form 16 files) to this repository.

## Third-party code

`assets/vendor/pdfjs/` is Mozilla PDF.js 3.11.174 (Apache-2.0), used only to open CAS PDFs in your browser.

## License

MIT, see [LICENSE](LICENSE).
