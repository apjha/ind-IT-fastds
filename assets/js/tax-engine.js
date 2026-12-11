/*
 * Income tax engine for FY 2026-27. Pure functions, no DOM. Classic script: exposes window.TaxEngine.
 * Section numbers are sections of the Income-tax Act, 2025 unless marked "1961".
 *
 * computeRegime(input, rules, "new" | "old") returns every step of the computation so the page can show its working.
 */
(function () {
  "use strict";

  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function pos(v) { return Math.max(0, num(v)); }
  function round10(n) { return Math.round(n / 10) * 10; }

  /** Tax on income using a slab table [[upto, rate], ...]. */
  function slabTax(income, slabs) {
    var tax = 0, prev = 0;
    income = pos(income);
    for (var i = 0; i < slabs.length; i++) {
      var upto = slabs[i][0], rate = slabs[i][1];
      if (income <= prev) break;
      tax += (Math.min(income, upto) - prev) * rate;
      prev = upto;
    }
    return tax;
  }

  function slabsFor(rules, regime, age) {
    if (regime === "new") return rules.slabs.newRegime;
    return rules.slabs.old[age] || rules.slabs.old.below60;
  }

  /** HRA exemption: least of (a) 50%/40% of basic+DA, (b) HRA received, (c) rent paid minus 10% of basic+DA. */
  function hraExemption(basicDA, hraReceived, rentPaid, metro, rules) {
    var h = rules.hra;
    var a = pos(basicDA) * (metro ? h.metroPct : h.otherPct);
    var b = pos(hraReceived);
    var c = pos(rentPaid) - pos(basicDA) * h.rentExcessOverSalaryPct;
    return { exempt: Math.max(0, Math.min(a, b, c)), a: a, b: b, c: Math.max(0, c) };
  }

  function surchargeRate(totalIncome, rules, regime) {
    var rate = 0;
    rules.surcharge.bands.forEach(function (b) { if (totalIncome > b[0]) rate = b[1]; });
    if (regime === "new") rate = Math.min(rate, rules.surcharge.newRegimeCap);
    return rate;
  }

  /**
   * Core tax on already-computed income pieces, before surcharge marginal relief.
   * p: { normal, dividends (part of normal), stcgListed, ltcgListed, ltcgOther, ltcgProperty, ltcgPropertyIndexed, vda }
   */
  function taxOnPieces(p, rules, regime, age, resident, surRateOverride) {
    var cg = rules.capitalGains;
    var slabs = slabsFor(rules, regime, age);
    var basicLimit = slabs[0][0];
    var normal = pos(p.normal);

    // Resident individuals can use any unused basic exemption against special-rate gains (ss. 196(2), 197(2), 198(3)).
    var shortfall = resident ? Math.max(0, basicLimit - normal) : 0;
    function useShortfall(amount) { var used = Math.min(shortfall, amount); shortfall -= used; return amount - used; }

    var stcgL = useShortfall(pos(p.stcgListed));
    var propGain = pos(p.ltcgProperty);
    var propIndexed = p.ltcgPropertyIndexed == null ? null : pos(p.ltcgPropertyIndexed);
    var ltcgO = useShortfall(pos(p.ltcgOther));
    var ltcgLTaxable = useShortfall(Math.max(0, pos(p.ltcgListed) - cg.ltcgListedExemption));
    var propAfter = useShortfall(propGain);
    var propIdxAfter = propIndexed == null ? null : Math.max(0, propIndexed - (propGain - propAfter));

    var tSlab = slabTax(normal, slabs);
    var tDivPart = tSlab - slabTax(Math.max(0, normal - pos(p.dividends)), slabs);
    var tStcgL = stcgL * cg.stcgListedRate;
    var tLtcgL = ltcgLTaxable * cg.ltcgRate;
    var tLtcgO = ltcgO * cg.ltcgRate;
    var tProp = propAfter * cg.ltcgRate;
    var propUsedIndexed = false;
    if (propIdxAfter != null && propIdxAfter * cg.indexedPropertyRate < tProp) { tProp = propIdxAfter * cg.indexedPropertyRate; propUsedIndexed = true; }
    var tVda = pos(p.vda) * cg.vdaRate;

    var totalIncome = normal + pos(p.stcgListed) + pos(p.ltcgListed) + pos(p.ltcgOther) + propGain + pos(p.vda);

    // Rebate, s. 156. Set against slab-rate tax only (see rules.rebate.slabTaxOnly); old regime also allows it against
    // tax on s. 196 and s. 197 gains, as the 1961 Act s. 87A did.
    var rebate = 0;
    if (resident) {
      if (regime === "new") {
        var rn = rules.rebate.newRegime;
        if (totalIncome <= rn.incomeLimit) rebate = Math.min(tSlab, rn.maxRebate);
        else if (rn.marginalRelief) rebate = Math.max(0, Math.min(tSlab, tSlab - (totalIncome - rn.incomeLimit)));
      } else {
        var ro = rules.rebate.oldRegime;
        if (totalIncome <= ro.incomeLimit) rebate = Math.min(tSlab + tStcgL + tLtcgO + tProp, ro.maxRebate);
      }
    }

    var taxBeforeRebate = tSlab + tStcgL + tLtcgL + tLtcgO + tProp + tVda;
    var taxAfterRebate = Math.max(0, taxBeforeRebate - rebate);

    // Surcharge. Dividends and gains under ss. 196/197/198 are capped at 15%.
    var r = surRateOverride != null ? surRateOverride : surchargeRate(totalIncome, rules, regime);
    var rCapped = Math.min(r, rules.surcharge.capitalGainsAndDividendCap);
    var slabNonDiv = Math.max(0, tSlab - tDivPart - rebate);
    var surcharge = slabNonDiv * r + (tDivPart) * rCapped + (tStcgL + tLtcgL + tLtcgO + tProp) * rCapped + tVda * r;
    if (taxAfterRebate === 0) surcharge = 0;

    return {
      totalIncome: totalIncome, basicLimit: basicLimit,
      tSlab: tSlab, tDivPart: tDivPart, tStcgL: tStcgL, tLtcgL: tLtcgL, tLtcgO: tLtcgO, tProp: tProp, propUsedIndexed: propUsedIndexed, tVda: tVda,
      ltcgListedTaxable: ltcgLTaxable,
      taxBeforeRebate: taxBeforeRebate, rebate: rebate, taxAfterRebate: taxAfterRebate,
      surchargeRate: r, surcharge: surcharge
    };
  }

  /** Remove `excess` rupees from the pieces (normal income first), used for surcharge marginal relief. */
  function shrinkPieces(p, excess) {
    var q = {}; for (var k in p) q[k] = p[k];
    var order = ["normal", "vda", "ltcgOther", "ltcgProperty", "ltcgListed", "stcgListed"];
    order.forEach(function (k) {
      if (excess <= 0) return;
      var take = Math.min(pos(q[k]), excess);
      q[k] = pos(q[k]) - take;
      if (k === "normal") q.dividends = Math.min(pos(q.dividends), q.normal);
      if (k === "ltcgProperty" && q.ltcgPropertyIndexed != null) q.ltcgPropertyIndexed = Math.max(0, q.ltcgPropertyIndexed - take);
      excess -= take;
    });
    return q;
  }

  /** Classify one sale into a capital gains bucket. */
  function classifySale(sale, rules) {
    var cg = rules.capitalGains;
    var type = sale.assetType;
    var buy = sale.buyDate ? new Date(sale.buyDate) : null;
    var sell = sale.sellDate ? new Date(sale.sellDate) : null;
    var proceeds = num(sale.saleValue) - pos(sale.expenses);
    var gain = proceeds - num(sale.cost);
    var months = (buy && sell) ? monthsBetween(buy, sell) : 0;
    var res = { gain: gain, months: months, term: "", bucket: "", indexedGain: null, note: "" };

    if (type === "vda") { res.term = "-"; res.bucket = "vda"; res.note = "Crypto/VDA: flat 30%, losses cannot be set off."; return res; }
    if (type === "specifiedMF") {
      res.term = "always short-term"; res.bucket = "stcgSlab";
      res.note = "Debt or international fund bought on or after 1 April 2023 (old s. 50AA, 1961): taxed at your slab rate however long you hold it.";
      return res;
    }
    var limit = (type === "listedEquity" || type === "listedOther") ? cg.holdingMonths.listed : cg.holdingMonths.other;
    var isLong = months > limit;
    res.term = isLong ? "long-term" : "short-term";
    if (type === "listedEquity") res.bucket = isLong ? "ltcgListed" : "stcgListed";
    else if (type === "property") {
      res.bucket = isLong ? "ltcgProperty" : "stcgSlab";
      if (isLong && buy && buy < new Date(cg.indexationCutoff)) {
        var ciiBuy = ciiFor(buy, cg.cii), ciiSell = ciiFor(sell, cg.cii);
        if (ciiBuy && ciiSell) {
          res.indexedGain = proceeds - num(sale.cost) * ciiSell / ciiBuy;
          res.note = "Bought before 23 July 2024: tax is the lower of 12.5% without indexation and 20% with indexation (s. 197(3)).";
        }
      }
    } else res.bucket = isLong ? "ltcgOther" : "stcgSlab";
    if (type === "foreignShares") res.note = isLong ? "Foreign shares held over 24 months: 12.5% without indexation." : "Foreign shares held 24 months or less: added to income at slab rates.";
    return res;
  }

  function monthsBetween(a, b) {
    var m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
    if (b.getDate() < a.getDate()) m -= 1;
    // "more than N months": a sale exactly N months later is still short-term; add a fraction when days spill over.
    if (b.getDate() > a.getDate()) m += 0.5;
    return m;
  }

  function fyLabel(d) {
    var y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
    return y + "-" + String((y + 1) % 100).padStart(2, "0");
  }

  function ciiFor(d, table) {
    if (!d) return null;
    var label = fyLabel(d);
    if (d < new Date("2001-04-01")) label = "2001-02";
    return table[label] || null;
  }

  /**
   * Add up classified sales and set off losses: short-term losses against any gain, long-term losses only against
   * long-term gains. Crypto losses are ignored. Returns bucket totals plus any loss to carry forward.
   */
  function aggregateSales(sales, rules) {
    var b = { stcgListed: 0, stcgSlab: 0, ltcgListed: 0, ltcgOther: 0, ltcgProperty: 0, ltcgPropertyIndexed: 0, vda: 0, anyIndexed: false };
    var stLoss = 0, ltLoss = 0;
    var rows = sales.map(function (s) { var c = classifySale(s, rules); return { sale: s, result: c }; });
    rows.forEach(function (r) {
      var c = r.result, g = c.gain;
      if (c.bucket === "vda") { b.vda += Math.max(0, g); return; }
      if (g < 0) { if (c.bucket.indexOf("stcg") === 0) stLoss += -g; else ltLoss += -g; return; }
      b[c.bucket] += g;
      if (c.bucket === "ltcgProperty") {
        if (c.indexedGain != null) { b.ltcgPropertyIndexed += Math.max(0, c.indexedGain); b.anyIndexed = true; }
        else b.ltcgPropertyIndexed += g;
      }
    });
    function offset(loss, keys) {
      keys.forEach(function (k) {
        var take = Math.min(loss, b[k]);
        b[k] -= take; loss -= take;
        if (k === "ltcgProperty") b.ltcgPropertyIndexed = Math.max(0, b.ltcgPropertyIndexed - take);
      });
      return loss;
    }
    ltLoss = offset(ltLoss, ["ltcgProperty", "ltcgOther", "ltcgListed"]);
    stLoss = offset(stLoss, ["stcgListed", "stcgSlab", "ltcgProperty", "ltcgOther", "ltcgListed"]);
    return {
      totals: {
        stcgListed: b.stcgListed, stcgSlab: b.stcgSlab, ltcgListed: b.ltcgListed, ltcgOther: b.ltcgOther,
        ltcgProperty: b.ltcgProperty, ltcgPropertyIndexed: b.anyIndexed ? b.ltcgPropertyIndexed : null, vda: b.vda
      },
      rows: rows,
      carryForward: { shortTerm: stLoss, longTerm: ltLoss }
    };
  }

  /**
   * Full computation for one regime.
   * Returns { lines: [{label, amount, note, kind}], summary: {...} }.
   */
  function computeRegime(input, rules, regime) {
    var isNew = regime === "new";
    var p = input.profile || {}, s = input.salary || {}, hp = input.houseProperty || {}, os = input.otherSources || {};
    var cgIn = input.capitalGains || {}, d = input.deductions || {}, paid = input.taxesPaid || {};
    var age = p.age || "below60";
    var resident = p.resident !== false;
    var lines = [];
    function line(label, amount, note, kind) { lines.push({ label: label, amount: amount, note: note || "", kind: kind || "" }); return amount; }

    // ---- Salary ----
    var employerRetire = pos(s.employerPf) + pos(s.employerNps) + pos(s.employerSuperannuation);
    var retireExcess = Math.max(0, employerRetire - rules.salary.employerRetirementContributionLimit);
    var gross = pos(s.basicDA) + pos(s.hra) + pos(s.childAllowances) + pos(s.otherAllowances) + pos(s.bonus) +
      pos(s.perquisites) + pos(s.profitsInLieu) + pos(s.employerNps) + retireExcess;
    line("Gross salary", gross, retireExcess ? "Includes ₹" + Math.round(retireExcess).toLocaleString("en-IN") + " of employer PF/NPS/superannuation above ₹7.5 lakh, which is taxable." : "", "sub");

    var exHra = 0, exChild = 0, exLta = 0, exOther = 0;
    if (!isNew) {
      exHra = hraExemption(s.basicDA, s.hra, s.rentPaid, p.metro, rules).exempt;
      var al = rules.allowances;
      var childLimit = (Math.min(pos(s.ceaChildren), al.maxChildren) * al.childrenEducationPerMonthPerChild +
        Math.min(pos(s.hostelChildren), al.maxChildren) * al.hostelPerMonthPerChild) * 12;
      exChild = Math.min(pos(s.childAllowances), childLimit);
      exLta = pos(s.ltaExempt);
      exOther = pos(s.otherExemptOld);
    }
    var exBoth = pos(s.gratuityExempt) + pos(s.leaveEncashExempt);
    if (exHra) line("Less: HRA exemption", -exHra, "Old regime only. Schedule III, Sl. 11 (old s. 10(13A), 1961).");
    if (exChild) line("Less: children's education / hostel allowance", -exChild, "Old regime only.");
    if (exLta) line("Less: leave travel (LTA) exemption", -exLta, "Old regime only.");
    if (exOther) line("Less: other exempt allowances", -exOther, "Old regime only.");
    if (exBoth) line("Less: exempt gratuity / leave encashment", -exBoth, "Both regimes. Section 19.");
    var afterEx = Math.max(0, gross - exHra - exChild - exLta - exOther - exBoth);

    var sd = gross > 0 ? Math.min(afterEx, isNew ? rules.salary.standardDeduction.newRegime : rules.salary.standardDeduction.oldRegime) : 0;
    if (sd) line("Less: standard deduction", -sd, isNew ? "₹75,000 in the new regime (s. 19)." : "₹50,000 in the old regime (s. 19).");
    var pt = isNew ? 0 : Math.min(pos(s.professionalTax), 2500);
    if (pt) line("Less: professional tax", -pt, "Old regime only (s. 19).");
    var salaryIncome = line("Income from salary", Math.max(0, afterEx - sd - pt), "", "total");

    // ---- House property ----
    var nav = pos(hp.letOutRent) - pos(hp.municipalTax);
    var letOut = 0;
    if (nav > 0 || pos(hp.letOutInterest) > 0) {
      letOut = nav - nav * rules.houseProperty.standardDeductionPct - pos(hp.letOutInterest);
    }
    var soInterest = 0;
    if (!isNew && pos(hp.selfOccupiedInterest)) {
      soInterest = Math.min(pos(hp.selfOccupiedInterest), hp.loanPre1999 ? rules.houseProperty.selfOccupiedInterestLimitPre1999 : rules.houseProperty.selfOccupiedInterestLimit);
    }
    var hpIncome = letOut - soInterest;
    var hpNote = "";
    if (hpIncome < 0) {
      if (isNew) { hpNote = "New regime: a house property loss cannot reduce other income (s. 202(2)(b)). It is shown as nil."; hpIncome = 0; }
      else if (hpIncome < -rules.houseProperty.lossSetOffLimit) { hpNote = "Only ₹2 lakh of house property loss can be set off this year; the rest carries forward."; hpIncome = -rules.houseProperty.lossSetOffLimit; }
    }
    if (letOut || soInterest || hpNote) line("Income from house property", hpIncome, hpNote, "total");

    // ---- Other sources ----
    var fp = pos(os.familyPension);
    var fpDed = Math.min(fp * rules.salary.familyPensionDeduction.fraction, isNew ? rules.salary.familyPensionDeduction.newRegime : rules.salary.familyPensionDeduction.oldRegime);
    var dividends = pos(os.dividends) + pos(os.foreignDividends);
    var osIncome = pos(os.savingsInterest) + pos(os.depositInterest) + dividends + pos(os.foreignIncomeOther) + pos(os.otherIncome) + fp - fpDed;
    if (osIncome) line("Income from other sources", osIncome, fpDed ? "After family pension deduction of ₹" + Math.round(fpDed).toLocaleString("en-IN") + "." : "Interest, dividends (Indian and foreign) and other income, at slab rates.", "total");

    // ---- Capital gains ----
    var cgp = {
      stcgListed: pos(cgIn.stcgListed), ltcgListed: pos(cgIn.ltcgListed), ltcgOther: pos(cgIn.ltcgOther),
      ltcgProperty: pos(cgIn.ltcgProperty), ltcgPropertyIndexed: cgIn.ltcgPropertyIndexed == null ? null : pos(cgIn.ltcgPropertyIndexed),
      stcgSlab: pos(cgIn.stcgSlab), vda: pos(cgIn.vda)
    };
    var specialTotal = cgp.stcgListed + cgp.ltcgListed + cgp.ltcgOther + cgp.ltcgProperty + cgp.vda;
    if (cgp.stcgSlab) line("Short-term gains taxed at slab rates", cgp.stcgSlab, "Foreign shares, property or debt funds held for a short time.", "total");
    if (specialTotal) line("Gains taxed at special rates", specialTotal, "Listed equity (20% / 12.5%), other long-term gains (12.5%), crypto (30%).", "total");

    var gti = salaryIncome + hpIncome + osIncome + cgp.stcgSlab + specialTotal;
    line("Gross total income", gti, "", "grand");

    // ---- Deductions (Chapter VIII, old 80C-80U) ----
    var basicDA = pos(s.basicDA);
    var empNpsLimit = basicDA * (isNew ? rules.deductions.employerNps.newRegime : (p.govtEmployee ? rules.deductions.employerNps.oldGovt : rules.deductions.employerNps.oldPrivate));
    var dEmpNps = Math.min(pos(s.employerNps), empNpsLimit);
    var ded = [];
    if (dEmpNps) ded.push(["Employer's NPS contribution (s. 124, old 80CCD(2))", dEmpNps]);
    if (!isNew) {
      var D = rules.deductions;
      var epf = pos(d.employeePf);
      var c80 = Math.min(epf + pos(d.s123Other) + pos(d.s124Self), D.combined80C80CCD1);
      if (c80) ded.push(["PF, PPF, ELSS, insurance, tuition, home-loan principal, own NPS (s. 123 and s. 124(1), old 80C/80CCD(1), up to ₹1.5 lakh)", c80]);
      var nps1b = Math.min(pos(d.s124Extra), D.s124SelfExtraLimit);
      if (nps1b) ded.push(["Extra own NPS contribution (old 80CCD(1B), up to ₹50,000)", nps1b]);
      var hi = D.healthInsurance;
      var selfSenior = age !== "below60";
      var hSelf = Math.min(pos(d.healthSelf), selfSenior ? hi.selfSenior : hi.self);
      var hPar = Math.min(pos(d.healthParents), d.parentsSenior ? hi.parentsSenior : hi.parents);
      if (hSelf + hPar) ded.push(["Health insurance (s. 126, old 80D)", hSelf + hPar]);
      if (pos(d.disabledDependent)) ded.push(["Disabled dependant (s. 127, old 80DD)", d.disabledDependentSevere ? D.s127.severe : D.s127.normal]);
      var ddb = Math.min(pos(d.specifiedDisease), d.specifiedDiseaseSenior ? D.s128.senior : D.s128.normal);
      if (ddb) ded.push(["Treatment of specified diseases (s. 128, old 80DDB)", ddb]);
      if (pos(d.educationLoanInterest)) ded.push(["Education loan interest (s. 129, old 80E)", pos(d.educationLoanInterest)]);
      if (pos(d.evLoanInterest)) ded.push(["Electric vehicle loan interest (s. 132, old 80EEB)", Math.min(pos(d.evLoanInterest), 150000)]);
      if (pos(d.donations)) ded.push(["Donations, eligible amount (s. 133, old 80G)", pos(d.donations)]);
      if (pos(d.rentNoHra) && !pos(s.hra)) {
        var adjTotal = Math.max(0, salaryIncome + hpIncome + osIncome + cgp.stcgSlab);
        var gg = Math.max(0, Math.min(pos(d.rentNoHra) - 0.10 * adjTotal, 0.25 * adjTotal, D.s134MaxPerYear));
        if (gg) ded.push(["Rent paid without HRA (s. 134, old 80GG)", gg]);
      }
      var intIncome = pos(os.savingsInterest) + (selfSenior ? pos(os.depositInterest) : 0);
      var tta = Math.min(intIncome, selfSenior ? D.s153.seniorLimit : D.s153.savingsLimit);
      if (tta) ded.push([selfSenior ? "Bank and post office interest, senior citizen (s. 153, old 80TTB)" : "Savings account interest (s. 153, old 80TTA)", tta]);
      if (d.selfDisabled) ded.push(["Own disability (s. 154, old 80U)", d.selfDisabledSevere ? D.s154.severe : D.s154.normal]);
      if (pos(d.otherOld)) ded.push(["Other deductions", pos(d.otherOld)]);
    }
    var normalBeforeDed = Math.max(0, salaryIncome + hpIncome + osIncome + cgp.stcgSlab);
    var dedTotal = ded.reduce(function (a, x) { return a + x[1]; }, 0);
    dedTotal = Math.min(dedTotal, normalBeforeDed); // deductions cannot reduce special-rate gains
    ded.forEach(function (x) { line("Less: " + x[0], -x[1]); });
    if (ded.length) line("Total deductions allowed", -dedTotal, "Deductions cannot reduce gains taxed at special rates.", "sub");

    var normal = round10(Math.max(0, normalBeforeDed - dedTotal));
    var pieces = {
      normal: normal, dividends: Math.min(dividends, normal),
      stcgListed: cgp.stcgListed, ltcgListed: cgp.ltcgListed, ltcgOther: cgp.ltcgOther,
      ltcgProperty: cgp.ltcgProperty, ltcgPropertyIndexed: cgp.ltcgPropertyIndexed, vda: cgp.vda
    };
    var t = taxOnPieces(pieces, rules, regime, age, resident, null);
    line("Total taxable income", t.totalIncome, "", "grand");

    line("Tax at slab rates", t.tSlab, "On ₹" + Math.round(normal).toLocaleString("en-IN") + " of income at slab rates.");
    if (t.tStcgL) line("Tax on short-term listed equity gains (20%, s. 196)", t.tStcgL);
    if (cgp.ltcgListed) line("Tax on long-term listed equity gains (12.5% above ₹1.25 lakh, s. 198)", t.tLtcgL);
    if (t.tLtcgO) line("Tax on other long-term gains (12.5%, s. 197)", t.tLtcgO);
    if (t.tProp) line("Tax on long-term property gains (s. 197)", t.tProp, t.propUsedIndexed ? "20% with indexation was lower, so it is used (s. 197(3))." : "12.5% without indexation.");
    if (t.tVda) line("Tax on crypto / virtual digital assets (30%)", t.tVda);
    if (t.rebate) line("Less: rebate (s. 156, old 87A)", -t.rebate, isNew ? (t.totalIncome <= rules.rebate.newRegime.incomeLimit ? "Income up to ₹12 lakh: tax at slab rates is nil." : "Marginal relief: tax limited to the income above ₹12 lakh.") : "Income up to ₹5 lakh: up to ₹12,500.");

    // Surcharge with marginal relief: tax + surcharge cannot exceed tax at the threshold plus the income above it.
    var surcharge = t.surcharge, mr = 0;
    if (surcharge > 0) {
      var bands = rules.surcharge.bands, threshold = 0, prevRate = 0;
      for (var i = 0; i < bands.length; i++) { if (t.totalIncome > bands[i][0]) { threshold = bands[i][0]; prevRate = i ? bands[i - 1][1] : 0; } }
      if (isNew) prevRate = Math.min(prevRate, rules.surcharge.newRegimeCap);
      var atT = taxOnPieces(shrinkPieces(pieces, t.totalIncome - threshold), rules, regime, age, resident, prevRate);
      var cap = atT.taxAfterRebate + atT.surcharge + (t.totalIncome - threshold);
      mr = Math.max(0, t.taxAfterRebate + surcharge - cap);
      mr = Math.min(mr, surcharge);
      surcharge -= mr;
      line("Surcharge (" + Math.round(t.surchargeRate * 100) + "%" + (t.surchargeRate > rules.surcharge.capitalGainsAndDividendCap ? ", 15% on dividends and capital gains" : "") + ")", surcharge, mr ? "After marginal relief of ₹" + Math.round(mr).toLocaleString("en-IN") + "." : "");
    }
    var cess = (t.taxAfterRebate + surcharge) * rules.surcharge.cess;
    if (cess) line("Health and education cess (4%)", cess);
    var grossTax = t.taxAfterRebate + surcharge + cess;

    // Foreign tax credit (simplified): limited to Indian tax on that income at your average rate.
    var foreignIncome = pos(os.foreignDividends) + pos(os.foreignIncomeOther);
    var ftc = 0;
    if (pos(paid.foreignTaxPaid) && foreignIncome && t.totalIncome) {
      ftc = Math.min(pos(paid.foreignTaxPaid), foreignIncome * grossTax / t.totalIncome);
      line("Less: foreign tax credit (estimate)", -ftc, "Claim needs Form 67 before you file. Limited to Indian tax on that income.");
    }
    var liability = round10(Math.max(0, grossTax - ftc));
    line("Total tax for the year", liability, "", "grand");

    var tds = pos(paid.tdsSalary) + pos(paid.tdsOther) + pos(paid.tcs);
    var adv = (paid.advance || []).reduce(function (a, x) { return a + pos(x.amount); }, 0) + pos(paid.selfAssessment);
    if (tds) line("Less: TDS / TCS already deducted", -tds);
    if (adv) line("Less: advance / self-assessment tax paid", -adv);
    var balance = liability - tds - adv;
    line(balance >= 0 ? "Balance tax to pay" : "Refund due", Math.abs(balance), "", "grand");

    return {
      regime: regime,
      lines: lines,
      summary: {
        grossTotalIncome: gti, deductions: dedTotal, totalIncome: t.totalIncome, normalIncome: normal,
        taxBeforeRebate: t.taxBeforeRebate, rebate: t.rebate, surcharge: surcharge, surchargeMarginalRelief: mr, cess: cess,
        foreignTaxCredit: ftc, liability: liability, tds: tds, advancePaid: adv, balance: balance,
        effectiveRate: gti > 0 ? liability / gti : 0,
        specialRateTax: t.tStcgL + t.tLtcgL + t.tLtcgO + t.tProp + t.tVda
      }
    };
  }

  function compare(input, rules) {
    var n = computeRegime(input, rules, "new"), o = computeRegime(input, rules, "old");
    var better = n.summary.liability <= o.summary.liability ? "new" : "old";
    return { newRegime: n, oldRegime: o, better: better, saving: Math.abs(n.summary.liability - o.summary.liability) };
  }

  /**
   * Advance tax planner.
   * opts: { liability, tds, payments: [{date, amount}], asOf (ISO date), seniorNoBusiness, filingDate (ISO), specialIncomeLate: amount of tax on
   *         capital gains/dividends that arose after a due date (interest on that part is waived if paid in later instalments) }
   */
  function planAdvanceTax(opts, rules) {
    var A = rules.advanceTax;
    var net = Math.max(0, num(opts.liability) - num(opts.tds));
    var payments = (opts.payments || []).filter(function (x) { return x.date && num(x.amount) > 0; })
      .map(function (x) { return { date: new Date(x.date), amount: num(x.amount) }; });
    var asOf = opts.asOf ? new Date(opts.asOf) : new Date();
    var out = { netTax: net, required: net >= A.threshold && !opts.seniorNoBusiness, instalments: [], s425: 0, s424: 0, nextDue: null, payNow: 0 };
    if (!out.required) {
      out.reason = opts.seniorNoBusiness ? "Resident senior citizens (60+) with no business or professional income do not have to pay advance tax." :
        "Tax left after TDS is below ₹10,000, so advance tax is not needed.";
      return out;
    }
    var late = Math.min(net, pos(opts.specialIncomeLate));
    var paidBy = function (d) { return payments.reduce(function (a, x) { return a + (x.date <= d ? x.amount : 0); }, 0); };
    A.instalments.forEach(function (ins, i) {
      var due = new Date(ins.due + "T23:59:59");
      var base = i === A.instalments.length - 1 ? net : Math.max(0, net - late);
      var target = base * ins.cumulativePct;
      var paid = paidBy(due);
      var shortfall = Math.max(0, target - paid);
      var safe = paid >= base * ins.safePct;
      var months = i === A.instalments.length - 1 ? 1 : 3;
      var interest = (safe && ins.safePct < ins.cumulativePct) ? 0 : Math.floor(shortfall / 100) * 100 * A.interestPerMonth * months;
      out.s425 += interest;
      out.instalments.push({ due: ins.due, cumulativePct: ins.cumulativePct, target: target, paidByDue: paid, shortfall: shortfall, interest: interest, past: due < asOf });
      if (!out.nextDue && due >= asOf) { out.nextDue = ins.due; out.payNow = Math.max(0, target - paidBy(asOf)); }
    });
    // s. 424 (old 234B): if advance tax paid by 31 March is below 90% of net tax, 1% a month from 1 April to filing.
    var paidMar = paidBy(new Date(rules.fyEnd + "T23:59:59"));
    if (paidMar < net * A.s424PaidPctFloor) {
      var filing = opts.filingDate ? new Date(opts.filingDate) : new Date("2027-07-31");
      var start = new Date("2027-04-01");
      var months = Math.max(1, (filing.getFullYear() - start.getFullYear()) * 12 + filing.getMonth() - start.getMonth() + 1);
      out.s424 = Math.floor((net - paidMar) / 100) * 100 * A.interestPerMonth * months;
      out.s424Months = months;
    }
    out.paidTotal = paidMar;
    return out;
  }

  /** RSU / ESPP perquisite: shares x (fair market value on vest/purchase - price paid) x exchange rate. */
  function equityPerquisite(shares, fmv, pricePaid, fxRate) {
    return Math.max(0, num(shares) * (num(fmv) - num(pricePaid)) * num(fxRate || 1));
  }

  window.TaxEngine = {
    slabTax: slabTax, hraExemption: hraExemption, surchargeRate: surchargeRate,
    computeRegime: computeRegime, compare: compare, planAdvanceTax: planAdvanceTax,
    classifySale: classifySale, aggregateSales: aggregateSales, equityPerquisite: equityPerquisite, fyLabel: fyLabel
  };
})();
