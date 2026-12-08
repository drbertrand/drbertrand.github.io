#!/usr/bin/env python3
"""Collecte hebdomadaire des métadonnées Crossref pour la veille bibliographique.

Lancé chaque lundi par .github/workflows/veille-crossref.yml (ou à la main).
Écrit veille/brut/AAAA-MM-JJ.json (date du lundi de publication) avec, pour
chaque revue de veille/CONSIGNES.md, tous les éléments créés dans Crossref
du lundi précédent au dimanche inclus.

Usage : python3 veille/collecte/crossref.py [AAAA-MM-JJ]   (lundi de publication ; défaut : aujourd'hui)
"""
import datetime as dt
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

MAILTO = "drbertrand.github.io-veille@users.noreply.github.com"
UA = f"veille-bibliographique/1.0 (https://drbertrand.github.io/veille/; mailto:{MAILTO})"

# (thème, revue, [ISSN par ordre de préférence], flux RSS Wiley ou None)
REVUES = [
    ("Pharmacie clinique", "Pharmacotherapy", ["1875-9114", "0277-0008"], "18759114"),
    ("Pharmacie clinique", "International Journal of Clinical Pharmacy", ["2210-7711", "2210-7703"], None),
    ("Pharmacie clinique", "British Journal of Clinical Pharmacology", ["1365-2125", "0306-5251"], "13652125"),
    ("Pharmacie clinique", "Journal of Clinical Pharmacy and Therapeutics", ["1365-2710", "0269-4727"], "13652710"),
    ("Pharmacie clinique", "Journal of the American Pharmacists Association", ["1544-3450", "1544-3191"], None),
    ("Pharmacie clinique", "European Journal of Hospital Pharmacy", ["2047-9964", "2047-9956"], None),
    ("Pharmacie clinique", "Annales Pharmaceutiques Françaises", ["0003-4509"], None),
    ("Pharmacie clinique", "Le Pharmacien Clinicien", ["2772-9532"], None),
    ("Pharmacie clinique", "Journal de Pharmacie Clinique", "prefix:10.1684:jpc", None),
    ("Oncologie", "Cancer Chemotherapy and Pharmacology", ["1432-0843", "0344-5704"], None),
    ("Oncologie", "Journal of Oncology Pharmacy Practice", ["1477-092X", "1078-1552"], None),
    ("Oncologie", "Nature Reviews Cancer", ["1474-1768", "1474-175X"], None),
    ("Oncologie", "Lancet Oncology", ["1474-5488", "1470-2045"], None),
    ("Oncologie", "Journal of Clinical Oncology", ["1527-7755", "0732-183X"], None),
    ("Oncologie", "JAMA Oncology", ["2374-2445", "2374-2437"], None),
    ("Oncologie", "Annals of Oncology", ["0923-7534", "1569-8041"], None),
    ("Infectiologie", "Lancet Infectious Diseases", ["1473-3099", "1474-4457"], None),
    ("Infectiologie", "Clinical Infectious Diseases", ["1537-6591", "1058-4838"], None),
    ("Infectiologie", "Clinical Microbiology and Infection", ["1198-743X", "1469-0691"], None),
    ("Infectiologie", "Journal of Antimicrobial Chemotherapy", ["1460-2091", "0305-7453"], None),
    ("Infectiologie", "International Journal of Antimicrobial Agents", ["0924-8579", "1872-7913"], None),
    ("Infectiologie", "Antimicrobial Agents and Chemotherapy", ["1098-6596", "0066-4804"], None),
    ("Infectiologie", "Infectious Diseases Now", ["2666-9919"], None),
    ("Réanimation", "AJRCCM", ["1535-4970", "1073-449X"], None),
    ("Réanimation", "Intensive Care Medicine", ["1432-1238", "0342-4642"], None),
    ("Réanimation", "Critical Care Medicine", ["1530-0293", "0090-3493"], None),
    ("Réanimation", "Chest", ["0012-3692", "1931-3543"], None),
    ("Réanimation", "Resuscitation", ["0300-9572", "1873-1570"], None),
    ("Réanimation", "Annals of Intensive Care", ["2110-5820"], None),
    ("Réanimation", "Critical Care", ["1466-609X", "1364-8535"], None),
    ("Réanimation", "Médecine Intensive Réanimation", "prefix:10.37051:", None),
    ("Revues générales", "NEJM", ["1533-4406", "0028-4793"], None),
    ("Revues générales", "Lancet", ["0140-6736", "1474-547X"], None),
    ("Revues générales", "JAMA", ["1538-3598", "0098-7484"], None),
]

SELECT = "title,DOI,created,published-online,published-print,type,abstract,container-title,ISSN"


