/* Run with: node tests/tax-engine.test.js  (no dependencies). All figures are made up. */
"use strict";
var fs = require("fs"), path = require("path"), assert = require("assert");
global.window = global;
var root = path.join(__dirname, "..");
eval(fs.readFileSync(path.join(root, "data/tax-2026-27.js"), "utf8"));
eval(fs.readFileSync(path.join(root, "assets/js/tax-engine.js"), "utf8"));
var R = window.TAX_RULES_2026_27, E = window.TaxEngine;
var n = 0;
function t(name, fn) { fn(); n++; console.log("ok -", name); }
function liab(input, regime) { return E.computeRegime(input, R, regime).summary.liability; }
function salaryOnly(gross) { return { profile: { age: "below60" }, salary: { basicDA: gross } }; }

t("New regime: ₹12.75 lakh salary pays nil (₹75,000 standard deduction + ₹60,000 rebate)", function () {
  assert.strictEqual(liab(salaryOnly(1275000), "new"), 0);
});
t("New regime: ₹13 lakh taxable income, no marginal relief needed -> ₹78,000", function () {
  assert.strictEqual(liab(salaryOnly(1375000), "new"), 78000);
});
t("New regime: ₹12.5 lakh taxable income, marginal relief caps tax at ₹50,000 + cess", function () {
  assert.strictEqual(liab(salaryOnly(1325000), "new"), 52000);
});
t("Old regime: ₹10 lakh salary with ₹1.5 lakh under s. 123 -> ₹75,400", function () {
  var i = salaryOnly(1000000); i.deductions = { s123Other: 150000 };
  assert.strictEqual(liab(i, "old"), 75400);
});
t("Old regime: ₹5 lakh taxable income gets full ₹12,500 rebate", function () {
  assert.strictEqual(liab(salaryOnly(550000), "old"), 0);
});
t("Old regime senior and super-senior slabs", function () {
  var i = salaryOnly(850000); i.profile.age = "senior";       // taxable 8L: 10,000 + 60,000 = 70,000 + cess
  assert.strictEqual(liab(i, "old"), 72800);
  i.profile.age = "superSenior";                               // 8L: 60,000 + cess
  assert.strictEqual(liab(i, "old"), 62400);
});
t("New regime surcharge marginal relief just above ₹50 lakh", function () {
  // taxable 50,10,000: tax 10,83,000; capped at 10,80,000 + 10,000 -> surcharge 7,000; cess 43,600
  assert.strictEqual(liab(salaryOnly(5085000), "new"), 1133600);
});
t("New regime surcharge capped at 25% for ₹6 crore income", function () {
  var r = E.computeRegime(salaryOnly(60075000), R, "new");
  var sur = r.lines.filter(function (l) { return /^Surcharge/.test(l.label); })[0];
  assert.ok(/25%/.test(sur.label));
});
t("Dividends get 15% surcharge cap at ₹1.5 crore income", function () {
  var i = salaryOnly(10075000); i.otherSources = { dividends: 5000000 };
  var s = E.computeRegime(i, R, "new").summary;
  // slab tax on 1.5 Cr = 10.8L-? compute: up to 24L = 3L, above 24L 1.26 Cr *30% = 37.8L -> 40.8L. Div part 15L*30% = 15L at 15%; rest 25.8L at 15% too (band 1-2 Cr)
  assert.strictEqual(Math.round(s.surcharge), Math.round(4080000 * 0.15));
});
t("Listed equity gains: unused basic exemption and ₹1.25 lakh exemption", function () {
  var i = { profile: { age: "below60" }, capitalGains: { ltcgListed: 500000 } };
  // new regime: shortfall 4L used against (5L - 1.25L) = 3.75L -> nil
  assert.strictEqual(liab(i, "new"), 0);
  i.salary = { basicDA: 1575000 }; // salary 15L taxable, so no shortfall; LTCG taxable 3.75L * 12.5% = 46,875
  var r = E.computeRegime(i, R, "new");
  var line = r.lines.filter(function (l) { return /s\. 198/.test(l.label); })[0];
  assert.strictEqual(line.amount, 46875);
});
t("New regime rebate does not cover tax on special-rate gains", function () {
  var i = { profile: { age: "below60" }, salary: { basicDA: 875000 }, capitalGains: { stcgListed: 200000 } };
  // slab income 8L -> 20,000 tax, fully rebated (total income 10L <= 12L). STCG 2L * 20% = 40,000 + cess = 41,600
  assert.strictEqual(liab(i, "new"), 41600);
});
t("HRA exemption is the least of three amounts", function () {
  var h = E.hraExemption(600000, 300000, 360000, true, R);
  assert.strictEqual(h.exempt, 300000);
  h = E.hraExemption(600000, 300000, 200000, false, R);
  assert.strictEqual(h.exempt, 140000);
});
t("House property loss: capped at ₹2 lakh in old regime, nil in new", function () {
  var i = salaryOnly(2000000); i.houseProperty = { selfOccupiedInterest: 350000 };
  var o = E.computeRegime(i, R, "old"), nw = E.computeRegime(i, R, "new");
  assert.strictEqual(o.summary.grossTotalIncome, 2000000 - 50000 - 200000);
  assert.strictEqual(nw.summary.grossTotalIncome, 2000000 - 75000);
});
t("Employer NPS deductible in both regimes (14% new, 10% old private)", function () {
  var i = { profile: { age: "below60" }, salary: { basicDA: 1000000, employerNps: 140000 } };
  assert.strictEqual(E.computeRegime(i, R, "new").summary.deductions, 140000);
  assert.strictEqual(E.computeRegime(i, R, "old").summary.deductions, 100000);
});
t("Sale classification: foreign shares (RSU) 24-month rule", function () {
  var a = E.classifySale({ assetType: "foreignShares", buyDate: "2024-03-15", sellDate: "2026-05-01", cost: 100, saleValue: 150 }, R);
  assert.strictEqual(a.bucket, "ltcgOther");
  var b = E.classifySale({ assetType: "foreignShares", buyDate: "2025-03-15", sellDate: "2026-05-01", cost: 100, saleValue: 150 }, R);
  assert.strictEqual(b.bucket, "stcgSlab");
});
t("Sale classification: listed equity 12-month rule and property indexation", function () {
  assert.strictEqual(E.classifySale({ assetType: "listedEquity", buyDate: "2025-01-10", sellDate: "2026-06-10", cost: 1, saleValue: 2 }, R).bucket, "ltcgListed");
  var p = E.classifySale({ assetType: "property", buyDate: "2015-06-01", sellDate: "2026-08-01", cost: 2540000, saleValue: 6000000 }, R);
  assert.strictEqual(p.bucket, "ltcgProperty");
  assert.strictEqual(Math.round(p.indexedGain), 6000000 - 2540000 * 384 / 254);
});
t("Loss set-off: short-term loss goes against short-term gains first; LT loss never reduces ST gain", function () {
  var agg = E.aggregateSales([
    { assetType: "listedEquity", buyDate: "2026-05-01", sellDate: "2026-07-01", cost: 300, saleValue: 100 },  // ST loss 200
    { assetType: "listedEquity", buyDate: "2024-05-01", sellDate: "2026-07-01", cost: 100, saleValue: 600 },  // LT gain 500
    { assetType: "foreignShares", buyDate: "2022-05-01", sellDate: "2026-07-01", cost: 900, saleValue: 100 }, // LT loss 800
    { assetType: "foreignShares", buyDate: "2026-04-10", sellDate: "2026-07-01", cost: 100, saleValue: 400 }  // ST gain 300 (slab)
  ], R);
  assert.strictEqual(agg.totals.ltcgListed, 0);
  assert.strictEqual(agg.totals.stcgSlab, 100);
  assert.strictEqual(agg.carryForward.longTerm, 300);
  assert.strictEqual(agg.carryForward.shortTerm, 0);
});
t("Advance tax: nothing paid by 11 Dec on ₹1 lakh tax", function () {
  var p = E.planAdvanceTax({ liability: 100000, tds: 0, payments: [], asOf: "2026-12-11" }, R);
  assert.strictEqual(p.s425, 450 + 1350 + 2250 + 1000);
  assert.strictEqual(p.s424, 4000);
  assert.strictEqual(p.nextDue, "2026-12-15");
  assert.strictEqual(p.payNow, 75000);
});
t("Advance tax: 12% / 36% safe harbour for the first two instalments", function () {
  var p = E.planAdvanceTax({ liability: 100000, tds: 0, asOf: "2027-04-01",
    payments: [{ date: "2026-06-10", amount: 12000 }, { date: "2026-09-10", amount: 24000 }, { date: "2026-12-10", amount: 39000 }, { date: "2027-03-10", amount: 25000 }] }, R);
  assert.strictEqual(p.s425, 0);
  assert.strictEqual(p.s424, 0);
});
t("Advance tax: not needed below ₹10,000 or for seniors without business income", function () {
  assert.strictEqual(E.planAdvanceTax({ liability: 9000, tds: 0 }, R).required, false);
  assert.strictEqual(E.planAdvanceTax({ liability: 90000, tds: 0, seniorNoBusiness: true }, R).required, false);
});
t("RSU perquisite helper", function () {
  assert.strictEqual(E.equityPerquisite(10, 150, 0, 85), 127500);
  assert.strictEqual(E.equityPerquisite(10, 150, 127.5, 85), 19125);
});

console.log("\n" + n + " tests passed");
