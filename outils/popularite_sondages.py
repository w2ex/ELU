"""Convertit les sondages de data/sondages_mesures.csv en notes de popularité (échelle de -6 à +3).

Règle (décidée par l'utilisateur, option « D ») :
- on ne retient que les sondages classés `exacte` ou `proche` par la vérification à l'aveugle
  (colonne `verif_correspondance`), jugés `exploitable` (question à deux camps) et réalisés en 2022 ou après ;
- le pourcentage de soutien à la mesure vaut `pct_favorable`, ou 100 - `pct_favorable` si `sens` = inverse ;
- on garde le meilleur niveau de correspondance, les sondages de 2024 ou après s'il y en a,
  puis la médiane s'il en reste plusieurs ;
- 55 à 65 % donne 0 ; chaque tranche de 8 points au-dessus ajoute 1 (plafond +3),
  chaque tranche de 8 points en dessous retire 1 (plancher -6).

Les mesures sans sondage retenu gardent leur note à l'aveugle. Celle-ci est conservée dans
data/popularite_sondages.csv (colonne `popularite_aveugle`), ce qui rend le script rejouable :
si la note de impacts_mesures.csv diffère de la dernière note issue des sondages
(renotation par /maj-mesures), elle est prise comme nouvelle note à l'aveugle.

Usage : python3 -I outils/popularite_sondages.py [--simuler] [--sondages AUTRE_FICHIER.csv]

Le module expose aussi `calculer()`, utilisé par le skill /maj-sondage pour simuler une mise à jour.
"""
import csv
import statistics
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SONDAGES = ROOT / "data/sondages_mesures.csv"
IMPACTS = ROOT / "data/impacts_mesures.csv"
SORTIE = ROOT / "data/popularite_sondages.csv"
ANNEE_MIN = "2022"  # sondages plus anciens ignorés (une date vide, rare, est acceptée)
COLS_SORTIE = ["id", "pct_retenu", "correspondance", "nb_sondages", "note_sondage", "popularite_aveugle"]


def note(pct):
    """Pourcentage de soutien -> note de popularité de -6 à +3."""
    if 55 <= pct < 65:
        return 0
    if pct >= 65:
        return min(3, 1 + int((pct - 65) // 8))
    return max(-6, -1 - int((55 - pct) // 8))


def pct_mesure(r):
    p = float(r["pct_favorable"].replace(",", "."))
    return 100 - p if r["sens"] == "inverse" else p


def lire(chemin):
    with Path(chemin).open(encoding="utf-8") as fh:
        lecteur = csv.DictReader(fh)
        return lecteur.fieldnames, list(lecteur)


def retenu(r):
    """Un sondage compte s'il est vérifié à l'aveugle (exacte/proche), exploitable, chiffré et assez récent."""
    return (r.get("verif_correspondance") in ("exacte", "proche") and r.get("exploitable") == "oui"
            and r["pct_favorable"].strip() != "" and (not r["date_terrain"] or r["date_terrain"][:4] >= ANNEE_MIN))


def calculer(sondages, impacts, anciens):
    """
    Calcule les notes de popularité. `sondages`, `impacts` : listes de lignes (dict) ;
    `anciens` : {id: ligne} du précédent data/popularite_sondages.csv.
    Renvoie (lignes de popularite_sondages.csv, {id: nouvelle note}) sans rien écrire.
    """
    retenus = {}
    for r in sondages:
        if retenu(r):
            retenus.setdefault(r["id"], []).append(r)
    lignes, notes = [], {}
    for imp in impacts:
        i = imp["id"]
        actuel = int(imp["popularite"])
        a = anciens.get(i)
        # Note à l'aveugle : celle déjà sauvegardée, sauf si la mesure a été renotée entre-temps
        aveugle = int(a["popularite_aveugle"]) if a and a["note_sondage"] != "" and actuel == int(a["note_sondage"]) else actuel
        rs = retenus.get(i, [])
        if rs:
            niveau = "exacte" if any(r["verif_correspondance"] == "exacte" for r in rs) else "proche"
            rs = [r for r in rs if r["verif_correspondance"] == niveau]
            recents = [r for r in rs if r["date_terrain"][:4] >= "2024"] or rs
            pct = statistics.median(pct_mesure(r) for r in recents)
            notes[i] = note(pct)
            lignes.append({"id": i, "pct_retenu": f"{pct:g}", "correspondance": niveau, "nb_sondages": len(recents),
                           "note_sondage": notes[i], "popularite_aveugle": aveugle})
        else:
            notes[i] = aveugle
            lignes.append({"id": i, "pct_retenu": "", "correspondance": "", "nb_sondages": 0,
                           "note_sondage": "", "popularite_aveugle": aveugle})
    return lignes, notes


def main():
    simuler = "--simuler" in sys.argv
    source = Path(sys.argv[sys.argv.index("--sondages") + 1]) if "--sondages" in sys.argv else SONDAGES
    _, sondages = lire(source)
    cols_impacts, impacts = lire(IMPACTS)
    anciens = {r["id"]: r for r in lire(SORTIE)[1]} if SORTIE.exists() else {}
    lignes, notes = calculer(sondages, impacts, anciens)
    changements = sum(notes[r["id"]] != int(r["popularite"]) for r in impacts)
    avec = sum(l["note_sondage"] != "" for l in lignes)
    print(f"{avec} mesures notées d'après les sondages, {len(lignes) - avec} gardent la note à l'aveugle ; "
          f"{changements} notes modifiées.")
    if simuler:
        return
    for r in impacts:
        r["popularite"] = str(notes[r["id"]])
    with SORTIE.open("w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, COLS_SORTIE)
        w.writeheader()
        w.writerows(lignes)
    with IMPACTS.open("w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, cols_impacts)
        w.writeheader()
        w.writerows(impacts)


if __name__ == "__main__":
    main()
