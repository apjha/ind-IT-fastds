/* Registry of legal and official sources. Every rule shown in the UI must cite ids from here.
   Kept as a classic script (not JSON + fetch) so the site works when opened from a local folder (file://). */
window.TAX_SOURCES = [
  {
    "id": "fastds-faq-cbdt",
    "title": "FAST-DS 2026: Frequently Asked Questions (CBDT)",
    "publisher": "Central Board of Direct Taxes",
    "url": "https://www.incometaxindia.gov.in/documents/81799/15520974/FAST-DS-FAQs.pdf",
    "type": "faq",
    "verified": false
  },
  {
    "id": "fastds-faq-efiling",
    "title": "What is Foreign Assets of Small Taxpayers - Disclosure Scheme, 2026? (e-filing portal FAQ)",
    "publisher": "Income Tax Department e-filing portal",
    "url": "https://www.incometax.gov.in/iec/foportal/newdownloads/form1/of%20fast-ds-faq",
    "type": "faq",
    "verified": false
  },
  {
    "id": "notification-114-2026",
    "title": "CBDT Notification No. 114/2026",
    "publisher": "Central Board of Direct Taxes",
    "url": "https://www.incometaxindia.gov.in/documents/d/guest/notification-no-114-2026-pdf",
    "type": "notification",
    "verified": false
  }
];
