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
    perquisite: "Share benefit (perquisite) your employer did not tax",
    other: "Other foreign income"
  };

  /** Was the income shown in the Indian return? "part" covers returns that show the amount after foreign tax. */
  var OFFERED = {
    no: "No",
    part: "Only part of it, or the amount after foreign tax",
    full: "Yes, the full amount before foreign tax"
  };

  /** Types a single share lot can have. "reinvested" becomes an ordinary share holding in the asset list. */
  var LOT_TYPES = {
    rsu: "RSU vest",
    espp: "ESPP purchase",
    reinvested: "Bought with reinvested dividends",
    shares: "Other listed shares"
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

  /**
   * Rupees for one unit of the price currency. Order: the rate typed by the user, then the published rate for the
   * currency. Files saved before currencies were added have only usdInr or nothing, which means US dollars.
   * Returns 0 when the currency has no published rate and none was typed: never fall back to the dollar rate.
   */
  function rupeeRate(p) {
    var typed = Number(p && p.rate) || Number(p && p.usdInr);
    if (typed > 0) return typed;
    var code = (p && p.currency) || "USD";
    if (code === "USD") return rules().usdInrOnValuationDate;
    var c = (rules().currencies || {})[code];
    return (c && c.rate) || 0;
  }

  /** Sale price per share in the price currency. Older saved files call it salePerShareUsd. */
  function salePrice(lot) {
    var v = lot.salePerShare !== undefined ? lot.salePerShare : lot.salePerShareUsd;
    return Number(v) || 0;
  }

  /** Quoted shares: higher of cost and (average of high and low on 31 Mar 2026) x quantity, converted to INR. */
  function valueQuotedShares(opts) {
    var qty = Number(opts.qty) || 0;
    var high = Number(opts.high) || 0;
    var low = Number(opts.low) || 0;
    var rate = rupeeRate(opts);
    var cost = Number(opts.costInr) || 0;
    var market = qty * ((high + low) / 2) * rate;
    return { marketInr: market, costInr: cost, valueInr: Math.max(market, cost) };
  }

  /**
   * Value RSU / ESPP / share lots one by one (Rule 3 of the FAST-DS Rules, 2026).
   * lot: { acquired: "YYYY-MM-DD", qty, costInr (or costPerShare and costRate), status: "held" | "soldAfter" | "soldBefore", sold: "YYYY-MM-DD", salePerShare }
   *  - held on 31 Mar 2026 (or sold after it): higher of cost and qty x average of high and low on 31 Mar 2026.
   *  - sold before 31 Mar 2026: higher of cost and sale price.
   * price: { high, low, currency, rate }  (prices on 31 Mar 2026 in that currency; rate is rupees for one unit)
   * All lots share one currency, sale prices included.
   */
  function valueLots(lots, price) {
    var rate = rupeeRate(price);
    var avg = ((Number(price && price.high) || 0) + (Number(price && price.low) || 0)) / 2;
    var out = { lots: [], totalInr: 0, heldQty: 0, soldQty: 0, earliestYear: null, latestSoldYear: null, missingPrice: false, missingRate: !rate };
    (lots || []).forEach(function (l) {
      var qty = Number(l.qty) || 0;
      var cost = lotCost(l);
      var basis, compare;
      if (l.status === "soldBefore") {
        compare = qty * salePrice(l) * rate;
        basis = "sale price";
        out.soldQty += qty;
        var sy = yearOf(l.sold);
        if (sy && (!out.latestSoldYear || sy > out.latestSoldYear)) out.latestSoldYear = sy;
      } else {
        compare = qty * avg * rate;
        basis = "market value on 31 Mar 2026";
        out.heldQty += qty;
        if (!avg && qty) out.missingPrice = true;
      }
      var value = Math.max(cost, compare);
      var y = yearOf(l.acquired);
      if (y && (!out.earliestYear || y < out.earliestYear)) out.earliestYear = y;
      out.lots.push({ lot: l, costInr: cost, compareInr: compare, basis: basis, valueInr: value, usedCost: cost >= compare });
      out.totalInr += value;
    });
    return out;
  }

  /** Cost of a lot in rupees: the typed rupee cost, otherwise shares x cost per share x rupee rate on that date. */
  function lotCost(l) {
    var typed = Number(l.costInr) || 0;
    if (typed > 0) return typed;
    return (Number(l.qty) || 0) * (Number(l.costPerShare) || 0) * (Number(l.costRate) || 0);
  }

  function lotAssetType(l, defaultType) {
    var t = l.type || defaultType || "shares";
    return t === "reinvested" ? "shares" : t;
  }

  /** Category of one lot, or null until "Bought with money that was" and "In Schedule FA?" are both answered. */
  function classifyLot(l, defaultType) {
    if (!l.funding || !l.inScheduleFA) return null;
    return classifyAsset({
      type: lotAssetType(l, defaultType), funding: l.funding, inScheduleFA: l.inScheduleFA,
      acquiredYear: yearOf(l.acquired), onlyLatestReturn: l.onlyLatestReturn
    });
  }

  /**
   * Turn lots into assets for the asset list. Lots with the same type, answers and outcome become one asset, so a
   * reinvested-dividend lot (60%) is never mixed with salary-funded lots (flat fee).
   */
  function lotsToAssets(lots, price, defaultType) {
    var groups = [], byKey = {};
    (lots || []).forEach(function (l) {
      var type = lotAssetType(l, defaultType);
      var c = classifyLot(l, defaultType);
      var key = [type, l.funding || "", l.inScheduleFA || "", c ? c.category + (c.box || "") : ""].join("|");
      if (!byKey[key]) { byKey[key] = { type: type, funding: l.funding, inScheduleFA: l.inScheduleFA, category: c && c.category, lots: [] }; groups.push(byKey[key]); }
      byKey[key].lots.push(l);
    });
    return groups.map(function (g) {
      var v = valueLots(g.lots, price);
      return {
        type: g.type, valueInr: Math.round(v.totalInr),
        funding: g.funding || (g.type === "shares" ? "" : "taxed"), inScheduleFA: g.inScheduleFA || "",
        acquiredYear: v.earliestYear || "", soldYear: v.heldQty > 0 ? "" : (v.latestSoldYear || ""),
        onlyLatestReturn: g.category === "R" ? "yes" : g.category === "B" ? "no" : ""
      };
    });
  }

  function yearOf(iso) {
    var m = /^(\d{4})/.exec(String(iso || ""));
    return m ? Number(m[1]) : null;
  }

  // ---------- Which returns should show the asset ----------

  /** Schedule FA covers the calendar year (CY) ending 31 Dec before the assessment year starts: CY 2024 -> AY 2025-26. */
  function ayForCalendarYear(cy) {
    return cy + 1 + "-" + String((cy + 2) % 100).padStart(2, "0");
  }

  /**
   * Calendar years in which a resident had to show the asset in Schedule FA, up to the last return already due.
   * fromYear: year first acquired; toYear: year sold or closed (optional). lastDueCy: last calendar year whose
   * return is already due (CY 2025 -> AY 2026-27, due in 2026).
   */
  function requiredFaYears(fromYear, toYear, lastDueCy) {
    var last = lastDueCy || 2025;
    var end = toYear ? Math.min(Number(toYear), last) : last;
    var list = [];
    for (var y = Number(fromYear); y && y <= end; y++) list.push({ calendarYear: y, assessmentYear: ayForCalendarYear(y) });
    return list;
  }

  // ---------- Classification ----------

  /**
   * Decide which category an asset falls in. scripts/build_shares_workbook.py uses the same order: change both.
   * Returns { category: "A" | "B" | "R" | "none", box, reason, notes[] }.
   *  R   = only the AY 2026-27 return is wrong: revise that return, no scheme needed (Supplementary FAQ Q68).
   *  box = the Form 1 Part B option (1 to 4) for categories A and B.
   */
  function classifyAsset(asset) {
    var notes = [];
    var funding = asset.funding;
    var fa = asset.inScheduleFA;

    if (funding === "untaxed" || funding === "mixed") {
      if (funding === "mixed") notes.push("An asset bought even partly from untaxed money cannot use Category B (Supplementary FAQ Q70).");
      return { category: "A", box: 1, reason: "Bought with income that was not taxed in India.", notes: notes };
    }

    if (fa === "all") {
      return { category: "none", reason: "Bought with taxed or non-resident income and already shown in Schedule FA. Nothing to declare for the asset itself.", notes: notes };
    }

    // Schedule FA follows the calendar year, so an asset first bought in 2026 is first due in the AY 2027-28 return.
    var year = Number(asset.acquiredYear) || 0;
    if (year >= 2026) {
      return { category: "none", reason: "First bought in calendar 2026, so it is first due in Schedule FA of your AY 2027-28 return. Nothing is missing yet.", notes: notes };
    }

    // Bought in calendar 2025: AY 2026-27 is the only return that could have missed it, unless the user says otherwise.
    if (asset.onlyLatestReturn === "yes" || (!asset.onlyLatestReturn && year === 2025)) {
      notes.push("Revise the AY 2026-27 return by 31 Mar 2027 and add the asset to Schedule FA. From 1 Jan 2027 that carries a fee of ₹1,000 (total income up to ₹5 lakh) or ₹5,000 (section 234-I, Income-tax Act, 1961).");
      return { category: "R", reason: "Missing only from the AY 2026-27 return (FY 2025-26), which you can still revise.", notes: notes };
    }

    if (fa === "notsure") notes.push("Check your past returns' Schedule FA (use the past-ITR checker below). If it was shown every year, there is nothing to declare.");
    if (asset.type === "rsu" || asset.type === "esop") notes.push("If the perquisite on vesting or exercise was taxed through your salary (it appears in Form 16), the shares count as bought from taxed income.");
    if (asset.type === "rsu" || asset.type === "espp" || asset.type === "shares") notes.push("Shares sold before 31 Mar 2026 (including sell-to-cover sales at vesting) are valued at the higher of cost and sale price (Rule 3). Shares still held use the 31 Mar 2026 market price.");
    if (asset.type === "espp") notes.push("ESPP shares bought from post-tax salary, with any discount taxed as a perquisite, count as bought from taxed income.");
    if (asset.type === "bank" || asset.type === "brokerage") notes.push("Foreign bank accounts are valued as the total of all deposits from opening to 31 Mar 2026, not the balance (Rule 3).");

    return { category: "B", box: funding === "nonresident" ? 3 : 4, reason: "Bought with taxed or non-resident income but not shown in Schedule FA every year.", notes: notes };
  }

  /**
   * How much of an income row never reached the Indian return.
   * item: { currency ("INR" or a code in FASTDS_RULES.currencies), amountInr, amountFx, rate, offered: "no" | "part" | "full",
   *         offeredInr, investedInr, withheld, form67 }
   *  - rate is rupees per unit, normally the rate used for the return. Blank means the 31 Mar 2026 rate.
   *  - investedInr is the part that bought shares declared as an asset from untaxed money; it is not counted again
   *    (Rule 3(3), Supplementary FAQ Q72).
   *  - basis "valuation" converts the missing part at the 31 Mar 2026 rate, "own" keeps the rate on the row. No rule
   *    settles this. It makes no difference to rows entered in rupees.
   *  - price: the share price inputs. A 31 March rate typed there is used for income in the same currency.
   */
  function incomeGap(item, basis, price) {
    var fx = item.currency && item.currency !== "INR";
    var valuationRate = fx ? rupeeRate(price && price.currency === item.currency ? price : { currency: item.currency }) : 1;
    var rate = fx ? (Number(item.rate) || valuationRate) : 1;
    var gross = fx ? (Number(item.amountFx) || 0) * rate : Number(item.amountInr) || 0;
    var status = item.offered || (item.offeredToTax ? "full" : "no");   // offeredToTax: files saved before version 3
    var offered = status === "full" ? gross : status === "part" ? Number(item.offeredInr) || 0 : 0;
    var gap = Math.max(0, gross - offered - (Number(item.investedInr) || 0));
    if (gap < 0.5) gap = 0;   // rupee rounding is not a gap
    var use = basis === "own" ? rate : (valuationRate || rate);
    return { grossInr: gross, gapInr: gap, valueInr: rate ? gap / rate * use : 0, missingRate: !!fx && !rate && Number(item.amountFx) > 0 };
  }

  /** Foreign income not offered to tax falls under Category A, unless a revised return or payroll is the right fix. */
  function classifyIncome(item) {
    var notes = [];
    var g = incomeGap(item);
    var hasAmount = g.grossInr > 0;
    if (Number(item.withheld) > 0 && item.form67 === "no") {
      notes.push("Tax was withheld abroad and Form 67 was not filed. Credit for foreign tax in your return depends on Form 67 (Rule 128, Income-tax Rules, 1962), so do not reduce this income by the tax withheld.");
    }
    if (item.offered === "full" || item.offeredToTax || (hasAmount && g.gapInr === 0)) {
      return { category: "none", reason: Number(item.investedInr) > 0 && item.offered !== "full" ? "Nothing left to declare here: it is counted through the shares it bought." : "Already offered to tax in your return.", notes: notes };
    }
    if (item.fy === "2025-26") {
      notes.push("File a revised return for AY 2026-27 by 31 Mar 2027 and pay normal tax on this income (Supplementary FAQ Q68). That is usually cheaper than 60%, so it is left out of the estimate. From 1 Jan 2027 it carries a fee of ₹1,000 (total income up to ₹5 lakh) or ₹5,000 (section 234-I, Income-tax Act, 1961).");
      return { category: "R", reason: "Missing only from the AY 2026-27 return (FY 2025-26), which you can still revise.", notes: notes };
    }
    if (item.type === "perquisite") {
      return { category: "CA", reason: "A share benefit your employer should have taxed may be Indian salary, not foreign income, and the FAQs do not cover it. Take it to a CA. It is left out of the estimate.", notes: notes };
    }
    notes.push("Discuss with a CA whether an updated return (ITR-U) for that year is cheaper than 60% under the scheme. No foreign tax credit is allowed against the scheme amount (Supplementary FAQ Q87).");
    return { category: "A", box: 2, reason: "Foreign income never offered to tax in India.", notes: notes };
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

  /** Summarise a full set of assets and income items into amounts payable. opts.incomeBasis and opts.price: see incomeGap. */
  function summarise(assets, incomes, opts) {
    var R = rules();
    var out = {
      assets: [], incomes: [],
      totalA: 0, totalB: 0, countB: 0,
      eligibleA: true, eligibleB: true,
      payableA: 0, feeB: 0, payable: 0,
      withoutSchemeA: 0, withoutSchemeB: 0,
      bankTotalInr: 0, smallBankAccountsHint: false, smallMovableAssetsHint: false,
      feeBIfRelief: 0, payableIfRelief: 0,
      revisedCount: 0, caCount: 0, form67Count: 0, boxes: [],
      warnings: []
    };
    var basis = opts && opts.incomeBasis;
    function count(c) {
      if (c.category === "R") out.revisedCount += 1;
      if (c.category === "CA") out.caCount += 1;
      if (c.box && out.boxes.indexOf(c.box) === -1) out.boxes.push(c.box);
    }

    (assets || []).forEach(function (a) {
      var c = classifyAsset(a);
      var v = Number(a.valueInr) || 0;
      out.assets.push({ asset: a, result: c, valueInr: v });
      if (c.category === "A") out.totalA += v;
      if (c.category === "B") { out.totalB += v; out.countB += 1; }
      if (a.type === "bank") out.bankTotalInr += v;
      count(c);
    });

    (incomes || []).forEach(function (i) {
      var c = classifyIncome(i);
      var g = incomeGap(i, basis, opts && opts.price);
      out.incomes.push({ income: i, result: c, valueInr: g.valueInr });
      if (c.category === "A") out.totalA += g.valueInr;
      if (Number(i.withheld) > 0 && i.form67 === "no") out.form67Count += 1;
      if (g.missingRate) out.warnings.push("An income row has no rupee rate, so it counts as zero. Enter the rate.");
      count(c);
    });
    out.boxes.sort();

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
    // Unverified for FAST-DS, so this only adds a note. It must not change the fee.
    var propertyInB = out.assets.some(function (x) { return x.result.category === "B" && x.asset.type === "property"; });
    if (out.countB > 0 && !onlyBankInB && !propertyInB && out.totalB <= R.smallMovableAssetsInr) {
      out.smallMovableAssetsHint = true;
    }
    // The same total if the ₹20 lakh relief does remove the fee. Shown beside the estimate, never instead of it.
    out.feeBIfRelief = (out.smallMovableAssetsHint || (out.countB > 0 && onlyBankInB && out.bankTotalInr <= R.smallBankAccountsInr)) ? 0 : out.feeB;
    out.payableIfRelief = out.payableA + out.feeBIfRelief;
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

  var RES_LABELS = { RES: "Resident (ordinarily resident)", RNOR: "Resident but not ordinarily resident", NRI: "Non-resident" };
  var RETURN_SECTIONS = { "11": "original return, s.139(1)", "12": "belated return, s.139(4)", "17": "revised return, s.139(5)", "21": "updated return (ITR-U), s.139(8A)" };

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
    var sec = findKey(root, function (k) { return /^ReturnFileSec$/i.test(k); }, 0);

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

    var formNo = (/(\d)/.exec(form) || [])[1];
    var resCode = res ? String(res.value).toUpperCase() : "";
    return {
      form: form || "unknown",
      formLabel: formNo ? "ITR-" + formNo : "unknown form",
      // ITR-1 (Sahaj) and ITR-4 (Sugam) have no Schedule FA; a resident with foreign assets must use ITR-2 or ITR-3.
      formHasNoScheduleFA: formNo === "1" || formNo === "4",
      assessmentYear: ayVal || "unknown",
      calendarYear: /^\d{4}-/.test(ayVal) ? Number(ayVal.slice(0, 4)) - 1 : null,
      residentialStatus: resCode || "unknown",
      residentialLabel: RES_LABELS[resCode] || (resCode ? "code " + resCode : "not found"),
      mustReportFA: resCode === "RES",
      returnType: sec ? (RETURN_SECTIONS[String(sec.value)] || "section code " + sec.value) : "",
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

  // Schedule FA tables where each asset type is normally reported, so a bank name does not match a share entry.
  var TYPE_TABLES = {
    rsu: ["A2", "A3", "D"], espp: ["A2", "A3", "D"], esop: ["A3", "B", "D"], shares: ["A2", "A3", "D"],
    brokerage: ["A2", "A3"], bank: ["A1", "E"], property: ["C"], insurance: ["A4", "D"], pension: ["A2", "A4", "D"],
    crypto: ["D", "A2"], business: ["A3", "B", "F"]
  };

  function matchAssetsToFilings(assets, filings) {
    return (assets || []).map(function (a) {
      var words = String(a.description || "").toLowerCase().split(/[^a-z0-9]+/).filter(function (w) {
        return w.length >= 4 && STOPWORDS.indexOf(w) === -1;
      });
      var hits = [];
      (filings || []).forEach(function (f) {
        f.faSections.forEach(function (s) {
          var code = (/^([A-G]\d?):/.exec(s.label) || [])[1];
          var allowed = TYPE_TABLES[a.type];
          if (allowed && code && allowed.indexOf(code) === -1) return;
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

  /**
   * For each asset, list every assessment year in which it should appear in Schedule FA and what the uploaded
   * returns show. Status per year:
   *  found        a Schedule FA row matches the description
   *  missing      return uploaded, resident, but no matching row
   *  wrong-form   return filed on ITR-1 or ITR-4, which has no Schedule FA
   *  not-resident return shows RNOR or non-resident status, so Schedule FA was not required that year
   *  not-uploaded no return uploaded for that year
   */
  function coverage(assets, filings, lastDueCy) {
    var matches = matchAssetsToFilings(assets, filings);
    return matches.map(function (m) {
      var a = m.asset;
      var from = Number(a.acquiredYear) || null;
      var years = from ? requiredFaYears(from, a.soldYear, lastDueCy) : [];
      var rows = years.map(function (y) {
        var f = (filings || []).filter(function (x) { return x.assessmentYear === y.assessmentYear; })[0];
        var status;
        if (!f) status = "not-uploaded";
        else if (f.residentialStatus === "NRI" || f.residentialStatus === "RNOR") status = "not-resident";
        else if (m.hits.some(function (h) { return h.assessmentYear === y.assessmentYear; })) status = "found";
        else if (f.formHasNoScheduleFA) status = "wrong-form";
        else status = "missing";
        return { calendarYear: y.calendarYear, assessmentYear: y.assessmentYear, status: status };
      });
      var gaps = rows.filter(function (r) { return r.status === "missing" || r.status === "wrong-form"; }).length;
      var unknown = rows.filter(function (r) { return r.status === "not-uploaded"; }).length;
      var verdict = !from ? "no-year" : gaps ? "gaps" : unknown ? "incomplete" : "complete";
      return { asset: a, years: rows, gaps: gaps, notUploaded: unknown, verdict: verdict };
    });
  }

  /** Documents to gather for Form 1, by asset type (Form 1 Part B item 2(iv) and the annexure; e-filing FAQ Q24). */
  var DOCS_COMMON = ["Proof of how you acquired it and where the money came from (Form 1 asks for proof of acquisition)."];
  var DOCS_BY_TYPE = {
    rsu: ["Grant and vesting confirmations or the broker's release statements for each vest.", "Payslips or Form 16 showing the RSU perquisite taxed in India (this proves the shares came from taxed income).", "Broker statement showing shares held on 31 Mar 2026, and the high and low price that day.", "Sale confirmations for any shares sold, including sell-to-cover sales."],
    espp: ["ESPP purchase confirmations (purchase date, price paid, market price, quantity).", "Payslips showing ESPP deductions from post-tax salary and the discount taxed as a perquisite.", "Broker statement showing shares held on 31 Mar 2026, and the high and low price that day.", "Sale confirmations for any shares sold."],
    esop: ["Grant letter and exercise confirmations.", "Payslips or Form 16 showing the perquisite taxed on exercise.", "For unlisted company shares: the company's balance sheet for the book-value formula, or a valuer's report."],
    shares: ["Broker statements and contract notes for purchases.", "LRS remittance advice (Form A2) from your Indian bank, showing money sent from taxed income.", "Holdings statement on 31 Mar 2026 and the high and low price that day."],
    brokerage: ["Account opening documents and statements since opening.", "Proof of every deposit's source (salary, LRS remittance, sale proceeds)."],
    bank: ["Bank statements from the day the account was opened up to 31 Mar 2026 (the value is the total of all deposits, not the balance).", "Proof of the source of each deposit.", "For joint accounts: the share of each holder, if defined."],
    property: ["Purchase deed and payment proof.", "Valuation report from a valuer recognised in that country, as on 31 Mar 2026 (or use indexed cost if you have no report).", "Rental agreements and income records, if let out."],
    insurance: ["Policy document and premium payment records.", "Surrender or cash value statement as on 31 Mar 2026."],
    pension: ["Plan statements showing contributions and the balance on 31 Mar 2026.", "Proof that contributions came from salary taxed in India or earned while non-resident."],
    crypto: ["Exchange or wallet statements showing purchases, transfers and holdings on 31 Mar 2026.", "Proof of the source of funds for each purchase."],
    loan: ["Loan agreement or other proof of the amount lent and to whom.", "Proof of the source of the money lent."],
    business: ["Share certificates, partnership or LLP deeds, or trust deeds.", "The entity's balance sheet as on 31 Mar 2026 (net-asset value) or a valuer's report."],
    other: ["Purchase invoice or other proof of cost.", "Valuer's report as on 31 Mar 2026 for jewellery, bullion or art (or use indexed cost)."]
  };

  function documentsFor(assets) {
    var seen = {}, out = [];
    (assets || []).forEach(function (a) {
      if (!a.type || seen[a.type]) return;
      seen[a.type] = true;
      out.push({ type: a.type, label: ASSET_TYPES[a.type] || a.type, docs: DOCS_BY_TYPE[a.type] || DOCS_BY_TYPE.other });
    });
    return { common: DOCS_COMMON.concat(["PAN, and passport details for any year you claim you were non-resident."]), byType: out };
  }

  root.FastDS = {
    ASSET_TYPES: ASSET_TYPES,
    INCOME_TYPES: INCOME_TYPES,
    FUNDING: FUNDING,
    FA_STATUS: FA_STATUS,
    valueQuotedShares: valueQuotedShares,
    valueLots: valueLots,
    lotCost: lotCost,
    classifyLot: classifyLot,
    lotsToAssets: lotsToAssets,
    incomeGap: incomeGap,
    OFFERED: OFFERED,
    LOT_TYPES: LOT_TYPES,
    rupeeRate: rupeeRate,
    salePrice: salePrice,
    ayForCalendarYear: ayForCalendarYear,
    requiredFaYears: requiredFaYears,
    coverage: coverage,
    documentsFor: documentsFor,
    classifyAsset: classifyAsset,
    classifyIncome: classifyIncome,
    eligibilityBlocks: eligibilityBlocks,
    summarise: summarise,
    daysUntil: daysUntil,
    parseItrJson: parseItrJson,
    matchAssetsToFilings: matchAssetsToFilings
  };
})(typeof window !== "undefined" ? window : globalThis);
