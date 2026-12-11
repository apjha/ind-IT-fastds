/*
 * Income tax rules for FY 2026-27 (called "tax year 2026-27" in the Income-tax Act, 2025).
 * Section numbers are sections of the Income-tax Act, 2025 unless marked "1961".
 * Every block lists the source ids (data/sources.js, data/sources-tax.js) that support it.
 */
window.TAX_RULES_2026_27 = {
  label: "FY 2026-27 (tax year 2026-27, Income-tax Act, 2025)",
  fyStart: "2026-04-01",
  fyEnd: "2027-03-31",

  slabs: {
    sources: ["ita2025-s202", "finance-bill-2026"],
    // [upper limit of band, rate]. Last band has Infinity.
    newRegime: [[400000, 0], [800000, 0.05], [1200000, 0.10], [1600000, 0.15], [2000000, 0.20], [2400000, 0.25], [Infinity, 0.30]],
    old: {
      below60: [[250000, 0], [500000, 0.05], [1000000, 0.20], [Infinity, 0.30]],
      senior: [[300000, 0], [500000, 0.05], [1000000, 0.20], [Infinity, 0.30]],      // 60 to 79
      superSenior: [[500000, 0], [1000000, 0.20], [Infinity, 0.30]]                  // 80 and above
    }
  },

  rebate: {
    sources: ["ita2025-s156"],
    oldRegime: { incomeLimit: 500000, maxRebate: 12500 },                 // s. 156(1)
    newRegime: { incomeLimit: 1200000, maxRebate: 60000, marginalRelief: true }, // s. 156(2)
    // The rebate is set against tax at slab rates only, not against tax on gains under ss. 196/197/198 or crypto (s. 194).
    slabTaxOnly: true
  },

  surcharge: {
    sources: ["finance-bill-2026"],
    bands: [[5000000, 0.10], [10000000, 0.15], [20000000, 0.25], [50000000, 0.37]], // income above key -> rate
    newRegimeCap: 0.25,
    capitalGainsAndDividendCap: 0.15,
    cess: 0.04
  },

  salary: {
    sources: ["ita2025-s19"],
    standardDeduction: { newRegime: 75000, oldRegime: 50000 },
    familyPensionDeduction: { newRegime: 25000, oldRegime: 15000, fraction: 1 / 3 },
    professionalTaxOldOnly: true,
    // Employer contributions to PF + NPS + superannuation above this are a taxable perquisite (old s. 17(2)(vii), now s. 17).
    employerRetirementContributionLimit: 750000
  },

  hra: {
    sources: ["ita2025-hra"],
    metroPct: 0.50,
    otherPct: 0.40,
    metroCities: ["Mumbai", "Delhi", "Kolkata", "Chennai", "Bengaluru", "Hyderabad", "Pune", "Ahmedabad"],
    rentExcessOverSalaryPct: 0.10
  },

  allowances: {
    sources: ["rules2026-allowances"],
    childrenEducationPerMonthPerChild: 3000,
    hostelPerMonthPerChild: 9000,
    maxChildren: 2
  },

  houseProperty: {
    sources: ["ita2025-deductions", "ita2025-s202"],
    standardDeductionPct: 0.30,
    selfOccupiedInterestLimit: 200000,       // old regime only
    selfOccupiedInterestLimitPre1999: 30000,
    lossSetOffLimit: 200000                  // old regime; new regime cannot set off house-property loss against other heads
  },

  deductions: {
    sources: ["ita2025-deductions"],
    // Old regime (s. 123 etc., old 80C etc.)
    s123Limit: 150000,               // 80C group
    s124SelfExtraLimit: 50000,       // 80CCD(1B)
    combined80C80CCD1: 150000,
    employerNps: { newRegime: 0.14, oldPrivate: 0.10, oldGovt: 0.14 },   // of basic + DA, s. 124
    healthInsurance: { self: 25000, selfSenior: 50000, parents: 25000, parentsSenior: 50000, checkup: 5000 }, // s. 126
    s127: { normal: 75000, severe: 125000 },    // 80DD
    s128: { normal: 40000, senior: 100000 },    // 80DDB
    s134MaxPerYear: 60000,                      // 80GG
    s153: { savingsLimit: 10000, seniorLimit: 50000 }, // 80TTA / 80TTB
    s154: { normal: 75000, severe: 125000 }     // 80U
  },

  capitalGains: {
    sources: ["ita2025-s196", "ita2025-s197", "ita2025-s198", "capital-gains-holding", "cii-2026-27"],
    stcgListedRate: 0.20,               // s. 196
    ltcgRate: 0.125,                    // ss. 197, 198
    ltcgListedExemption: 125000,        // s. 198
    indexedPropertyRate: 0.20,          // s. 197(3), land/building bought before 23 Jul 2024
    indexationCutoff: "2024-07-23",
    vdaRate: 0.30,                      // crypto / virtual digital assets (old s. 115BBH)
    holdingMonths: { listed: 12, other: 24 },
    cii: {
      "2001-02": 100, "2002-03": 105, "2003-04": 109, "2004-05": 113, "2005-06": 117, "2006-07": 122,
      "2007-08": 129, "2008-09": 137, "2009-10": 148, "2010-11": 167, "2011-12": 184, "2012-13": 200,
      "2013-14": 220, "2014-15": 240, "2015-16": 254, "2016-17": 264, "2017-18": 272, "2018-19": 280,
      "2019-20": 289, "2020-21": 301, "2021-22": 317, "2022-23": 331, "2023-24": 348, "2024-25": 363,
      "2025-26": 376, "2026-27": 384
    }
  },

  advanceTax: {
    sources: ["advance-tax-2025"],
    threshold: 10000,                // s. 404: pay advance tax if tax after TDS is ₹10,000 or more
    instalments: [
      { due: "2026-06-15", cumulativePct: 0.15, safePct: 0.12 },
      { due: "2026-09-15", cumulativePct: 0.45, safePct: 0.36 },
      { due: "2026-12-15", cumulativePct: 0.75, safePct: 0.75 },
      { due: "2027-03-15", cumulativePct: 1.00, safePct: 1.00 }
    ],
    interestPerMonth: 0.01,
    s424PaidPctFloor: 0.90,          // old 234B: interest if paid < 90% of assessed tax
    seniorNoBusinessExempt: true
  }
};
