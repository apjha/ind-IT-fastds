/*
 * Holdings model shared by every source (CAS statements today; broker exports or connectors later).
 * Classic script: exposes window.Holdings. Pure functions, no DOM, no network, no storage.
 *
 * A "holdings file" is plain JSON in this shape (see docs/HOLDINGS-FORMAT.md):
 * {
 *   "format": "ind-it-holdings", "version": 1,
 *   "source": { "kind": "nsdl-cas" | "cdsl-cas" | "broker" | "manual", "label": "NSDL CAS", "asOn": "30-Nov-2026" },
 *   "accounts": [ { "id": "a1", "name": "Sample Broker Ltd", "depository": "CDSL", "ref": "…1234" } ],
 *   "holdings": [ { "accountId": "a1", "isin": "INE000A01010", "name": "...", "assetClass": "equity",
 *                   "units": 10, "price": 100, "value": 1000, "cost": null, "gain": null } ]
 * }
 */
(function () {
  "use strict";

  var FORMAT = "ind-it-holdings";
  var CLASSES = ["equity", "mutual_fund", "bond", "government", "preference", "aif", "other"];
  var LABELS = {
    equity: "Shares",
    mutual_fund: "Mutual funds",
    bond: "Bonds and debentures",
    government: "Government securities",
    preference: "Preference shares",
    aif: "Alternative investment funds",
    other: "Other"
  };

  function num(v) { return typeof v === "number" && isFinite(v) ? v : (v == null || v === "" ? null : (isFinite(Number(v)) ? Number(v) : null)); }

  /** Build a holdings source from a parsed CAS (window.CAS.parse output). */
  function fromCas(parsed, label) {
    return normalize({
      format: FORMAT, version: 1,
      source: { kind: parsed.kind || "cas", label: label || (parsed.kind === "cdsl-cas" ? "CDSL CAS" : parsed.kind === "nsdl-cas" ? "NSDL CAS" : "CAS"), asOn: parsed.asOn || null },
      accounts: parsed.accounts.map(function (a) { return { id: a.id, name: a.name, depository: a.depository, ref: a.ref, statementValue: a.statementValue }; }),
      holdings: parsed.holdings.map(function (h) { return { accountId: h.accountId, isin: h.isin, name: h.name, assetClass: h.assetClass, units: h.units, price: h.price, value: h.value, cost: h.cost, gain: h.gain, folio: h.folio }; })
    });
  }

  /** Check and tidy a holdings object (from a file or a parser). Throws with a plain message if it is not one. */
  function normalize(obj) {
    if (!obj || obj.format !== FORMAT) throw new Error("This is not a holdings file made by this tool (format \"" + FORMAT + "\").");
    if (!Array.isArray(obj.holdings)) throw new Error("The holdings file has no \"holdings\" list.");
    var src = obj.source || {};
    var accounts = (obj.accounts || []).map(function (a, i) {
      return { id: String(a.id || "a" + (i + 1)), name: String(a.name || "Account " + (i + 1)), depository: a.depository || "", ref: a.ref || "", statementValue: num(a.statementValue) };
    });
    var ids = {};
    accounts.forEach(function (a) { ids[a.id] = true; });
    var holdings = obj.holdings.map(function (h) {
      var cls = CLASSES.indexOf(h.assetClass) >= 0 ? h.assetClass : "other";
      var accountId = String(h.accountId || "");
      if (!ids[accountId]) { accountId = accountId || "unassigned"; if (!ids[accountId]) { ids[accountId] = true; accounts.push({ id: accountId, name: "Unassigned", depository: "", ref: "", statementValue: null }); } }
      var value = num(h.value), cost = num(h.cost);
      return {
        accountId: accountId, isin: String(h.isin || ""), name: String(h.name || h.isin || "Unnamed"), assetClass: cls,
        units: num(h.units), price: num(h.price), value: value, cost: cost,
        gain: num(h.gain) != null ? num(h.gain) : (value != null && cost != null ? value - cost : null),
        folio: h.folio || null
      };
    });
    return {
      format: FORMAT, version: 1,
      source: { kind: String(src.kind || "manual"), label: String(src.label || "Holdings"), asOn: src.asOn || null },
      accounts: accounts, holdings: holdings
    };
  }

  /**
   * Combine several sources into one view.
   * Returns {total, byClass:[{key,label,value,share}], byAccount:[{key,label,value,share}], rows, costKnown, gainKnown, top, topShare}.
   */
  function summarize(sources) {
    var rows = [];
    sources.forEach(function (s, si) {
      var acc = {};
      s.accounts.forEach(function (a) { acc[a.id] = a; });
      s.holdings.forEach(function (h) {
        var a = acc[h.accountId] || { name: "Unassigned", ref: "" };
        rows.push(Object.assign({}, h, { sourceIndex: si, sourceLabel: s.source.label, accountKey: si + ":" + h.accountId, accountLabel: a.name + (a.ref ? " (" + a.ref + ")" : "") }));
      });
    });
    var total = rows.reduce(function (t, r) { return t + (r.value || 0); }, 0);
    function group(keyFn, labelFn) {
      var m = {}, order = [];
      rows.forEach(function (r) {
        var k = keyFn(r);
        if (!m[k]) { m[k] = { key: k, label: labelFn(r), value: 0, count: 0 }; order.push(k); }
        m[k].value += r.value || 0; m[k].count++;
      });
      return order.map(function (k) { m[k].share = total ? m[k].value / total : 0; return m[k]; }).sort(function (a, b) { return b.value - a.value; });
    }
    var withCost = rows.filter(function (r) { return r.cost != null && r.value != null; });
    var sorted = rows.slice().sort(function (a, b) { return (b.value || 0) - (a.value || 0); });
    var top = sorted.slice(0, 5);
    return {
      total: total,
      count: rows.length,
      byClass: group(function (r) { return r.assetClass; }, function (r) { return LABELS[r.assetClass] || r.assetClass; }),
      byAccount: group(function (r) { return r.accountKey; }, function (r) { return r.accountLabel; }),
      rows: sorted,
      costKnown: withCost.reduce(function (t, r) { return t + r.cost; }, 0),
      valueWithCost: withCost.reduce(function (t, r) { return t + r.value; }, 0),
      countWithCost: withCost.length,
      top: top,
      topShare: total ? top.reduce(function (t, r) { return t + (r.value || 0); }, 0) / total : 0,
      unread: rows.filter(function (r) { return r.value == null; }).length
    };
  }

  /** The JSON text of a source, for the "Download holdings file" button. */
  function toJson(source) { return JSON.stringify(source, null, 2); }

  window.Holdings = { FORMAT: FORMAT, LABELS: LABELS, CLASSES: CLASSES, fromCas: fromCas, normalize: normalize, summarize: summarize, toJson: toJson };
})();
