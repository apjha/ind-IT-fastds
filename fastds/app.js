/* FAST-DS page wiring. Classic script. Uses window.FastDS, window.TaxUI, window.FASTDS_RULES. */
(function () {
  "use strict";
  var F = window.FastDS, UI = window.TaxUI, R = window.FASTDS_RULES;
  var state = { assets: [], incomes: [] };
  var filings = [];
  var nextId = 1;

  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, children) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") e.textContent = attrs[k];
      else if (k === "className") e.className = attrs[k];
      else e.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }
  function select(options, value, onChange, placeholder) {
    var s = el("select");
    if (placeholder) s.appendChild(el("option", { value: "", text: placeholder }));
    Object.keys(options).forEach(function (k) {
      var o = el("option", { value: k, text: options[k] });
      if (k === value) o.selected = true;
      s.appendChild(o);
    });
    s.addEventListener("change", function () { onChange(s.value); });
    return s;
  }
  function input(type, value, onInput, attrs) {
    var i = el("input", Object.assign({ type: type }, attrs || {}));
    if (value !== undefined && value !== null) i.value = value;
    i.addEventListener("input", function () { onInput(i.value); });
    return i;
  }
  function field(label, control) { return el("label", {}, [label, control]); }

  // ---------- Deadline ----------
  function renderDeadline() {
    var d = F.daysUntil(R.lastDateToDeclare);
    $("days-left").textContent = d > 0 ? String(d) : "0 (window closed)";
  }

  // ---------- Eligibility gate ----------
  function renderGate() {
    var res = $("g-resident").value, pmla = $("g-pmla").value, bma = $("g-bma").value;
    var out = $("g-result");
    out.textContent = "";
    if (!res || !pmla || !bma) { out.appendChild(el("span", { className: "muted", text: "Answer all three questions." })); return; }
    var blocks = F.eligibilityBlocks({ residentInYear: res === "yes", pmla: pmla === "yes", bmaConcluded: bma === "yes" });
    if (blocks.length === 0) {
      out.appendChild(el("p", { className: "ok", text: "On these answers, you can use FAST-DS. Continue to the checker below to see which category applies." }));
    } else {
      out.appendChild(el("p", { className: "bad", text: "On these answers, you cannot use FAST-DS for the affected items:" }));
      var ul = el("ul");
      blocks.forEach(function (b) { ul.appendChild(el("li", { text: b })); });
      out.appendChild(ul);
    }
  }

  // ---------- Assets and income ----------
  function tag(cat) {
    var text = cat === "A" ? "Category A · 60%" : cat === "B" ? "Category B · ₹1 lakh fee" : "Nothing to declare";
    return el("span", { className: "tag " + cat, text: text });
  }

  function verdictNode(result) {
    var v = el("div", { className: "verdict" }, [tag(result.category), " ", result.reason]);
    if (result.notes.length) {
      var ul = el("ul");
      result.notes.forEach(function (n) { ul.appendChild(el("li", { text: n })); });
      v.appendChild(ul);
    }
    return v;
  }

  function renderAssets() {
    var list = $("asset-list");
    list.textContent = "";
    if (state.assets.length === 0) list.appendChild(el("p", { className: "muted", text: "No assets added yet." }));
    state.assets.forEach(function (a, idx) {
      var box = el("div", { className: "entry" });
      var grid = el("div", { className: "grid-4" }, [
        field("Type", select(F.ASSET_TYPES, a.type, function (v) { a.type = v; update(); }, "Choose type")),
        field("Description (e.g. broker or bank name)", input("text", a.description, function (v) { a.description = v; updateLater(); })),
        field("Value on 31 Mar 2026 (₹)", input("number", a.valueInr, function (v) { a.valueInr = v; updateLater(); }, { min: "0", step: "any" })),
        field("Bought with money that was…", select(F.FUNDING, a.funding, function (v) { a.funding = v; update(); }, "Choose")),
        field("Shown in Schedule FA of past returns?", select(F.FA_STATUS, a.inScheduleFA, function (v) { a.inScheduleFA = v; update(); }, "Choose"))
      ]);
      box.appendChild(grid);
      if (a.type && a.funding && a.inScheduleFA) box.appendChild(verdictNode(F.classifyAsset(a)));
      var rm = el("button", { type: "button", className: "remove", text: "Remove" });
      rm.addEventListener("click", function () { state.assets.splice(idx, 1); update(); });
      box.appendChild(rm);
      list.appendChild(box);
    });
  }

  function renderIncomes() {
    var list = $("income-list");
    list.textContent = "";
    if (state.incomes.length === 0) list.appendChild(el("p", { className: "muted", text: "No unreported income added." }));
    var fyOptions = { "2025-26": "FY 2025-26", "2024-25": "FY 2024-25", "2023-24": "FY 2023-24", "2022-23": "FY 2022-23", "earlier": "Earlier" };
    state.incomes.forEach(function (i, idx) {
      var box = el("div", { className: "entry" });
      box.appendChild(el("div", { className: "grid-4" }, [
        field("Type", select(F.INCOME_TYPES, i.type, function (v) { i.type = v; update(); }, "Choose type")),
        field("Financial year", select(fyOptions, i.fy, function (v) { i.fy = v; update(); }, "Choose")),
        field("Amount (₹)", input("number", i.amountInr, function (v) { i.amountInr = v; updateLater(); }, { min: "0", step: "any" }))
      ]));
      if (i.type && i.fy) box.appendChild(verdictNode(F.classifyIncome(i)));
      var rm = el("button", { type: "button", className: "remove", text: "Remove" });
      rm.addEventListener("click", function () { state.incomes.splice(idx, 1); update(); });
      box.appendChild(rm);
      list.appendChild(box);
    });
  }

  function renderSummary() {
    var box = $("summary");
    box.textContent = "";
    var ready = state.assets.filter(function (a) { return a.type && a.funding && a.inScheduleFA; });
    var readyInc = state.incomes.filter(function (i) { return i.type && i.fy; });
    if (ready.length === 0 && readyInc.length === 0) {
      box.appendChild(el("p", { className: "muted", text: "Your estimate appears here once you add an asset or income item." }));
      return;
    }
    var s = F.summarise(ready, readyInc);
    box.appendChild(el("h3", { text: "Your estimate" }));
    box.appendChild(el("div", { className: "summary-grid" }, [
      el("div", {}, [el("div", { className: "muted", text: "Category A total" }), el("div", { className: "big", text: UI.inr(s.totalA) }), el("div", { text: "Pay 60%: " + UI.inr(s.payableA) })]),
      el("div", {}, [el("div", { className: "muted", text: "Category B total" }), el("div", { className: "big", text: UI.inr(s.totalB) }), el("div", { text: s.countB + " asset(s), fee " + UI.inr(s.feeB) })]),
      el("div", {}, [el("div", { className: "muted", text: "Estimated amount under FAST-DS" }), el("div", { className: "big", text: UI.inr(s.payable) })]),
      el("div", {}, [el("div", { className: "muted", text: "Possible exposure without the scheme" }), el("div", { className: "big", text: "up to " + UI.inr(s.withoutSchemeA + s.withoutSchemeB) })])
    ]));
    s.warnings.forEach(function (w) { box.appendChild(el("p", { className: "bad", text: w })); });
    if (s.smallBankAccountsHint) {
      box.appendChild(el("p", { text: "Your only Category B items are bank accounts totalling ₹20 lakh or less. If the money came from disclosed income, you may not need the scheme (Supplementary FAQ Q67). Check with a CA." }));
    }
    if (s.totalA === 0 && s.countB === 0) box.appendChild(el("p", { className: "ok", text: "Nothing to declare on these entries." }));
    box.appendChild(el("p", { className: "muted", text: "Without-the-scheme figures are upper limits under the Black Money Act (30% tax plus 90% penalty for untaxed items; up to ₹10 lakh per unreported asset, per year). Actual outcomes depend on the facts." }));
    var src = el("p", { "data-sources": "fastds-faq-supplementary fastds-faq-cbdt" });
    box.appendChild(src);
    UI.renderSources(box);
  }

  var timer = null;
  function updateLater() { clearTimeout(timer); timer = setTimeout(function () { renderSummary(); renderMatches(); }, 250); }
  function update() { renderAssets(); renderIncomes(); renderSummary(); renderMatches(); }

  // ---------- Share value helper ----------
  function renderShareHelper() {
    var r = F.valueQuotedShares({ qty: $("sv-qty").value, high: $("sv-high").value, low: $("sv-low").value, costInr: $("sv-cost").value });
    $("sv-out").textContent = r.marketInr || r.costInr
      ? "Market value " + UI.inr(r.marketInr) + ", cost " + UI.inr(r.costInr) + ". Declared value is the higher: " + UI.inr(r.valueInr) + "."
      : "";
  }

  // ---------- Save / load ----------
  function saveJson() {
    var blob = new Blob([JSON.stringify({ version: 1, savedAt: new Date().toISOString(), assets: state.assets, incomes: state.incomes }, null, 2)], { type: "application/json" });
    var a = el("a", { href: URL.createObjectURL(blob), download: "fastds-my-entries.json" });
    document.body.appendChild(a); a.click(); a.remove();
  }
  function loadJson(file) {
    UI.readFileAsText(file).then(function (text) {
      var d = JSON.parse(text);
      state.assets = Array.isArray(d.assets) ? d.assets : [];
      state.incomes = Array.isArray(d.incomes) ? d.incomes : [];
      update();
    }).catch(function () { alertBox("That file could not be read as saved entries."); });
  }
  function alertBox(msg) { $("summary").prepend(el("p", { className: "bad", text: msg })); }

  // ---------- Past ITR ----------
  function renderFilings() {
    var out = $("itr-results");
    out.textContent = "";
    if (filings.length === 0) return;
    filings.sort(function (a, b) { return String(a.parsed.assessmentYear).localeCompare(String(b.parsed.assessmentYear)); });
    filings.forEach(function (f) {
      var p = f.parsed;
      var card = el("div", { className: "card" });
      if (f.error) {
        card.appendChild(el("p", { className: "bad", text: f.name + ": " + f.error }));
        out.appendChild(card); return;
      }
      card.appendChild(el("h3", { text: "AY " + p.assessmentYear + " · " + p.form }));
      card.appendChild(el("p", { className: "muted", text: "File: " + f.name + " · Residential status code: " + p.residentialStatus }));
      if (!p.hasScheduleFA || p.faRowCount === 0) {
        card.appendChild(el("p", { className: "bad", text: "No foreign assets were reported in Schedule FA this year." }));
      } else {
        card.appendChild(el("p", { className: "ok", text: p.faRowCount + " foreign asset entr" + (p.faRowCount === 1 ? "y" : "ies") + " found in Schedule FA." }));
        p.faSections.forEach(function (s) {
          card.appendChild(el("strong", { text: s.label }));
          var ul = el("ul");
          s.rows.forEach(function (r) {
            var vals = r.values.slice(0, 3).map(function (v) { return v.field + " " + Number(v.amount).toLocaleString("en-IN"); }).join(", ");
            ul.appendChild(el("li", { text: r.name + (r.country ? " (" + r.country + ")" : "") + (vals ? " · " + vals : "") }));
          });
          card.appendChild(ul);
        });
      }
      card.appendChild(el("p", { text: "Schedule FSI (foreign income): " + (p.hasScheduleFSI ? "present" : "not present") + " · Schedule TR (foreign tax credit): " + (p.hasScheduleTR ? "present" : "not present") }));
      out.appendChild(card);
    });
    renderMatches();
  }

  function renderMatches() {
    var out = $("itr-results");
    var old = $("itr-matches"); if (old) old.remove();
    var good = filings.filter(function (f) { return !f.error; }).map(function (f) { return f.parsed; });
    var named = state.assets.filter(function (a) { return a.description; });
    if (good.length === 0 || named.length === 0) return;
    var card = el("div", { className: "card", id: "itr-matches" }, [el("h3", { text: "Your assets vs. past Schedule FA" })]);
    var years = good.map(function (g) { return g.assessmentYear; });
    F.matchAssetsToFilings(named, good).forEach(function (m) {
      var foundYears = m.hits.map(function (h) { return h.assessmentYear; }).filter(function (y, i, arr) { return arr.indexOf(y) === i; });
      var missing = years.filter(function (y) { return foundYears.indexOf(y) === -1; });
      var line = el("p", {}, [el("strong", { text: m.asset.description + ": " })]);
      if (foundYears.length) line.appendChild(el("span", { className: "ok", text: "possible match in AY " + foundYears.join(", ") + ". " }));
      if (missing.length) line.appendChild(el("span", { className: "bad", text: "Not found in AY " + missing.join(", ") + "." }));
      card.appendChild(line);
    });
    card.appendChild(el("p", { className: "muted", text: "Matching looks for words from your description in the names in Schedule FA, so check each result yourself. An asset is only fully reported if it appears in every year you held it while resident." }));
    out.appendChild(card);
  }

  function loadItrs(files) {
    var jobs = Array.prototype.map.call(files, function (file) {
      return UI.readFileAsText(file).then(function (text) {
        var json;
        try { json = JSON.parse(text); } catch (e) { return { name: file.name, error: "not a valid JSON file", parsed: { assessmentYear: "" } }; }
        return { name: file.name, parsed: F.parseItrJson(json) };
      });
    });
    Promise.all(jobs).then(function (results) { filings = filings.concat(results); renderFilings(); });
  }

  // ---------- Init ----------
  document.addEventListener("DOMContentLoaded", function () {
    renderDeadline();
    ["g-resident", "g-pmla", "g-bma"].forEach(function (id) { $(id).addEventListener("change", renderGate); });
    $("add-asset").addEventListener("click", function () { state.assets.push({ id: nextId++, type: "", description: "", valueInr: "", funding: "", inScheduleFA: "" }); update(); });
    $("add-income").addEventListener("click", function () { state.incomes.push({ id: nextId++, type: "", fy: "", amountInr: "", offeredToTax: false }); update(); });
    ["sv-qty", "sv-high", "sv-low", "sv-cost"].forEach(function (id) { $(id).addEventListener("input", renderShareHelper); });
    $("save-json").addEventListener("click", saveJson);
    $("load-json").addEventListener("change", function (e) { if (e.target.files[0]) loadJson(e.target.files[0]); e.target.value = ""; });
    $("itr-files").addEventListener("change", function (e) { loadItrs(e.target.files); e.target.value = ""; });
    update();
  });
})();
