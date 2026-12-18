#!/usr/bin/env python3
"""Write one .ics file per public event in content/events.json into ics/.

iPhone Safari ignores a data: link; a real https .ics file opens the
"Add to Calendar" sheet. Run after every change to events.json.
File names must match icsName() in js/events-render.js.
"""
import datetime as dt, html, json, pathlib, re
from zoneinfo import ZoneInfo

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "ics"
FORMATIONS = {"corale": "Corale di Calice", "schola": "Schola Gregoriana del Sacro Monte Calvario",
              "convivio": "Il Convivio Rinascimentale", "camerata": "Camerata Strumentale di S. Quirico"}
UTC, ROME = dt.timezone.utc, ZoneInfo("Europe/Rome")


def name(e):
    slug = re.sub(r"[^a-z0-9]+", "-", e["title"].lower()).strip("-")[:40].strip("-")
    return f'{e["date"]}-{(e.get("time") or "").replace(":", "")}-{slug}.ics'


def plain(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()


def esc(s):
    return str(s).replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")


def stamp(t):
    return t.astimezone(UTC).strftime("%Y%m%dT%H%M%SZ")


def ics(e):
    y, m, d = map(int, e["date"].split("-"))
    names = [FORMATIONS.get(k, k) for k in e.get("formations", [])] + e.get("guests", [])
    details = "\n".join(x for x in [plain(e.get("desc")), ", ".join(names),
                                     "Cappella Musicale del Sacro Monte Calvario — https://cappellasmc.it"] if x)
    t = e.get("time") or ""
    if re.fullmatch(r"\d{1,2}:\d{2}", t):
        hh, mm = map(int, t.split(":"))
        local = dt.datetime(y, m, d) + dt.timedelta(hours=hh, minutes=mm)  # 24:00 rolls over
        start = local.replace(tzinfo=ROME)
        when = [f"DTSTART:{stamp(start)}", f"DTEND:{stamp(start + dt.timedelta(minutes=90))}"]
    else:
        day = dt.date(y, m, d)
        when = [f"DTSTART;VALUE=DATE:{day:%Y%m%d}", f"DTEND;VALUE=DATE:{day + dt.timedelta(days=1):%Y%m%d}"]
    uid = e["date"] + "-" + t.replace(":", "") + "-" + re.sub(r"[^A-Za-z0-9]+", "", e["title"])[:24]
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//cappellasmc.it//Eventi//IT", "CALSCALE:GREGORIAN",
             "METHOD:PUBLISH", "BEGIN:VEVENT", f"UID:{uid}@cappellasmc.it",
             f"DTSTAMP:{stamp(dt.datetime(y, m, d, tzinfo=UTC))}", *when,
             "SUMMARY:" + esc(e["title"]), "LOCATION:" + esc(plain(e.get("place"))),
             "DESCRIPTION:" + esc(details),
             "URL:https://cappellasmc.it/" + ("liturgia" if e.get("type") == "liturgy" else "concerti"),
             "END:VEVENT", "END:VCALENDAR"]
    return "\r\n".join(lines) + "\r\n"


def main():
    events = json.loads((ROOT / "content" / "events.json").read_text())
    public = [e for e in events if not e.get("private") and e.get("type") != "rehearsal"]
    OUT.mkdir(exist_ok=True)
    want = {name(e): ics(e) for e in public}
    for f in OUT.glob("*.ics"):
        if f.name not in want:
            f.unlink()
    for n, body in want.items():
        f = OUT / n
        if not f.exists() or f.read_bytes() != body.encode():
            f.write_bytes(body.encode())
    print(f"{len(want)} .ics files in ics/")


if __name__ == "__main__":
    main()
