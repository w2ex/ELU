"""Génère web/data.js à partir de data/dossiers.json et data/impacts_mesures.csv.

Chaque feuille reçoit son effet : la moyenne des notes de ses mesures, en unités (1 unité = 1 à 4 points selon la difficulté).
Les informations sur chaque mesure (candidat, source, chiffrage) sont exportées à part : le jeu ne les
affiche qu'après la décision du joueur, pour que le choix reste fait à l'aveugle.

Usage : python3 outils/build_data.py
"""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IND = ["budget", "popularite", "economie", "cohesion_sociale", "securite_defense", "environnement"]

impacts = {r["id"]: r for r in csv.DictReader((ROOT / "data/impacts_mesures.csv").open(encoding="utf-8"))}
corpus = {r["id"]: r for r in csv.DictReader((ROOT / "data/mesures_candidats.csv").open(encoding="utf-8"))}
mesures = {
    i: {
        "candidat": r["candidat"],
        "parti": r["parti"],
        "theme": r["theme"],
        "intitule": r["mesure"],
        "detail": r["detail"],
        "source": r["source_url"],
        "date": r["date_source"],
        "statut": r["statut"],
        "justification": impacts[i]["justification"],
    }
    for i, r in corpus.items()
}
dossiers = json.loads((ROOT / "data/dossiers.json").read_text(encoding="utf-8"))


def convert(node):
    if "feuille" in node:
        f = node["feuille"]
        notes = [[int(impacts[m][k]) for k in IND] for m in f["mesures"]]
        effet = [round(sum(n[i] for n in notes) / len(notes), 3) for i in range(len(IND))]
        return {"feuille": {"libelle": f["libelle"], "mesures": f["mesures"], "effet": effet}}
    if node["type"] == "oui_non":
        return {"type": "oui_non", "question": node["question"], "oui": convert(node["oui"])}
    return {"type": "choix", "question": node["question"],
            "options": [{"libelle": o["libelle"], "suite": convert(o["suite"])} for o in node["options"]]}


out = [{"id": d["id"], "titre": d["titre"], "theme": d["theme"], "racine": convert(d["racine"])} for d in dossiers]
dest = ROOT / "web/data.js"
dest.parent.mkdir(exist_ok=True)
dest.write_text("// Fichier généré par outils/build_data.py — ne pas modifier à la main.\n"
                f"window.GAME_DATA = {json.dumps({'indicateurs': IND, 'dossiers': out, 'mesures': mesures}, ensure_ascii=False)};\n",
                encoding="utf-8")
print(f"{len(out)} dossiers -> {dest}")
