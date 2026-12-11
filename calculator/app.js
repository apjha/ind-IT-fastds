/* Calculator page wiring. Reads the form, runs window.TaxEngine, renders results. No network calls. */
(function () {
  "use strict";
  var R = window.TAX_RULES_2026_27, E = window.TaxEngine, inr = window.TaxUI.inr;
  var $ = function (id) { return document.getElementById(id); };

  // ---------- Generic form binding (data-k="section.field") ----------
  function fields() { return Array.prototype.slice.call(document.querySelectorAll("[data-k]")); }

  function collect() {
    var input = {};
    fields().forEach(function (el) {
      var path = el.getAttribute("data-k").split("."), v;
      if (el.type === "checkbox") v = el.checked;
      else if (el.getAttribute("data-type") === "bool") v = el.value === "true";
      else if (el.type === "number") v = el.value === "" ? 0 : Number(el.value);
      else v = el.value;
      input[path[0]] = input[path[0]] || {};
      input[path[0]][path[1]] = v;
    });
    input.salesRows = readRows("sales-table", ["assetType", "buyDate", "sellDate", "cost", "saleValue", "expenses"]);
    input.rsuRows = readRows("rsu-table", ["kind", "shares", "fmv", "pricePaid", "fx"]);
    input.advancePayments = readRows("adv-pay", ["date", "amount"]);
    input.planner = { regime: $("adv-regime").value, asOf: $("adv-asof").value, filing: $("adv-filing").value, late: $("adv-late").value, senior: $("adv-senior").checked };
    return input;
  }

  function apply(input) {
    fields().forEach(function (el) {
      var path = el.getAttribute("data-k").split(".");
      var sec = input[path[0]] || {}, v = sec[path[1]];
      if (el.type === "checkbox") el.checked = !!v;
      else if (el.getAttribute("data-type") === "bool") el.value = v ? "true" : "false";
      else if (el.type === "number") el.value = v ? v : "";
      else if (v != null) el.value = v;
    });
    if (input.profile && input.profile.resident === undefined) document.querySelector('[data-k="profile.resident"]').value = "true";
    setRows("sales-table", input.salesRows || [], addSaleRow);
    setRows("rsu-table", input.rsuRows || [], addRsuRow);
    setRows("adv-pay", input.advancePayments || [], addPayRow);
    var p = input.planner || {};
    $("adv-regime").value = p.regime || "auto";
    if (p.asOf) $("adv-asof").value = p.asOf;
    $("adv-filing").value = p.filing || "2027-07-31";
    $("adv-late").value = p.late || "";
    $("adv-senior").checked = !!p.senior;
    document.querySelectorAll("select").forEach(function (sel) { if (sel._seg) window.Wizard.segmented.sync(sel); });
    refreshHints();
    recompute();
  }

  // ---------- Row tables ----------
  function readRows(tableId, keys) {
    return Array.prototype.slice.call(document.querySelectorAll("#" + tableId + " tbody tr")).map(function (tr) {
      var o = {};
      keys.forEach(function (k) { var el = tr.querySelector('[name="' + k + '"]'); if (el) o[k] = el.type === "number" ? (el.value === "" ? 0 : Number(el.value)) : el.value; });
      return o;
    });
  }
  function setRows(tableId, rows, adder) {
    document.querySelector("#" + tableId + " tbody").innerHTML = "";
    rows.forEach(function (r) { adder(r); });
  }
  function cell(tr, html) { var td = document.createElement("td"); td.innerHTML = html; tr.appendChild(td); return td; }
  function removeBtn(tr) {
    var td = cell(tr, '<button type="button" class="remove" aria-label="Remove row">✕</button>');
    td.querySelector("button").addEventListener("click", function () { tr.remove(); recompute(); });
  }
  function esc(v) { return String(v == null ? "" : v).replace(/"/g, "&quot;"); }

  var ASSET_TYPES = [
    ["listedEquity", "Listed Indian shares / equity fund"],
    ["foreignShares", "Foreign shares (RSU, ESPP, US stocks)"],
    ["property", "Land, house or flat"],
    ["specifiedMF", "Debt / international fund bought from Apr 2023"],
    ["listedOther", "Listed bonds, gold ETF, REIT units"],
    ["otherAsset", "Gold, unlisted shares, other"],
    ["vda", "Crypto / virtual digital asset"]
  ];
  function addSaleRow(r) {
    r = r || {};
    var tr = document.createElement("tr");
    cell(tr, '<select name="assetType">' + ASSET_TYPES.map(function (a) { return '<option value="' + a[0] + '"' + (r.assetType === a[0] ? " selected" : "") + ">" + a[1] + "</option>"; }).join("") + "</select>");
    cell(tr, '<input type="date" name="buyDate" value="' + esc(r.buyDate) + '">');
    cell(tr, '<input type="date" name="sellDate" min="2026-04-01" max="2027-03-31" value="' + esc(r.sellDate) + '">');
    cell(tr, '<input type="number" min="0" name="cost" value="' + esc(r.cost || "") + '">');
    cell(tr, '<input type="number" min="0" name="saleValue" value="' + esc(r.saleValue || "") + '">');
    cell(tr, '<input type="number" min="0" name="expenses" value="' + esc(r.expenses || "") + '">');
    var res = cell(tr, ""); res.className = "sale-result";
    removeBtn(tr);
    document.querySelector("#sales-table tbody").appendChild(tr);
  }
  function addRsuRow(r) {
    r = r || {};
    var tr = document.createElement("tr");
    cell(tr, '<select name="kind"><option value="rsu"' + (r.kind !== "espp" ? " selected" : "") + '>RSU vest</option><option value="espp"' + (r.kind === "espp" ? " selected" : "") + ">ESPP purchase</option></select>");
    cell(tr, '<input type="number" min="0" step="any" name="shares" value="' + esc(r.shares || "") + '">');
    cell(tr, '<input type="number" min="0" step="any" name="fmv" value="' + esc(r.fmv || "") + '">');
    cell(tr, '<input type="number" min="0" step="any" name="pricePaid" value="' + esc(r.pricePaid || "") + '" placeholder="0 for RSU">');
    cell(tr, '<input type="number" min="0" step="any" name="fx" value="' + esc(r.fx || "") + '" placeholder="e.g. 86">');
    var out = cell(tr, ""); out.className = "num rsu-out";
    removeBtn(tr);
    document.querySelector("#rsu-table tbody").appendChild(tr);
  }
  function addPayRow(r) {
    r = r || {};
    var tr = document.createElement("tr");
    cell(tr, '<input type="date" name="date" min="2026-04-01" max="2027-03-31" value="' + esc(r.date) + '">');
    cell(tr, '<input type="number" min="0" name="amount" value="' + esc(r.amount || "") + '">');
    removeBtn(tr);
    document.querySelector("#adv-pay tbody").appendChild(tr);
  }

  // ---------- Rupee hints under number fields ----------
  function inWords(n) {
    if (!n) return "";
    if (n >= 1e7) return "₹" + (n / 1e7).toFixed(2).replace(/\.?0+$/, "") + " crore";
    if (n >= 1e5) return "₹" + (n / 1e5).toFixed(2).replace(/\.?0+$/, "") + " lakh";
    return inr(n);
  }
  function refreshHints() {
    document.querySelectorAll('.fields input[type="number"]').forEach(function (el) {
      var h = el.nextElementSibling && el.nextElementSibling.classList.contains("amt-hint") ? el.nextElementSibling : null;
      if (!h) { h = document.createElement("span"); h.className = "amt-hint"; el.insertAdjacentElement("afterend", h); }
      var v = Number(el.value);
      h.textContent = v >= 1e5 ? inr(v) + " (" + inWords(v) + ")" : v >= 1000 ? inr(v) : "";
    });
  }

  // ---------- Render ----------
  function renderLines(tbodyId, result) {
    var tb = $(tbodyId);
    tb.innerHTML = "";
    result.lines.forEach(function (l) {
      var tr = document.createElement("tr");
      if (l.kind) tr.className = l.kind;
      var td1 = document.createElement("td");
      td1.textContent = l.label;
      if (l.note) { var s = document.createElement("span"); s.className = "note"; s.textContent = l.note; td1.appendChild(s); }
      var td2 = document.createElement("td");
      td2.className = "num";
      td2.textContent = (l.amount < 0 ? "− " : "") + inr(Math.abs(l.amount));
      tr.appendChild(td1); tr.appendChild(td2);
      tb.appendChild(tr);
    });
  }

  var last = null, wizard = null;
  function recompute() {
    var input = collect();

    // RSU helper totals
    var rsuTotal = 0;
    document.querySelectorAll("#rsu-table tbody tr").forEach(function (tr, i) {
      var r = input.rsuRows[i];
      var v = E.equityPerquisite(r.shares, r.fmv, r.kind === "espp" ? r.pricePaid : 0, r.fx || 1);
      rsuTotal += v;
      tr.querySelector(".rsu-out").textContent = inr(v);
    });
    $("rsu-total").textContent = rsuTotal ? "Total perquisite from these rows: " + inr(rsuTotal) : "";

    // Capital gains
    var agg = E.aggregateSales(input.salesRows.filter(function (s) { return s.cost || s.saleValue; }), R);
    var resultCells = document.querySelectorAll("#sales-table tbody tr .sale-result");
    var j = 0;
    input.salesRows.forEach(function (s, i) {
      var c = resultCells[i];
      if (!(s.cost || s.saleValue)) { c.textContent = ""; return; }
      var r = agg.rows[j++].result;
      var bucketText = { stcgListed: "20%", ltcgListed: "12.5% above ₹1.25 lakh", ltcgOther: "12.5%", ltcgProperty: "12.5% / 20% indexed", stcgSlab: "slab rate", vda: "30%" }[r.bucket];
      c.innerHTML = "<strong>" + (r.gain < 0 ? "Loss " : "Gain ") + inr(Math.abs(r.gain)) + "</strong><br>" + r.term + ", " + bucketText + (r.note ? '<span class="note">' + r.note + "</span>" : "");
    });
    var t = agg.totals, parts = [];
    if (t.stcgListed) parts.push("Short-term listed equity " + inr(t.stcgListed));
    if (t.ltcgListed) parts.push("Long-term listed equity " + inr(t.ltcgListed));
    if (t.ltcgOther) parts.push("Other long-term " + inr(t.ltcgOther));
    if (t.ltcgProperty) parts.push("Long-term property " + inr(t.ltcgProperty));
    if (t.stcgSlab) parts.push("At slab rates " + inr(t.stcgSlab));
    if (t.vda) parts.push("Crypto " + inr(t.vda));
    if (agg.carryForward.shortTerm || agg.carryForward.longTerm) parts.push("Loss to carry forward: short-term " + inr(agg.carryForward.shortTerm) + ", long-term " + inr(agg.carryForward.longTerm));
    $("gains-summary").textContent = parts.length ? "After setting off losses: " + parts.join(" · ") : "";
    input.capitalGains = t;

    // HRA working
    var h = E.hraExemption(input.salary.basicDA, input.salary.hra, input.salary.rentPaid, input.profile.metro, R);
    $("hra-working").textContent = input.salary.hra ? "HRA exempt in the old regime: " + inr(h.exempt) + " (lowest of " + inr(h.a) + ", " + inr(h.b) + ", " + inr(h.c) + ")." : "";

    input.taxesPaid.advance = input.advancePayments;
    var cmp = E.compare(input, R);
    renderLines("lines-new", cmp.newRegime);
    renderLines("lines-old", cmp.oldRegime);
    $("col-new").classList.toggle("better", cmp.better === "new");
    $("col-old").classList.toggle("better", cmp.better === "old");

    var n = cmp.newRegime.summary, o = cmp.oldRegime.summary;
    var b = cmp.better === "new" ? n : o;
    var v = $("verdict");
    if (!n.grossTotalIncome) {
      v.innerHTML = "<p>Enter your income above to see your tax under both regimes.</p>";
    } else {
      v.innerHTML =
        '<div class="big">' + (cmp.saving < 10 ? "Both regimes cost the same" : (cmp.better === "new" ? "New regime" : "Old regime") + " saves you " + inr(cmp.saving)) + "</div>" +
        '<div class="kpis">' +
        "<div><div class='muted'>Tax, new regime</div><div class='v'>" + inr(n.liability) + "</div></div>" +
        "<div><div class='muted'>Tax, old regime</div><div class='v'>" + inr(o.liability) + "</div></div>" +
        "<div><div class='muted'>Effective rate (" + cmp.better + ")</div><div class='v'>" + (b.effectiveRate * 100).toFixed(1) + "%</div></div>" +
        "<div><div class='muted'>" + (b.balance >= 0 ? "Still to pay (" + cmp.better + ")" : "Refund due (" + cmp.better + ")") + "</div><div class='v'>" + inr(Math.abs(b.balance)) + "</div></div>" +
        "</div>";
    }
    renderLedger(input, cmp);
    $("lines-new").closest(".compare").className = "compare" + ($("view-regime").value === "both" ? "" : " only-" + $("view-regime").value);

    renderAdvance(input, cmp);
    if (wizard) wizard.refresh();
    last = { input: input, cmp: cmp };
  }

  // ---------- Live ledger (right column; bottom sheet on phones) ----------
  function renderLedger(input, cmp) {
    var choice = $("ledger-regime").value;
    var which = choice === "auto" ? cmp.better : choice;
    var r = which === "new" ? cmp.newRegime.summary : cmp.oldRegime.summary;
    var n = cmp.newRegime.summary, o = cmp.oldRegime.summary;
    function row(label, amount, cls, sub) {
      return '<div class="ledger-row' + (cls ? " " + cls : "") + '"><div class="label"><div>' + label + "</div>" + (sub ? '<div class="muted">' + sub + "</div>" : "") +
        '</div><div class="amount">' + (amount < 0 ? "− " : "") + inr(Math.abs(amount)) + "</div></div>";
    }
    var h = "";
    h += row("Gross total income", r.grossTotalIncome);
    if (r.deductions) h += row("Deductions", -r.deductions, "minus", which === "new" ? "Employer NPS only" : "Chapter VIII (old 80C-80U)");
    h += row("Taxable income", r.totalIncome, "strong");
    h += row("Tax before rebate", r.taxBeforeRebate);
    if (r.rebate) h += row("Rebate (s. 156)", -r.rebate, "minus");
    if (r.surcharge) h += row("Surcharge", r.surcharge);
    if (r.cess) h += row("Cess 4%", r.cess);
    if (r.tds || r.advancePaid) h += row("Already paid", -(r.tds + r.advancePaid), "minus", "TDS, TCS, advance tax");
    $("led-rows").innerHTML = h;
    $("led-hero").textContent = inr(r.liability);
    $("led-total-label").textContent = "Tax for the year (" + which + ")";
    var st = "";
    if (!r.grossTotalIncome) st = '<span class="chip muted">Enter your income to start</span>';
    else if (r.balance > 0) st = '<span class="chip attention">Still to pay ' + inr(r.balance) + "</span>";
    else if (r.balance < 0) st = '<span class="chip good">Refund due ' + inr(-r.balance) + "</span>";
    else st = '<span class="chip good">Fully paid</span>';
    if (r.grossTotalIncome) st += ' <span class="chip accent">Effective rate ' + (r.effectiveRate * 100).toFixed(1) + "%</span>";
    $("led-status").innerHTML = st;
    $("led-new").innerHTML = "New regime<strong>" + inr(n.liability) + "</strong>";
    $("led-old").innerHTML = "Old regime<strong>" + inr(o.liability) + "</strong>";
    $("led-new").className = n.grossTotalIncome && cmp.better === "new" && cmp.saving >= 10 ? "win" : "";
    $("led-old").className = n.grossTotalIncome && cmp.better === "old" && cmp.saving >= 10 ? "win" : "";
    $("ledger-toggle-text").textContent = r.grossTotalIncome ? "Tax " + inr(r.liability) + " · " + (cmp.better === "new" ? "New" : "Old") + " cheaper by " + inr(cmp.saving) : "Your tax summary";
  }

  function fmtDate(iso) { var d = new Date(iso); return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); }

  function renderAdvance(input, cmp) {
    var p = input.planner;
    var which = p.regime === "auto" ? cmp.better : p.regime;
    var s = (which === "new" ? cmp.newRegime : cmp.oldRegime).summary;
    var plan = E.planAdvanceTax({
      liability: s.liability, tds: s.tds, payments: input.advancePayments, asOf: p.asOf || todayIso(),
      seniorNoBusiness: p.senior, filingDate: p.filing, specialIncomeLate: Number(p.late) || 0
    }, R);
    var out = $("adv-out");
    if (!s.liability) { out.innerHTML = ""; return; }
    var h = "<p>Tax for the year (" + which + " regime) " + inr(s.liability) + " − TDS/TCS " + inr(s.tds) + " = <strong>" + inr(plan.netTax) + "</strong> to cover with advance tax.</p>";
    if (!plan.required) { out.innerHTML = h + '<p class="ok">' + plan.reason + "</p>"; return; }
    h += '<div class="table-wrap"><table><thead><tr><th>Due date</th><th class="num">Paid by then should be</th><th class="num">You paid by then</th><th class="num">Shortfall</th><th class="num">Interest (s. 425, old 234C)</th></tr></thead><tbody>';
    plan.instalments.forEach(function (i) {
      h += "<tr><td>" + fmtDate(i.due) + " (" + Math.round(i.cumulativePct * 100) + "%)" + (i.past ? "" : " <span class='muted'>upcoming</span>") + "</td><td class='num'>" + inr(i.target) + "</td><td class='num'>" + inr(i.paidByDue) + "</td><td class='num'>" + inr(i.shortfall) + "</td><td class='num'>" + inr(i.interest) + "</td></tr>";
    });
    h += "</tbody></table></div>";
    if (plan.nextDue) h += '<div class="verdict-box"><div class="big">Pay ' + inr(plan.payNow) + " by " + fmtDate(plan.nextDue) + "</div><div class='muted'>to reach " + Math.round(R.advanceTax.instalments.filter(function (x) { return x.due === plan.nextDue; })[0].cumulativePct * 100) + "% of the year's tax.</div></div>";
    h += "<p>Interest for late instalments (s. 425): <strong>" + inr(plan.s425) + "</strong>" + (plan.s425 ? " if the payments stay as shown." : ".") + "</p>";
    h += plan.s424 ? "<p>Interest for paying less than 90% by 31 March (s. 424, old 234B): <strong>" + inr(plan.s424) + "</strong> for " + plan.s424Months + " month(s) until filing.</p>" : "<p class='ok'>No s. 424 (old 234B) interest: at least 90% paid by 31 March.</p>";
    h += "<p class='hint'>Interest is an estimate: the department rounds the shortfall down to the nearest ₹100 and counts part of a month as a full month.</p>";
    out.innerHTML = h;
  }

  function todayIso() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }

  // ---------- Form 16 ----------
  var F16_MAP = {
    salary17_1: ["salary.otherAllowances", "Salary under section 17(1) → Other allowances. If you claim HRA in the old regime, move your basic + DA and HRA into their own boxes."],
    perquisites: ["salary.perquisites"], profitsInLieu: ["salary.profitsInLieu"],
    hraExempt: ["salary.otherExemptOld", "HRA exempt as your employer worked it out → Other exempt allowances (old regime). Or enter rent instead and clear this."],
    ltaExempt: ["salary.ltaExempt"], gratuityExempt: ["salary.gratuityExempt"], leaveEncashExempt: ["salary.leaveEncashExempt"],
    professionalTax: ["salary.professionalTax"],
    s80C: ["deductions.s123Other", "Includes your PF; keep employee PF empty to avoid counting it twice."],
    s80CCD1B: ["deductions.s124Extra"], s80CCD2: ["salary.employerNps"], s80D: ["deductions.healthSelf"],
    s80E: ["deductions.educationLoanInterest"], s80G: ["deductions.donations"], tdsTotal: ["taxesPaid.tdsSalary"]
  };
  var f16Pending = null;
  function showForm16(result) {
    var box = $("f16-result");
    if (!result.found.length) {
      box.innerHTML = '<p class="bad">We could not find Form 16 amounts in this file.</p><p>It may be a scanned image or use an unusual font encoding. Try the "paste its text" option, or type the amounts in.</p>';
      return;
    }
    f16Pending = result;
    var rows = result.found.map(function (f) {
      var m = F16_MAP[f.key];
      return "<tr><td>" + f.label + "</td><td class='num'>" + inr(f.value) + "</td><td>" + (m ? (m[1] || "Will be filled in") : "<span class='muted'>shown for checking only</span>") + "</td></tr>";
    }).join("");
    if (result.fields.houseProperty < 0) rows += "<tr><td colspan='3'>House property loss reported to employer will go into home loan interest (self-occupied).</td></tr>";
    box.innerHTML = "<p class='ok'>Found " + result.found.length + " amounts" + (result.assessmentYear ? " for assessment year " + result.assessmentYear + " (FY " + (Number(result.assessmentYear.slice(0, 4)) - 1) + "-" + result.assessmentYear.slice(2, 4) + ")" : "") + ".</p>" +
      (result.regimeOld === null ? "" : "<p>Your employer used the <strong>" + (result.regimeOld ? "old" : "new") + " regime</strong>.</p>") +
      "<div class='table-wrap'><table><thead><tr><th>Item</th><th class='num'>Amount</th><th>Where it goes</th></tr></thead><tbody>" + rows + "</tbody></table></div>" +
      "<button type='button' class='primary' id='f16-apply'>Apply to calculator</button><p class='hint'>Personal details such as name and PAN are not read. Change the amounts to your expectations for FY 2026-27 after applying.</p>";
    $("f16-apply").addEventListener("click", applyForm16);
  }
  function applyForm16() {
    if (!f16Pending) return;
    var input = collect();
    Object.keys(F16_MAP).forEach(function (k) {
      if (f16Pending.fields[k] == null) return;
      var path = F16_MAP[k][0].split(".");
      input[path[0]][path[1]] = f16Pending.fields[k];
    });
    if (f16Pending.fields.houseProperty < 0) input.houseProperty.selfOccupiedInterest = -f16Pending.fields.houseProperty;
    apply(input);
    $("f16-result").insertAdjacentHTML("beforeend", "<p class='ok'>Applied. Scroll down to check each step.</p>");
  }

  // ---------- Example (all made up) ----------
  var EXAMPLE = {
    profile: { age: "below60", resident: true, metro: true, govtEmployee: false },
    salary: { basicDA: 1200000, hra: 480000, otherAllowances: 900000, bonus: 250000, perquisites: 0, employerNps: 120000, employerPf: 144000, professionalTax: 2400, rentPaid: 420000 },
    houseProperty: {}, otherSources: { savingsInterest: 9000, depositInterest: 45000, dividends: 6000, foreignDividends: 12000 },
    deductions: { employeePf: 144000, s123Other: 30000, s124Extra: 50000, healthSelf: 22000, healthParents: 30000, parentsSenior: true },
    taxesPaid: { tdsSalary: 420000, tdsOther: 4500, foreignTaxPaid: 3000 },
    rsuRows: [{ kind: "rsu", shares: 20, fmv: 180, pricePaid: 0, fx: 86 }, { kind: "espp", shares: 15, fmv: 170, pricePaid: 144.5, fx: 86 }],
    salesRows: [
      { assetType: "foreignShares", buyDate: "2024-03-15", sellDate: "2026-06-01", cost: 249000, saleValue: 344000, expenses: 500 },
      { assetType: "listedEquity", buyDate: "2023-11-01", sellDate: "2026-09-20", cost: 300000, saleValue: 520000 }
    ],
    advancePayments: [{ date: "2026-09-14", amount: 20000 }],
    planner: { regime: "auto" }
  };

  // ---------- Events ----------
  document.addEventListener("input", function (e) {
    if (e.target.closest("main")) { if (e.target.type === "number") refreshHints(); recompute(); }
  });
  document.addEventListener("change", function (e) { if (e.target.closest("main") && e.target.type !== "file") recompute(); });
  $("sale-add").addEventListener("click", function () { addSaleRow(); recompute(); });
  $("rsu-add").addEventListener("click", function () { addRsuRow(); recompute(); });
  $("adv-add").addEventListener("click", function () { addPayRow(); recompute(); });
  $("rsu-apply").addEventListener("click", function () {
    var total = 0;
    collect().rsuRows.forEach(function (r) { total += E.equityPerquisite(r.shares, r.fmv, r.kind === "espp" ? r.pricePaid : 0, r.fx || 1); });
    var el = $("perq-input");
    el.value = Math.round((Number(el.value) || 0) + total);
    refreshHints(); recompute();
  });
  document.querySelectorAll(".load-example").forEach(function (b) {
    b.addEventListener("click", function () { apply(JSON.parse(JSON.stringify(EXAMPLE))); wizard.go("step-results"); });
  });
  $("f16-file").addEventListener("change", function (e) {
    var file = e.target.files[0];
    if (!file) return;
    $("f16-result").innerHTML = "<p>Reading " + file.name.replace(/</g, "") + " on this device…</p>";
    file.arrayBuffer().then(window.Form16.extractPdfText).then(function (text) {
      showForm16(window.Form16.parseForm16Text(text));
    }).catch(function (err) {
      $("f16-result").innerHTML = '<p class="bad">' + String(err.message || err).replace(/</g, "") + "</p><p>Try the \"paste its text\" option instead.</p>";
    });
    e.target.value = "";
  });
  $("f16-parse-text").addEventListener("click", function () { showForm16(window.Form16.parseForm16Text($("f16-text").value)); });
  $("save-json").addEventListener("click", function () {
    var blob = new Blob([JSON.stringify({ app: "ind-IT-fastds calculator", year: "2026-27", input: collect() }, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "tax-inputs-FY2026-27.json";
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });
  $("load-json").addEventListener("change", function (e) {
    var file = e.target.files[0];
    if (!file) return;
    window.TaxUI.readFileAsText(file).then(function (txt) {
      var data = JSON.parse(txt);
      apply(data.input || data);
    }).catch(function () { alert("That file could not be read as saved calculator inputs."); });
    e.target.value = "";
  });
  $("print").addEventListener("click", function () { window.print(); });
  $("clear-all").addEventListener("click", function () {
    if (!confirm("Clear all inputs on this page?")) return;
    apply({ profile: { resident: true } });
    $("f16-result").innerHTML = "";
  });

  // Small "old regime only" / "both regimes" tags after each label's own text.
  document.querySelectorAll("label.old-only, label.both").forEach(function (lab) {
    var tag = document.createElement("span");
    var both = lab.classList.contains("both");
    tag.className = "regime-tag" + (both ? " both" : "");
    tag.textContent = both ? "both regimes" : "old regime only";
    var firstField = lab.querySelector("input, select");
    if (lab.classList.contains("check")) { lab.appendChild(tag); return; }
    var head = document.createElement("span");
    while (lab.firstChild && lab.firstChild !== firstField) head.appendChild(lab.firstChild);
    head.appendChild(tag);
    lab.insertBefore(head, firstField);
  });

  $("adv-asof").value = todayIso();

  // Segmented controls for short choices.
  document.querySelectorAll('[data-k="profile.age"], [data-k="profile.resident"], [data-k="profile.metro"], [data-k="profile.govtEmployee"], #adv-regime, #ledger-regime, #view-regime')
    .forEach(function (sel) { window.Wizard.segmented(sel); });

  // Wizard: one step at a time. Panels are only hidden, so nothing is lost when moving around.
  function stepStatus(id) {
    if (id === "step-results" || id === "step-advance") return "";
    var any = Array.prototype.some.call($(id).querySelectorAll("input"), function (el) {
      if (el.type === "checkbox") return el.checked;
      if (el.type === "file" || el.type === "radio" || el.type === "date") return false;
      return el.value !== "" && el.value !== "0";
    });
    return any ? "done" : "";
  }
  wizard = window.Wizard.init($("stepper"), document.querySelectorAll(".step-panel"), { status: stepStatus });

  $("ledger-toggle").addEventListener("click", function () {
    var open = $("ledger").classList.toggle("open");
    $("ledger-toggle").setAttribute("aria-expanded", open ? "true" : "false");
  });

  refreshHints();
  recompute();
})();
