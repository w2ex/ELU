"""Crée le dossier de travail et extrait les mesures connues de chaque candidat pour l'agent chercheur.

Usage : python3 -I extraire.py <dossier_de_travail> [candidat ...]

Sans candidat, traite tous ceux du corpus. Un nom qui n'est pas dans le corpus crée un fichier vide (nouveau candidat).
Écrit <travail>/connues/<slug>.csv et affiche, pour chaque candidat : slug, parti, mesures actives et retirées.
"""
import re
import sys
import unicodedata
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from commun import COLS_CORPUS, DATA, STATUT_RETIRE, ecrire_csv, lire_csv  # noqa: E402


def slug(nom):
    s = unicodedata.normalize("NFKD", nom).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "_", s).strip("_")


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    travail = Path(sys.argv[1]).resolve()
    _, corpus = lire_csv(DATA / "mesures_candidats.csv")
    tous = list(dict.fromkeys(r["candidat"] for r in corpus))
    demandes = sys.argv[2:] or tous
    (travail / "recherche").mkdir(parents=True, exist_ok=True)
    cols = [c for c in COLS_CORPUS if c not in ("candidat", "parti")]
    for nom in demandes:
        lignes = [r for r in corpus if r["candidat"] == nom]
        ecrire_csv(travail / "connues" / f"{slug(nom)}.csv", cols, lignes, tout_entre_guillemets=True)
        n = Counter(r["statut"] == STATUT_RETIRE for r in lignes)
        parti = lignes[0]["parti"] if lignes else "?"
        print(f"{slug(nom)}\t{nom}\t{parti}\t{n[False]} active(s)\t{n[True]} retirée(s)"
              + ("" if lignes else "\t(absent du corpus)"))


main()
