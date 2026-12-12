/* Sources for the holdings page (CAS statements). Appended to window.TAX_SOURCES.
   verified=true means a maintainer opened the link and checked it supports what the page says, on checkedOn. */
(function () {
  "use strict";
  var list = [
    {
      "id": "sebi-cas-2024",
      "title": "SEBI circular SEBI/HO/MRD/MRD-PoD-2/P/CIR/2024/93 (1 July 2024): Dispatch of Consolidated Account Statement (CAS) for all securities assets",
      "short": "SEBI CAS circular, 2024",
      "publisher": "Securities and Exchange Board of India",
      "url": "https://www.sebi.gov.in/legal/circulars/jul-2024/dispatch-of-consolidated-account-statement-cas-for-all-securities-assets_84514.html",
      "type": "circular",
      "verified": false,
      "note": "Circular number and date checked on 2026-12-12; the body (email as default mode) is from the linked PDF and press reports, not yet read by a maintainer."
    },
    {
      "id": "sebi-investor-cas",
      "title": "SEBI investor website: Consolidated Account Statement",
      "short": "SEBI: what is a CAS",
      "publisher": "Securities and Exchange Board of India",
      "url": "https://investor.sebi.gov.in/consolidated_account_statement.html",
      "type": "guide",
      "verified": true,
      "checkedOn": "2026-12-12",
      "note": "A single statement of your mutual fund and demat holdings and transactions; update your PAN with your depository participant or broker to receive it."
    },
    {
      "id": "nsdl-know-your-cas",
      "title": "NSDL: Know your CAS (what it contains and how often it is sent)",
      "short": "NSDL: Know your CAS",
      "publisher": "National Securities Depository Limited",
      "url": "https://nsdl.com/investor/know-your-cas",
      "type": "guide",
      "verified": true,
      "checkedOn": "2026-12-12",
      "note": "Monthly if there was a transaction that month; half-yearly (September and March) if there were balances but no transactions; asset-wise summary across demat and mutual fund folios."
    },
    {
      "id": "cdsl-cas-faq",
      "title": "CDSL: CAS frequently asked questions",
      "short": "CDSL CAS FAQ",
      "publisher": "Central Depository Services (India) Limited",
      "url": "https://www.cdslindia.com/cas/faq.html",
      "type": "faq",
      "verified": false
    }
  ];
  window.TAX_SOURCES = (window.TAX_SOURCES || []).concat(list);
})();
