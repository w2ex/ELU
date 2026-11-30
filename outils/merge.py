"""Fusionne les CSV par candidat en un seul fichier avec un id, et contrôle la qualité."""
import csv
import sys
from collections import Counter
from pathlib import Path

PARTS = Path(sys.argv[1])
OUT = Path(sys.argv[2])
ORDER = ["le_pen", "melenchon", "lisnard", "glucksmann", "philippe", "attal", "retailleau",
         "zemmour", "roussel", "tondelier", "villepin", "arthaud", "dupont_aignan"]
COLS = ["candidat", "parti", "theme", "mesure", "detail", "source_url", "date_source", "statut"]
THEMES = {"Économie", "Fiscalité", "Budget et dette", "Travail et emploi", "Retraites",
          "Pouvoir d'achat et social", "Santé", "Éducation", "Sécurité et justice", "Immigration",
          "Défense", "Europe et international", "Énergie et climat", "Agriculture", "Logement",
          "Institutions", "Numérique", "Culture et société"}
STATUTS = {"programme_officiel", "declaration"}

rows, problems, seen = [], [], set()
for slug in ORDER:
    f = PARTS / f"{slug}.csv"
    if not f.exists():
        problems.append(f"MANQUANT: {f.name}")
        continue
    with f.open(encoding="utf-8-sig", newline="") as fh:
        reader = csv.DictReader(fh)
        if reader.fieldnames != COLS:
            problems.append(f"{f.name}: en-tête {reader.fieldnames}")
        for i, r in enumerate(reader, 2):
            r = {c: (r.get(c) or "").strip() for c in COLS}
            key = (r["candidat"], r["mesure"].lower())
            if key in seen:
                problems.append(f"{f.name}:{i} doublon '{r['mesure']}'")
                continue
            seen.add(key)
            if r["theme"] not in THEMES:
                problems.append(f"{f.name}:{i} thème '{r['theme']}'")
            if r["statut"] not in STATUTS:
                problems.append(f"{f.name}:{i} statut '{r['statut']}'")
            if not r["source_url"].startswith("http"):
                problems.append(f"{f.name}:{i} source '{r['source_url']}'")
            if len(r["mesure"]) > 120:
                problems.append(f"{f.name}:{i} mesure trop longue ({len(r['mesure'])})")
            rows.append(r)

OUT.parent.mkdir(parents=True, exist_ok=True)
with OUT.open("w", encoding="utf-8", newline="") as fh:
    w = csv.DictWriter(fh, fieldnames=["id"] + COLS, quoting=csv.QUOTE_NONNUMERIC)
    w.writeheader()
    for n, r in enumerate(rows, 1):
        w.writerow({"id": f"M{n:03d}", **r})

print(f"{len(rows)} mesures -> {OUT}")
for c, n in Counter(r["candidat"] for r in rows).items():
    print(f"  {c}: {n}")
print("Thèmes:", dict(Counter(r["theme"] for r in rows).most_common()))
print("Statuts:", dict(Counter(r["statut"] for r in rows)))
print(f"{len(problems)} problème(s)")
for p in problems:
    print("  -", p)
