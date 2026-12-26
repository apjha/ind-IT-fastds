/* Run with: node tests/fastds-logic.test.js  (no dependencies) */
"use strict";
var fs = require("fs"), path = require("path"), assert = require("assert");
global.window = global;
var root = path.join(__dirname, "..");
eval(fs.readFileSync(path.join(root, "data/fastds-2026.js"), "utf8"));
eval(fs.readFileSync(path.join(root, "assets/js/fastds-logic.js"), "utf8"));
var F = window.FastDS;
var n = 0;
function t(name, fn) { fn(); n++; console.log("ok -", name); }

t("RSU taxed via salary, missing from FA -> B", function () {
  assert.strictEqual(F.classifyAsset({ type: "rsu", funding: "taxed", inScheduleFA: "none" }).category, "B");
});
t("Asset reported every year from taxed money -> none", function () {
  assert.strictEqual(F.classifyAsset({ type: "espp", funding: "taxed", inScheduleFA: "all" }).category, "none");
});
t("Mixed funding -> A even if reported", function () {
  assert.strictEqual(F.classifyAsset({ type: "bank", funding: "mixed", inScheduleFA: "all" }).category, "A");
});
t("Unreported FY 2025-26 dividend -> revised return, not the scheme", function () {
  var r = F.classifyIncome({ type: "dividend", fy: "2025-26", offeredToTax: false });
  assert.strictEqual(r.category, "R");
  assert.ok(/revised return/.test(r.notes.join(" ")));
});
t("Summary: one fee for many B assets, 60% on A", function () {
  var s = F.summarise(
    [{ type: "rsu", funding: "taxed", inScheduleFA: "none", valueInr: 4000000 },
     { type: "espp", funding: "taxed", inScheduleFA: "some", valueInr: 1000000 },
     { type: "bank", funding: "untaxed", inScheduleFA: "none", valueInr: 500000 }],
    [{ type: "dividend", fy: "2024-25", amountInr: 100000 }]);
  assert.strictEqual(s.totalB, 5000000);
  assert.strictEqual(s.countB, 2);
  assert.strictEqual(s.feeB, 100000);
  assert.strictEqual(s.totalA, 600000);
  assert.strictEqual(s.payableA, 360000);
  assert.strictEqual(s.payable, 460000);
  assert.strictEqual(s.withoutSchemeB, 2000000);
});
t("Category A over ₹1 crore is ineligible", function () {
  var s = F.summarise([{ type: "property", funding: "untaxed", inScheduleFA: "none", valueInr: 10000001 }], []);
  assert.strictEqual(s.eligibleA, false);
  assert.strictEqual(s.payableA, 0);
});
t("Category B at exactly ₹5 crore is eligible", function () {
  assert.strictEqual(F.summarise([{ type: "rsu", funding: "taxed", inScheduleFA: "none", valueInr: 50000000 }], []).eligibleB, true);
});
t("Small bank accounts hint", function () {
  assert.strictEqual(F.summarise([{ type: "bank", funding: "taxed", inScheduleFA: "none", valueInr: 1500000 }], []).smallBankAccountsHint, true);
});
t("Share valuation takes higher of cost and market", function () {
  var v = F.valueQuotedShares({ qty: 10, high: 110, low: 90, costInr: 50000 });
  assert.strictEqual(Math.round(v.marketInr), Math.round(10 * 100 * 94.6543));
  assert.strictEqual(v.valueInr, v.marketInr);
  assert.strictEqual(F.valueQuotedShares({ qty: 1, high: 1, low: 1, costInr: 50000 }).valueInr, 50000);
});
t("Eligibility gates", function () {
  assert.strictEqual(F.eligibilityBlocks({ residentInYear: true, pmla: false, bmaConcluded: false }).length, 0);
  assert.strictEqual(F.eligibilityBlocks({ residentInYear: false, pmla: true, bmaConcluded: true }).length, 3);
});
t("Parse sample ITR-2 Schedule FA", function () {
  var p = F.parseItrJson(JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/sample-itr2-ay2025-26.json"), "utf8")));
  assert.strictEqual(p.form, "ITR2");
  assert.strictEqual(p.assessmentYear, "2025-26");
  assert.strictEqual(p.residentialStatus, "RES");
  assert.strictEqual(p.faRowCount, 2);
  assert.ok(p.hasScheduleFSI);
  var labels = p.faSections.map(function (s) { return s.label; }).join("|");
  assert.ok(/A1/.test(labels) && /A3/.test(labels));
  assert.strictEqual(p.faSections.filter(function (s) { return /A3/.test(s.label); })[0].rows[0].name, "Example Corp Inc");
});
t("Parse ITR without Schedule FA", function () {
  var p = F.parseItrJson(JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/sample-itr2-ay2024-25-no-fa.json"), "utf8")));
  assert.strictEqual(p.assessmentYear, "2024-25");
  assert.strictEqual(p.hasScheduleFA, false);
});
t("Match assets to filings", function () {
  var p1 = F.parseItrJson(JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/sample-itr2-ay2025-26.json"), "utf8")));
  var p0 = F.parseItrJson(JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/sample-itr2-ay2024-25-no-fa.json"), "utf8")));
  var m = F.matchAssetsToFilings([{ description: "Example Corp RSUs" }, { description: "Schwab brokerage" }], [p0, p1]);
  assert.ok(m[0].hits.length >= 1);
  assert.ok(m[0].hits.every(function (h) { return h.assessmentYear === "2025-26"; }));
  assert.strictEqual(m[1].hits.length, 0);
});
function fx(name) { return F.parseItrJson(JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8"))); }
t("Lots: held lot uses higher of cost and market; sold lot uses sale price", function () {
  var r = F.valueLots([
    { acquired: "2023-06-15", qty: 10, costInr: 50000, status: "held" },
    { acquired: "2024-06-15", qty: 4, costInr: 30000, status: "soldBefore", sold: "2025-01-10", salePerShareUsd: 100 },
    { acquired: "2025-06-15", qty: 2, costInr: 900000, status: "soldAfter" }
  ], { high: 110, low: 90 });
  assert.strictEqual(Math.round(r.lots[0].valueInr), Math.round(10 * 100 * 94.6543));
  assert.strictEqual(r.lots[0].usedCost, false);
  assert.strictEqual(r.lots[1].basis, "sale price");
  assert.strictEqual(Math.round(r.lots[1].valueInr), Math.round(4 * 100 * 94.6543));
  assert.strictEqual(r.lots[2].valueInr, 900000);
  assert.strictEqual(r.earliestYear, 2023);
  assert.strictEqual(r.latestSoldYear, 2025);
  assert.strictEqual(r.heldQty, 12);
  assert.strictEqual(r.soldQty, 4);
});
t("Lots: missing 31 Mar price is flagged", function () {
  assert.strictEqual(F.valueLots([{ acquired: "2024-01-01", qty: 1, costInr: 1, status: "held" }], {}).missingPrice, true);
});
t("Calendar year to assessment year", function () {
  assert.strictEqual(F.ayForCalendarYear(2024), "2025-26");
  assert.strictEqual(F.ayForCalendarYear(2025), "2026-27");
  assert.deepStrictEqual(F.requiredFaYears(2023).map(function (y) { return y.assessmentYear; }), ["2024-25", "2025-26", "2026-27"]);
  assert.strictEqual(F.requiredFaYears(2023, 2024).length, 2);
});
t("Parse ITR-1: no Schedule FA possible, return type decoded", function () {
  var p = fx("sample-itr1-ay2024-25.json");
  assert.strictEqual(p.formLabel, "ITR-1");
  assert.strictEqual(p.formHasNoScheduleFA, true);
  assert.strictEqual(p.calendarYear, 2023);
  assert.ok(/139\(1\)/.test(p.returnType));
  assert.strictEqual(p.mustReportFA, true);
});
t("Parse ITR-3 with RNOR status", function () {
  var p = fx("sample-itr3-ay2023-24-rnor.json");
  assert.strictEqual(p.formLabel, "ITR-3");
  assert.strictEqual(p.formHasNoScheduleFA, false);
  assert.strictEqual(p.residentialStatus, "RNOR");
  assert.strictEqual(p.mustReportFA, false);
  assert.ok(/revised/.test(p.returnType));
});
t("Coverage grid flags each year", function () {
  var files = [fx("sample-itr3-ay2023-24-rnor.json"), fx("sample-itr1-ay2024-25.json"), fx("sample-itr2-ay2025-26.json")];
  var c = F.coverage([{ description: "Example Corp RSUs", acquiredYear: 2022 }, { description: "No year" }], files);
  var st = c[0].years.map(function (y) { return y.assessmentYear + ":" + y.status; });
  assert.deepStrictEqual(st, ["2023-24:not-resident", "2024-25:wrong-form", "2025-26:found", "2026-27:not-uploaded"]);
  assert.strictEqual(c[0].gaps, 1);
  assert.strictEqual(c[0].verdict, "gaps");
  assert.strictEqual(c[1].verdict, "no-year");
});
t("Documents list is per asset type, without duplicates", function () {
  var d = F.documentsFor([{ type: "rsu" }, { type: "rsu" }, { type: "bank" }, { type: "" }]);
  assert.strictEqual(d.byType.length, 2);
  assert.ok(d.byType[0].docs.join(" ").indexOf("Form 16") !== -1);
});
t("Matching respects the Schedule FA table for the asset type", function () {
  var p1 = fx("sample-itr2-ay2025-26.json");
  var m = F.matchAssetsToFilings([{ type: "bank", description: "Example Corp savings" }, { type: "rsu", description: "Example Corp RSUs" }], [p1]);
  assert.ok(m[0].hits.every(function (h) { return /^A1/.test(h.section); }));
  assert.ok(m[1].hits.length === 1 && /^A3/.test(m[1].hits[0].section));
});
t("Lots in euros use the euro rate, for held shares and for sales", function () {
  var r = F.valueLots([
    { acquired: "2023-06-15", qty: 10, costInr: 50000, status: "held" },
    { acquired: "2024-06-15", qty: 4, costInr: 1000, status: "soldBefore", sold: "2025-01-10", salePerShare: 40 }
  ], { high: 52, low: 48, currency: "EUR" });
  assert.strictEqual(Math.round(r.lots[0].valueInr), 54503);
  assert.strictEqual(Math.round(r.lots[1].valueInr), Math.round(4 * 40 * 109.0064));
  assert.strictEqual(r.missingRate, false);
});
t("A typed rate wins over the published one", function () {
  assert.strictEqual(F.rupeeRate({ currency: "EUR", rate: "100" }), 100);
  assert.strictEqual(F.rupeeRate({ currency: "EUR", rate: "" }), 109.0064);
});
t("Yen and rupiah rates are for one unit, not the 100 or 10,000 RBI publishes", function () {
  assert.ok(Math.abs(F.rupeeRate({ currency: "JPY" }) * 100 - 59.25) < 1e-9);
  assert.ok(Math.abs(F.rupeeRate({ currency: "IDR" }) * 10000 - 55.7077) < 1e-9);
});
t("Another currency without a rate is flagged and never uses the dollar rate", function () {
  var r = F.valueLots([{ acquired: "2024-01-01", qty: 10, costInr: 500, status: "held" }], { high: 50, low: 50, currency: "OTHER", rate: "" });
  assert.strictEqual(r.missingRate, true);
  assert.strictEqual(r.totalInr, 500);
  assert.strictEqual(F.valueLots([{ qty: 10, costInr: 500, status: "held" }], { high: 50, low: 50, currency: "OTHER", rate: 70 }).totalInr, 35000);
});
t("Files saved before currencies existed still value in dollars", function () {
  var old = [{ acquired: "2024-06-15", qty: 4, costInr: 30000, status: "soldBefore", sold: "2025-01-10", salePerShareUsd: "100" }];
  assert.strictEqual(Math.round(F.valueLots(old, {}).totalInr), Math.round(4 * 100 * 94.6543));
  assert.strictEqual(Math.round(F.valueLots(old, { usdInr: 90 }).totalInr), 36000);
});
t("Every currency has a label and a listed source", function () {
  eval(fs.readFileSync(path.join(root, "data/sources.js"), "utf8"));
  var ids = window.TAX_SOURCES.map(function (s) { return s.id; });
  var R = window.FASTDS_RULES;
  Object.keys(R.currencies).forEach(function (k) {
    assert.ok(R.currencies[k].label && ids.indexOf(R.currencies[k].source) !== -1, k);
  });
  Object.keys(R.sources).forEach(function (k) { R.sources[k].forEach(function (id) { assert.ok(ids.indexOf(id) !== -1, id); }); });
});
t("₹20 lakh hint for shares never removes the fee", function () {
  var s = F.summarise([{ type: "rsu", funding: "taxed", inScheduleFA: "none", valueInr: 1500000 }], []);
  assert.strictEqual(s.smallMovableAssetsHint, true);
  assert.strictEqual(s.feeB, 100000);
  assert.strictEqual(s.payable, 100000);
  assert.strictEqual(F.summarise([{ type: "rsu", funding: "taxed", inScheduleFA: "none", valueInr: 2000001 }], []).smallMovableAssetsHint, false);
  assert.strictEqual(F.summarise([{ type: "property", funding: "taxed", inScheduleFA: "none", valueInr: 1500000 }], []).smallMovableAssetsHint, false);
  var bank = F.summarise([{ type: "bank", funding: "taxed", inScheduleFA: "none", valueInr: 1500000 }], []);
  assert.strictEqual(bank.smallMovableAssetsHint, false);
  assert.strictEqual(bank.smallBankAccountsHint, true);
});
t("Worked example on the page: reinvested dividends and salary shares in one Form 1", function () {
  var share = 50 * F.rupeeRate({ currency: "EUR" });
  var s = F.summarise([
    { type: "shares", funding: "untaxed", inScheduleFA: "none", valueInr: 10 * share },
    { type: "espp", funding: "taxed", inScheduleFA: "none", valueInr: 500 * share },
    { type: "brokerage", funding: "taxed", inScheduleFA: "none", valueInr: 24000 }
  ], [{ type: "dividend", fy: "2024-25", amountInr: 15000 }]);
  assert.strictEqual(Math.round(s.payable), 141702);
});
t("Only the latest return is wrong -> revised return, and the year decides when nobody answers", function () {
  function cat(x) { return F.classifyAsset(Object.assign({ type: "rsu", funding: "taxed", inScheduleFA: "none" }, x)).category; }
  assert.strictEqual(cat({ acquiredYear: 2025 }), "R");
  assert.strictEqual(cat({ acquiredYear: 2025, onlyLatestReturn: "no" }), "B");
  assert.strictEqual(cat({ acquiredYear: 2023, onlyLatestReturn: "yes" }), "R");
  assert.strictEqual(cat({ acquiredYear: 2023 }), "B");
  assert.strictEqual(cat({ acquiredYear: 2026 }), "none");
  assert.strictEqual(cat({ acquiredYear: 2025, funding: "untaxed" }), "A");
});
t("Form 1 option follows where the money came from", function () {
  function box(funding) { return F.classifyAsset({ type: "shares", funding: funding, inScheduleFA: "none" }).box; }
  assert.deepStrictEqual([box("untaxed"), box("nonresident"), box("taxed")], [1, 3, 4]);
});
t("Income: only the missing part counts, at the chosen rate", function () {
  var net = { type: "dividend", fy: "2023-24", currency: "USD", amountFx: 300, rate: 83, offered: "part", offeredInr: 18675, withheld: 75, form67: "no" };
  assert.strictEqual(F.incomeGap(net).gapInr, 6225);
  assert.strictEqual(Math.round(F.incomeGap(net).valueInr), Math.round(75 * 94.6543));
  assert.strictEqual(F.incomeGap(net, "own").valueInr, 6225);
  assert.ok(/Form 67/.test(F.classifyIncome(net).notes.join(" ")));
  assert.strictEqual(F.incomeGap({ currency: "OTHER", amountFx: 100 }).missingRate, true);
  assert.strictEqual(F.incomeGap({ currency: "OTHER", amountFx: 100, rate: 20 }).valueInr, 2000);
  assert.strictEqual(F.incomeGap({ currency: "OTHER", amountFx: 100, rate: 20 }, "valuation", { currency: "OTHER", rate: 25 }).valueInr, 2500);
});
t("Income: a reinvested dividend is not counted twice", function () {
  var i = { type: "dividend", fy: "2023-24", amountInr: 37350, offered: "no", investedInr: 37350 };
  assert.strictEqual(F.classifyIncome(i).category, "none");
  assert.strictEqual(F.summarise([], [i]).totalA, 0);
});
t("Untaxed share benefits and latest-year income stay out of the estimate but are counted", function () {
  var s = F.summarise([], [
    { type: "perquisite", fy: "2022-23", amountInr: 40000, offered: "no" },
    { type: "dividend", fy: "2025-26", amountInr: 30000, offered: "no" }
  ]);
  assert.strictEqual(s.payable, 0);
  assert.deepStrictEqual([s.caCount, s.revisedCount], [1, 1]);
});
t("Saved income from before version 3 still counts in full", function () {
  assert.strictEqual(F.summarise([], [{ type: "dividend", fy: "2024-25", amountInr: "20000", offeredToTax: false }]).totalA, 20000);
  assert.strictEqual(F.classifyIncome({ type: "dividend", fy: "2024-25", amountInr: "20000", offeredToTax: true }).category, "none");
});
t("Lot cost from cost per share, unless a rupee cost is typed", function () {
  assert.strictEqual(F.lotCost({ qty: 10, costPerShare: 5, costRate: 80 }), 4000);
  assert.strictEqual(F.lotCost({ qty: 10, costPerShare: 5, costRate: 80, costInr: "4100" }), 4100);
});
t("Unanswered lots become one asset with the old defaults", function () {
  var a = F.lotsToAssets([{ acquired: "2023-01-01", qty: 1, costInr: 10, status: "held" }, { acquired: "2024-01-01", qty: 1, costInr: 20, status: "held" }], {}, "rsu");
  assert.strictEqual(a.length, 1);
  assert.deepStrictEqual([a[0].type, a[0].funding, a[0].inScheduleFA, a[0].valueInr, a[0].acquiredYear], ["rsu", "taxed", "", 30, 2023]);
});
t("₹20 lakh relief shows a second total and leaves the estimate alone", function () {
  var s = F.summarise([{ type: "rsu", funding: "taxed", inScheduleFA: "none", valueInr: 1500000 }], [{ type: "dividend", fy: "2024-25", amountInr: 10000 }]);
  assert.strictEqual(s.payable, 106000);
  assert.strictEqual(s.payableIfRelief, 6000);
});
console.log("\n" + n + " tests passed");
