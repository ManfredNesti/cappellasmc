(function () {
  "use strict";
  var MESI = ["Gen", "Feb", "Mar", "Apr", "Mag", "Giu", "Lug", "Ago", "Set", "Ott", "Nov", "Dic"];

  // Fixed set of the four ensembles (enum). Key → { tag: short chip, full: descriptive name }.
  var FORMATIONS = {
    corale: { full: "Corale di Calice" },
    schola: { full: "Schola Gregoriana del Sacro Monte Calvario" },
    convivio: { full: "Il Convivio Rinascimentale" },
    camerata: { full: "Camerata Strumentale di S. Quirico" }
  };

  function pad2(n) { n = String(n); return n.length < 2 ? "0" + n : n; }
  function esc(s) { return s; }

  // ---- "Aggiungi al calendario": Google Calendar link + .ics file (Apple, Outlook) ----
  // Event times are Italian local time; convert to UTC with the EU DST rule
  // (summer time from the last Sunday of March to the last Sunday of October, 01:00 UTC).
  function lastSunday(y, m) { var d = new Date(Date.UTC(y, m + 1, 0)); d.setUTCDate(d.getUTCDate() - d.getUTCDay()); return d; }
  function romeToUtc(y, m, d, hh, mm) {
    var t = Date.UTC(y, m, d, hh - 1, mm);              // assume CET (UTC+1)
    var dstStart = lastSunday(y, 2).getTime() + 3600e3, dstEnd = lastSunday(y, 9).getTime() + 3600e3;
    if (t >= dstStart && t < dstEnd) t -= 3600e3;       // CEST (UTC+2)
    return new Date(t);
  }
  function stamp(dt) { return dt.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); }
  function ymd(dt) { return dt.getUTCFullYear() + pad2(dt.getUTCMonth() + 1) + pad2(dt.getUTCDate()); }
  function plain(s) { var el = document.createElement("div"); el.innerHTML = s || ""; return (el.textContent || "").trim(); }
  function icsEsc(s) { return String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"); }

  function calendarLinks(e) {
    var p = e.date.split("-"), y = +p[0], m = +p[1] - 1, d = +p[2];
    var title = e.title, place = plain(e.place);
    var names = (e.formations || []).map(function (k) { return FORMATIONS[k] ? FORMATIONS[k].full : k; }).concat(e.guests || []);
    var details = [plain(e.desc), names.join(", "), "Cappella Musicale del Sacro Monte Calvario — https://cappellasmc.it"].filter(Boolean).join("\n");
    var start, end, allDay = !/^\d{1,2}:\d{2}$/.test(e.time || "");
    if (!allDay) {
      var hm = e.time.split(":"), hh = +hm[0], mm = +hm[1];
      start = romeToUtc(y, m, d, hh, mm);                // 24:00 rolls over to the next day
      end = new Date(start.getTime() + 90 * 60e3);       // assume 1h30
    } else {
      start = new Date(Date.UTC(y, m, d)); end = new Date(Date.UTC(y, m, d + 1));
    }
    var gDates = allDay ? ymd(start) + "/" + ymd(end) : stamp(start) + "/" + stamp(end);
    var google = "https://calendar.google.com/calendar/render?action=TEMPLATE" +
      "&text=" + encodeURIComponent(title) + "&dates=" + gDates +
      "&details=" + encodeURIComponent(details) + "&location=" + encodeURIComponent(place) + "&ctz=Europe/Rome";
    var ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//cappellasmc.it//Eventi//IT", "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
      "UID:" + e.date + "-" + (e.time || "").replace(":", "") + "-" + title.replace(/[^A-Za-z0-9]+/g, "").slice(0, 24) + "@cappellasmc.it",
      "DTSTAMP:" + stamp(new Date()),
      allDay ? "DTSTART;VALUE=DATE:" + ymd(start) : "DTSTART:" + stamp(start),
      allDay ? "DTEND;VALUE=DATE:" + ymd(end) : "DTEND:" + stamp(end),
      "SUMMARY:" + icsEsc(title), "LOCATION:" + icsEsc(place), "DESCRIPTION:" + icsEsc(details),
      "URL:https://cappellasmc.it/" + (e.type === "liturgy" ? "liturgia" : "concerti"),
      "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    var file = "data:text/calendar;charset=utf-8," + encodeURIComponent(ics);
    var fname = e.date + "-" + title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) + ".ics";
    var icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4M12 12.5v5M9.5 15h5"/></svg>';
    return '<details class="event__cal"><summary class="event__doc">' + icon + '<span>Aggiungi al calendario</span></summary>' +
      '<div class="event__cal-menu">' +
      '<a class="js-cal-ics" href="' + file + '" download="' + fname + '">iPhone / Apple · Outlook</a>' +
      '<a class="js-cal-google" href="' + google + '" target="_blank" rel="noopener">Google Calendar</a>' +
      '</div></details>';
  }

  function card(e) {
    var d = e._d;
    var isLit = e.type === "liturgy";

    // --- Groups section: full names (formations + guests) — no chips, for consistency ---
    var groupsLine = "";
    var fullNames = [];
    if (e.formations) e.formations.forEach(function (k) { fullNames.push(FORMATIONS[k] ? FORMATIONS[k].full : k); });
    if (e.guests) e.guests.forEach(function (g) { fullNames.push(g); });
    if (fullNames.length) {
      groupsLine = '<p class="event__groups">' + fullNames.join(' <span class="event__sep">·</span> ') + '</p>';
    }

    // --- People: inline flow, wrapping, separated by " | " ---
    var people = "";
    if (e.people && e.people.length) {
      people = '<p class="event__people">' + e.people.map(function (p) {
        var i = p.indexOf(':');
        return i > 0 ? '<b>' + p.slice(0, i).trim() + '</b> ' + p.slice(i + 1).trim() : p;
      }).join(' <span class="event__sep">·</span> ') + '</p>';
    }

    // --- Repertoire / notes ---
    var desc = e.desc ? '<p class="event__perf">' + e.desc + '</p>' : '';

    // --- Place (under the title); time goes in the date column ---
    var placeLine = e.place ? '<p class="event__place">' + e.place + '</p>' : '';

    // --- Right column: poster (image → lightbox) + program (PDF icon link) ---
    var media = "";
    if (e.poster) {
      media += '<button type="button" class="event__poster" data-full="assets/img/posters/' + e.poster + '" aria-label="Ingrandisci la locandina">' +
        '<img src="assets/img/posters/' + e.poster + '" alt="Locandina" loading="lazy" onerror="this.closest(\'.event__poster\').remove()"></button>';
    }
    if (/\.pdf$/i.test(e.program || "")) {   // ids without .pdf link a choir-area programme card, not a file
      media += '<a class="event__doc" href="assets/programs/' + e.program + '" target="_blank" rel="noopener">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 6.5C10.3 5.4 7.6 4.9 5 5v12.5c2.6-.1 5.3.4 7 1.5 1.7-1.1 4.4-1.6 7-1.5V5c-2.6-.1-5.3.4-7 1.5z"/><path d="M12 6.5v12"/></svg>' +
        '<span>Programma</span></a>';
    }
    var today0 = new Date(); today0.setHours(0, 0, 0, 0);
    if (e._d >= today0) media += calendarLinks(e);
    if (e.youtube) {
      media += '<a class="event__doc" href="' + e.youtube + '" target="_blank" rel="noopener">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l6-3.5z" fill="currentColor" stroke="none"/></svg>' +
        '<span>Ascolta</span></a>';
    }
    if (media) media = '<div class="event__media">' + media + '</div>';

    // --- Photos: thumbnail row below the text ---
    var photosBlock = "";
    if (e.photos && e.photos.length) {
      photosBlock = '<div class="event__photos">' + e.photos.map(function (ph) {
        return '<button type="button" class="event__poster event__poster--photo" data-full="assets/img/gallery/' + ph + '" aria-label="Ingrandisci la foto">' +
          '<img src="assets/img/gallery/' + ph + '" alt="Foto del concerto" loading="lazy" onerror="this.closest(\'.event__poster\').remove()"></button>';
      }).join('') + '</div>';
    }

    return '<article class="event">' +
      '<div class="event__date">' +
      '<div class="event__day">' + pad2(d.getDate()) + '</div>' +
      '<div class="event__mon">' + MESI[d.getMonth()] + '</div>' +
      '<div class="event__yr">' + d.getFullYear() + '</div>' +
      (e.time ? '<div class="event__time">ore ' + e.time + '</div>' : '') +
      '</div>' +
      '<div class="event__body">' +
      '<div class="event__text"><h3>' + e.title + '</h3>' + placeLine + groupsLine + people + desc + photosBlock + '</div>' +
      media +
      '</div>' +
      '</article>';
  }

  function agenda(list) { return '<div class="agenda">' + list.map(card).join('') + '</div>'; }
  function fill(id, html) { var el = document.getElementById(id); if (el) el.innerHTML = html; return el; }

  // Archive: show the first ARCHIVE_INITIAL events; the rest are rendered but hidden
  // (display:none → their lazy images don't load) and revealed ARCHIVE_STEP at a time
  // by the "Mostra di più" button, which disappears once nothing is left to show.
  function archiveHtml(list, title, hasUpcoming) {
    // Extra top gap only when the archive follows an "upcoming" list; otherwise it sits
    // right under the page header (avoids a big empty band when there are no future events).
    var head = '<h2 class="title" style="margin-top:' + (hasUpcoming ? 'var(--sp-6)' : '0') + ';margin-bottom:var(--sp-3);">' + title + '</h2>';
    var cards = list.map(function (e, i) {
      var html = card(e);
      return i < ARCHIVE_INITIAL ? html : html.replace('<article class="event">', '<article class="event" hidden>');
    }).join('');
    var grid = '<div class="agenda">' + cards + '</div>';
    if (list.length <= ARCHIVE_INITIAL) return head + grid;
    return head + grid +
      '<div class="more-row" style="text-align:center;margin-top:var(--sp-4);">' +
      '<button type="button" class="btn btn--ghost js-more">Mostra di più</button></div>';
  }

  // Events older than this many years are hidden from the site (but kept in events.json).
  var ARCHIVE_YEARS = 2;
  // How many past events to show initially, and how many more each "Mostra di più" click reveals.
  var ARCHIVE_INITIAL = 5;
  var ARCHIVE_STEP = 5;

  function render(rawEvents) {
    // "private": true and rehearsals are for the choir area only (coristi.html), never on public pages.
    var evs = (rawEvents || []).filter(function (e) { return e && e.date && e.title && !e.private && e.type !== "rehearsal"; });
    evs.forEach(function (e) { e._d = new Date(e.date + "T00:00:00"); });

    var today = new Date(); today.setHours(0, 0, 0, 0);
    var cutoff = new Date(today); cutoff.setFullYear(cutoff.getFullYear() - ARCHIVE_YEARS);
    evs = evs.filter(function (e) { return e._d >= cutoff; }); // drop events older than ARCHIVE_YEARS
    var asc = function (a, b) { return a._d - b._d || (a.time || "").localeCompare(b.time || ""); };
    var desc = function (a, b) { return b._d - a._d || (b.time || "").localeCompare(a.time || ""); };
    var isLit = function (e) { return e.type === "liturgy"; };

    var concerti = evs.filter(function (e) { return !isLit(e); });
    var liturgie = evs.filter(isLit);

    function split(list) {
      return {
        up: list.filter(function (e) { return e._d >= today; }).sort(asc),
        past: list.filter(function (e) { return e._d < today; }).sort(desc)
      };
    }
    var c = split(concerti), l = split(liturgie);

    if (document.getElementById("ev-home")) {
      var hl = c.up.length ? c.up : concerti.slice().sort(desc);
      fill("ev-home", agenda(hl.slice(0, 3)));
    }
    fill("ev-upcoming", c.up.length ? '<h2 class="title" style="margin-bottom:var(--sp-3);">Prossimi appuntamenti</h2>' + agenda(c.up) : '');
    fill("ev-archive", c.past.length ? archiveHtml(c.past, "Concerti passati", c.up.length > 0) : '');
    fill("lit-upcoming", l.up.length ? '<h2 class="title" style="margin-bottom:var(--sp-3);">Prossime celebrazioni</h2>' + agenda(l.up) : '');
    fill("lit-archive", l.past.length ? archiveHtml(l.past, "Celebrazioni passate", l.up.length > 0) : '');

    // Poster/photo lightbox
    var box = document.createElement("div");
    box.className = "lightbox";
    box.innerHTML = '<button type="button" class="lightbox__close" aria-label="Chiudi">&times;</button><img alt="Immagine ingrandita">';
    document.body.appendChild(box);
    var boxImg = box.querySelector("img");
    // Size from the aspect ratio, not the intrinsic size: Safari shrinks JPEGs saved at 150/300 dpi.
    function fitBox() {
      if (!boxImg.naturalWidth) return;
      var r = boxImg.naturalWidth / boxImg.naturalHeight;
      boxImg.style.width = Math.round(Math.min(window.innerWidth * 0.92, window.innerHeight * 0.9 * r, 1100)) + "px";
    }
    boxImg.addEventListener("load", fitBox);
    window.addEventListener("resize", fitBox);
    function closeBox() { box.removeAttribute("data-open"); boxImg.removeAttribute("src"); }
    document.addEventListener("click", function (ev) {
      var btn = ev.target.closest ? ev.target.closest(".event__poster") : null;
      if (btn && btn.tagName === "BUTTON") { boxImg.src = btn.getAttribute("data-full"); box.setAttribute("data-open", "true"); return; }
      if (ev.target === box || (ev.target.closest && ev.target.closest(".lightbox__close"))) closeBox();
    });
    document.addEventListener("keydown", function (ev) { if (ev.key === "Escape") closeBox(); });

    // "Mostra di più": reveal the next ARCHIVE_STEP hidden cards; drop the button when none remain.
    document.addEventListener("click", function (ev) {
      var b = ev.target.closest ? ev.target.closest(".js-more") : null;
      if (!b) return;
      var row = b.closest(".more-row");
      var grid = row ? row.previousElementSibling : null;
      if (!grid) return;
      var hidden = grid.querySelectorAll(".event[hidden]");
      for (var i = 0; i < ARCHIVE_STEP && i < hidden.length; i++) hidden[i].removeAttribute("hidden");
      if (row && grid.querySelectorAll(".event[hidden]").length === 0) row.remove();
    });
  }

  // "Aggiungi al calendario": Apple devices get the .ics straight away, Android gets
  // Google Calendar; only other desktops (Windows/Linux) see the two-option menu.
  var UA = navigator.userAgent || "";
  var IS_APPLE = /iPhone|iPad|iPod|Macintosh/.test(UA);
  var IS_ANDROID = /Android/.test(UA);
  document.addEventListener("click", function (ev) {
    var sum = ev.target.closest ? ev.target.closest(".event__cal > summary") : null;
    if (!sum || (!IS_APPLE && !IS_ANDROID)) return;
    ev.preventDefault();
    var link = sum.parentNode.querySelector(IS_APPLE ? ".js-cal-ics" : ".js-cal-google");
    if (link) link.click();
  });

  fetch("content/events.json")
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(render)
    .catch(function () {});
})();
