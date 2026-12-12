/* Run with: node tests/cas-parse.test.js  (Node 18+, no dependencies). Everything here is made up. */
"use strict";
var fs = require("fs"), path = require("path"), assert = require("assert");
global.window = global;
var root = path.join(__dirname, "..");
eval(fs.readFileSync(path.join(root, "assets/js/cas-parse.js"), "utf8"));
eval(fs.readFileSync(path.join(root, "assets/js/holdings.js"), "utf8"));
var CAS = window.CAS, H = window.Holdings;
var passed = 0;
function t(name, fn) { fn(); passed++; console.log("ok - " + name); }

var FAKE = fs.readFileSync(path.join(__dirname, "fixtures/sample-cas-nsdl.txt"), "utf8");

t("readNumbers: stock row face value, qty, price, value", function () {
  var r = CAS.readNumbers([10, 5, 311.7, 1558.5]);
  assert.strictEqual(r.units, 5); assert.strictEqual(r.price, 311.7); assert.strictEqual(r.value, 1558.5); assert.strictEqual(r.cost, null);
});
t("readNumbers: MF folio row units, avg cost, cost, NAV, value, gain, return", function () {
  var r = CAS.readNumbers([1234.793, 12.3891, 15297.62, 13.622, 16820.4, 1522.78, 5.42]);
  assert.strictEqual(r.units, 1234.793); assert.strictEqual(r.value, 16820.4); assert.strictEqual(r.price, 13.622);
  assert.strictEqual(r.cost, 15297.62); assert.strictEqual(r.gain, 1522.78);
});
t("readNumbers: CDSL row with zero safekeep and pledge", function () {
  var r = CAS.readNumbers([20, 0, 0, 502.75, 10055]);
  assert.strictEqual(r.units, 20); assert.strictEqual(r.value, 10055); assert.strictEqual(r.cost, null);
});

var parsed = CAS.parseText(FAKE);
t("finds the statement date and kind", function () {
  assert.strictEqual(parsed.asOn, "30-Nov-2026");
  assert.strictEqual(parsed.kind, "nsdl-cas");
});
t("reads all holdings and skips transactions", function () {
  assert.strictEqual(parsed.holdings.length, 6, JSON.stringify(parsed.holdings.map(function (h) { return h.isin; })));
});
t("accounts named from the line above, IDs reduced to last four", function () {
  var names = parsed.accounts.map(function (a) { return a.name; });
  assert.ok(names.indexOf("SAMPLE BROKING LIMITED") >= 0, names.join("|"));
  assert.ok(names.indexOf("EXAMPLE INVEST PRIVATE LIMITED") >= 0, names.join("|"));
  var broker = parsed.accounts.filter(function (a) { return a.name === "SAMPLE BROKING LIMITED"; })[0];
  assert.strictEqual(broker.ref, "…5678");
  assert.ok(!/12345678/.test(JSON.stringify(parsed.accounts)));
});
t("wrapped names are joined", function () {
  var h = parsed.holdings.filter(function (x) { return x.isin === "INE000A01011"; })[0];
  assert.strictEqual(h.name, "ALPHA INDUSTRIES LIMITED");
  assert.strictEqual(h.assetClass, "equity"); assert.strictEqual(h.value, 25000);
});
t("mutual fund folios carry cost and gain, folio masked", function () {
  var h = parsed.holdings.filter(function (x) { return x.isin === "INF000K01AB2"; })[0];
  assert.strictEqual(h.assetClass, "mutual_fund"); assert.strictEqual(h.cost, 40000); assert.strictEqual(h.value, 50000);
  assert.strictEqual(h.gain, 10000); assert.strictEqual(h.folio, "…4321");
});
t("totals match the statement summary, so no warnings", function () {
  assert.deepStrictEqual(parsed.warnings, []);
});
t("no PAN or holder name in the output", function () {
  var json = JSON.stringify(parsed.holdings) + JSON.stringify(parsed.accounts);
  assert.ok(!/ABCDE1234F/.test(json)); assert.ok(!/SAMPLE TAXPAYER/.test(json));
});
t("warns when the rows do not add up", function () {
  var broken = CAS.parseText(FAKE.replace("INE000B01019 BETA POWER LTD 10.00 100 150.00 15,000.00\n", ""));
  assert.ok(broken.warnings.some(function (w) { return /add up/.test(w); }), broken.warnings.join("\n"));
});
t("Holdings.summarize groups by class and account", function () {
  var src = H.fromCas(parsed);
  var s = H.summarize([src]);
  assert.strictEqual(Math.round(s.total), 25000 + 15000 + 8000 + 12000 + 50000 + 30000);
  assert.strictEqual(s.byClass[0].key, "mutual_fund");
  assert.strictEqual(s.byAccount.length, 3);
  assert.strictEqual(s.costKnown, 40000 + 31000);
  assert.strictEqual(s.valueWithCost - s.costKnown, 9000);
});
t("Holdings.normalize round-trips a downloaded file and rejects others", function () {
  var src = H.fromCas(parsed);
  var again = H.normalize(JSON.parse(H.toJson(src)));
  assert.strictEqual(again.holdings.length, 6);
  assert.throws(function () { H.normalize({ foo: 1 }); }, /not a holdings file/);
});
console.log(passed + " tests passed");
