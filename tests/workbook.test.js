/* Run with: node tests/workbook.test.js  (no dependencies)
   Checks downloads/foreign-shares-fastds-checker.xlsx: its saved results must match the page's own logic, and it must
   hold only the made-up examples. If this fails after a rule change, run scripts/build_shares_workbook.py. */
"use strict";
var fs = require("fs"), path = require("path"), zlib = require("zlib"), assert = require("assert");
global.window = global;
var root = path.join(__dirname, "..");
["data/fastds-2026.js", "data/shares-2026.js", "data/sources.js", "assets/js/fastds-logic.js"].forEach(function (f) { require(path.join(root, f)); });
var F = window.FastDS, S = window.SHARE_CHECKER, X = S.examples;
var n = 0;
function t(name, fn) { fn(); n++; console.log("ok -", name); }

/** All files in a zip, by name. Reads the central directory at the end of the file. */
function unzip(buf) {
  var end = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])), at = buf.readUInt32LE(end + 16), out = {};
  for (var i = 0; i < buf.readUInt16LE(end + 10); i++) {
    var method = buf.readUInt16LE(at + 10), size = buf.readUInt32LE(at + 20), nameLen = buf.readUInt16LE(at + 28), local = buf.readUInt32LE(at + 42);
    var start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    var data = buf.subarray(start, start + size);
    out[buf.toString("utf8", at + 46, at + 46 + nameLen)] = (method === 8 ? zlib.inflateRawSync(data) : data).toString("utf8");
    at += 46 + nameLen + buf.readUInt16LE(at + 30) + buf.readUInt16LE(at + 32);
  }
  return out;
}
function decode(s) { return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&"); }

var files = unzip(fs.readFileSync(path.join(root, "downloads/foreign-shares-fastds-checker.xlsx")));
var strings = (files["xl/sharedStrings.xml"].match(/<si>[\s\S]*?<\/si>/g) || []).map(function (si) {
  return decode((si.match(/<t[ >][\s\S]*?<\/t>/g) || []).map(function (x) { return x.replace(/<[^>]+>/g, ""); }).join(""));
});
var names = files["xl/workbook.xml"].match(/<sheet [^>]*>/g).map(function (x) { return decode(/name="([^"]*)"/.exec(x)[1]); });

/** Saved cell values of one sheet: { A1: "text" or number }. */
function sheet(name) {
  var xml = files["xl/worksheets/sheet" + (names.indexOf(name) + 1) + ".xml"], out = {}, re = /<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, m;
  while ((m = re.exec(xml))) {
    var v = /<v>([\s\S]*?)<\/v>/.exec(m[3] || "");
    if (!v) continue;
    out[m[1]] = /t="s"/.test(m[2]) ? strings[Number(v[1])] : /t="str"/.test(m[2]) ? decode(v[1]) : Number(v[1]);
  }
  return out;
}
var ROUTE = { A: "A", B: "B", R: "Revise", CA: "CA", none: "None" };
function near(a, b, what) { assert.ok(Math.abs((a || 0) - b) < 0.01, what + ": spreadsheet " + a + ", page " + b); }
var lots = sheet("Lots"), income = sheet("Income"), sum = sheet("Summary");
var valued = F.valueLots(X.lots, X.price);
var assets = F.lotsToAssets(X.lots, X.price, "shares");

t("Every example lot has the same value, route and Form 1 option", function () {
  X.lots.forEach(function (l, i) {
    var r = 5 + i, c = F.classifyLot(l, "shares");
    assert.strictEqual(lots["A" + r], l.label);
    near(lots["S" + r], valued.lots[i].valueInr, l.label);
    assert.strictEqual(lots["T" + r], ROUTE[c.category], l.label);
    assert.strictEqual(lots["U" + r] || "", c.box || "", l.label);
  });
  assert.ok(!lots["A" + (5 + X.lots.length)], "no rows beyond the examples");
});
t("Every example income row has the same missing part, value and route", function () {
  X.incomes.forEach(function (x, i) {
    var r = 5 + i, g = F.incomeGap(x, "valuation", X.price);
    assert.strictEqual(income["A" + r], x.label);
    near(income["M" + r], g.gapInr, x.label);
    near(income["N" + r], g.valueInr, x.label);
    assert.strictEqual(income["O" + r], ROUTE[F.classifyIncome(x).category], x.label);
  });
  assert.ok(!income["A" + (5 + X.incomes.length)], "no rows beyond the examples");
});
t("The Summary matches the page's estimate", function () {
  var s = F.summarise(assets, X.incomes, { price: X.price });
  // The page rounds each group of lots to a rupee.
  function close(a, b, what) { assert.ok(Math.abs(a - b) <= 2, what + ": spreadsheet " + a + ", page " + b); }
  close(sum.B7, s.totalA, "Category A total");
  close(sum.B10, s.totalB, "Category B total");
  close(sum.B12, s.feeB, "Category B fee");
  close(sum.B13, s.payable, "Estimate");
  close(sum.B15, s.payableIfRelief, "Estimate with relief");
  assert.strictEqual(sum.B16, s.boxes.join(", "));
  assert.strictEqual(sum.B19, s.caCount);
  assert.strictEqual(sum.B20, s.form67Count);
});
t("Every source cited in the shares data exists", function () {
  var ids = window.TAX_SOURCES.map(function (s) { return s.id; });
  S.situations.concat(S.rules).forEach(function (x) {
    x.sources.split(/\s+/).filter(Boolean).forEach(function (r) { assert.ok(ids.indexOf(r.split(":")[0]) !== -1, r); });
  });
});
t("Nothing hidden, no macros, comments, outside links, PANs or email addresses", function () {
  Object.keys(files).forEach(function (f) { assert.ok(!/comment|vba|externalLink|customXml|media\//i.test(f), f); });
  assert.ok(!/state="(hidden|veryHidden)"/.test(files["xl/workbook.xml"]));
  assert.ok(!/#(REF|NAME|VALUE|DIV|N\/A)/.test(strings.join("\n")));
  Object.keys(files).forEach(function (f) {
    assert.ok(!/\b[A-Z]{5}\d{4}[A-Z]\b/.test(files[f]), "PAN-like text in " + f);
    assert.ok(!/[\w.]+@[\w-]+\.[a-z]{2,}/i.test(files[f]), "email in " + f);
  });
});
console.log("\n" + n + " tests passed");
