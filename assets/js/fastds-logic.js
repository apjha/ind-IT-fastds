/*
 * FAST-DS 2026 logic. Pure functions, no DOM, so they can be tested in Node.
 * Classic script: exposes window.FastDS. Needs window.FASTDS_RULES (data/fastds-2026.js).
 */
(function (root) {
  "use strict";

  function rules() { return root.FASTDS_RULES; }

  // ---------- Asset and income types ----------

  var ASSET_TYPES = {
    rsu: "RSUs (restricted stock units) of a foreign employer",
    espp: "ESPP shares of a foreign employer",
    esop: "ESOPs / stock options of a foreign employer",
    shares: "Other foreign shares, ETFs or funds",
    brokerage: "Foreign brokerage or custodial account (cash balance)",
    bank: "Foreign bank account",
    property: "Immovable property abroad",
    insurance: "Foreign insurance policy with cash value",
    pension: "Foreign pension or retirement account (e.g. 401(k), superannuation)",
    crypto: "Crypto or digital assets held on a foreign exchange or wallet",
    loan: "Loan given to a person abroad",
    business: "Interest in a foreign company, firm, LLP or trust",
    other: "Other foreign asset (jewellery, art, vehicle, etc.)"
  };

  var INCOME_TYPES = {
    dividend: "Foreign dividends",
    interest: "Foreign interest",
    capgain: "Gains on sale of foreign shares or assets",
    rent: "Rent from property abroad",
    other: "Other foreign income"
  };

  var FUNDING = {
    taxed: "From income already taxed in India (e.g. salary in Form 16, RSU perquisite taxed by employer)",
    nonresident: "From income earned while I was a non-resident (not taxable in India then)",
    untaxed: "From income that was never offered to tax in India",
    mixed: "Partly from untaxed income, or I can't show the source"
  };

  var FA_STATUS = {
    all: "Yes, in every year's Schedule FA where it was required",
    some: "Only in some years",
    none: "Never",
    notsure: "Not sure"
  };

  // ---------- Valuation helpers ----------

  /** Quoted shares: higher of cost and (average of high and low on 31 Mar 2026) x quantity, converted to INR. */
  function valueQuotedShares(opts) {
    var qty = Number(opts.qty) || 0;
    var high = Number(opts.high) || 0;
    var low = Number(opts.low) || 0;
    var rate = Number(opts.usdInr) || rules().usdInrOnValuationDate;
    var cost = Number(opts.costInr) || 0;
    var market = qty * ((high + low) / 2) * rate;
    return { marketInr: market, costInr: cost, valueInr: Math.max(market, cost) };
  }

  // ---------- Classification ----------

  /**
   * Decide which category an asset falls in.
   * Returns { category: "A" | "B" | "none", reason, notes[] }.
   */
  function classifyAsset(asset) {
    var notes = [];
    var funding = asset.funding;
    var fa = asset.inScheduleFA;

    if (funding === "untaxed" || funding === "mixed") {
      if (funding === "mixed") notes.push("An asset bought even partly from untaxed money cannot use Category B (Supplementary FAQ Q70).");
      return { category: "A", reason: "Bought with income that was not taxed in India.", notes: notes };
    }

    if (fa === "all") {
      return { category: "none", reason: "Bought with taxed or non-resident income and already shown in Schedule FA. Nothing to declare for the asset itself.", notes: notes };
    }

    if (fa === "notsure") notes.push("Check your past returns' Schedule FA (use the past-ITR checker below). If it was shown every year, there is nothing to declare.");
    if (asset.type === "rsu" || asset.type === "esop") notes.push("If the perquisite on vesting or exercise was taxed through your salary (it appears in Form 16), the shares count as bought from taxed income.");
    if (asset.type === "espp") notes.push("ESPP shares bought from post-tax salary, with any discount taxed as a perquisite, count as bought from taxed income.");
    if (asset.type === "bank" || asset.type === "brokerage") notes.push("Foreign bank accounts are valued as the total of all deposits from opening to 31 Mar 2026, not the balance (Rule 3).");

    return { category: "B", reason: "Bought with taxed or non-resident income but not shown in Schedule FA every year.", notes: notes };
  }

  /** Foreign income not offered to tax falls under Category A, unless already offered. */
  function classifyIncome(item) {
    var notes = [];
    if (item.offeredToTax) {
      return { category: "none", reason: "Already offered to tax in your return.", notes: notes };
    }
    if (item.fy === "2025-26") {
      notes.push("For FY 2025-26 you can instead file a revised return by 31 Mar 2027 and pay normal tax on this income (Supplementary FAQ Q68). That is usually cheaper than 60%.");
    } else {
      notes.push("Discuss with a CA whether an updated return (ITR-U) for that year is cheaper than 60% under the scheme. No foreign tax credit is allowed against the scheme amount (Supplementary FAQ Q87).");
    }
    return { category: "A", reason: "Foreign income never offered to tax in India.", notes: notes };
  }

  /**
   * Gate questions. Returns a list of blocking problems (empty means you may use the scheme).
   * answers: { residentInYear: bool, pmla: bool, bmaConcluded: bool }
   */
  function eligibilityBlocks(answers) {
    var blocks = [];
    if (answers.residentInYear === false) blocks.push("You must have been resident in India in the year the income arose or the asset was acquired (FAQ Q6-Q8).");
    if (answers.pmla === true) blocks.push("Assets or income linked to proceeds of crime under PMLA proceedings cannot be declared (section 140).");
    if (answers.bmaConcluded === true) blocks.push("Items for which a Black Money Act assessment or penalty is already concluded cannot be declared (section 140, Supplementary FAQ Q64-Q65).");
    return blocks;
  }

  /** Summarise a full set of assets and income items into amounts payable. */
  function summarise(assets, incomes) {
    var R = rules();
    var out = {
      assets: [], incomes: [],
      totalA: 0, totalB: 0, countB: 0,
      eligibleA: true, eligibleB: true,
      payableA: 0, feeB: 0, payable: 0,
      withoutSchemeA: 0, withoutSchemeB: 0,
      bankTotalInr: 0, smallBankAccountsHint: false,
      warnings: []
    };

    (assets || []).forEach(function (a) {
      var c = classifyAsset(a);
      var v = Number(a.valueInr) || 0;
      out.assets.push({ asset: a, result: c, valueInr: v });
      if (c.category === "A") out.totalA += v;
      if (c.category === "B") { out.totalB += v; out.countB += 1; }
      if (a.type === "bank") out.bankTotalInr += v;
    });

    (incomes || []).forEach(function (i) {
      var c = classifyIncome(i);
      var v = Number(i.amountInr) || 0;
      out.incomes.push({ income: i, result: c, valueInr: v });
      if (c.category === "A") out.totalA += v;
    });

    out.eligibleA = out.totalA <= R.categoryA.limitInr;
    out.eligibleB = out.totalB <= R.categoryB.limitInr;
    if (!out.eligibleA) out.warnings.push("Category A items total more than ₹1 crore, so they cannot use the scheme. Speak to a CA.");
    if (!out.eligibleB) out.warnings.push("Category B assets total more than ₹5 crore, so they cannot use the scheme. Speak to a CA.");

    out.payableA = out.eligibleA ? out.totalA * R.categoryA.effectiveRate : 0;
    out.feeB = (out.eligibleB && out.countB > 0) ? R.categoryB.flatFeeInr : 0;
    out.payable = out.payableA + out.feeB;

    out.withoutSchemeA = out.totalA * R.withoutScheme.categoryARate;
    out.withoutSchemeB = out.countB * R.withoutScheme.categoryBPenaltyPerAssetInr;

    var onlyBankInB = out.assets.every(function (x) { return x.result.category !== "B" || x.asset.type === "bank"; });
    if (out.countB > 0 && onlyBankInB && out.bankTotalInr <= R.smallBankAccountsInr && out.totalA === 0) {
      out.smallBankAccountsHint = true;
    }
    return out;
  }

  // ---------- Dates ----------

  function daysUntil(isoDate, today) {
    var t = today ? new Date(today) : new Date();
    var d = new Date(isoDate + "T23:59:59+05:30");
    return Math.ceil((d - t) / 86400000);
  }

  // ---------- Past ITR (Schedule FA) parsing ----------

  var FA_SECTIONS = [
    { match: /foriegnbank|foreignbank/i, label: "A1: Foreign bank accounts" },
    { match: /custodial/i, label: "A2: Foreign custodial / brokerage accounts" },
    { match: /equitydebt/i, label: "A3: Foreign equity and debt interest (e.g. RSU/ESPP shares)" },
    { match: /cashvalueinsurance|insurance/i, label: "A4: Cash-value insurance or annuity" },
    { match: /financialinterest/i, label: "B: Financial interest in an entity" },
    { match: /immovable/i, label: "C: Immovable property" },
    { match: /othassets|otherassets/i, label: "D: Other capital assets" },
    { match: /signingauth/i, label: "E: Accounts with signing authority" },
    { match: /trust/i, label: "F: Trusts" },
    { match: /othsourcesinc|incoutsideindia/i, label: "G: Other income from outside India" }
  ];

  function findKey(obj, test, depth) {
    if (depth > 8 || obj === null || typeof obj !== "object") return undefined;
    var keys = Object.keys(obj);
    for (var i = 0; i < keys.length; i++) {
      if (test(keys[i])) return { key: keys[i], value: obj[keys[i]] };
    }
    for (var j = 0; j < keys.length; j++) {
      var found = findKey(obj[keys[j]], test, depth + 1);
      if (found) return found;
    }
    return undefined;
  }

  function collectArrays(obj, depth, out) {
    if (depth > 4 || obj === null || typeof obj !== "object") return out;
    if (Array.isArray(obj)) { out.push(obj); return out; }
    Object.keys(obj).forEach(function (k) { collectArrays(obj[k], depth + 1, out); });
    return out;
  }

  function flatten(obj, prefix, out, depth) {
    if (depth > 4 || obj === null || typeof obj !== "object") return out;
    Object.keys(obj).forEach(function (k) {
      var v = obj[k];
      if (v !== null && typeof v === "object") flatten(v, k, out, depth + 1);
      else out[(prefix ? prefix + "." : "") + k] = v;
    });
    return out;
  }

  /** Turn one Schedule FA row into a readable summary without exposing account numbers in full. */
  function summariseRow(row) {
    var flat = flatten(row, "", {}, 0);
    var name = "", country = "", values = [];
    Object.keys(flat).forEach(function (k) {
      var v = flat[k];
      var leaf = k.split(".").pop();
      if (!name && /name/i.test(leaf) && !/country/i.test(leaf) && typeof v === "string") name = v;
      if (!country && /country(name)?$/i.test(leaf) && typeof v === "string") country = v;
      if (typeof v === "number" && /(peak|closing|initial|value|balance|invest|amount|income|gross|proceeds)/i.test(leaf)) {
        values.push({ field: leaf, amount: v });
      }
    });
    return { name: name || "(no name field found)", country: country, values: values };
  }

  /**
   * Parse an ITR JSON export (as downloaded from the e-filing portal).
   * Returns { form, assessmentYear, residentialStatus, hasScheduleFA, faSections[], hasScheduleFSI, hasScheduleTR }.
   */
  function parseItrJson(json) {
    var root = json && json.ITR ? json.ITR : json;
    var form = "";
    if (root && typeof root === "object") {
      var formKey = Object.keys(root).filter(function (k) { return /^ITR\d/i.test(k); })[0];
      if (formKey) { form = formKey; root = root[formKey]; }
    }
    var ay = findKey(root, function (k) { return /^AssessmentYear$/i.test(k); }, 0);
    var res = findKey(root, function (k) { return /^Res(idential)?Status$/i.test(k); }, 0);
    var fa = findKey(root, function (k) { return /^ScheduleFA$/i.test(k); }, 0);
    var fsi = findKey(root, function (k) { return /^ScheduleFSI$/i.test(k); }, 0);
    var tr = findKey(root, function (k) { return /^ScheduleTR1?$/i.test(k); }, 0);

    var sections = [];
    if (fa && fa.value && typeof fa.value === "object") {
      Object.keys(fa.value).forEach(function (k) {
        var rows = [];
        collectArrays(fa.value[k], 0, []).forEach(function (arr) {
          arr.forEach(function (r) { if (r && typeof r === "object") rows.push(summariseRow(r)); });
        });
        if (rows.length === 0) return;
        var known = FA_SECTIONS.filter(function (s) { return s.match.test(k); })[0];
        sections.push({ key: k, label: known ? known.label : k, rows: rows });
      });
    }

    var ayVal = ay ? String(ay.value) : "";
    if (/^\d{4}$/.test(ayVal)) ayVal = ayVal + "-" + String((Number(ayVal) + 1) % 100).padStart(2, "0");

    return {
      form: form || "unknown",
      assessmentYear: ayVal || "unknown",
      residentialStatus: res ? String(res.value) : "unknown",
      hasScheduleFA: !!fa,
      faSections: sections,
      faRowCount: sections.reduce(function (n, s) { return n + s.rows.length; }, 0),
      hasScheduleFSI: !!fsi,
      hasScheduleTR: !!tr
    };
  }

  /** Look for each asset's description words in the parsed Schedule FA rows of each year. */
  var STOPWORDS = ["bank", "corp", "corporation", "company", "account", "accounts", "shares", "share", "stock", "stocks",
    "rsus", "espp", "esop", "esops", "limited", "group", "holdings", "international", "national", "savings", "fund", "funds"];

  function matchAssetsToFilings(assets, filings) {
    return (assets || []).map(function (a) {
      var words = String(a.description || "").toLowerCase().split(/[^a-z0-9]+/).filter(function (w) {
        return w.length >= 4 && STOPWORDS.indexOf(w) === -1;
      });
      var hits = [];
      (filings || []).forEach(function (f) {
        f.faSections.forEach(function (s) {
          s.rows.forEach(function (r) {
            var hay = (r.name + " " + r.country).toLowerCase();
            if (words.some(function (w) { return hay.indexOf(w) !== -1; })) {
              hits.push({ assessmentYear: f.assessmentYear, section: s.label, name: r.name });
            }
          });
        });
      });
      return { asset: a, hits: hits };
    });
  }

  root.FastDS = {
    ASSET_TYPES: ASSET_TYPES,
    INCOME_TYPES: INCOME_TYPES,
    FUNDING: FUNDING,
    FA_STATUS: FA_STATUS,
    valueQuotedShares: valueQuotedShares,
    classifyAsset: classifyAsset,
    classifyIncome: classifyIncome,
    eligibilityBlocks: eligibilityBlocks,
    summarise: summarise,
    daysUntil: daysUntil,
    parseItrJson: parseItrJson,
    matchAssetsToFilings: matchAssetsToFilings
  };
})(typeof window !== "undefined" ? window : globalThis);
