/*
 * Shared helpers for every page. Classic script: exposes window.TaxUI.
 * No network calls. Files the user picks are read with FileReader and stay on the device.
 */
(function () {
  "use strict";

  function sourceById(id) {
    var list = window.TAX_SOURCES || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  /**
   * Fill every element marked data-sources="id1 id2:Q24,Q25" with links to those sources.
   * Text after ":" is a pinpoint (question, rule or section) shown after the link.
   * Unverified sources get a visible badge so readers know to double-check.
   */
  function renderSources(root) {
    var nodes = (root || document).querySelectorAll("[data-sources]");
    nodes.forEach(function (node) {
      var refs = node.getAttribute("data-sources").split(/\s+/).filter(Boolean);
      node.classList.add("sources");
      node.textContent = "Source: ";
      refs.forEach(function (ref, idx) {
        var cut = ref.indexOf(":");
        var id = cut === -1 ? ref : ref.slice(0, cut);
        var pin = cut === -1 ? "" : ref.slice(cut + 1).replace(/_/g, " ").replace(/,/g, ", ");
        if (idx > 0) node.appendChild(document.createTextNode(" · "));
        var s = sourceById(id);
        if (!s) {
          var missing = document.createElement("span");
          missing.className = "badge-unverified";
          missing.textContent = "missing source: " + id;
          node.appendChild(missing);
          return;
        }
        var a = document.createElement("a");
        a.href = s.url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = s.short || s.title;
        a.title = s.title + (s.checkedOn ? " (checked " + s.checkedOn + ")" : "");
        node.appendChild(a);
        if (pin) node.appendChild(document.createTextNode(" " + pin));
        if (!s.verified) {
          var b = document.createElement("span");
          b.className = "badge-unverified";
          b.title = "This link has not yet been checked against the rule it supports.";
          b.textContent = "unverified";
          node.appendChild(b);
        }
      });
    });
  }

  /** Read a user-selected file as text, entirely in the browser. */
  function readFileAsText(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error); };
      r.readAsText(file);
    });
  }

  /** Format a number as Indian rupees, e.g. 1234567 -> "₹12,34,567". */
  function inr(n) {
    if (typeof n !== "number" || isNaN(n)) return "—";
    return "₹" + Math.round(n).toLocaleString("en-IN");
  }

  window.TaxUI = { renderSources: renderSources, readFileAsText: readFileAsText, inr: inr, sourceById: sourceById };

  document.addEventListener("DOMContentLoaded", function () { renderSources(document); });
})();
