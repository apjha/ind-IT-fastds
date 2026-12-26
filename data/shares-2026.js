/* Foreign shares under FAST-DS 2026: made-up examples, situations, and where to find each figure.
   Used twice, so the page and the spreadsheet cannot drift apart: by fastds/ and by scripts/build_shares_workbook.py.
   After a change, run the script again and commit the new spreadsheet.
   All people, companies, prices and amounts here are invented. Never put real records in this file.
   "sources" uses the data-sources format: ids from data/sources.js, with an optional pinpoint after ":". */
window.SHARE_CHECKER = {
  "examples": {
    "company": "Example Corp",
    "price": { "currency": "USD", "high": 110, "low": 90 },
    "lots": [
      { "label": "EX-1 RSU vest, shares kept", "type": "rsu", "acquired": "2023-06-15", "qty": 80, "costPerShare": 80, "costRate": 82, "status": "held", "funding": "taxed", "inScheduleFA": "none", "note": "Taxed through salary, never in Schedule FA." },
      { "label": "EX-2 Same vest, shares sold for tax", "type": "rsu", "acquired": "2023-06-15", "qty": 40, "costPerShare": 80, "costRate": 82, "status": "soldBefore", "sold": "2023-06-16", "salePerShare": 81, "funding": "taxed", "inScheduleFA": "none", "note": "Sell-to-cover. A separate row, because sold shares use the sale price." },
      { "label": "EX-3 ESPP purchase, fully reported", "type": "espp", "acquired": "2024-01-16", "qty": 50, "costPerShare": 85, "costRate": 83, "status": "held", "funding": "taxed", "inScheduleFA": "all", "note": "In Schedule FA every year, so nothing to do." },
      { "label": "EX-4 Shares from reinvested dividends", "type": "reinvested", "acquired": "2024-03-20", "qty": 5, "costPerShare": 90, "costRate": 83, "status": "held", "funding": "untaxed", "inScheduleFA": "none", "note": "The dividend was never reported, so these shares came from untaxed money." },
      { "label": "EX-5 RSU vest in 2025", "type": "rsu", "acquired": "2025-09-15", "qty": 30, "costPerShare": 95, "costRate": 88, "status": "held", "funding": "taxed", "inScheduleFA": "none", "note": "Only the AY 2026-27 return could have missed it." },
      { "label": "EX-6 ESPP shares sold in 2023", "type": "espp", "acquired": "2022-07-15", "qty": 60, "costPerShare": 70, "costRate": 79, "status": "soldBefore", "sold": "2023-11-10", "salePerShare": 105, "funding": "taxed", "inScheduleFA": "none", "note": "Gain was reported, the shares were not." },
      { "label": "EX-7 Bought while working abroad", "type": "shares", "acquired": "2021-03-10", "qty": 25, "costPerShare": 60, "costRate": 73, "status": "held", "funding": "nonresident", "inScheduleFA": "some", "note": "Kept after returning to India." },
      { "label": "EX-8 RSU vest in February 2026", "type": "rsu", "acquired": "2026-02-16", "qty": 20, "costPerShare": 98, "costRate": 90, "status": "held", "funding": "taxed", "inScheduleFA": "none", "note": "First due in the AY 2027-28 return." }
    ],
    "incomes": [
      { "label": "IX-1", "type": "dividend", "fy": "2022-23", "currency": "USD", "amountFx": 200, "rate": 80, "withheld": 50, "offered": "no", "form67": "no", "note": "Cash dividend, never reported." },
      { "label": "IX-2", "type": "dividend", "fy": "2023-24", "currency": "USD", "amountFx": 300, "rate": 83, "withheld": 75, "offered": "part", "offeredInr": 18675, "form67": "no", "note": "Only the amount after foreign tax ($225) was reported." },
      { "label": "IX-3", "type": "capgain", "fy": "2023-24", "currency": "USD", "amountFx": 2100, "rate": 83, "offered": "full", "form67": "na", "note": "Gain on EX-6, fully reported." },
      { "label": "IX-4", "type": "dividend", "fy": "2023-24", "currency": "USD", "amountFx": 450, "rate": 83, "offered": "no", "investedInr": 37350, "form67": "na", "note": "Bought the EX-4 shares, so it is counted there and not again here." },
      { "label": "IX-5", "type": "dividend", "fy": "2025-26", "currency": "USD", "amountFx": 340, "rate": 87, "offered": "no", "form67": "na", "note": "Latest year: revise the return." },
      { "label": "IX-6", "type": "perquisite", "fy": "2022-23", "currency": "USD", "amountFx": 500, "rate": 81, "offered": "no", "form67": "na", "note": "ESPP discount the employer did not tax." }
    ]
  },
  "situations": [
    { "event": "RSU vest or ESPP purchase, taxed through salary", "filed": "Shares in Schedule FA every year; dividends reported", "outcome": "Nothing to declare.", "route": "None", "pay": "₹0", "sources": "fastds-faq-supplementary:Q52" },
    { "event": "RSU vest or ESPP purchase, taxed through salary", "filed": "Shares missing from Schedule FA; dividends reported", "outcome": "The tax is paid. Only the reporting is missing.", "route": "Category B, option 4", "pay": "₹1 lakh once", "sources": "fastds-faq-supplementary:Q52,Q82,Q83" },
    { "event": "RSU vest or ESPP purchase, taxed through salary", "filed": "Shares missing from Schedule FA; dividends never reported", "outcome": "Two gaps: the shares, and the dividends as untaxed income. One Form 1 covers both.", "route": "Category B, option 4, and Category A, option 2", "pay": "₹1 lakh once, plus 60% of the dividends", "sources": "fastds-faq-supplementary:Q51,Q71" },
    { "event": "Dividends paid in cash", "filed": "Shares in Schedule FA; dividends never reported", "outcome": "Untaxed foreign income, however small.", "route": "Category A, option 2", "pay": "60% of the dividend before foreign tax", "sources": "fastds-faq-supplementary:Q51,Q87" },
    { "event": "Dividends reinvested in more shares", "filed": "Dividends never reported", "outcome": "The new shares came from untaxed money. Declare the shares and do not list the same dividend again.", "route": "Category A, option 1", "pay": "60% of the shares' value", "sources": "fastds-faq-supplementary:Q70,Q72" },
    { "event": "Dividends reported after foreign tax was taken off", "filed": "Amount after foreign tax reported; Form 67 not filed", "outcome": "The part withheld abroad was never reported.", "route": "Category A, option 2, on the missing part", "pay": "60% of the missing part", "sources": "ita-rule-128:sub-rules_(8)-(9) fastds-faq-supplementary:Q51,Q87" },
    { "event": "Shares vested or bought in calendar 2025", "filed": "Missing from Schedule FA of the AY 2026-27 return", "outcome": "That return can still be revised, by 31 March 2027.", "route": "Revised return", "pay": "No scheme payment", "sources": "fastds-faq-supplementary:Q68" },
    { "event": "Shares vested or bought from January to March 2026", "filed": "Not in any return yet", "outcome": "Schedule FA follows the calendar year, so they are first due in the AY 2027-28 return.", "route": "None yet", "pay": "₹0", "sources": "schedule-fa-guide" },
    { "event": "Shares sold in an earlier year", "filed": "Gain reported; shares never in Schedule FA", "outcome": "The reporting is missing for the years you held them. Value: higher of cost and sale price.", "route": "Category B, option 4", "pay": "₹1 lakh once", "sources": "notification-114-2026:Rule_3(2)" },
    { "event": "Shares sold in an earlier year", "filed": "Gain never reported", "outcome": "The gain is untaxed foreign income. The shares may be a second gap.", "route": "Category A, option 2 (gain)", "pay": "60% of the gain", "sources": "fastds-faq-supplementary:Q51" },
    { "event": "Shares bought from pay earned while non-resident", "filed": "Missing from Schedule FA after returning to India", "outcome": "The money was not taxable in India. Only the reporting is missing.", "route": "Category B, option 3", "pay": "₹1 lakh once", "sources": "notification-114-2026:Form_1" },
    { "event": "RSU vest or ESPP discount your employer did not tax", "filed": "Any", "outcome": "The benefit is salary from work in India, so it may not be foreign income at all. The FAQs do not cover this case.", "route": "Ask a CA", "pay": "Depends on the case", "sources": "fastds-faq-cbdt:Q14" },
    { "event": "RSUs not vested yet", "filed": "Any", "outcome": "They are not your shares yet. Report them from the year they vest. The FAQs do not discuss this, so confirm it with your CA.", "route": "None", "pay": "₹0", "sources": "" },
    { "event": "Any share, in a year you were non-resident or RNOR", "filed": "Not in Schedule FA", "outcome": "Schedule FA was not required for that year. Check your status one year at a time.", "route": "None for that year", "pay": "₹0", "sources": "fastds-faq-cbdt:Q6,Q7,Q8" }
  ],
  "figures": [
    { "need": "Shares you hold and held on each 31 December", "where": "Year-end account statements from your broker or share plan website", "use": "Your list of lots, and Schedule FA" },
    { "need": "Date, number of shares and cost of each vest or purchase", "where": "Release (vest) and purchase confirmations. Form 16 or payslips show the value taxed as salary", "use": "Lots" },
    { "need": "Shares sold to pay tax at vesting", "where": "The same release confirmations", "use": "A separate row with status \"Sold before 31 Mar 2026\"" },
    { "need": "Sales: date, number and price", "where": "Trade or order confirmations", "use": "Lots, and capital gains in Unreported income" },
    { "need": "Dividends before foreign tax, tax withheld, and whether they were reinvested", "where": "Dividend confirmations or the account's transaction export. For US shares, Form 1042-S also shows them", "use": "Unreported income, and lots bought with dividends" },
    { "need": "Highest and lowest price on 31 March 2026", "where": "Historical prices on the exchange's or broker's website", "use": "Share price" },
    { "need": "Rupee rate for 31 March 2026", "where": "Filled in for six currencies: RBI reference rate of 30 March 2026", "use": "Share price" },
    { "need": "What your past returns showed", "where": "E-filing portal: View Filed Returns, then Download JSON. ITR-1 and ITR-4 have no Schedule FA", "use": "\"In Schedule FA?\" and \"Shown in your return?\"" },
    { "need": "What the department already knows", "where": "AIS: Compliance Portal, Reports, Foreign Assets Information", "use": "A cross-check. It is not a complete list" }
  ],
  "questions": [
    "Does the ₹20 lakh relief remove the ₹1 lakh fee for my shares, and for which years? CBDT has confirmed it only for bank accounts.",
    "Which exchange rate should I use for unreported income: the rate when it was paid, or the 31 March 2026 rate?",
    "Which exchange rate should I use for the sale price of shares I sold before 31 March 2026?",
    "Should shares sold straight away to pay tax at vesting be listed as well as the shares I kept?",
    "Is cash waiting in my share plan account entered as a bank account (A1) or as another asset (A6)?",
    "Would an updated return (ITR-U) cost less than 60% for my unreported income?"
  ],
  "rules": [
    { "topic": "Last date", "rule": "File Form 1 by 31 December 2026.", "sources": "fastds-faq-cbdt:Q2,Q3" },
    { "topic": "Valuation date", "rule": "Everything is valued as on 31 March 2026.", "sources": "fastds-faq-cbdt:Q4" },
    { "topic": "Who can use it", "rule": "You were resident in India in the year the income arose or the asset was acquired. You can be non-resident now.", "sources": "fastds-faq-cbdt:Q6,Q7,Q8" },
    { "topic": "Category A", "rule": "Untaxed foreign income, and assets bought with it, even partly. 30% tax plus an equal additional amount, so 60%. Limit: ₹1 crore in total.", "sources": "fastds-faq-cbdt:Q15,Q17 fastds-faq-supplementary:Q70" },
    { "topic": "Category B", "rule": "Assets bought from taxed income, or income earned while non-resident, that were left out of Schedule FA. A flat ₹1 lakh for all assets and all years. Limit: ₹5 crore in total.", "sources": "fastds-faq-cbdt:Q16,Q19 fastds-faq-supplementary:Q82,Q83" },
    { "topic": "Listed shares you held", "rule": "Higher of cost and the average of the day's highest and lowest price on 31 March 2026. If there was no trading, use the last trading day before it.", "sources": "notification-114-2026:Rule_3(1) fastds-faq-cbdt:Q24,Q25" },
    { "topic": "Shares sold before 31 March 2026", "rule": "Higher of cost and sale price.", "sources": "notification-114-2026:Rule_3(2)" },
    { "topic": "Exchange rate", "rule": "RBI reference rate. None was published on 31 March 2026, so the 30 March rate is used. CBDT confirmed that date for US dollars; using it for other currencies is our reading.", "sources": "notification-114-2026:Rule_3(4) fastds-faq-supplementary:Q55" },
    { "topic": "No double counting", "rule": "Untaxed income that bought an asset you declare is not counted again as income.", "sources": "notification-114-2026:Rule_3(3) fastds-faq-supplementary:Q72" },
    { "topic": "Latest year", "rule": "Gaps in the AY 2026-27 return (FY 2025-26) can be fixed with a revised return by 31 March 2027. After 31 December 2026 it carries a fee of ₹1,000 or ₹5,000.", "sources": "fastds-faq-supplementary:Q68 ita-1961-section-234i" },
    { "topic": "Foreign tax credit", "rule": "None inside the scheme. In a normal return it depends on Form 67.", "sources": "fastds-faq-supplementary:Q87 ita-rule-128:sub-rules_(8)-(9)" },
    { "topic": "₹20 lakh relief", "rule": "The Black Money Act penalty does not apply to assets other than property worth up to ₹20 lakh in total. CBDT has said this removes the need to declare only for bank accounts. A press report says it covers shares too. Not settled.", "sources": "bma-section-43 fastds-faq-supplementary:Q67 fastds-helpdesk-20-lakh" },
    { "topic": "Immunity", "rule": "It covers only what you declare.", "sources": "fastds-faq-supplementary:Q53,Q54" }
  ]
};