def get(url, tries=4):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=90) as r:
                return r.read()
        except (urllib.error.URLError, TimeoutError) as e:  # HTTPError incluse
            last = e
            time.sleep(5 * (i + 1))
    raise RuntimeError(f"{url} : {last}")


def date_parts(obj):
    if not obj:
        return None
    p = (obj.get("date-parts") or [[None]])[0]
    if not p or p[0] is None:
        return None
    return "-".join(f"{x:02d}" if i else str(x) for i, x in enumerate(p))


def clean(text):
    if not text:
        return ""
    text = re.sub(r"<[^>]+>", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def item(w):
    created = (w.get("created") or {}).get("date-time", "")[:10]
    return {
        "doi": w.get("DOI", ""),
        "titre": clean((w.get("title") or [""])[0]),
        "type": w.get("type", ""),
        "date": date_parts(w.get("published-online")) or created,
        "created": created,
        "revue_crossref": clean((w.get("container-title") or [""])[0]),
        "resume": clean(w.get("abstract", ""))[:1500],
    }


def crossref(path, du, au, rows=200):
    items, offset, total = [], 0, None
    while True:
        q = urllib.parse.urlencode({
            "filter": f"from-created-date:{du},until-created-date:{au}",
            "rows": rows, "offset": offset, "select": SELECT,
            "sort": "created", "order": "desc", "mailto": MAILTO,
        })
        msg = json.loads(get(f"https://api.crossref.org/{path}/works?{q}"))["message"]
        total = msg.get("total-results", 0)
        items += [item(w) for w in msg.get("items", [])]
        offset += rows
        if offset >= total or offset >= 2000:
            return total, items
        time.sleep(1)


def wiley_rss(code, du, au):
    xml = get(f"https://onlinelibrary.wiley.com/feed/{code}/most-recent")
    root = ET.fromstring(xml)
    ns = {"dc": "http://purl.org/dc/elements/1.1/", "prism": "http://prismstandard.org/namespaces/basic/2.0/"}
    out = []
    for it in root.iter():
        if not it.tag.endswith("item"):
            continue
        get_t = lambda tag: (it.findtext(tag, namespaces=ns) or "").strip()
        d = get_t("dc:date")[:10] or get_t("prism:coverDate")[:10]
        if d and du <= d <= au:
            out.append({"doi": get_t("prism:doi") or get_t("dc:identifier").replace("doi:", ""),
                        "titre": clean(get_t("{http://purl.org/rss/1.0/}title") or get_t("title")),
                        "type": "", "date": d, "created": "", "revue_crossref": "", "resume": ""})
    return out


def main():
    pub = dt.date.fromisoformat(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1] else dt.date.today()
    lundi = pub - dt.timedelta(days=pub.weekday())  # lundi de la semaine de publication
    du = (lundi - dt.timedelta(days=7)).isoformat()
    au = (lundi - dt.timedelta(days=1)).isoformat()
    res = {"semaine": lundi.isoformat(), "periode": {"du": du, "au": au},
           "collecte_le": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
           "source": "api.crossref.org (filtre from-created-date / until-created-date)", "revues": []}
    for theme, revue, src, rss in REVUES:
        entry = {"theme": theme, "revue": revue, "source": None, "total": 0, "items": [], "erreur": None}
        try:
            if isinstance(src, str):  # préfixe DOI
                _, prefix, motif = src.split(":")
                total, items = crossref(f"prefixes/{prefix}", du, au, rows=500)
                items = [i for i in items if motif.lower() in i["doi"].lower()]
                entry.update(source=f"préfixe {prefix}" + (f" (DOI contenant « {motif} »)" if motif else ""),
                             total=len(items), items=items)
            else:
                errs = []
                for issn in src:
                    try:
                        total, items = crossref(f"journals/{issn}", du, au)
                    except Exception as e:  # noqa: BLE001 — on essaie l'ISSN suivant
                        errs.append(f"ISSN {issn} : {str(e)[-120:]}")
                        continue
                    entry.update(source=f"ISSN {issn}", total=total, items=items)
                    if total:
                        break
                    time.sleep(1)
                if entry["source"] is None and errs:
                    entry["erreur"] = " | ".join(errs)
                if not entry["total"] and rss:
                    items = wiley_rss(rss, du, au)
                    entry.update(source=f"RSS Wiley {rss}", total=len(items), items=items)
        except Exception as e:  # noqa: BLE001
            entry["erreur"] = str(e)[:300]
        print(f"{revue}: {entry['total']} ({entry['source']}){' ERREUR ' + entry['erreur'] if entry['erreur'] else ''}")
        res["revues"].append(entry)
        time.sleep(1)
    out = Path(__file__).resolve().parents[1] / "brut" / f"{lundi.isoformat()}.json"
    out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps(res, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"→ {out}")


if __name__ == "__main__":
    main()
