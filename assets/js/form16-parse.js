/*
 * Read a Form 16 in the browser and pick out the amounts the calculator needs.
 * Classic script: exposes window.Form16.
 *
 * Nothing leaves the device. The PDF is decoded here with the browser's built-in DecompressionStream, so no PDF
 * library or network call is needed. This simple reader handles the text-based PDFs that TRACES and most payroll
 * systems produce. Scanned or unusually encoded PDFs cannot be read; for those, the page offers a "paste the text"
 * box instead.
 *
 * Personal identifiers (name, PAN, TAN, address) are never extracted.
 */
(function () {
  "use strict";

  function bytesToLatin1(bytes) {
    var out = "", CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) out += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return out;
  }

  function inflate(bytes) {
    if (typeof DecompressionStream === "undefined") return Promise.reject(new Error("This browser cannot decompress PDF streams."));
    var ds = new DecompressionStream("deflate");
    var stream = new Blob([bytes]).stream().pipeThrough(ds);
    return new Response(stream).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }

  /** Decode a PDF literal string body (without the outer parentheses). */
  function decodeLiteral(s) {
    return s.replace(/\\([nrtbf()\\]|[0-7]{1,3}|\r?\n)/g, function (m, c) {
      if (c === "n") return "\n"; if (c === "r") return "\r"; if (c === "t") return "\t";
      if (c === "b" || c === "f") return "";
      if (c === "(" || c === ")" || c === "\\") return c;
      if (/^[0-7]+$/.test(c)) return String.fromCharCode(parseInt(c, 8));
      return "";
    });
  }

  function decodeHex(h) {
    h = h.replace(/\s+/g, "");
    if (h.length % 2) h += "0";
    var out = "";
    // Two-byte hex (common with Identity-H fonts) usually starts with 00 for Latin text.
    var twoByte = h.length % 4 === 0 && /^(00[0-9a-f]{2})+$/i.test(h);
    var step = twoByte ? 4 : 2;
    for (var i = 0; i < h.length; i += step) out += String.fromCharCode(parseInt(h.substr(i, step), 16));
    return out;
  }

  /** Pull visible text out of one decompressed content stream. */
  function textFromContent(content) {
    var out = [];
    var re = /\[((?:\\.|[^\]\\])*)\]\s*TJ|\(((?:\\.|[^)\\])*)\)\s*(?:Tj|'|")|<([0-9A-Fa-f\s]+)>\s*Tj|(T\*|Td|TD|Tm|ET)\b/g;
    var m;
    while ((m = re.exec(content))) {
      if (m[1] != null) {
        var parts = [], r2 = /\(((?:\\.|[^)\\])*)\)|<([0-9A-Fa-f\s]+)>|(-?\d+(?:\.\d+)?)/g, k;
        while ((k = r2.exec(m[1]))) {
          if (k[1] != null) parts.push(decodeLiteral(k[1]));
          else if (k[2] != null) parts.push(decodeHex(k[2]));
          else if (Number(k[3]) < -200) parts.push(" ");
        }
        out.push(parts.join(""));
      } else if (m[2] != null) out.push(decodeLiteral(m[2]));
      else if (m[3] != null) out.push(decodeHex(m[3]));
      else out.push("\n");
    }
    return out.join("").replace(/[ \t]+\n/g, "\n").replace(/\n{2,}/g, "\n");
  }

  /** Extract text from a PDF (ArrayBuffer or Uint8Array). Resolves to a string. */
  function extractPdfText(buffer) {
    var bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    var raw = bytesToLatin1(bytes);
    if (raw.slice(0, 5) !== "%PDF-") return Promise.reject(new Error("This file is not a PDF."));
    if (/\/Encrypt\b/.test(raw)) return Promise.reject(new Error("This PDF is password-protected. Open it, remove the password (or print it to a new PDF), then try again."));
    var jobs = [];
    var re = /stream\r?\n/g, m;
    while ((m = re.exec(raw))) {
      var start = m.index + m[0].length;
      var end = raw.indexOf("endstream", start);
      if (end < 0) break;
      var dictStart = raw.lastIndexOf("obj", m.index);
      var dict = raw.slice(dictStart, m.index);
      re.lastIndex = end;
      if (/\/Subtype\s*\/Image|\/Type\s*\/(XRef|ObjStm|Metadata)|\/Length1|\/FontFile/.test(dict)) continue;
      var len = /\/Length\s+(\d+)(?!\s+\d+\s+R)/.exec(dict);
      var stop = end;
      if (len && start + Number(len[1]) <= end) stop = start + Number(len[1]);
      else while (stop > start && (raw.charCodeAt(stop - 1) === 10 || raw.charCodeAt(stop - 1) === 13)) stop--;
      var data = bytes.subarray(start, stop);
      if (/\/FlateDecode/.test(dict)) jobs.push(inflate(data).then(bytesToLatin1, function () { return ""; }));
      else if (!/\/Filter/.test(dict)) jobs.push(Promise.resolve(bytesToLatin1(data)));
    }
    return Promise.all(jobs).then(function (contents) {
      return contents.filter(function (c) { return /\bBT\b/.test(c); }).map(textFromContent).join("\n");
    });
  }

  // ---- Field detection --------------------------------------------------------------------------------------------

  var AMOUNT = /(?:Rs\.?\s*|₹\s*)?(\d{1,3}(?:,\d{2,3})+\.\d{2}|\d+\.\d{2})/g;

  /** Each field: label patterns (1961 Act wording in Form 16 up to FY 2025-26, and 2025 Act wording), and which amount to take. */
  var FIELDS = [
    { key: "salary17_1", label: "Salary under section 17(1)", re: [/salary as per provisions contained in section\s*17\s*\(\s*1\s*\)/i, /salary under section\s*17\s*\(\s*1\s*\)/i] },
    { key: "perquisites", label: "Perquisites under section 17(2)", re: [/value of perquisites under section\s*17\s*\(\s*2\s*\)/i, /perquisites? under section\s*17\s*\(\s*2\s*\)/i] },
    { key: "profitsInLieu", label: "Profits in lieu of salary, section 17(3)", re: [/profits in lieu of salary under section\s*17\s*\(\s*3\s*\)/i] },
    { key: "hraExempt", label: "HRA exempt (10(13A) / Schedule III)", re: [/house rent allowance under section\s*10\s*\(\s*13A\s*\)/i, /house rent allowance/i] },
    { key: "ltaExempt", label: "Leave travel (LTA) exempt", re: [/travel concession or assistance under section\s*10\s*\(\s*5\s*\)/i, /leave travel/i] },
    { key: "gratuityExempt", label: "Gratuity exempt", re: [/death-cum-retirement gratuity under section\s*10\s*\(\s*10\s*\)/i] },
    { key: "leaveEncashExempt", label: "Leave encashment exempt", re: [/cash equivalent of leave salary encashment under section\s*10\s*\(\s*10AA\s*\)/i] },
    { key: "standardDeduction", label: "Standard deduction", re: [/standard deduction under section\s*16\s*\(\s*ia\s*\)/i, /standard deduction/i] },
    { key: "professionalTax", label: "Professional tax", re: [/tax on employment under section\s*16\s*\(\s*iii\s*\)/i, /tax on employment/i] },
    { key: "houseProperty", label: "House property income/loss reported to employer", re: [/income \(or admissible loss\) from house property reported by (the )?employee/i], allowNegative: true },
    { key: "otherIncomeReported", label: "Other income reported to employer", re: [/income under the head other sources offered for TDS/i] },
    { key: "s80C", label: "80C (s. 123): PF, PPF, insurance etc.", re: [/under section\s*80C\b(?!C|CD)/i], pick: "last2" },
    { key: "s80CCC", label: "80CCC: pension fund", re: [/under section\s*80CCC\b/i], pick: "last2" },
    { key: "s80CCD1", label: "80CCD(1): own NPS", re: [/under section\s*80CCD\s*\(\s*1\s*\)(?!\s*\(?B)/i], pick: "last2" },
    { key: "s80CCD1B", label: "80CCD(1B): extra own NPS", re: [/under section\s*80CCD\s*\(\s*1B\s*\)/i], pick: "last2" },
    { key: "s80CCD2", label: "80CCD(2): employer NPS", re: [/under section\s*80CCD\s*\(\s*2\s*\)/i], pick: "last2" },
    { key: "s80D", label: "80D (s. 126): health insurance", re: [/under section\s*80D\b(?!D)/i], pick: "last2" },
    { key: "s80E", label: "80E (s. 129): education loan interest", re: [/under section\s*80E\b(?!E)/i], pick: "last2" },
    { key: "s80G", label: "80G (s. 133): donations", re: [/under section\s*80G\b(?!G)/i], pick: "last2" },
    { key: "s80TTA", label: "80TTA (s. 153): savings interest", re: [/under section\s*80TTA\b/i], pick: "last2" },
    { key: "taxPayable", label: "Net tax payable as per Form 16", re: [/net tax payable/i, /tax payable \(\s*\d+\s*-\s*\d+\s*\)/i] },
    { key: "tdsTotal", label: "Total tax deducted (Part A)", re: [/total\s*\(\s*rs\.?\s*\)/i], pick: "second" }
  ];

  function firstAmounts(text, from, count, allowNegative) {
    var windowText = text.slice(from, from + 260);
    var out = [], m;
    AMOUNT.lastIndex = 0;
    while ((m = AMOUNT.exec(windowText)) && out.length < count) {
      var v = Number(m[1].replace(/,/g, ""));
      if (allowNegative && windowText[m.index - 1] === "-") v = -v || 0;
      out.push(v);
    }
    return out;
  }

  /**
   * Find the calculator's fields in Form 16 text. Returns { fields: {key: number}, found: [{key,label,value}], regimeOld: bool|null, fy }.
   */
  function parseForm16Text(text) {
    var clean = String(text || "").replace(/ /g, " ").replace(/[ \t]+/g, " ");
    var fields = {}, found = [];
    FIELDS.forEach(function (f) {
      for (var i = 0; i < f.re.length; i++) {
        var m = f.re[i].exec(clean);
        if (!m) continue;
        var nums = firstAmounts(clean, m.index + m[0].length, f.pick ? 2 : 1, f.allowNegative);
        if (!nums.length) continue;
        var v = nums[0];
        if (f.pick === "last2" && nums.length > 1) v = nums[1];
        if (f.pick === "second") v = nums.length > 1 ? nums[1] : nums[0];
        fields[f.key] = v;
        found.push({ key: f.key, label: f.label, value: v });
        break;
      }
    });
    var regimeOld = null;
    var r = /opting out of taxation u\/?s\.?\s*115BAC\s*\(1A\)?[^A-Za-z]*(yes|no)/i.exec(clean) || /opted (?:for|out of) .*?(new|old) (?:tax )?regime/i.exec(clean);
    if (r) regimeOld = /yes|old/i.test(r[1]);
    var fy = /assessment year\s*(\d{4}\s*-\s*\d{2,4})/i.exec(clean);
    return { fields: fields, found: found, regimeOld: regimeOld, assessmentYear: fy ? fy[1].replace(/\s/g, "") : null, textLength: clean.length };
  }

  window.Form16 = { extractPdfText: extractPdfText, parseForm16Text: parseForm16Text, _textFromContent: textFromContent };
})();
