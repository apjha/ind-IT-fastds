/* Registry of legal and official sources. Every rule shown in the UI must cite ids from here.
   Kept as a classic script (not JSON + fetch) so the site works when opened from a local folder (file://).
   verified=true means someone opened the link and checked that it supports the rules that cite it. */
window.TAX_SOURCES = [
  {
    "id": "fastds-faq-cbdt",
    "title": "CBDT FAQs on FAST-DS 2026 (Q1-Q50)",
    "publisher": "Central Board of Direct Taxes",
    "url": "https://www.incometaxindia.gov.in/documents/81799/15520974/FAST-DS-FAQs.pdf",
    "type": "faq",
    "verified": false
  },
  {
    "id": "fastds-faq-supplementary",
    "title": "CBDT supplementary FAQs on FAST-DS (Q51-Q93, Nov 2026, copy hosted by a third party)",
    "publisher": "Central Board of Direct Taxes (third-party copy)",
    "url": "https://thetaxtalk.com/wp-content/uploads/2026/11/Supplementary-FAQs-FAST-DS.pdf",
    "type": "faq",
    "verified": false,
    "note": "Replace with the official incometaxindia.gov.in link once confirmed."
  },
  {
    "id": "fastds-faq-efiling",
    "title": "FAST-DS FAQ on the e-filing portal",
    "publisher": "Income Tax Department e-filing portal",
    "url": "https://www.incometax.gov.in/iec/foportal/newdownloads/form1/of%20fast-ds-faq",
    "type": "faq",
    "verified": false
  },
  {
    "id": "notification-114-2026",
    "title": "CBDT Notification No. 114/2026: FAST-DS Rules, 2026 and Forms 1-4",
    "publisher": "Central Board of Direct Taxes",
    "url": "https://www.incometaxindia.gov.in/documents/d/guest/notification-no-114-2026-pdf",
    "type": "notification",
    "verified": false
  },
  {
    "id": "finance-act-2026-ch4",
    "title": "Finance Act, 2026, Chapter IV (sections 130-144): FAST-DS 2026",
    "publisher": "Government of India",
    "url": "https://www.incometaxindia.gov.in/documents/81799/15520974/FAST-DS-FAQs.pdf",
    "type": "act",
    "verified": false,
    "note": "Links to the CBDT FAQs, which summarise the sections, until an official link to the Act text is added."
  },
  {
    "id": "efiling-portal",
    "title": "Income Tax e-filing portal (file Form 1 here)",
    "publisher": "Income Tax Department",
    "url": "https://www.incometax.gov.in/iec/foportal/",
    "type": "portal",
    "verified": false
  }
];
