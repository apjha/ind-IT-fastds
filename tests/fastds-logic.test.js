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
t("Unreported FY 2025-26 dividend -> A with revised-return note", function () {
  var r = F.classifyIncome({ type: "dividend", fy: "2025-26", offeredToTax: false });
  assert.strictEqual(r.category, "A");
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
console.log("\n" + n + " tests passed");
