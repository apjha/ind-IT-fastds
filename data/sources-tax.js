/* Sources for the income tax calculator (FY 2026-27 = tax year 2026-27).
   Appended to window.TAX_SOURCES so pages can cite them with data-sources="id".
   Kept in its own file so the calculator and the FAST-DS guide can be edited independently.
   verified=true means a maintainer opened the link and checked that it supports the rules that cite it. */
(function () {
  "use strict";
  var list = [
    {
      "id": "ita2025-s202",
      "title": "Income-tax Act, 2025, section 202: new tax regime (default) rates and conditions",
      "publisher": "Income Tax Department",
      "url": "https://www.incometaxindia.gov.in/w/section-202-78",
      "type": "act",
      "verified": true
    },
    {
      "id": "ita2025-s156",
      "title": "Income-tax Act, 2025, section 156: rebate (old s. 87A), ₹12,500 / ₹60,000 and marginal relief",
      "publisher": "Income Tax Department",
      "url": "https://www.incometaxindia.gov.in/w/section-156-88",
      "type": "act",
      "verified": true
    },
    {
      "id": "ita2025-s19",
      "title": "Income-tax Act, 2025, section 19: deductions from salary (standard deduction, professional tax, gratuity, leave encashment, commuted pension)",
      "publisher": "Income Tax Department",
      "url": "https://www.incometaxindia.gov.in/w/section-19-199",
      "type": "act",
      "verified": true
    },
    {
      "id": "ita2025-s196",
      "title": "Income-tax Act, 2025, section 196: short-term gains on listed equity (old s. 111A), 20%",
      "publisher": "Income Tax Department",
      "url": "https://www.incometaxindia.gov.in/w/section-196-76",
      "type": "act",
      "verified": true
    },
    {
      "id": "ita2025-s197",
      "title": "Income-tax Act, 2025, section 197: long-term capital gains (old s. 112), 12.5%, 20% indexed option for land/building bought before 23 July 2024",
      "publisher": "Income Tax Department",
      "url": "https://www.incometaxindia.gov.in/w/section-197-78",
      "type": "act",
      "verified": true
    },
    {
      "id": "ita2025-s198",
      "title": "Income-tax Act, 2025, section 198: long-term gains on listed equity (old s. 112A), 12.5% above ₹1.25 lakh",
      "publisher": "Income Tax Department",
      "url": "https://www.incometaxindia.gov.in/w/section-198-78",
      "type": "act",
      "verified": true
    },
    {
      "id": "finance-bill-2026",
      "title": "Finance Bill, 2026, First Schedule: slab rates, surcharge (10/15/25/37%, 15% cap on capital gains and dividends, 25% cap in new regime) and 4% cess",
      "publisher": "Income Tax Department",
      "url": "https://incometaxindia.gov.in/Budgets%20and%20Bills/2026/Finance_Bill-2026.pdf",
      "type": "act",
      "verified": true,
      "note": "Bill as introduced on 1 Feb 2026. The rates were enacted unchanged in the Finance Act, 2026, except a flat 12% surcharge on buyback gains, which this calculator does not model."
    },
    {
      "id": "ita2025-portal",
      "title": "Income-tax Act, 2025: full text on the Income Tax Department site",
      "publisher": "Income Tax Department",
      "url": "https://www.incometaxindia.gov.in/en/income-tax-act-2025",
      "type": "act",
      "verified": false
    },
    {
      "id": "ita2025-section-map",
      "title": "Concordance table: Income-tax Act, 1961 sections to Income-tax Act, 2025 sections",
      "publisher": "AAP Tax Law (third party)",
      "url": "https://www.aaptaxlaw.com/income-tax-act-2025/income-tax-act-1961-vs-2025-section-mapping-old-to-new.html",
      "type": "guide",
      "verified": false,
      "note": "Third-party mapping. Use it to find a section, then read the Act."
    },
    {
      "id": "ita2025-hra",
      "title": "HRA exemption under section 11 and Schedule III (Sl. 11) of the 2025 Act and rule 279 of the Income-tax Rules, 2026; 50% cities now include Bengaluru, Hyderabad, Pune, Ahmedabad",
      "publisher": "Taxmann (third party)",
      "url": "https://www.taxmann.com/post/blog/hra-exemption-calculation-income-tax-act-2025",
      "type": "guide",
      "verified": false
    },
    {
      "id": "rules2026-allowances",
      "title": "Income-tax Rules, 2026: new limits for children's education (₹3,000/month) and hostel (₹9,000/month) allowances, car perquisites",
      "publisher": "BDO India (third party)",
      "url": "https://www.bdo.in/en-gb/news/2026/hra-to-childrens-education-allowance-new-income-tax-rules-bring-relief-to-salaried-class",
      "type": "guide",
      "verified": false
    },
    {
      "id": "ita2025-deductions",
      "title": "Deductions under Chapter VIII of the 2025 Act (old 80C to 80U): sections 123 to 154, limits, old vs new regime",
      "publisher": "Taxmann (third party)",
      "url": "https://www.taxmann.com/post/blog/deductions-under-income-tax-act",
      "type": "guide",
      "verified": false
    },
    {
      "id": "advance-tax-2025",
      "title": "Advance tax under the 2025 Act: sections 403-408 (instalments), 424 (old 234B), 425 (old 234C)",
      "publisher": "TaxGuru (third party)",
      "url": "https://taxguru.in/income-tax/advance-tax-income-tax-act-2025-liability-due-dates-interest.html",
      "type": "guide",
      "verified": false
    },
    {
      "id": "cii-2026-27",
      "title": "CBDT Notification No. 85/2026: Cost Inflation Index for FY 2026-27 (384)",
      "publisher": "Central Board of Direct Taxes",
      "url": "https://www.incometaxindia.gov.in/w/notification-no.-85/2026-f.no.370149/112/2026-tpl-/-so-3889-e-cost-inflation-index-for-financial-year-2026-27",
      "type": "notification",
      "verified": false,
      "note": "The notice page confirms the notification; the value 384 is from press reports until the PDF is checked."
    },
    {
      "id": "capital-gains-holding",
      "title": "Capital gains: holding periods (12 months listed securities, 24 months others), specified mutual funds taxed at slab rates",
      "publisher": "ClearTax (third party)",
      "url": "https://cleartax.in/s/capital-gains-income",
      "type": "guide",
      "verified": false
    },
    {
      "id": "form16-traces",
      "title": "TRACES: how employers issue Form 16 (Part A and Part B)",
      "publisher": "Income Tax Department (TRACES)",
      "url": "https://www.tdscpc.gov.in/",
      "type": "portal",
      "verified": false
    },
    {
      "id": "nithya-taxcalc",
      "title": "Income Tax Calculator (Excel) by Nithyanand Yeswanth, the inspiration for this page",
      "publisher": "Nithyanand Yeswanth",
      "url": "http://taxcalc.ynithya.com/",
      "type": "guide",
      "verified": true
    }
  ];
  window.TAX_SOURCES = (window.TAX_SOURCES || []).concat(list);
})();
