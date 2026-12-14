/*
 * Read a depository Consolidated Account Statement (CAS) from NSDL or CDSL and list the holdings in it.
 * Classic script: exposes window.CAS.
 *
 * Nothing leaves the device. The PDF is opened in the browser with the vendored PDF.js (assets/vendor/pdfjs),
 * including password-protected statements. The password is passed straight to PDF.js and is never stored.
 *
 * How the reader works (no fixed column positions, so small layout changes do not break it):
 *   1. Text pieces on each page are grouped into lines by their vertical position and sorted left to right.
 *   2. Account headings ("NSDL Demat Account", "CDSL Demat Account", "DP ID ... Client ID ...") and table titles
 *      ("Equities (E)", "Mutual Fund Folios (F)", ...) tell us which account and asset type we are in.
 *   3. Every line inside a holdings table that starts with an ISIN is one holding. Among its numbers we look for
 *      quantity x price = value; the last such product is the market value, an earlier one is the cost.
 *   4. The account totals printed in the statement's summary are compared with the sum of the rows we read.
 *
 * Personal identifiers are never extracted: names, PAN and address lines are skipped, and DP, client and folio
 * numbers are kept only as their last four characters, so you can tell accounts apart.
 */
(function () {
  "use strict";

  var ISIN_RE = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/;
  var NUM_RE = /^\(?-?(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?\)?$/;
  var DATE = "(\\d{1,2}[-\\/ ](?:[A-Za-z]{3,9}|\\d{1,2})[-\\/ ]\\d{4})";

  /* Table titles and what they hold. Order matters: the first match wins. */
  var SECTIONS = [
    { re: /^Mutual Fund Folios\s*\(F\)/i, assetClass: "mutual_fund", folios: true },
    { re: /^Specialized Investment Funds?\s*\(SF\)/i, assetClass: "mutual_fund", folios: true },
    { re: /^Equities\s*\(E\)/i, assetClass: "equity" },
    { re: /^Mutual Funds\s*\(M\)/i, assetClass: "mutual_fund" },
    { re: /^Corporate Bonds\s*\(C\)/i, assetClass: "bond" },
    { re: /^Government Securities\s*\(G\)/i, assetClass: "government" },
    { re: /^Preference Shares\s*\(P\)/i, assetClass: "preference" },
    { re: /^Alternate Investment Funds?\s*\(A\)/i, assetClass: "aif" },
    { re: /^MUTUAL FUND UNITS HELD (AS ON|WITH)/i, assetClass: "mutual_fund", folios: true },
    { re: /^HOLDING STATEMENT OF BONDS/i, assetClass: "bond" },
    { re: /^HOLDING STATEMENT AS ON/i, assetClass: null }
  ];

  var ASSET_LABELS = {
    equity: "Shares",
    mutual_fund: "Mutual funds",
    bond: "Bonds and debentures",
    government: "Government securities",
    preference: "Preference shares",
    aif: "Alternative investment funds",
    other: "Other"
  };

  function toNumber(s) {
    if (typeof s === "number") return s;
    if (s == null) return null;
    var t = String(s).trim();
    var neg = /^\(.*\)$/.test(t) || t.charAt(0) === "-";
    t = t.replace(/[(),\-\s₹]/g, "");
    if (t === "" || isNaN(Number(t))) return null;
    var n = Number(t);
    return neg ? -n : n;
  }

  function lastFour(s) {
    s = String(s || "").replace(/\s+/g, "");
    return s.length > 4 ? "…" + s.slice(-4) : s;
  }

  /** Guess the asset class from the ISIN when the table title did not say. */
  function classFromIsin(isin) {
    if (/^INF/.test(isin)) return "mutual_fund";
    if (/^IN[0-9]/.test(isin)) return "government";
    if (/^INE/.test(isin)) return "equity";
    return "other";
  }

  /**
   * Group PDF.js text items of one page into lines.
   * items: [{str, transform:[a,b,c,d,x,y], width}] as returned by page.getTextContent().
   * Returns [{y, tokens:[{x, t}]}], top of the page first, tokens split on spaces with an estimated x each.
   */
  function linesFromItems(items) {
    var rows = [];
    items.forEach(function (it) {
      if (!it || typeof it.str !== "string" || !it.str.trim()) return;
      var x = it.transform ? it.transform[4] : 0, y = it.transform ? it.transform[5] : 0;
      var row = null;
      for (var i = 0; i < rows.length; i++) if (Math.abs(rows[i].y - y) <= 2.5) { row = rows[i]; break; }
      if (!row) { row = { y: y, parts: [] }; rows.push(row); }
      row.parts.push({ x: x, str: it.str, width: it.width || 0 });
    });
    rows.sort(function (a, b) { return b.y - a.y; });
    return rows.map(function (r) {
      r.parts.sort(function (a, b) { return a.x - b.x; });
      var tokens = [];
      r.parts.forEach(function (p) {
        var len = p.str.length || 1, re = /\S+/g, m;
        while ((m = re.exec(p.str))) tokens.push({ x: p.x + (p.width ? (m.index / len) * p.width : m.index * 5), t: m[0] });
      });
      return { y: r.y, tokens: tokens };
    });
  }

  /** Turn pasted text into the same line shape (x is the character position). */
  function linesFromText(text) {
    return String(text || "").split(/\r?\n/).map(function (line) {
      var tokens = [], re = /\S+/g, m;
      while ((m = re.exec(line))) tokens.push({ x: m.index * 5, t: m[0] });
      return { y: 0, tokens: tokens };
    }).filter(function (l) { return l.tokens.length; });
  }

  function near(a, b) {
    var tol = Math.max(1, Math.abs(b) * 0.005);
    return Math.abs(a - b) <= tol;
  }

  /**
   * Read the numbers of one holding row.
   * nums: numbers in left-to-right order. Returns {units, price, value, cost, costPrice, gain} (any may be null).
   */
  function readNumbers(nums) {
    var out = { units: null, price: null, value: null, cost: null, costPrice: null, gain: null };
    var products = [];
    for (var k = nums.length - 1; k >= 2; k--) {
      for (var j = k - 1; j >= 1; j--) {
        for (var i = j - 1; i >= 0; i--) {
          var a = nums[i], b = nums[j], c = nums[k];
          if (c < 0 || a < 0 || b < 0) continue;
          if (c === 0 && a !== 0 && b !== 0) continue;
          if (near(a * b, c)) products.push({ i: i, j: j, k: k });
        }
      }
    }
    if (!products.length) return out;
    // The market value is the right-most product; prefer the price sitting just before it.
    var kMax = products[0].k;
    var best = products.filter(function (p) { return p.k === kMax; }).sort(function (p, q) { return (q.j - p.j) || (p.i - q.i); })[0];
    out.units = nums[best.i]; out.price = nums[best.j]; out.value = nums[best.k];
    // An earlier product with the same quantity is the cost (quantity x average cost = total cost).
    var costP = products.filter(function (p) { return p.k < best.j && p.k > best.i && nums[p.k] > 0 && (p.i === best.i || p.j === best.i); })[0];
    if (costP) {
      out.cost = nums[costP.k];
      out.costPrice = nums[costP.i === best.i ? costP.j : costP.i];
      var g = nums[best.k + 1];
      out.gain = (g != null && near(g, out.value - out.cost)) ? g : Math.round((out.value - out.cost) * 100) / 100;
    }
    return out;
  }

  function lineText(line) { return line.tokens.map(function (t) { return t.t; }).join(" "); }

  /**
   * Parse a CAS that has already been split into lines.
   * pages: array of pages, each an array of lines {tokens:[{x,t}]} (from linesFromItems or linesFromText).
   * Returns {kind, asOn, accounts:[...], holdings:[...], warnings:[...], lines}.
   */
  function parse(pages) {
    var accounts = [], byKey = {}, holdings = [], warnings = [];
    var current = null, section = null, inTable = false, prevText = "", pendingDepository = null, asOn = null;
    var kind = "cas", last = null, flat = [];

    function account(key, init) {
      if (!byKey[key]) { byKey[key] = { id: "a" + (accounts.length + 1), key: key, name: "", depository: "", ref: "", statementValue: null, statementCount: null }; accounts.push(byKey[key]); }
      var a = byKey[key];
      Object.keys(init || {}).forEach(function (k) { if (init[k] != null && init[k] !== "" && (a[k] == null || a[k] === "")) a[k] = init[k]; });
      return a;
    }

    function looksLikeName(s) {
      return /[A-Za-z]{3}/.test(s) && !/PAN|Demat Account|DP\s*ID|Client\s*ID|ISIN|Statement|Page \d|^Total|Folio|Holder/i.test(s) && !/\d{4,}/.test(s);
    }

    pages.forEach(function (lines) {
      lines.forEach(function (line) {
        var text = lineText(line).replace(/\s+/g, " ").trim();
        if (!text) return;
        flat.push(text);

        if (!asOn) {
          var m1 = text.match(new RegExp("(?:as on|as at)\\s*:?\\s*" + DATE, "i")) || text.match(new RegExp("period\\s+from\\s+" + DATE + "\\s+to\\s+" + DATE, "i"));
          if (m1) asOn = m1[2] || m1[1];
        }
        if (/^NSDL\b|National Securities Depository/i.test(text) && kind === "cas") kind = "nsdl-cas";
        if (/Central Depository Services/i.test(text) && kind === "cas") kind = "cdsl-cas";

        // Transaction listings repeat ISINs; they are not holdings.
        if (/Summary of Transactions?|Transaction Details|Statement of Transactions|Portfolio Value Trend/i.test(text)) {
          inTable = false; last = null; prevText = ""; return;
        }

        // Account summary: "CDSL Demat Account [DP ID:.. Client ID:..] 12 1,23,456.78"
        var mAcc = text.match(/\b(NSDL|CDSL)\s+Demat\s+Account\b(?:\s+DP\s*ID\s*:?\s*([A-Z0-9]+)\s+Client\s*ID\s*:?\s*([0-9]+))?(?:\s+(\d+)\s+([\d,]+\.\d+))?/i);
        if (mAcc) {
          var dep = mAcc[1].toUpperCase();
          var name = looksLikeName(prevText) ? prevText : "";
          if (mAcc[2]) {
            current = account(mAcc[2] + mAcc[3], { depository: dep, name: name, ref: lastFour(mAcc[3]) });
          } else {
            current = null;
            pendingDepository = { depository: dep, name: name };
          }
          if (mAcc[4]) {
            if (current) { current.statementCount = Number(mAcc[4]); current.statementValue = toNumber(mAcc[5]); }
            else pendingDepository.summary = { count: Number(mAcc[4]), value: toNumber(mAcc[5]) };
          }
          inTable = false; last = null; prevText = text; return;
        }

        var mId = text.match(/DP\s*ID\s*:?\s*([A-Z0-9]+)\s*,?\s*Client\s*ID\s*:?\s*([0-9]+)/i) || text.match(/\bBO\s*ID\s*:?\s*(\d{8})(\d{8})\b/i);
        if (mId) {
          var p = pendingDepository || {};
          current = account(mId[1] + mId[2], { depository: p.depository || (/^IN/i.test(mId[1]) ? "NSDL" : "CDSL"), name: p.name, ref: lastFour(mId[2]) });
          if (p.summary && current.statementValue == null) { current.statementValue = p.summary.value; current.statementCount = p.summary.count; }
          pendingDepository = null; inTable = false; last = null; prevText = text; return;
        }

        var mMf = text.match(/^Mutual Fund Folios\s+(\d+)\s+Folios?\s+(\d+)\s+([\d,]+\.\d+)/i);
        if (mMf) {
          var mf = account("MF", { depository: "MF", name: "Mutual fund folios" });
          mf.statementValue = (mf.statementValue || 0) + toNumber(mMf[3]);
          mf.statementCount = (mf.statementCount || 0) + Number(mMf[2]);
          prevText = text; return;
        }

        // Table title. A title followed by numbers is a line of the portfolio summary, not a table.
        for (var s = 0; s < SECTIONS.length; s++) {
          if (SECTIONS[s].re.test(text)) {
            var rest = text.replace(SECTIONS[s].re, "").trim();
            if (rest && /^[\d,.\s%()-]+$/.test(rest)) { prevText = text; return; }
            section = SECTIONS[s];
            if (section.folios) current = account("MF", { depository: "MF", name: "Mutual fund folios" });
            inTable = true; last = null; prevText = text; return;
          }
        }

        if (/^(Sub\s*Total|Grand\s*Total|Total)\b/i.test(text)) { inTable = false; last = null; prevText = text; return; }

        // A column header on a new page continues the table.
        if (/\bISIN\b/i.test(text) && /Value|Balance|Units|Shares/i.test(text)) { inTable = !!section || !!current; last = null; prevText = text; return; }

        var isinIdx = -1;
        for (var t = 0; t < line.tokens.length && t < 3; t++) if (ISIN_RE.test(line.tokens[t].t)) { isinIdx = t; break; }

        if (isinIdx >= 0 && inTable) {
          var isin = line.tokens[isinIdx].t, nums = [], words = [], folio = null, firstNumX = Infinity, nameX = null;
          line.tokens.forEach(function (tok, idx) {
            if (idx === isinIdx) return;
            if (NUM_RE.test(tok.t)) { nums.push({ v: toNumber(tok.t), raw: tok.t, x: tok.x }); if (tok.x < firstNumX) firstNumX = tok.x; }
            else if (/^\d+\s*\/\s*\d+$/.test(tok.t) || /^\d{5,}\/?$/.test(tok.t)) folio = tok.t;
            else { words.push(tok.t); if (nameX == null) nameX = tok.x; }
          });
          // A plain-digit folio number comes before the quantity in folio tables: set it aside.
          if (section && section.folios && !folio && nums.length > 3 && /^\d{5,}$/.test(nums[0].raw)) folio = nums.shift().raw;
          var r = readNumbers(nums.map(function (n) { return n.v; }));
          if (!current) current = account("unknown", { depository: pendingDepository ? pendingDepository.depository : "", name: pendingDepository ? pendingDepository.name : "Account not identified" });
          var h = {
            accountId: current.id,
            isin: isin,
            name: words.join(" "),
            assetClass: (section && section.assetClass) || classFromIsin(isin),
            units: r.units, price: r.price, value: r.value,
            cost: r.cost, gain: r.gain,
            folio: folio ? lastFour(folio) : null,
            check: r.value == null ? "Could not tell quantity, price and value apart. Numbers on this line: " + nums.map(function (n) { return n.raw; }).join(", ") : null
          };
          if (section && section.assetClass === null && h.assetClass === "equity" && /^INF/.test(isin)) h.assetClass = "mutual_fund";
          holdings.push(h);
          last = { h: h, nameX: nameX == null ? line.tokens[isinIdx].x : nameX, numX: firstNumX };
          prevText = text; return;
        }

        // A wrapped security name: text only, under the name column of the row above.
        if (last && inTable && !line.tokens.some(function (tok) { return NUM_RE.test(tok.t); }) && line.tokens[0].x >= last.nameX - 15 && line.tokens[0].x < last.numX) {
          last.h.name = (last.h.name + " " + text).trim();
          return;
        }
        last = null;
        prevText = text;
      });
    });

    // Compare what we read with the statement's own totals.
    accounts.forEach(function (a) {
      var rows = holdings.filter(function (h) { return h.accountId === a.id; });
      a.parsedValue = rows.reduce(function (s, h) { return s + (h.value || 0); }, 0);
      a.parsedCount = rows.length;
      if (a.statementValue != null && Math.abs(a.parsedValue - a.statementValue) > Math.max(1, a.statementValue * 0.001)) {
        warnings.push((a.name || a.depository + " account") + ": the statement says " + a.statementValue.toFixed(2) + " but the rows we read add up to " + a.parsedValue.toFixed(2) + ". Some rows may be missing or misread.");
      }
      if (a.statementCount != null && a.statementCount !== rows.length) {
        warnings.push((a.name || a.depository + " account") + ": the statement lists " + a.statementCount + " holdings, we read " + rows.length + ".");
      }
    });
    holdings.forEach(function (h) { if (h.check) warnings.push(h.isin + " " + h.name + ": " + h.check); });
    if (!holdings.length) warnings.push("No holdings found. Is this a CAS from NSDL or CDSL? Try the paste-text option, or open \"What the reader saw\" to check the text.");

    return {
      kind: kind,
      asOn: asOn,
      accounts: accounts.filter(function (a) { return a.parsedCount > 0 || a.statementValue != null; }).map(function (a) {
        return { id: a.id, name: a.name || (a.depository === "MF" ? "Mutual fund folios" : a.depository + " demat account"), depository: a.depository, ref: a.ref, statementValue: a.statementValue, statementCount: a.statementCount, parsedValue: a.parsedValue, parsedCount: a.parsedCount };
      }),
      holdings: holdings,
      warnings: warnings,
      lines: flat
    };
  }

  /**
   * Open a CAS PDF with PDF.js and return its lines, page by page.
   * Rejects with err.code = "PASSWORD_NEEDED" or "PASSWORD_WRONG" when the password is missing or wrong.
   */
  function readPdf(data, password) {
    var lib = (typeof window !== "undefined" && window.pdfjsLib) || null;
    if (!lib) return Promise.reject(new Error("The PDF reader did not load. Check that assets/vendor/pdfjs is present."));
    var task = lib.getDocument({ data: data, password: password || "", isEvalSupported: false, disableFontFace: true, useSystemFonts: false, stopAtErrors: false });
    return task.promise.then(function (doc) {
      var pages = [], chain = Promise.resolve();
      for (var n = 1; n <= doc.numPages; n++) {
        (function (pn) {
          chain = chain.then(function () { return doc.getPage(pn); })
            .then(function (page) { return page.getTextContent(); })
            .then(function (tc) { pages.push(linesFromItems(tc.items)); });
        })(n);
      }
      return chain.then(function () { doc.destroy(); return pages; });
    }, function (err) {
      if (err && err.name === "PasswordException") {
        var e = new Error(err.code === 2 ? "That password did not open the file." : "This PDF is password protected. Enter its password.");
        e.code = err.code === 2 ? "PASSWORD_WRONG" : "PASSWORD_NEEDED";
        throw e;
      }
      throw err;
    });
  }

  window.CAS = {
    parse: parse,
    parseText: function (text) { return parse([linesFromText(text)]); },
    readPdf: readPdf,
    linesFromItems: linesFromItems,
    linesFromText: linesFromText,
    readNumbers: readNumbers,
    classFromIsin: classFromIsin,
    ASSET_LABELS: ASSET_LABELS
  };
})();
