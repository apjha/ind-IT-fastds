/*
 * Multi-step wizard helpers shared by every tool page. Classic script: exposes window.Wizard.
 * No network calls, no storage. State lives in the page's own objects, so going back never loses data:
 * panels are only hidden, never rebuilt.
 *
 * Markup:
 *   <nav class="stepper" id="stepper" aria-label="Steps"></nav>
 *   <section class="step-panel" id="step-income" data-step-title="Income" data-optional="true"> ... </section>
 *
 * Wizard.init(stepperEl, panelEls, opts) -> { go(id), current(), refresh() }
 *   opts.status(id)   -> "done" | "attention" | ""   (shown as a coloured number in the stepper)
 *   opts.onChange(id) -> called after a step is shown
 *   opts.nextLabel(id)-> text for the Next button (default "Next: <title of next step>")
 * Wizard.segmented(selectEl) turns a <select> into a row of radio "pill" buttons that drive the select.
 * Wizard.segmented.sync(selectEl) refreshes the pills after code sets select.value.
 */
(function () {
  "use strict";

  function make(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function init(stepperEl, panelEls, opts) {
    opts = opts || {};
    var panels = Array.prototype.slice.call(panelEls);
    var ids = panels.map(function (p) { return p.id; });
    var titles = panels.map(function (p) { return p.getAttribute("data-step-title") || p.getAttribute("data-title") || p.id; });
    var buttons = [];
    var cur = 0;

    var ol = make("ol");
    panels.forEach(function (p, i) {
      var li = make("li");
      var b = make("button");
      b.type = "button";
      b.setAttribute("aria-controls", p.id);
      b.appendChild(make("span", "num", String(i + 1)));
      b.appendChild(document.createTextNode(titles[i]));
      if (p.getAttribute("data-optional") === "true") b.appendChild(make("span", "opt", " (optional)"));
      b.addEventListener("click", function () { go(i, true); });
      li.appendChild(b);
      ol.appendChild(li);
      buttons.push(b);

      // Step count above the heading, Back / Next below the content.
      var count = make("p", "step-count", "Step " + (i + 1) + " of " + panels.length);
      p.insertBefore(count, p.firstChild);
      var nav = make("div", "step-nav");
      if (i > 0) {
        var back = make("button", "", "← Back: " + titles[i - 1]);
        back.type = "button";
        back.addEventListener("click", function () { go(i - 1, true); });
        nav.appendChild(back);
      }
      nav.appendChild(make("span", "spacer"));
      if (i < panels.length - 1) {
        var next = make("button", "primary", opts.nextLabel ? opts.nextLabel(p.id) : "Next: " + titles[i + 1] + " →");
        next.type = "button";
        next.addEventListener("click", function () { go(i + 1, true); });
        nav.appendChild(next);
      }
      p.appendChild(nav);
    });
    stepperEl.appendChild(ol);

    function refresh() {
      buttons.forEach(function (b, i) {
        var st = opts.status ? opts.status(ids[i]) : "";
        b.classList.toggle("done", st === "done" && i !== cur);
        b.classList.toggle("attention", st === "attention" && i !== cur);
        if (i === cur) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
      });
    }

    function go(i, focus) {
      if (typeof i === "string") i = ids.indexOf(i);
      if (i < 0 || i >= panels.length) return;
      cur = i;
      panels.forEach(function (p, j) { p.hidden = j !== i; });
      refresh();
      if (focus) {
        var top = stepperEl.getBoundingClientRect().top + window.pageYOffset - 12;
        if (window.pageYOffset > top) window.scrollTo(0, top);
        var h = panels[i].querySelector("h2, h3");
        if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
      }
      if (opts.onChange) opts.onChange(ids[i]);
    }

    // Links such as href="#rsu-calc" open the step that contains the target.
    function fromHash() {
      var id = decodeURIComponent((location.hash || "").slice(1));
      if (!id) return false;
      var target = document.getElementById(id);
      if (!target) return false;
      for (var i = 0; i < panels.length; i++) {
        if (panels[i] === target || panels[i].contains(target)) {
          go(i, false);
          setTimeout(function () { target.scrollIntoView({ block: "start" }); }, 0);
          return true;
        }
      }
      return false;
    }
    window.addEventListener("hashchange", fromHash);
    if (!fromHash()) go(0, false);

    return { go: function (id) { go(id, true); }, current: function () { return ids[cur]; }, refresh: refresh };
  }

  var segCount = 0;
  function segmented(select) {
    segCount += 1;
    var name = "seg-" + segCount;
    var group = make("div", "seg");
    group.setAttribute("role", "radiogroup");
    var label = select.getAttribute("aria-label");
    if (label) group.setAttribute("aria-label", label);
    Array.prototype.forEach.call(select.options, function (o) {
      if (!o.value) return;
      var l = make("label");
      var r = make("input");
      r.type = "radio"; r.name = name; r.value = o.value; r.checked = select.value === o.value;
      r.addEventListener("change", function () {
        select.value = r.value;
        select.dispatchEvent(new Event("change", { bubbles: true }));
      });
      l.appendChild(r);
      l.appendChild(make("span", "", o.textContent));
      group.appendChild(l);
    });
    select.addEventListener("change", function () { sync(select); });
    select._seg = group;
    select.hidden = true;
    select.parentNode.insertBefore(group, select.nextSibling);
    return group;
  }

  /** Call after setting select.value from code (for example after loading saved entries). */
  function sync(select) {
    if (!select._seg) return;
    select._seg.querySelectorAll("input").forEach(function (r) { r.checked = r.value === select.value; });
  }
  segmented.sync = sync;

  window.Wizard = { init: init, segmented: segmented };
})();
