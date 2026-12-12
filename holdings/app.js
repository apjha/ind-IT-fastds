/* Holdings page wiring. Everything is kept in memory only; nothing is stored or sent. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var inr = window.TaxUI.inr;
  var state = { sources: [], debug: [], sortKey: "value", sortDir: -1, pending: null };

  if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
    // pdf.worker.min.js is loaded as a normal script, so PDF.js parses on this page and needs no worker file.
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = "";
  }

  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (k === "class") e.className = attrs[k]; else e.setAttribute(k, attrs[k]); });
    if (text != null) e.textContent = text;
    return e;
  }
  function pct(x) { return (x * 100).toFixed(1) + "%"; }
  function fmtNum(n, dp) { return n == null ? "—" : n.toLocaleString("en-IN", { maximumFractionDigits: dp == null ? 2 : dp }); }
  function status(msg, kind) { var s = $("cas-status"); s.textContent = msg; s.className = "status " + (kind || ""); }

  // ---------- Reading a PDF ----------
  function openPdf(password) {
    var file = state.pending;
    if (!file) return;
    status("Reading " + file.name + " …");
    file.arrayBuffer().then(function (buf) {
      return window.CAS.readPdf(new Uint8Array(buf), password);
    }).then(function (pages) {
      $("cas-password").value = "";
      $("pw-row").hidden = true;
      state.pending = null;
      var parsed = window.CAS.parse(pages);
      addParsed(parsed, file.name);
    }, function (err) {
      $("cas-password").value = "";
      if (err && (err.code === "PASSWORD_NEEDED" || err.code === "PASSWORD_WRONG")) {
        $("pw-row").hidden = false;
        $("cas-password").focus();
        status(err.message, err.code === "PASSWORD_WRONG" ? "bad" : "");
        return;
      }
      status("Could not read this PDF: " + (err && err.message ? err.message : err) + ". Try the paste-text option below.", "bad");
    });
  }

  function addParsed(parsed, fileName) {
    var src = window.Holdings.fromCas(parsed);
    src.warnings = parsed.warnings;
    src.fileName = fileName;
    state.debug = parsed.lines;
    addSource(src);
    status("Read " + parsed.holdings.length + " holdings" + (parsed.asOn ? " as on " + parsed.asOn : "") + ".", parsed.warnings.length ? "" : "ok");
  }

  function addSource(src) {
    // A statement with the same label and date replaces the earlier copy, so opening it twice does not double count.
    state.sources = state.sources.filter(function (s) { return !(s.source.label === src.source.label && s.source.asOn === src.source.asOn); });
    state.sources.push(src);
    render();
  }

  $("cas-file").addEventListener("change", function (e) {
    var f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    state.pending = f;
    $("cas-file-name").textContent = f.name;
    openPdf("");
  });
  $("cas-open").addEventListener("click", function () { openPdf($("cas-password").value); });
  $("cas-password").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); openPdf($("cas-password").value); } });

  $("cas-parse-text").addEventListener("click", function () {
    var text = $("cas-text").value;
    if (!text.trim()) return;
    addParsed(window.CAS.parseText(text), "pasted text");
    $("cas-text").value = "";
  });

  $("json-file").addEventListener("change", function (e) {
    var f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    window.TaxUI.readFileAsText(f).then(function (t) {
      try { var src = window.Holdings.normalize(JSON.parse(t)); src.fileName = f.name; addSource(src); status("Opened " + f.name + ".", "ok"); }
      catch (err) { status("Could not open " + f.name + ": " + err.message, "bad"); }
    });
  });

  $("load-example").addEventListener("click", function () {
    addSource(window.Holdings.normalize({
      format: "ind-it-holdings", version: 1,
      source: { kind: "manual", label: "Made-up example", asOn: "30-Nov-2026" },
      accounts: [
        { id: "a1", name: "Sample Broking Ltd", depository: "CDSL", ref: "…1111", statementValue: 248000 },
        { id: "a2", name: "Example Invest Pvt Ltd", depository: "CDSL", ref: "…2222", statementValue: 61000 },
        { id: "mf", name: "Mutual fund folios", depository: "MF", ref: "", statementValue: 420000 }
      ],
      holdings: [
        { accountId: "a1", isin: "INE000A01011", name: "Alpha Industries Ltd", assetClass: "equity", units: 60, price: 2500, value: 150000 },
        { accountId: "a1", isin: "INE000B01019", name: "Beta Power Ltd", assetClass: "equity", units: 400, price: 170, value: 68000 },
        { accountId: "a1", isin: "INF000X01ZZ9", name: "Sample Nifty 50 ETF", assetClass: "mutual_fund", units: 120, price: 250, value: 30000 },
        { accountId: "a2", isin: "INE000C01017", name: "Gamma Bank Ltd", assetClass: "equity", units: 100, price: 610, value: 61000 },
        { accountId: "mf", isin: "INF000K01AB2", name: "Example Flexi Cap Fund - Direct Growth", assetClass: "mutual_fund", units: 4000, price: 75, value: 300000, cost: 240000, folio: "…4321" },
        { accountId: "mf", isin: "INF000M01CD4", name: "Sample Short Duration Debt Fund - Direct Growth", assetClass: "mutual_fund", units: 4000, price: 30, value: 120000, cost: 112000, folio: "…8765" }
      ]
    }));
  });

  $("download").addEventListener("click", function () {
    state.sources.forEach(function (s) {
      var clean = { format: s.format, version: s.version, source: s.source, accounts: s.accounts, holdings: s.holdings };
      var blob = new Blob([window.Holdings.toJson(clean)], { type: "application/json" });
      var a = el("a", { href: URL.createObjectURL(blob), download: "holdings-" + (s.source.asOn || "undated").replace(/[^0-9A-Za-z-]/g, "-") + ".json" });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    });
  });
  $("clear").addEventListener("click", function () { state.sources = []; state.debug = []; status(""); render(); });

  ["f-class", "f-account", "f-search"].forEach(function (id) { $(id).addEventListener("input", renderTable); });
  document.querySelectorAll("#holdings-table th[data-sort]").forEach(function (th) {
    th.addEventListener("click", function () {
      var k = th.getAttribute("data-sort");
      if (state.sortKey === k) state.sortDir = -state.sortDir; else { state.sortKey = k; state.sortDir = (k === "name" || k === "assetClass" || k === "accountLabel") ? 1 : -1; }
      renderTable();
    });
  });

  // ---------- Rendering ----------
  function renderSources() {
    var list = $("source-list"); list.textContent = "";
    var warn = $("warnings"); warn.textContent = "";
    state.sources.forEach(function (s, i) {
      var card = el("div", { class: "card source" });
      var head = el("div", { class: "source-head" });
      head.appendChild(el("strong", null, s.source.label + (s.source.asOn ? ", as on " + s.source.asOn : "")));
      var rm = el("button", { type: "button", class: "remove" }, "Remove");
      rm.addEventListener("click", function () { state.sources.splice(i, 1); render(); });
      head.appendChild(rm);
      card.appendChild(head);
      var t = el("table", { class: "accounts" });
      var thead = el("tr");
      ["Account", "Holdings", "Statement total", "Rows we read add up to", "Check"].forEach(function (h, j) { thead.appendChild(el("th", j > 0 && j < 4 ? { class: "num" } : null, h)); });
      t.appendChild(thead);
      s.accounts.forEach(function (a) {
        var rows = s.holdings.filter(function (h) { return h.accountId === a.id; });
        var sum = rows.reduce(function (x, h) { return x + (h.value || 0); }, 0);
        var tr = el("tr");
        tr.appendChild(el("td", null, a.name + (a.ref ? " (" + a.ref + ")" : "") + (a.depository && a.depository !== "MF" ? " · " + a.depository : "")));
        tr.appendChild(el("td", { class: "num" }, String(rows.length)));
        tr.appendChild(el("td", { class: "num" }, a.statementValue != null ? inr(a.statementValue) : "not printed"));
        tr.appendChild(el("td", { class: "num" }, inr(sum)));
        var ok = a.statementValue == null ? null : Math.abs(sum - a.statementValue) <= Math.max(1, a.statementValue * 0.001);
        tr.appendChild(el("td", { class: ok === null ? "muted" : ok ? "ok" : "bad" }, ok === null ? "nothing to compare" : ok ? "✓ matches" : "✗ differs"));
        t.appendChild(tr);
      });
      var wrap = el("div", { class: "table-wrap" }); wrap.appendChild(t); card.appendChild(wrap);
      list.appendChild(card);
      (s.warnings || []).forEach(function (w) { warn.appendChild(el("p", { class: "notice" }, w)); });
    });
  }

  function bars(container, groups) {
    container.textContent = "";
    groups.forEach(function (g) {
      var row = el("div", { class: "bar-row", title: g.label + ": " + inr(g.value) + " (" + pct(g.share) + "), " + g.count + " holding" + (g.count === 1 ? "" : "s") });
      row.appendChild(el("span", { class: "bar-label" }, g.label));
      var track = el("span", { class: "bar-track" });
      var fill = el("span", { class: "bar-fill" }); fill.style.width = Math.max(0.5, g.share * 100) + "%";
      track.appendChild(fill); row.appendChild(track);
      row.appendChild(el("span", { class: "bar-value" }, inr(g.value) + " · " + pct(g.share)));
      container.appendChild(row);
    });
  }

  function kpi(label, value, note) {
    var k = el("div", { class: "card kpi" });
    k.appendChild(el("div", { class: "kpi-label" }, label));
    k.appendChild(el("div", { class: "kpi-value" }, value));
    if (note) k.appendChild(el("div", { class: "kpi-note" }, note));
    return k;
  }

  var summary = null;
  function renderDashboard() {
    summary = window.Holdings.summarize(state.sources);
    var k = $("kpis"); k.textContent = "";
    k.appendChild(kpi("Total value", inr(summary.total), summary.count + " holdings in " + summary.byAccount.length + " account" + (summary.byAccount.length === 1 ? "" : "s")));
    var eq = summary.byClass.filter(function (g) { return g.key === "equity"; })[0];
    var mf = summary.byClass.filter(function (g) { return g.key === "mutual_fund"; })[0];
    k.appendChild(kpi("Shares", inr(eq ? eq.value : 0), eq ? pct(eq.share) + " of total" : "none"));
    k.appendChild(kpi("Mutual funds and ETFs", inr(mf ? mf.value : 0), mf ? pct(mf.share) + " of total" : "none"));
    if (summary.countWithCost) {
      var g = summary.valueWithCost - summary.costKnown;
      k.appendChild(kpi("Gain on holdings with known cost", (g < 0 ? "−" : "+") + inr(Math.abs(g)), summary.countWithCost + " holdings, cost " + inr(summary.costKnown)));
    }
    k.appendChild(kpi("Top 5 holdings", pct(summary.topShare), "of your total value"));
    bars($("by-class"), summary.byClass);
    bars($("by-account"), summary.byAccount);

    var fc = $("f-class"), fa = $("f-account"), keepC = fc.value, keepA = fa.value;
    fc.length = 1; fa.length = 1;
    summary.byClass.forEach(function (g) { fc.appendChild(el("option", { value: g.key }, g.label)); });
    summary.byAccount.forEach(function (g) { fa.appendChild(el("option", { value: g.key }, g.label)); });
    fc.value = keepC; fa.value = keepA;
    renderTable();
    $("debug-lines").textContent = state.debug.join("\n");
  }

  function renderTable() {
    if (!summary) return;
    var cls = $("f-class").value, acc = $("f-account").value, q = $("f-search").value.trim().toLowerCase();
    var rows = summary.rows.filter(function (r) {
      return (!cls || r.assetClass === cls) && (!acc || r.accountKey === acc) && (!q || r.name.toLowerCase().indexOf(q) >= 0 || r.isin.toLowerCase().indexOf(q) >= 0);
    }).map(function (r) { return Object.assign({ share: summary.total ? (r.value || 0) / summary.total : 0 }, r); });
    var key = state.sortKey, dir = state.sortDir;
    rows.sort(function (a, b) {
      var x = a[key], y = b[key];
      if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1;
      return (typeof x === "string" ? x.localeCompare(y) : x - y) * dir;
    });
    var tb = document.querySelector("#holdings-table tbody"); tb.textContent = "";
    var tot = 0, cost = 0, gain = 0, anyCost = false;
    rows.forEach(function (r) {
      var tr = el("tr");
      var name = el("td"); name.appendChild(el("div", null, r.name)); name.appendChild(el("div", { class: "isin" }, r.isin + (r.folio ? " · folio " + r.folio : "")));
      tr.appendChild(name);
      tr.appendChild(el("td", null, window.Holdings.LABELS[r.assetClass]));
      tr.appendChild(el("td", null, r.accountLabel));
      tr.appendChild(el("td", { class: "num" }, fmtNum(r.units, 3)));
      tr.appendChild(el("td", { class: "num" }, r.price == null ? "—" : "₹" + fmtNum(r.price, 4)));
      tr.appendChild(el("td", { class: "num" + (r.value == null ? " bad" : "") }, r.value == null ? "not read" : inr(r.value)));
      tr.appendChild(el("td", { class: "num" }, pct(r.share)));
      tr.appendChild(el("td", { class: "num" }, r.cost == null ? "—" : inr(r.cost)));
      tr.appendChild(el("td", { class: "num " + (r.gain == null ? "" : r.gain < 0 ? "bad" : "ok") }, r.gain == null ? "—" : (r.gain < 0 ? "−" : "+") + inr(Math.abs(r.gain))));
      tb.appendChild(tr);
      tot += r.value || 0;
      if (r.cost != null) { anyCost = true; cost += r.cost; gain += r.gain || 0; }
    });
    var tf = document.querySelector("#holdings-table tfoot"); tf.textContent = "";
    var tr = el("tr");
    tr.appendChild(el("th", { colspan: "5" }, "Total of " + rows.length + " shown"));
    tr.appendChild(el("th", { class: "num" }, inr(tot)));
    tr.appendChild(el("th", { class: "num" }, pct(summary.total ? tot / summary.total : 0)));
    tr.appendChild(el("th", { class: "num" }, anyCost ? inr(cost) : "—"));
    tr.appendChild(el("th", { class: "num" }, anyCost ? (gain < 0 ? "−" : "+") + inr(Math.abs(gain)) : "—"));
    tf.appendChild(tr);
    document.querySelectorAll("#holdings-table th[data-sort]").forEach(function (th) {
      th.setAttribute("aria-sort", th.getAttribute("data-sort") === key ? (dir > 0 ? "ascending" : "descending") : "none");
    });
  }

  function render() {
    var has = state.sources.length > 0;
    $("sources-loaded").hidden = !has;
    $("dashboard").hidden = !has;
    renderSources();
    if (has) renderDashboard();
  }
})();
