/* Run with: node tests/form16-parse.test.js  (Node 18+, no dependencies). The fixture is fake. */
"use strict";
var fs = require("fs"), path = require("path"), assert = require("assert");
global.window = global;
var root = path.join(__dirname, "..");
eval(fs.readFileSync(path.join(root, "assets/js/form16-parse.js"), "utf8"));
var F = window.Form16;

// Build a small fake Form 16 PDF in memory (PDFs are git-ignored in this public repo on purpose).
function fakeForm16Pdf() {
  var zlib = require("zlib");
  var lines = [
    "FORM NO. 16", "PART A", "Name and address of the Employee: Sample Taxpayer", "PAN of the Employee ABCDE1234F",
    "Assessment Year 2026-27",
    "Quarter(s) Receipt Numbers Amount paid/credited Amount of tax deducted (Rs.) Amount of tax deposited/remitted (Rs.)",
    "Total (Rs.) 2400000.00 310000.00 310000.00",
    "PART B (Annexure)",
    "Whether opting out of taxation u/s 115BAC(1A)? No",
    "(a) Salary as per provisions contained in section 17(1) 2100000.00",
    "(b) Value of perquisites under section 17(2) (as per Form No. 12BA, wherever applicable) 300000.00",
    "(c) Profits in lieu of salary under section 17(3) (as per Form No. 12BA, wherever applicable) 0.00",
    "(i) House rent allowance under section 10(13A) 0.00",
    "(a) Standard deduction under section 16(ia) 75000.00",
    "(c) Tax on employment under section 16(iii) 0.00",
    "Income (or admissible loss) from house property reported by employee offered for TDS -0.00",
    "(k) Deduction in respect of contribution by Employer to pension scheme under section 80CCD(2) 120000.00 120000.00",
    "(a) Deduction in respect of life insurance premia, contributions to provident fund etc. under section 80C 150000.00 0.00",
    "Net tax payable (17-18) 310000.00"
  ];
  var ops = ["BT /F1 9 Tf 40 800 Td 11 TL"].concat(lines.map(function (l) {
    return "(" + l.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)") + ") Tj T*";
  }), ["ET"]).join("\n");
  var content = zlib.deflateSync(Buffer.from(ops, "latin1"));
  var objs = [
    Buffer.from("<< /Type /Catalog /Pages 2 0 R >>"),
    Buffer.from("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"),
    Buffer.from("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>"),
    Buffer.concat([Buffer.from("<< /Length " + content.length + " /Filter /FlateDecode >>\nstream\n"), content, Buffer.from("\nendstream")]),
    Buffer.from("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
  ];
  var parts = [Buffer.from("%PDF-1.4\n")];
  objs.forEach(function (o, i) { parts.push(Buffer.from((i + 1) + " 0 obj\n"), o, Buffer.from("\nendobj\n")); });
  parts.push(Buffer.from("trailer << /Size 6 /Root 1 0 R >>\n%%EOF\n"));
  return new Uint8Array(Buffer.concat(parts));
}

F.extractPdfText(fakeForm16Pdf()).then(function (text) {
  assert.ok(/Salary as per provisions/.test(text), "text extracted");
  var r = F.parseForm16Text(text);
  assert.strictEqual(r.fields.salary17_1, 2100000);
  assert.strictEqual(r.fields.perquisites, 300000);
  assert.strictEqual(r.fields.standardDeduction, 75000);
  assert.strictEqual(r.fields.s80CCD2, 120000);
  assert.strictEqual(r.fields.s80C, 0, "deductible column, not gross");
  assert.strictEqual(r.fields.tdsTotal, 310000);
  assert.strictEqual(r.fields.taxPayable, 310000);
  assert.strictEqual(r.regimeOld, false);
  assert.strictEqual(r.assessmentYear, "2026-27");
  assert.ok(!("pan" in r.fields));
  console.log("ok - fake Form 16 PDF parsed (" + r.found.length + " fields)");

  var pasted = "Salary as per provisions contained in section 17(1)\n18,50,000.00\nHouse rent allowance under section 10(13A)\n2,40,000.00\nWhether opting out of taxation u/s 115BAC(1A)? Yes";
  var p = F.parseForm16Text(pasted);
  assert.strictEqual(p.fields.salary17_1, 1850000);
  assert.strictEqual(p.fields.hraExempt, 240000);
  assert.strictEqual(p.regimeOld, true);
  console.log("ok - pasted text with Indian digit grouping parsed");
  console.log("\n2 tests passed");
}).catch(function (e) { console.error(e); process.exit(1); });
