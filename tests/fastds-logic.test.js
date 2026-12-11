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
console.log("\n" + n + " tests passed");
