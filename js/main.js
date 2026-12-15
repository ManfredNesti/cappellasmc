/* Mobile menu toggle + footer year (progressive enhancement).
   The site works without JavaScript. */
(function () {
  "use strict";

  // Mobile menu
  var nav = document.querySelector("[data-nav]");
  var toggle = document.querySelector("[data-nav-toggle]");
  if (nav && toggle) {
    toggle.addEventListener("click", function () {
      var open = nav.getAttribute("data-open") === "true";
      nav.setAttribute("data-open", String(!open));
      toggle.setAttribute("aria-expanded", String(!open));
    });
    nav.querySelectorAll(".nav__links a").forEach(function (a) {
      a.addEventListener("click", function () {
        nav.setAttribute("data-open", "false");
        toggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  // --- Anno corrente nel footer ---
  var y = document.getElementById("year");
  if (y) y.textContent = String(new Date().getFullYear());
})();

// Newsletter (home): sends to Mailchimp only on submit, via JSONP so the reply shows
// inline in Italian. Without JS the form still posts to Mailchimp in a new tab.
(function () {
  var form = document.getElementById("newsletter");
  if (!form) return;
  var msg = form.querySelector(".nl__msg");
  function show(text, ok) { msg.textContent = text; msg.className = "nl__msg " + (ok ? "is-ok" : "is-err"); }
  form.addEventListener("submit", function (ev) {
    var email = form.EMAIL.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { ev.preventDefault(); show("Inserisci un indirizzo email valido.", false); return; }
    ev.preventDefault();
    var cb = "mcCb" + Date.now();
    var url = form.action.replace("/subscribe/post?", "/subscribe/post-json?") + "&c=" + cb;
    Array.prototype.forEach.call(form.elements, function (el) { if (el.name) url += "&" + encodeURIComponent(el.name) + "=" + encodeURIComponent(el.value); });
    var script = document.createElement("script");
    var done = function () { delete window[cb]; script.remove(); form.querySelector("button").disabled = false; };
    window[cb] = function (r) {
      done();
      if (r && r.result === "success") { show("Quasi fatto! Ti abbiamo mandato una mail: apri il link per confermare l'iscrizione.", true); form.reset(); }
      else if (r && /already subscribed|già iscritt/i.test(r.msg || "")) show("Questo indirizzo è già iscritto alla newsletter.", true);
      else if (r && /too many/i.test(r.msg || "")) show("Troppi tentativi con questo indirizzo: riprova tra qualche minuto.", false);
      else show("Non è stato possibile completare l'iscrizione. Controlla l'indirizzo o scrivici a info@cappellasmc.it.", false);
    };
    script.onerror = function () { done(); form.submit(); };   // fallback: normal post in a new tab
    script.src = url;
    form.querySelector("button").disabled = true;
    show("Invio in corso…", true);
    document.body.appendChild(script);
  });
})();
