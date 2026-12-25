/* FAST-DS page wiring. Classic script. Uses window.FastDS, window.TaxUI, window.FASTDS_RULES. */
(function () {
  "use strict";
  var F = window.FastDS, UI = window.TaxUI, R = window.FASTDS_RULES, S = window.SHARE_CHECKER;
  var state = { assets: [], incomes: [], lots: [] };
  var YEARS = (function () { var o = {}; for (var y = 2026; y >= 2010; y--) o[String(y)] = String(y); return o; })();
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
    var text = cat === "A" ? "Category A · 60%" : cat === "B" ? "Category B · ₹1 lakh fee" : cat === "R" ? "Revise AY 2026-27 return" : cat === "CA" ? "Ask a CA" : "Nothing to declare";
    return el("span", { className: "tag " + cat, text: text });
  }

  function verdictNode(result) {
    var v = el("div", { className: "verdict" }, [tag(result.category), " ", result.reason + (result.box ? " Form 1 Part B: option " + result.box + "." : "")]);
    if (result.notes.length) {
      var ul = el("ul");
      result.notes.forEach(function (n) { ul.appendChild(el("li", { text: n })); });
      v.appendChild(ul);
    }
    return v;
  }

  var ONLY_LATEST = { "": "Work it out from the year", yes: "Yes", no: "No" };
  var YES_NO_NA = { "": "Choose", yes: "Yes", no: "No", na: "No foreign tax" };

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
        field("Shown in Schedule FA of past returns?", select(F.FA_STATUS, a.inScheduleFA, function (v) { a.inScheduleFA = v; update(); }, "Choose")),
        field("Is AY 2026-27 the only return it is missing from?", select(ONLY_LATEST, a.onlyLatestReturn || "", function (v) { a.onlyLatestReturn = v; update(); })),
        field("Year first acquired", select(YEARS, a.acquiredYear ? String(a.acquiredYear) : "", function (v) { a.acquiredYear = v ? Number(v) : ""; update(); }, "Choose")),
        field("Year fully sold or closed (if any)", select(YEARS, a.soldYear ? String(a.soldYear) : "", function (v) { a.soldYear = v ? Number(v) : ""; update(); }, "Still held"))
      ]);
      box.appendChild(grid);
      if (a.type && a.funding && a.inScheduleFA) box.appendChild(verdictNode(F.classifyAsset(a)));
      var rm = el("button", { type: "button", className: "remove", text: "Remove" });
      rm.addEventListener("click", function () { state.assets.splice(idx, 1); update(); });
      box.appendChild(rm);
      list.appendChild(box);
    });
  }

  var INCOME_CURRENCIES = (function () { var o = { INR: "Indian rupee (₹)" }; Object.keys(R.currencies).forEach(function (k) { o[k] = R.currencies[k].label; }); return o; })();
  function curName(code) { return code === "OTHER" ? "your currency" : code; }
  function incomeBasis() { return $("income-basis").value || "valuation"; }
  function summarise(assets, incomes) { return F.summarise(assets, incomes, { incomeBasis: incomeBasis(), price: lotPrice() }); }

  function renderIncomes() {
    var list = $("income-list");
    list.textContent = "";
    if (state.incomes.length === 0) list.appendChild(el("p", { className: "muted", text: "No unreported income added." }));
    var fyOptions = { "2025-26": "FY 2025-26", "2024-25": "FY 2024-25", "2023-24": "FY 2023-24", "2022-23": "FY 2022-23", "earlier": "Earlier" };
    state.incomes.forEach(function (i, idx) {
      var box = el("div", { className: "entry" });
      // Files saved before version 3 only had a yes or no.
      if (i.offeredToTax && !i.offered) i.offered = "full";
      delete i.offeredToTax;
      var fx = i.currency && i.currency !== "INR";
      box.appendChild(el("div", { className: "grid-4" }, [
        field("Type", select(F.INCOME_TYPES, i.type, function (v) { i.type = v; update(); }, "Choose type")),
        field("Financial year", select(fyOptions, i.fy, function (v) { i.fy = v; update(); }, "Choose")),
        field("Currency", select(INCOME_CURRENCIES, i.currency || "INR", function (v) { i.currency = v; update(); })),
        fx ? field("Amount before foreign tax (" + curName(i.currency) + ")", input("number", i.amountFx, function (v) { i.amountFx = v; later(); }, { min: "0", step: "any" }))
          : field("Amount before foreign tax (₹)", input("number", i.amountInr, function (v) { i.amountInr = v; later(); }, { min: "0", step: "any" })),
        fx ? field("₹ for 1 unit, as used in your return", input("number", i.rate, function (v) { i.rate = v; later(); }, { min: "0", step: "any" })) : null,
        field("Shown in your return?", select(F.OFFERED, i.offered || "no", function (v) { i.offered = v; update(); })),
        i.offered === "part" ? field("Amount shown in your return (₹)", input("number", i.offeredInr, function (v) { i.offeredInr = v; later(); }, { min: "0", step: "any" })) : null,
        field("Used to buy shares declared in step 2 (₹)", input("number", i.investedInr, function (v) { i.investedInr = v; later(); }, { min: "0", step: "any" })),
        field("Tax withheld abroad (" + (fx ? curName(i.currency) : "₹") + ")", input("number", i.withheld, function (v) { i.withheld = v; later(); }, { min: "0", step: "any" })),
        field("Form 67 filed for that tax?", select(YES_NO_NA, i.form67 || "", function (v) { i.form67 = v; update(); }))
      ]));
      var result = el("div");
      box.appendChild(result);
      function later() { renderResult(); updateLater(); }
      function renderResult() {
        result.textContent = "";
        if (!i.type || !i.fy) return;
        var g = F.incomeGap(i, incomeBasis(), lotPrice());
        result.appendChild(verdictNode(F.classifyIncome(i)));
        if (g.gapInr > 0) result.appendChild(el("p", { className: "muted", text: "Not reported: " + UI.inr(g.gapInr) + (fx ? ", which is " + UI.inr(g.valueInr) + " at the rate chosen above" : "") + "." }));
        if (g.missingRate) result.appendChild(el("p", { className: "bad", text: "Enter the rupee rate for this currency; until then this row counts as zero." }));
      }
      renderResult();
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
    var s = summarise(ready, readyInc);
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
    if (s.smallMovableAssetsHint) {
      box.appendChild(el("p", {}, ["Your Category B items total ₹20 lakh or less and include no property. You may not need to pay the ₹1 lakh fee, but CBDT has confirmed this only for bank accounts, so this estimate keeps the fee. Read ",
        el("a", { href: "#twenty-lakh", text: "the ₹20 lakh question" }), " and get your CA's view in writing. Without the fee, the total would be " + UI.inr(s.payableIfRelief) + ".", el("span", { className: "badge-unverified", text: "unverified" })]));
    }
    if (s.countB > 0 && s.eligibleB) box.appendChild(el("p", { text: "The ₹1 lakh Category B fee is paid once and covers all " + s.countB + " asset(s) and all years. Their total value only has to stay within ₹5 crore." }));
    if (s.boxes.length) box.appendChild(el("p", {}, [el("strong", { text: "In Form 1 Part B, tick option" + (s.boxes.length > 1 ? "s " : " ") + s.boxes.join(", ") + "." }), " ", el("a", { href: "#form1", text: "See what each option means" })]));
    if (s.revisedCount) box.appendChild(el("p", { text: s.revisedCount + " item(s) need a revised AY 2026-27 return by 31 March 2027 instead of the scheme. They are not in the amounts above." }));
    if (s.caCount) box.appendChild(el("p", { text: s.caCount + " item(s) need a CA's review: a share benefit your employer did not tax may be Indian salary, not foreign income. They are not in the amounts above." }));
    if (s.form67Count) box.appendChild(el("p", { text: s.form67Count + " income row(s) had foreign tax withheld without Form 67, so credit for that tax is at risk." }));
    if (s.totalA === 0 && s.countB === 0 && !s.revisedCount && !s.caCount) box.appendChild(el("p", { className: "ok", text: "Nothing to declare on these entries." }));
    box.appendChild(el("p", { className: "muted", text: "Without-the-scheme figures are upper limits under the Black Money Act (30% tax plus 90% penalty for untaxed items; ₹10 lakh penalty for each unreported asset, as listed in Supplementary FAQ Q66). Actual outcomes depend on the facts." }));
    var src = el("p", { "data-sources": "fastds-faq-cbdt:Q17,Q19 fastds-faq-supplementary:Q66,Q67,Q82,Q83" });
    box.appendChild(src);
    UI.renderSources(box);
  }

  var timer = null;
  function updateLater() { clearTimeout(timer); timer = setTimeout(function () { renderSummary(); renderMatches(); renderDocs(); renderLedger(); }, 200); }
  function update() { renderAssets(); renderIncomes(); renderSummary(); renderMatches(); renderDocs(); renderLedger(); }

  // ---------- RSU / ESPP calculator ----------
  var LOT_STATUS = { held: "Still held", soldAfter: "Held, sold after 31 Mar 2026", soldBefore: "Sold before 31 Mar 2026" };
  function currency() { return $("rc-currency").value || "USD"; }
  function currencyName() { return currency() === "OTHER" ? "your currency" : currency(); }
  function lotPrice() { return { high: $("rc-high").value, low: $("rc-low").value, currency: currency(), rate: $("rc-rate").value }; }

  /** Switch the price currency. rate is optional: without it the published rate is filled in (blank for "Another currency"). */
  function setCurrency(code, rate) {
    var known = Object.prototype.hasOwnProperty.call(R.currencies, code);
    var c = R.currencies[known ? code : "USD"];
    $("rc-currency").value = known ? code : "USD";
    $("rc-rate").value = rate || c.rate || "";
    document.querySelectorAll(".rc-cur").forEach(function (n) { n.textContent = currencyName(); });
    var note = $("rc-rate-note");
    note.textContent = "";
    note.appendChild(el("p", { className: "muted", text: c.rate
      ? "Published rate: " + c.published + ", RBI reference rate of 30 March 2026." +
        (currency() === "USD" ? "" : " CBDT's FAQ confirms the 30 March date only for US dollars; this page uses the same date for other currencies.") +
        (currency() === "GBP" ? " London share prices are often quoted in pence: divide by 100 to get pounds." : "")
      : "RBI publishes no reference rate for this currency. Enter the rupees for one unit: its value in US dollars, using the rate of that country's central bank, × ₹" + R.usdInrOnValuationDate + ". Ask your CA to confirm the rate." }));
    note.appendChild(el("p", { "data-sources": c.rate ? c.source + " notification-114-2026:Rule_3(4)" : "notification-114-2026:Rule_3(5) fastds-faq-cbdt:Q35" }));
    UI.renderSources(note);
  }

  function renderLots() {
    var body = $("rc-lots");
    body.textContent = "";
    var res = F.valueLots(state.lots, lotPrice());
    state.lots.forEach(function (l, idx) {
      var r = res.lots[idx];
      var sold = l.status === "soldBefore";
      var tr = el("tr", {}, [
        el("td", {}, [input("date", l.acquired, function (v) { l.acquired = v; renderLotTotals(); }, { "aria-label": "Date acquired" })]),
        el("td", {}, [input("number", l.qty, function (v) { l.qty = v; renderLotTotals(); }, { min: "0", step: "any", "aria-label": "Shares" })]),
        el("td", {}, [input("number", l.costInr, function (v) { l.costInr = v; renderLotTotals(); }, { min: "0", step: "any", "aria-label": "Your cost in rupees", placeholder: "optional" })]),
        el("td", {}, [select(LOT_STATUS, l.status, function (v) { l.status = v; renderLots(); })]),
        el("td", {}, [sold ? input("date", l.sold, function (v) { l.sold = v; renderLotTotals(); }, { "aria-label": "Date sold" }) : el("span", { className: "muted", text: "—" })]),
        el("td", {}, [sold ? input("number", l.salePerShare !== undefined ? l.salePerShare : l.salePerShareUsd, function (v) { l.salePerShare = v; delete l.salePerShareUsd; renderLotTotals(); }, { min: "0", step: "any", "aria-label": "Sale price per share in " + currencyName() }) : el("span", { className: "muted", text: "—" })]),
        el("td", { className: "lot-value", "data-idx": String(idx), text: UI.inr(r.valueInr) }),
        el("td", {}, [(function () { var b = el("button", { type: "button", className: "remove", text: "Remove" }); b.addEventListener("click", function () { state.lots.splice(idx, 1); renderLots(); }); return b; })()])
      ]);
      body.appendChild(tr);
      function set(key) { return function (v) { l[key] = v; renderLotTotals(); }; }
      body.appendChild(el("tr", { className: "lot-answers" }, [el("td", { colspan: "8" }, [el("div", { className: "lot-more" }, [
        el("div", { className: "grid-4" }, [
          field("Label", input("text", l.label, set("label"))),
          field("Type", select(F.LOT_TYPES, l.type || $("rc-type").value, set("type"))),
          field("Bought with money that was…", select(F.FUNDING, l.funding, set("funding"), "Choose")),
          field("In Schedule FA of past returns?", select(F.FA_STATUS, l.inScheduleFA, set("inScheduleFA"), "Choose")),
          field("Is AY 2026-27 the only return it is missing from?", select(ONLY_LATEST, l.onlyLatestReturn || "", set("onlyLatestReturn"))),
          field("Cost per share (" + currencyName() + ")", input("number", l.costPerShare, set("costPerShare"), { min: "0", step: "any" })),
          field("₹ for 1 " + (currency() === "OTHER" ? "unit" : currency()) + " on the date acquired", input("number", l.costRate, set("costRate"), { min: "0", step: "any" }))
        ]),
        l.note ? el("p", { className: "muted", text: l.note }) : null,
        el("div", { className: "lot-verdict", "data-idx": String(idx) })
      ])])]));
    });
    renderLotTotals();
  }

  function renderLotTotals() {
    var res = F.valueLots(state.lots, lotPrice());
    document.querySelectorAll(".lot-value").forEach(function (td) {
      var r = res.lots[Number(td.getAttribute("data-idx"))];
      if (r) { td.textContent = UI.inr(r.valueInr); td.title = r.usedCost ? "Your cost is higher, so cost is used" : "Uses the " + r.basis; }
    });
    document.querySelectorAll(".lot-verdict").forEach(function (d) {
      var l = state.lots[Number(d.getAttribute("data-idx"))];
      if (!l) return;
      d.textContent = "";
      var c = F.classifyLot(l, $("rc-type").value);
      d.appendChild(c ? el("div", { className: "verdict" }, [tag(c.category), " ", c.reason + (c.box ? " Form 1 Part B: option " + c.box + "." : "")])
        : el("p", { className: "muted", text: "Answer \"Bought with money that was\" and \"In Schedule FA\" to see how this lot is treated." }));
    });
    var out = $("rc-out");
    out.textContent = "";
    if (state.lots.length === 0) { out.appendChild(el("p", { className: "muted", text: "Add a lot to start. One row per vest or purchase." })); $("rc-to-asset").disabled = true; return; }
    $("rc-to-asset").disabled = false;
    out.appendChild(el("p", {}, [el("strong", { text: "Total value of all lots: " + UI.inr(res.totalInr) }),
      " · " + res.heldQty + " share(s) held on 31 Mar 2026, " + res.soldQty + " sold before it" + (res.earliestYear ? " · first acquired in " + res.earliestYear : "")]));
    if (res.missingRate) out.appendChild(el("p", { className: "bad", text: "Enter the rupee rate for your currency; until then, every lot is valued at cost." }));
    if (res.missingPrice) out.appendChild(el("p", { className: "bad", text: "Enter the high and low price on 31 Mar 2026; until then, held lots are valued at cost." }));
    if (res.earliestYear) {
      var lastHeld = res.heldQty > 0 ? null : res.latestSoldYear;
      var yrs = F.requiredFaYears(res.earliestYear, lastHeld).map(function (y) { return "AY " + y.assessmentYear; });
      if (yrs.length) out.appendChild(el("p", { text: "If you were resident, these shares should appear in Schedule FA (Table A3) of your returns for " + yrs.join(", ") + ". Check them in the past-return section below." }));
    }
  }

  function lotsToAsset() {
    var name = $("rc-name").value || "";
    F.lotsToAssets(state.lots, lotPrice(), $("rc-type").value).forEach(function (a) {
      a.id = nextId++;
      a.description = name ? name + " (" + (a.type === "espp" ? "ESPP" : a.type === "rsu" ? "RSU" : "shares") + ")" : "";
      state.assets.push(a);
    });
    update();
    if (wiz) wiz.go("checker");
  }

  /** The same made-up rows as the spreadsheet, so the two can be compared. Replaces the current lots, assets and income. */
  function loadExamples() {
    var mine = state.assets.length || state.incomes.length || state.lots.length;
    var btn = $("rc-examples");
    if (mine && btn.getAttribute("data-confirm") !== "yes") {
      btn.setAttribute("data-confirm", "yes");
      btn.textContent = "This replaces your entries. Click again to load";
      return;
    }
    btn.removeAttribute("data-confirm");
    btn.textContent = "Load the spreadsheet's examples";
    var x = JSON.parse(JSON.stringify(S.examples));
    state.assets = [];
    state.lots = x.lots;
    state.incomes = x.incomes.map(function (i) { i.id = nextId++; return i; });
    $("rc-name").value = x.company;
    setCurrency(x.price.currency);
    $("rc-high").value = x.price.high;
    $("rc-low").value = x.price.low;
    $("income-basis").value = "valuation";
    F.lotsToAssets(state.lots, lotPrice(), "shares").forEach(function (a) {
      a.id = nextId++;
      a.description = x.company + " (" + (a.type === "espp" ? "ESPP" : a.type === "rsu" ? "RSU" : "shares") + ")";
      state.assets.push(a);
    });
    renderLots();
    update();
  }

  function table(headers, rows) {
    return el("table", {}, [
      el("thead", {}, [el("tr", {}, headers.map(function (h) { return el("th", { text: h }); }))]),
      el("tbody", {}, rows.map(function (r) { return el("tr", {}, r.map(function (c) { return el("td", {}, [c]); })); }))
    ]);
  }
  function renderReference() {
    $("figures-table").appendChild(table(["What you need", "Where to find it", "Where it goes"], S.figures.map(function (f) { return [f.need, f.where, f.use]; })));
    $("situations-table").appendChild(table(["What happened", "What you filed", "What it means", "Route", "You pay", "Source"], S.situations.map(function (r) {
      return [r.event, r.filed, r.outcome, r.route, r.pay, r.sources ? el("span", { "data-sources": r.sources }) : el("span", { className: "badge-unverified", text: "no source found" })];
    })));
    UI.renderSources($("situations-table"));
    S.questions.forEach(function (q) { $("ca-questions").appendChild(el("li", { text: q })); });
  }

  // ---------- Save / load ----------
  function saveJson() {
    var blob = new Blob([JSON.stringify({
      version: 3, incomeBasis: incomeBasis(), savedAt: new Date().toISOString(), assets: state.assets, incomes: state.incomes, lots: state.lots,
      lotPrice: { currency: currency(), high: $("rc-high").value, low: $("rc-low").value, rate: $("rc-rate").value }
    }, null, 2)], { type: "application/json" });
    var a = el("a", { href: URL.createObjectURL(blob), download: "fastds-my-entries.json" });
    document.body.appendChild(a); a.click(); a.remove();
  }
  function loadJson(file) {
    UI.readFileAsText(file).then(function (text) {
      var d = JSON.parse(text);
      state.assets = Array.isArray(d.assets) ? d.assets : [];
      state.incomes = Array.isArray(d.incomes) ? d.incomes : [];
      state.lots = Array.isArray(d.lots) ? d.lots : [];
      $("income-basis").value = d.incomeBasis === "own" ? "own" : "valuation";
      // Version 1 files have no lotPrice: their prices were always in US dollars, and the high and low were not saved.
      var p = d.lotPrice;
      if (p) {
        setCurrency(p.currency, p.rate);
        $("rc-high").value = p.high || "";
        $("rc-low").value = p.low || "";
      } else if (currency() !== "USD") {
        setCurrency("USD");
        $("rc-high").value = ""; $("rc-low").value = "";
      }
      update(); renderLots();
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
      card.appendChild(el("h3", { text: "AY " + p.assessmentYear + " · " + p.formLabel + (p.calendarYear ? " · Schedule FA covers calendar " + p.calendarYear : "") }));
      card.appendChild(el("p", { className: "muted", text: "File: " + f.name + " · Status: " + p.residentialLabel + (p.returnType ? " · " + p.returnType : "") }));
      if (!p.mustReportFA && p.residentialStatus !== "unknown") {
        card.appendChild(el("p", { text: "You were not \"resident and ordinarily resident\" this year, so Schedule FA was not required." }));
      }
      if (p.formHasNoScheduleFA) {
        card.appendChild(el("p", { className: "bad", text: p.formLabel + " has no Schedule FA. If you held any foreign asset in calendar " + (p.calendarYear || "that year") + " while resident, it was not reported, and ITR-2 or ITR-3 should have been used." }));
      } else if (!p.hasScheduleFA || p.faRowCount === 0) {
        card.appendChild(el("p", { className: p.mustReportFA ? "bad" : "muted", text: "No foreign assets were reported in Schedule FA this year." }));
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

  var STATUS_TEXT = {
    "found": ["ok", "Reported"],
    "missing": ["bad", "Not found"],
    "wrong-form": ["bad", "ITR-1/4, no Schedule FA"],
    "not-resident": ["muted", "Not required (RNOR/NR)"],
    "not-uploaded": ["muted", "Return not uploaded"]
  };

  function renderMatches() {
    var out = $("itr-results");
    var old = $("itr-matches"); if (old) old.remove();
    var good = filings.filter(function (f) { return !f.error; }).map(function (f) { return f.parsed; });
    var named = state.assets.filter(function (a) { return a.description; });
    if (good.length === 0 || named.length === 0) return;
    var card = el("div", { className: "card", id: "itr-matches" }, [el("h3", { text: "Your assets vs. past Schedule FA, year by year" })]);
    F.coverage(named, good).forEach(function (c) {
      card.appendChild(el("p", {}, [el("strong", { text: c.asset.description })]));
      if (c.verdict === "no-year") {
        card.appendChild(el("p", { className: "muted", text: "Choose \"Year first acquired\" for this asset in the checker to see which years it should appear in." }));
        return;
      }
      var tbl = el("table", { className: "coverage" });
      var head = el("tr", {}, [el("th", { text: "Return" })]);
      var row = el("tr", {}, [el("th", { text: "Status" })]);
      c.years.forEach(function (y) {
        head.appendChild(el("th", { text: "AY " + y.assessmentYear, title: "Calendar year " + y.calendarYear }));
        var st = STATUS_TEXT[y.status];
        row.appendChild(el("td", { className: st[0], text: st[1] }));
      });
      tbl.appendChild(el("thead", {}, [head])); tbl.appendChild(el("tbody", {}, [row]));
      card.appendChild(el("div", { className: "table-wrap" }, [tbl]));
      var msg = c.verdict === "complete" ? ["ok", "Found in every year it was required. If it was bought with taxed money, there is nothing to declare for it."]
        : c.verdict === "gaps" ? ["bad", "Missing in " + c.gaps + " year(s). Set \"Shown in Schedule FA\" to \"Only in some years\" or \"Never\"; this is usually Category B."]
        : ["muted", "Upload the missing year(s) to finish the check."];
      card.appendChild(el("p", { className: msg[0], text: msg[1] }));
    });
    card.appendChild(el("p", { className: "muted", text: "Matching looks for words from your description in the names in Schedule FA, so check each result yourself. Returns for calendar 2026 (AY 2027-28) are not due yet; list the asset there too." }));
    out.appendChild(card);
  }

  // ---------- Live ledger (sticky summary) ----------
  var wiz = null;
  var CHIP = { A: ["attention", "Cat A · 60%"], B: ["accent", "Cat B · ₹1 lakh"], none: ["good", "Nothing to declare"], R: ["accent", "Revise return"], CA: ["attention", "Ask a CA"] };

  function gateState() {
    var res = $("g-resident").value, pmla = $("g-pmla").value, bma = $("g-bma").value;
    if (!res || !pmla || !bma) return "";
    return F.eligibilityBlocks({ residentInYear: res === "yes", pmla: pmla === "yes", bmaConcluded: bma === "yes" }).length ? "attention" : "done";
  }
  function assetReady(a) { return a.type && a.funding && a.inScheduleFA; }
  function coverageGaps() {
    var good = filings.filter(function (f) { return !f.error; }).map(function (f) { return f.parsed; });
    var named = state.assets.filter(function (a) { return a.description; });
    if (!good.length || !named.length) return 0;
    return F.coverage(named, good).reduce(function (n, c) { return n + (c.gaps ? 1 : 0); }, 0);
  }

  function stepStatus(id) {
    if (id === "eligible") return gateState();
    if (id === "checker") {
      if (state.assets.length === 0) return "";
      return state.assets.every(assetReady) ? "done" : "attention";
    }
    if (id === "income") return state.incomes.length ? (state.incomes.every(function (i) { return i.type && i.fy; }) ? "done" : "attention") : "";
    if (id === "past-itr") return filings.length ? (coverageGaps() ? "attention" : "done") : "";
    return "";
  }

  function row(label, sub, amount, chip) {
    return el("div", { className: "ledger-row" }, [
      el("div", { className: "label" }, [el("div", { text: label }), sub ? el("div", { className: "sub", text: sub }) : null]),
      el("div", { style: "text-align:right" }, [amount !== null ? el("div", { className: "amount", text: amount }) : null, chip ? el("span", { className: "chip " + chip[0], text: chip[1] }) : null])
    ]);
  }

  function renderLedger() {
    var body = $("ledger-body");
    if (!body) return;
    body.textContent = "";
    var days = F.daysUntil(R.lastDateToDeclare);
    body.appendChild(el("h2", { text: "Your FAST-DS estimate" }));
    body.appendChild(el("div", { className: "sub", text: (days > 0 ? days + " days left to file Form 1" : "The filing window has closed") + " · values as on 31 Mar 2026" }));

    var g = gateState();
    body.appendChild(row("Can I use it?", g ? null : "Answer the 3 questions in step 1", null,
      g === "done" ? ["good", "Eligible"] : g === "attention" ? ["attention", "Not for some items"] : ["muted", "Not answered"]));

    var ready = state.assets.filter(assetReady);
    var readyInc = state.incomes.filter(function (i) { return i.type && i.fy; });
    state.assets.forEach(function (a) {
      var name = a.description || F.ASSET_TYPES[a.type] || "Unnamed asset";
      var c = assetReady(a) ? F.classifyAsset(a).category : null;
      body.appendChild(row(name, a.type ? (F.ASSET_TYPES[a.type] || "").split(" (")[0] : "Choose a type", UI.inr(Number(a.valueInr) || 0), c ? CHIP[c] : ["muted", "Incomplete"]));
    });
    readyInc.forEach(function (i) {
      var c = F.classifyIncome(i).category;
      body.appendChild(row(F.INCOME_TYPES[i.type], "Not reported, FY " + i.fy, UI.inr(F.incomeGap(i, incomeBasis(), lotPrice()).valueInr), CHIP[c]));
    });
    if (state.assets.length === 0 && state.incomes.length === 0) {
      body.appendChild(el("p", { className: "muted", text: "Add assets in step 2 and your estimate builds up here." }));
    }

    var s = summarise(ready, readyInc);
    if (s.totalA > 0) body.appendChild(row("Category A: 60% of " + UI.inr(s.totalA), null, UI.inr(s.payableA), null));
    if (s.countB > 0) body.appendChild(row("Category B fee, " + s.countB + " asset(s)", "Total value " + UI.inr(s.totalB) + " of ₹5 crore limit", UI.inr(s.feeB), null));
    var total = el("div", { className: "ledger-total" }, [el("div", {}, [el("div", { text: "Estimated amount" }), el("div", { className: "sub", text: "under FAST-DS" })]), el("div", { className: "amount", text: UI.inr(s.payable) })]);
    body.appendChild(total);
    $("ledger-mini").textContent = UI.inr(s.payable);
    if (s.withoutSchemeA + s.withoutSchemeB > 0) body.appendChild(el("div", { className: "sub", text: "Without the scheme, exposure could be up to " + UI.inr(s.withoutSchemeA + s.withoutSchemeB) + "." }));

    s.warnings.forEach(function (w) { body.appendChild(el("div", { className: "ledger-note attention", text: w })); });
    if (s.smallBankAccountsHint) body.appendChild(el("div", { className: "ledger-note", text: "Only small bank accounts in Category B: you may not need the scheme (Supplementary FAQ Q67)." }));
    if (s.smallMovableAssetsHint) body.appendChild(el("div", { className: "ledger-note", text: "Category B is ₹20 lakh or less: ask your CA whether the fee applies. This estimate keeps it." }));
    var gaps = coverageGaps();
    if (gaps) body.appendChild(el("div", { className: "ledger-note attention", text: gaps + " asset(s) missing from Schedule FA in at least one year. See step 4." }));
    var incomplete = state.assets.length - ready.length;
    if (incomplete > 0) body.appendChild(el("div", { className: "ledger-note attention", text: incomplete + " asset(s) need more answers before they count." }));
    body.appendChild(el("div", { className: "sub", style: "margin-top:10px", text: "Estimate only, not tax advice." }));
    if (wiz) wiz.refresh();
  }

  // ---------- Documents ----------
  function renderDocs() {
    var box = $("docs-out");
    box.textContent = "";
    var typed = state.assets.filter(function (a) { return a.type; });
    if (typed.length === 0) { box.appendChild(el("p", { className: "muted", text: "Add assets in the checker above to see the documents you need." })); return; }
    var d = F.documentsFor(typed);
    box.appendChild(el("h3", { text: "For every declaration" }));
    var ul = el("ul"); d.common.forEach(function (x) { ul.appendChild(el("li", { text: x })); }); box.appendChild(ul);
    d.byType.forEach(function (t) {
      box.appendChild(el("h3", { text: t.label }));
      var u = el("ul"); t.docs.forEach(function (x) { u.appendChild(el("li", { text: x })); }); box.appendChild(u);
    });
  }

  // ---------- Sample data (fake) ----------
  function loadSample() {
    state.assets = [
      { id: nextId++, type: "rsu", description: "Example Corp RSUs", valueInr: 2500000, funding: "taxed", inScheduleFA: "some", acquiredYear: 2023, soldYear: "" },
      { id: nextId++, type: "bank", description: "Example Bank NA savings", valueInr: 400000, funding: "nonresident", inScheduleFA: "none", acquiredYear: 2021, soldYear: "" }
    ];
    state.incomes = [{ id: nextId++, type: "dividend", fy: "2024-25", amountInr: 20000, offered: "no" }];
    update();
  }

  function loadItrs(files) {
    var jobs = Array.prototype.map.call(files, function (file) {
      return UI.readFileAsText(file).then(function (text) {
        var json;
        try { json = JSON.parse(text); } catch (e) { return { name: file.name, error: "not a valid JSON file", parsed: { assessmentYear: "" } }; }
        return { name: file.name, parsed: F.parseItrJson(json) };
      });
    });
    Promise.all(jobs).then(function (results) { filings = filings.concat(results); renderFilings(); renderLedger(); });
  }

  /** Links such as #reinvested point at a closed help panel: open it so the reader lands on the text. */
  function openLinkedPanel() {
    var t = location.hash.length > 1 ? $(location.hash.slice(1)) : null;
    if (t && t.tagName === "DETAILS") t.open = true;
  }

  // ---------- Init ----------
  document.addEventListener("DOMContentLoaded", function () {
    renderDeadline();
    openLinkedPanel();
    window.addEventListener("hashchange", openLinkedPanel);
    ["g-resident", "g-pmla", "g-bma"].forEach(function (id) { $(id).addEventListener("change", function () { renderGate(); renderLedger(); }); Wizard.segmented($(id)); });
    Wizard.segmented($("rc-type"));
    wiz = Wizard.init($("stepper"), document.querySelectorAll(".step-panel"), { status: stepStatus });
    $("ledger-toggle").addEventListener("click", function () {
      var open = $("ledger").classList.toggle("open");
      $("ledger-toggle").setAttribute("aria-expanded", open ? "true" : "false");
    });
    $("add-asset").addEventListener("click", function () { state.assets.push({ id: nextId++, type: "", description: "", valueInr: "", funding: "", inScheduleFA: "" }); update(); });
    $("add-income").addEventListener("click", function () { state.incomes.push({ id: nextId++, type: "", fy: "", currency: "INR", amountInr: "", offered: "no" }); update(); });
    $("income-basis").addEventListener("change", update);
    $("rc-examples").addEventListener("click", loadExamples);
    renderReference();
    Object.keys(R.currencies).forEach(function (k) { $("rc-currency").appendChild(el("option", { value: k, text: R.currencies[k].label })); });
    setCurrency("USD");
    $("rc-currency").addEventListener("change", function () { setCurrency(currency()); renderLots(); });
    $("rc-rate").addEventListener("input", updateLater);
    ["rc-high", "rc-low", "rc-rate"].forEach(function (id) { $(id).addEventListener("input", renderLotTotals); });
    $("rc-add").addEventListener("click", function () { state.lots.push({ acquired: "", qty: "", costInr: "", status: "held", sold: "", salePerShare: "", type: $("rc-type").value }); renderLots(); });
    $("rc-to-asset").addEventListener("click", lotsToAsset);
    $("load-sample").addEventListener("click", loadSample);
    $("print-summary").addEventListener("click", function () { window.print(); });
    renderLots();
    $("save-json").addEventListener("click", saveJson);
    $("load-json").addEventListener("change", function (e) { if (e.target.files[0]) loadJson(e.target.files[0]); e.target.value = ""; });
    $("itr-files").addEventListener("change", function (e) { loadItrs(e.target.files); e.target.value = ""; });
    update();
  });
})();
