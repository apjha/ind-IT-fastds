/*
 * FAST-DS 2026 rules as data. Every value cites ids from data/sources.js.
 * Section numbers here are sections of the Finance Act, 2026 (Chapter IV) unless stated otherwise.
 */
window.FASTDS_RULES = {
  scheme: "Foreign Assets of Small Taxpayers - Disclosure Scheme, 2026",
  startDate: "2026-08-16",
  lastDateToDeclare: "2026-12-31",
  valuationDate: "2026-03-31",
  sources: {
    dates: ["notification-114-2026", "fastds-faq-cbdt"],
    eligibility: ["fastds-faq-cbdt"],
    categories: ["fastds-faq-cbdt", "notification-114-2026"],
    combine: ["fastds-faq-supplementary"],
    fee: ["fastds-faq-supplementary"],
    valuation: ["notification-114-2026", "fastds-faq-cbdt"],
    usdRate: ["fastds-faq-supplementary"],
    payment: ["notification-114-2026", "fastds-faq-cbdt"],
    immunity: ["fastds-faq-cbdt", "fastds-faq-supplementary"],
    exclusions: ["fastds-faq-cbdt", "fastds-faq-supplementary"],
    bmaComparison: ["fastds-faq-supplementary"],
    smallAccounts: ["fastds-faq-supplementary"],
    revisedReturn: ["fastds-faq-supplementary"]
  },

  // Category A: Sl. No. 1 of the Table in section 133.
  categoryA: {
    label: "Category A (Sl. No. 1)",
    plain: "Foreign income never offered to tax in India, or a foreign asset bought with such income (even partly).",
    limitInr: 10000000,        // ₹1 crore: assets (value on 31 Mar 2026) + income, combined
    taxRate: 0.30,             // 30% of value
    additionalRate: 1.00,      // plus an additional amount equal to 100% of that tax
    effectiveRate: 0.60
  },

  // Category B: Sl. No. 2 of the Table in section 133.
  categoryB: {
    label: "Category B (Sl. No. 2)",
    plain: "A foreign asset bought with income already taxed in India, or with income earned while non-resident, that you did not show in Schedule FA of your return.",
    limitInr: 50000000,        // ₹5 crore of assets
    flatFeeInr: 100000         // ₹1 lakh once, for all Category B assets and all years (Supp. FAQ Q82-Q83)
  },

  // What the same items could cost if found outside the scheme (Black Money Act, 2015), per Supp. FAQ Q66.
  withoutScheme: {
    categoryARate: 1.20,       // 30% tax + 90% penalty
    categoryBPenaltyPerAssetInr: 1000000   // up to ₹10 lakh per asset (BMA s.42/43)
  },

  // Supp. FAQ Q67: foreign bank accounts with aggregate balance up to ₹20 lakh, funded from disclosed money.
  smallBankAccountsInr: 2000000,

  // Supp. FAQ Q55: RBI reference rate of 30 Mar 2026 applies, as none was published on 31 Mar 2026.
  usdInrOnValuationDate: 94.6543,

  // Rule 7 and FAQ Q41-Q44: payment timeline after the Form 2 order.
  payment: {
    monthsAfterOrderMonth: 2,
    extraMonthsWithInterest: 2,
    interestPerMonth: 0.01
  },

  // Rule 5 / FAQ Q36, Supp. FAQ Q76-Q78: valuation tolerance for valuer-report assets (not bank accounts).
  valuationTolerance: 0.20
};
