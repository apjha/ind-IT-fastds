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
  },
  {
    "id": "rbi-reference-rates",
    "title": "RBI Reference Rate Archive (rates of 30 March 2026)",
    "short": "RBI reference rates",
    "publisher": "Reserve Bank of India",
    "url": "https://www.rbi.org.in/scripts/ReferenceRateArchive.aspx",
    "type": "rate",
    "verified": true,
    "checkedOn": "2026-12-24",
    "note": "Search 30/03/2026 to 31/03/2026. Rates for USD, GBP, EUR, JPY, AED and IDR on 30 March; no entry for 31 March."
  },
  {
    "id": "bma-section-42",
    "title": "Black Money Act, 2015, section 42 (penalty for not filing a return)",
    "short": "Black Money Act s.42",
    "publisher": "Income Tax Department",
    "url": "https://www.incometaxindia.gov.in/w/section-42-115",
    "type": "act",
    "verified": true,
    "checkedOn": "2026-12-24",
    "note": "Proviso: does not apply to assets other than immovable property with a total value of up to ₹20 lakh."
  },
  {
    "id": "bma-section-43",
    "title": "Black Money Act, 2015, section 43 (penalty for not reporting foreign assets in a return)",
    "short": "Black Money Act s.43",
    "publisher": "Income Tax Department",
    "url": "https://www.incometaxindia.gov.in/w/section-43-114",
    "type": "act",
    "verified": true,
    "checkedOn": "2026-12-24",
    "note": "Same ₹20 lakh proviso as section 42."
  },
  {
    "id": "fastds-helpdesk-20-lakh",
    "title": "Press report of a FAST-DS help desk reply on the ₹20 lakh relief (18 Dec 2026)",
    "short": "Taxscan report of a help desk reply",
    "publisher": "Taxscan (news site, not official)",
    "url": "https://www.taxscan.in/income-tax/fast-ds-clarification-explains-60-outflow-for-undisclosed-foreign-income-under-category-a-20-lakh-non-immovable-asset",
    "type": "press",
    "verified": false,
    "note": "Reports that the relief also covers foreign shares and is tested for each year. No CBDT publication saying this was found on 24 Dec 2026."
  },
  {
    "id": "bma-20-lakh-start-date",
    "title": "Article on the Budget 2024 change to sections 42 and 43 of the Black Money Act",
    "short": "TaxGuru article on the 2024 change",
    "publisher": "TaxGuru (not official)",
    "url": "https://taxguru.in/income-tax/budget-2024-amends-penalty-undisclosed-foreign-income-assets-itr.html",
    "type": "press",
    "verified": false,
    "note": "Says the ₹20 lakh wording applies from 1 October 2024, and that the earlier relief covered only bank accounts up to ₹5 lakh. Replace with an official source when one is found."
  },
  {
    "id": "ais-foreign-assets",
    "title": "Income Tax Department note on foreign asset information in AIS (July 2026)",
    "short": "Department note on AIS",
    "publisher": "Income Tax Department e-filing portal",
    "url": "https://www.incometax.gov.in/iec/foportal/sites/default/files/2026-07/Annexure.pdf",
    "type": "guidance",
    "verified": true,
    "checkedOn": "2026-12-24",
    "note": "Where to download the Foreign Assets Information report, which calendar years it shows, and that it is not a complete record."
  },
  {
    "id": "ita-1961-section-234i",
    "title": "Income-tax Act, 1961, section 234-I (fee for a late revised return)",
    "short": "Income-tax Act, 1961 s.234-I",
    "publisher": "Income Tax Department",
    "url": "https://wm.incometaxindia.gov.in/w/section-234i",
    "type": "act",
    "verified": true,
    "checkedOn": "2026-12-24",
    "note": "₹1,000 if total income is up to ₹5 lakh, otherwise ₹5,000. Inserted by section 16 of the Finance Act, 2026."
  },
  {
    "id": "schedule-fa-guide",
    "title": "Step-by-step guide to Schedules FSI, TR and FA (e-filing portal, March 2026)",
    "short": "Department guide to Schedule FA",
    "publisher": "Income Tax Department e-filing portal",
    "url": "https://www.incometax.gov.in/iec/foportal/sites/default/files/2026-03/Step%20by%20Step%20Guide%20FA%20FSI.pdf",
    "type": "guidance",
    "verified": true,
    "checkedOn": "2026-12-25",
    "note": "Schedule FA covers assets held at any time in the calendar year ending 31 December. AY 2025-26 covers 1 January to 31 December 2024."
  },
  {
    "id": "ita-rule-128",
    "title": "Income-tax Rules, 1962, rule 128 (foreign tax credit and Form 67)",
    "short": "Income-tax Rules, 1962 r.128",
    "publisher": "Income Tax Department",
    "url": "https://www.incometaxindia.gov.in/w/rule-128-1",
    "type": "rule",
    "verified": true,
    "checkedOn": "2026-12-25",
    "note": "Sub-rules (8) and (9): credit is allowed on furnishing Form 67, due by the end of the assessment year."
  },
  {
    "id": "itr2-validation-rules-2026-27",
    "title": "e-Filing validation rules for ITR-2, AY 2026-27",
    "short": "ITR-2 validation rules",
    "publisher": "Central Board of Direct Taxes",
    "url": "https://www.incometax.gov.in/iec/foportal/sites/default/files/2026-05/CBDT__e-Filing_ITR%202_Validation%20Rules_AY%202026-27_V1.0.pdf",
    "type": "guidance",
    "verified": true,
    "checkedOn": "2026-12-24",
    "note": "Rules 694 and 695 apply the section 234-I fee to revised returns filed after 31/12/2026."
  }
];
