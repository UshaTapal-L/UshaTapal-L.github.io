/* Bumper — site behaviour. No dependencies. Content is fully visible without JS. */
(function () {
  "use strict";
  var doc = document.documentElement;
  doc.classList.add("js");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Nav ---------- */
  var nav = document.querySelector(".nav");
  if (nav) {
    var onScroll = function () { nav.classList.toggle("is-scrolled", window.scrollY > 8); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    var toggle = nav.querySelector(".nav__toggle");
    if (toggle) {
      toggle.addEventListener("click", function () {
        var open = nav.classList.toggle("is-open");
        toggle.setAttribute("aria-expanded", String(open));
      });
      nav.querySelectorAll(".nav__links a").forEach(function (a) {
        a.addEventListener("click", function () { nav.classList.remove("is-open"); toggle.setAttribute("aria-expanded", "false"); });
      });
    }
  }

  /* ---------- Reveal on scroll ---------- */
  var reveals = document.querySelectorAll(".reveal");
  var onReveal = function (el) {
    el.classList.add("is-in");
    el.dispatchEvent(new CustomEvent("revealed"));
  };
  if ("IntersectionObserver" in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { onReveal(e.target); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(onReveal);
  }

  /* ---------- Logo marquee: duplicate list for a seamless loop ---------- */
  document.querySelectorAll(".logos__list").forEach(function (list) {
    if (reduceMotion) { list.style.animation = "none"; return; }
    var clone = list.innerHTML;
    list.insertAdjacentHTML("beforeend", clone);
    list.querySelectorAll("img").forEach(function (img, i, all) { if (i >= all.length / 2) img.setAttribute("aria-hidden", "true"), img.alt = ""; });
  });

  /* ---------- Rail (carousel) controls ---------- */
  document.querySelectorAll("[data-rail]").forEach(function (ctrl) {
    var rail = document.getElementById(ctrl.getAttribute("data-rail"));
    if (!rail) return;
    var prev = ctrl.querySelector("[data-prev]"), next = ctrl.querySelector("[data-next]");
    var step = function () { var c = rail.querySelector(":scope > *"); return c ? c.getBoundingClientRect().width + 16 : 280; };
    var update = function () {
      prev.disabled = rail.scrollLeft < 4;
      next.disabled = rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 4;
    };
    prev.addEventListener("click", function () { rail.scrollBy({ left: -step() * 2, behavior: "smooth" }); });
    next.addEventListener("click", function () { rail.scrollBy({ left: step() * 2, behavior: "smooth" }); });
    rail.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  });

  /* ---------- Dashboard animation (bars + funnel) ---------- */
  document.querySelectorAll("[data-animate-bars]").forEach(function (el) {
    var run = function () {
      el.querySelectorAll("[data-h]").forEach(function (b) { b.style.height = b.getAttribute("data-h") + "%"; });
      el.querySelectorAll("[data-w]").forEach(function (b) { b.style.width = b.getAttribute("data-w") + "%"; });
    };
    var host = el.closest(".reveal");
    if (!host || host.classList.contains("is-in")) run(); else host.addEventListener("revealed", run, { once: true });
  });

  /* ---------- Merchant offer builder ---------- */
  var builder = document.querySelector("[data-builder]");
  if (builder) {
    var btns = builder.querySelectorAll("[data-offer]");
    var tag = document.querySelector("[data-preview-tag]");
    var title = document.querySelector("[data-preview-title]");
    var img = document.querySelector("[data-preview-img]");
    var card = document.querySelector("[data-preview-card]");
    btns.forEach(function (b) {
      b.addEventListener("click", function () {
        btns.forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        if (tag) tag.textContent = b.getAttribute("data-tag");
        if (title) title.textContent = b.getAttribute("data-title");
        if (img) { img.src = b.getAttribute("data-img"); }
        if (card && !reduceMotion) { card.classList.remove("preview-pop"); void card.offsetWidth; card.classList.add("preview-pop"); }
      });
    });
  }

  /* ---------- Tabs (client page) ---------- */
  document.querySelectorAll("[data-tabs]").forEach(function (root) {
    var tabs = root.querySelectorAll('[role="tab"]');
    var select = function (t) {
      tabs.forEach(function (x) {
        var on = x === t;
        x.setAttribute("aria-selected", String(on));
        x.tabIndex = on ? 0 : -1;
        var p = document.getElementById(x.getAttribute("aria-controls"));
        if (p) { p.hidden = !on; if (on && !reduceMotion) { p.classList.remove("fade-in"); void p.offsetWidth; p.classList.add("fade-in"); } }
      });
    };
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { select(t); });
      t.addEventListener("keydown", function (e) {
        var d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        var n = tabs[(i + d + tabs.length) % tabs.length];
        n.focus(); select(n);
      });
    });
  });

  /* ---------- Demo request modal ----------
     Same contract as the live site: POST JSON to <meta name="lead-endpoint">.
     Fields: type, organisation_name, organisation_type, full_name, role, email, contact_number, page.
     If the endpoint is missing or fails (e.g. on a preview deploy), we fall back to a pre-filled email. */
  var CONTACT = "support@bumper360.com";
  var modalHTML =
    '<div class="modal" id="demo" role="dialog" aria-modal="true" aria-labelledby="demo-title" aria-hidden="true">' +
    '<div class="modal__box">' +
    '<button type="button" class="modal__x" data-close aria-label="Close">&times;</button>' +
    '<div data-form-wrap>' +
    '<h2 id="demo-title">Request a demo</h2>' +
    '<p class="modal__sub">Tell us a little about you and our team will get in touch.</p>' +
    '<form novalidate>' +
    '<div class="who" role="group" aria-label="I am a">' +
    '<button type="button" data-who="merchant" aria-pressed="false">Merchant<small>A brand with an offer to run</small></button>' +
    '<button type="button" data-who="client" aria-pressed="false">Client<small>Bank, corporate or rewards platform</small></button>' +
    '</div><p class="who-err" role="alert">Please choose Merchant or Client.</p>' +
    '<div class="fields">' +
    field("org", "organisation_name", "Business or organisation name", "text", 'autocomplete="organization"', "Please enter a name.") +
    '<div class="field"><label for="f-type">Organisation type</label><select id="f-type" name="organisation_type" required>' +
    '<option value="" disabled selected>Choose one</option>' +
    '<option data-for="merchant">Brand or retailer</option><option data-for="merchant">D2C or online store</option>' +
    '<option data-for="merchant">Restaurant or food business</option><option data-for="merchant">Travel or hospitality</option>' +
    '<option data-for="merchant">Services business</option>' +
    '<option data-for="client">Bank or card issuer</option><option data-for="client">Fintech or payment app</option>' +
    '<option data-for="client">Corporate or employer</option><option data-for="client">Employee benefits platform</option>' +
    '<option data-for="client">Loyalty or rewards programme</option><option>Other</option>' +
    '</select><span class="err">Please choose a type.</span></div>' +
    field("name", "full_name", "Your full name", "text", 'autocomplete="name"', "Please enter your name.") +
    field("role", "role", "Your role", "text", 'autocomplete="organization-title" placeholder="e.g. Head of Marketing"', "Please enter your role.") +
    field("email", "email", "Work email", "email", 'autocomplete="email"', "Please enter a valid email.") +
    field("phone", "contact_number", "Contact number", "tel", 'autocomplete="tel" inputmode="tel"', "Please enter a valid number.") +
    '</div>' +
    '<div class="hp" aria-hidden="true"><label>Leave this empty<input name="company_website" tabindex="-1" autocomplete="off"></label></div>' +
    '<button type="submit" class="btn btn--red form-go">Request a demo <span class="arr">→</span></button>' +
    '<p class="form-note">We’ll only use this to get in touch about your request.</p>' +
    '</form></div>' +
    '<div class="done" data-done hidden role="status">' +
    '<div class="tick"><svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></div>' +
    '<h2>Thanks, <span data-first>there</span>!</h2><p data-done-msg>We’ve got your request and will be in touch shortly.</p>' +
    '<button type="button" class="btn" data-close>Done</button></div>' +
    '</div></div>';

  function field(id, name, label, type, attrs, err) {
    return '<div class="field"><label for="f-' + id + '">' + label + '</label><input id="f-' + id + '" name="' + name + '" type="' + type + '" ' + attrs + ' required><span class="err">' + err + "</span></div>";
  }

  document.body.insertAdjacentHTML("beforeend", modalHTML);
  var modal = document.getElementById("demo");
  var form = modal.querySelector("form");
  var who = null, lastFocus = null;

  function openModal(preset) {
    lastFocus = document.activeElement;
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
    if (preset) setWho(preset);
    setTimeout(function () { (modal.querySelector(preset ? "#f-org" : "[data-who]") || modal).focus(); }, 60);
  }
  function closeModal() {
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("no-scroll");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
    if (location.hash === "#demo") history.replaceState(null, "", location.pathname + location.search);
  }
  function setWho(v) {
    who = v;
    modal.querySelectorAll("[data-who]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-who") === v)); });
    modal.querySelector(".who-err").classList.remove("on");
    var sel = form.organisation_type;
    Array.prototype.forEach.call(sel.options, function (o) {
      var f = o.getAttribute("data-for");
      o.hidden = !!(f && f !== v);
    });
    if (sel.selectedOptions[0] && sel.selectedOptions[0].hidden) sel.selectedIndex = 0;
  }

  document.addEventListener("click", function (e) {
    var t = e.target.closest('[href="#demo"], [data-demo]');
    if (t) { e.preventDefault(); openModal(t.getAttribute("data-demo") || document.body.getAttribute("data-audience")); return; }
    if (e.target === modal || e.target.closest("[data-close]")) closeModal();
    var w = e.target.closest("[data-who]");
    if (w) setWho(w.getAttribute("data-who"));
  });
  document.addEventListener("keydown", function (e) {
    if (!modal.classList.contains("is-open")) return;
    if (e.key === "Escape") closeModal();
    if (e.key === "Tab") { // focus trap
      var f = modal.querySelectorAll('button:not([hidden]), input:not([tabindex="-1"]), select, [href]');
      f = Array.prototype.filter.call(f, function (el) { return el.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  if (location.hash === "#demo") openModal(document.body.getAttribute("data-audience"));

  function valid(el) {
    var v = (el.value || "").trim();
    if (!v) return false;
    if (el.type === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
    if (el.type === "tel") return v.replace(/\D/g, "").length >= 10;
    return true;
  }
  form.addEventListener("input", function (e) {
    var f = e.target.closest(".field");
    if (f && f.classList.contains("has-err") && valid(e.target)) f.classList.remove("has-err");
  });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!who) { modal.querySelector(".who-err").classList.add("on"); modal.querySelector("[data-who]").focus(); return; }
    var data = { type: who }, bad = null;
    form.querySelectorAll(".fields input, .fields select").forEach(function (el) {
      var ok = valid(el);
      el.closest(".field").classList.toggle("has-err", !ok);
      if (!ok && !bad) bad = el;
      data[el.name] = (el.value || "").trim();
    });
    if (bad) { bad.focus(); return; }
    if (form.company_website.value) return; // honeypot
    data.page = location.pathname;

    var go = form.querySelector(".form-go");
    go.disabled = true;
    var fail = form.querySelector(".form-fail"); if (fail) fail.remove();
    var first = (data.full_name.split(" ")[0] || "there");

    var done = function (viaEmail) {
      modal.querySelector("[data-form-wrap]").hidden = true;
      var d = modal.querySelector("[data-done]");
      d.hidden = false;
      d.querySelector("[data-first]").textContent = first;
      if (viaEmail) d.querySelector("[data-done-msg]").textContent = "Your email app should have opened with your details filled in. Just press send and we’ll be in touch.";
      d.querySelector("[data-close]").focus();
      go.disabled = false;
    };
    var mailFallback = function () {
      var body = Object.keys(data).map(function (k) { return k.replace(/_/g, " ") + ": " + data[k]; }).join("\n");
      window.location.href = "mailto:" + CONTACT + "?subject=" + encodeURIComponent("Demo request: " + data.organisation_name) + "&body=" + encodeURIComponent(body);
      done(true);
    };

    var meta = document.querySelector('meta[name="lead-endpoint"]');
    var ep = meta && meta.getAttribute("content");
    if (!ep) { mailFallback(); return; }
    fetch(ep, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); done(false); })
      .catch(mailFallback);
  });

  /* ---------- Footer year ---------- */
  document.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
