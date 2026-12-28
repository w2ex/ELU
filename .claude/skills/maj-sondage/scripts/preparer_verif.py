"""Étape 2 de /maj-sondage : contrôle les résultats des chercheurs et prépare la vérification à l'aveugle.

Usage : python3 -I preparer_verif.py T

Lit T/recherche/resultat_NN.csv (un par lot). En cas d'erreur, rien n'est écrit.
Sinon, écrit :
- T/sondages_proposes.csv : data/sondages_mesures.csv où les lignes des mesures recherchées sont remplacées ;
- T/verif/entree.csv : paires mesure-sondage à vérifier, sans identifiant ni résultats par électorat (code, mesure, question, résultat, pourcentage) ;
- T/verif/consignes.md : copie des consignes de vérification ;
- T/verif/cle.csv : correspondance code -> ligne (NE PAS la donner au vérificateur).
"""
import random
import re
import shutil
import sys
from pathlib import Path


sys.path.insert(0, str(Path(__file__).resolve().parent))
from commun import (COLS_RECHERCHE, COLS_SONDAGES, COLS_VERIF_ENTREE, CONSIGNES_VERIF, CORPUS,  # noqa: E402
                    CORRESPONDANCES, SONDAGES, anonymiser, conv, ecrire_csv, empreinte, lire_csv, lire_etat)

DATE = re.compile(r"^\d{4}(-\d{2}(-\d{2})?)?$")


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    T = Path(sys.argv[1])
    etat = lire_etat(T)
    if empreinte() != etat["empreinte"]:
        sys.exit("Les données ont changé depuis la préparation : relance preparer.py dans un nouveau dossier.")
    _, corpus = lire_csv(CORPUS)
    par_id = {r["id"]: r for r in corpus}
    erreurs, avertissements, nouvelles = [], [], []

    for n in range(1, etat["lots"] + 1):
        f = T / f"recherche/resultat_{n:02d}.csv"
        attendus = {r["id"] for r in lire_csv(T / f"recherche/lot_{n:02d}.csv")[1]}
        if not f.exists():
            erreurs.append(f"{f.name} manquant")
            continue
        entete, lignes = lire_csv(f)
        if entete != COLS_RECHERCHE:
            erreurs.append(f"{f.name} : en-tête attendu {','.join(COLS_RECHERCHE)}")
            continue
        vus = set()
        for k, r in enumerate(lignes, 2):
            ou = f"{f.name} ligne {k} ({r['id']})"
            if r["id"] not in attendus:
                erreurs.append(f"{ou} : identifiant hors du lot")
                continue
            vus.add(r["id"])
            if r["correspondance"] not in CORRESPONDANCES:
                erreurs.append(f"{ou} : correspondance « {r['correspondance']} »")
            if r["correspondance"] == "aucun":
                continue
            if not r["url"].startswith("http"):
                erreurs.append(f"{ou} : URL manquante")
            if r["pct_favorable"]:
                try:
                    if not 0 <= float(r["pct_favorable"].replace(",", ".")) <= 100:
                        raise ValueError
                except ValueError:
                    erreurs.append(f"{ou} : pct_favorable « {r['pct_favorable']} »")
            if r["date_terrain"] and not DATE.match(r["date_terrain"]):
                erreurs.append(f"{ou} : date_terrain « {r['date_terrain']} » (AAAA-MM-JJ ou AAAA-MM)")
            elif r["date_terrain"] and r["date_terrain"][:4] < conv.ANNEE_MIN:
                avertissements.append(f"{ou} : sondage de {r['date_terrain'][:4]}, ignoré par la conversion")
            if not r["date_terrain"] and r["pct_favorable"]:
                avertissements.append(f"{ou} : date de terrain inconnue (acceptée par la conversion)")
            nouvelles.append(r)
        for i in sorted(attendus - vus):
            erreurs.append(f"{f.name} : {i} absent")
        nouvelles += [r for r in lignes if r["correspondance"] == "aucun" and r["id"] in attendus]

    if erreurs:
        print("ERREURS (rien n'est écrit) :")
        print("\n".join("  - " + e for e in erreurs))
        sys.exit(1)

    recherches = set(etat["ids"])
    _, anciennes = lire_csv(SONDAGES) if SONDAGES.exists() else ([], [])
    for r in nouvelles:
        r["candidat"] = par_id[r["id"]]["candidat"]
        r["theme"] = par_id[r["id"]]["theme"]
        r["mesure"] = par_id[r["id"]]["mesure"]
    proposees = sorted([r for r in anciennes if r["id"] not in recherches] + nouvelles, key=lambda r: r["id"])
    ecrire_csv(T / "sondages_proposes.csv", COLS_SONDAGES, proposees)

    # Paires à vérifier : nouvelles lignes chiffrées, exactes ou proches, assez récentes
    a_verifier = [(k, r) for k, r in enumerate(proposees)
                  if r["id"] in recherches and r["correspondance"] in ("exacte", "proche") and r["pct_favorable"]
                  and (not r["date_terrain"] or r["date_terrain"][:4] >= conv.ANNEE_MIN)]
    random.Random(len(a_verifier)).shuffle(a_verifier)
    entree, cle = [], []
    for n, (k, r) in enumerate(a_verifier, 1):
        code = f"P{n:03d}"
        cle.append({"code": code, "ligne": k, "id": r["id"]})
        entree.append({"code": code, "mesure": r["mesure"], "question_sondage": r["question_sondage"],
                       "resultat": anonymiser(r["resultat"]), "pct_favorable": r["pct_favorable"]})
    ecrire_csv(T / "verif/entree.csv", COLS_VERIF_ENTREE, entree, tout_entre_guillemets=True)
    ecrire_csv(T / "verif/cle.csv", ["code", "ligne", "id"], cle)
    shutil.copy(CONSIGNES_VERIF, T / "verif/consignes.md")

    meilleure = {}
    rang = {c: k for k, c in enumerate(CORRESPONDANCES)}
    for r in nouvelles:
        meilleure[r["id"]] = min(meilleure.get(r["id"], 9), rang[r["correspondance"]])
    print(f"{len(nouvelles)} lignes pour {len(recherches)} mesures : "
          + ", ".join(f"{c} {sum(v == k for v in meilleure.values())}" for c, k in rang.items()))
    print(f"{len(entree)} paires à vérifier à l'aveugle -> {T / 'verif/entree.csv'}")
    vides = [e["code"] for e in entree if not e["resultat"]]
    if vides:
        print("Résultat vide après anonymisation : " + ", ".join(vides) + " (remets le chiffre global à la main)")
    for a in avertissements:
        print("  avertissement : " + a)


if __name__ == "__main__":
    main()
