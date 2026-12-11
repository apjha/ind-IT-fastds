/* Registry of legal and official sources. Every rule shown in the UI must cite ids from here.
   Kept as a classic script (not JSON + fetch) so the site works when opened from a local folder (file://).
   verified=true means a maintainer opened the link and checked that it supports the rules that cite it,
   on the date in checkedOn.

   Citing a source in a page: <p data-sources="fastds-faq-cbdt:Q24,Q25 notification-114-2026:Rule 3"></p>
   The part after ":" is a pinpoint (question, rule or section) shown next to the link. */
window.TAX_SOURCES = [
  {
    "id": "fastds-faq-cbdt",
    "title": "CBDT FAQs on FAST-DS 2026",
    "short": "CBDT FAQs",
    "publisher": "Central Board of Direct Taxes",
    "url": "https://www.incometaxindia.gov.in/documents/81799/15520974/FAST-DS-FAQs.pdf",
    "type": "faq",
    "verified": true,
    "checkedOn": "2026-12-11",
    "note": "Questions 1 to 50. Covers dates (Q2-Q3), eligibility (Q6-Q8), limits and amounts (Q15-Q20), valuation (Q24-Q36), payment (Q41-Q44), immunity (Q47-Q48) and exclusions (Q50)."
  },
  {
    "id": "fastds-faq-supplementary",
    "title": "CBDT Supplementary FAQs on FAST-DS 2026 (20 Nov 2026)",
    "short": "Supplementary FAQs",
    "publisher": "Central Board of Direct Taxes",
    "url": "https://www.incometaxindia.gov.in/documents/d/guest/supplementary-faqs-fast-ds-pdf",
    "type": "faq",
    "verified": true,
    "checkedOn": "2026-12-11",
    "note": "Questions 51 to 93. Covers joint accounts (Q56-Q61), the USD rate (Q55), Black Money Act comparison (Q66), small bank accounts (Q67), revised returns (Q68), mixed funding (Q70-Q72), fractional shares (Q73), valuation tolerance (Q76-Q79), loans abroad (Q81), the single ₹1 lakh fee (Q82-Q83), foreign tax credit (Q87) and multi-year assets (Q93)."
  },
  {
    "id": "fastds-faq-efiling",
    "title": "FAQs on Form 1 of FAST-DS (e-filing portal)",
    "short": "e-filing Form 1 FAQs",
    "publisher": "Income Tax Department e-filing portal",
    "url": "https://www.incometax.gov.in/iec/foportal/newdownloads/form1/of%20fast-ds-faq?mobile-app=1",
    "type": "faq",
    "verified": true,
    "checkedOn": "2026-12-11",
    "note": "Menu path to file Form 1 (Q12), valuation reports to upload (Q24), resubmission until Form 2 is issued."
  },
  {
    "id": "notification-114-2026",
    "title": "CBDT Notification No. 114/2026 (14 Aug 2026): FAST-DS Rules, 2026 and Forms 1-4",
    "short": "FAST-DS Rules, 2026",
    "publisher": "Central Board of Direct Taxes",
    "url": "https://www.incometaxindia.gov.in/documents/d/guest/notification-no-114-2026-pdf",
    "type": "notification",
    "verified": true,
    "checkedOn": "2026-12-11",
    "note": "Rule 3 (valuation, including assets transferred before 31 Mar 2026 and reinvested proceeds), Rule 5 (declaration, 20% tolerance), Rule 7 (payment) and Forms 1-4."
  },
  {
    "id": "finance-act-2026-ch4",
    "title": "Finance Act, 2026, Chapter IV (sections 130-144): FAST-DS 2026",
    "short": "Finance Act, 2026",
    "publisher": "Government of India",
    "url": "https://www.incometaxindia.gov.in/documents/d/guest/notification-no-114-2026-pdf",
    "type": "act",
    "verified": false,
    "note": "Links to Notification 114/2026, which refers to sections 130-144 (for example section 133 for the Table and section 140 for exclusions), until an official link to the Act text is added."
  },
  {
    "id": "efiling-portal",
    "title": "Income Tax e-filing portal (file Form 1 under e-File > Income Tax Forms)",
    "short": "e-filing portal",
    "publisher": "Income Tax Department",
    "url": "https://www.incometax.gov.in/iec/foportal/",
    "type": "portal",
    "verified": true,
    "checkedOn": "2026-12-11"
  }
];
