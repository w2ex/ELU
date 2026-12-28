"""Étape 1 de /maj-sondage : choisit les mesures à rechercher et prépare les lots des agents chercheur-sondages.

Usage :
  python3 -I preparer.py T [--tout | --themes "Thème A" "Thème B" | --ids M001 M002 ...] [--anciennete MOIS] [--taille N]

Sans option de sélection, retient les mesures « à revoir » : sans sondage retenu par la conversion,
ou dont le sondage retenu le plus récent a plus de MOIS mois (24 par défaut).
Chaque lot contient des mesures d'un seul thème (N au plus, 12 par défaut).
Le dossier T contiendra recherche/lot_NN.csv (entrée), recherche/connus_NN.csv (sondages déjà connus) et etat.json.
"""
import datetime
import sys
from pathlib import Path


sys.path.insert(0, str(Path(__file__).resolve().parent))
from commun import (COLS_RECHERCHE, CORPUS, SONDAGES, conv, ecrire_csv, ecrire_etat, empreinte,  # noqa: E402
                    lire_csv)


def options(argv):
    T = Path(argv[1])
    opts = {"mode": "a_revoir", "valeurs": [], "anciennete": 24, "taille": 12}
    i = 2
    while i < len(argv):
        a = argv[i]
        if a == "--tout":
            opts["mode"] = "tout"
        elif a in ("--themes", "--ids"):
            opts["mode"] = a[2:]
            while i + 1 < len(argv) and not argv[i + 1].startswith("--"):
                i += 1
                opts["valeurs"].append(argv[i])
        elif a in ("--anciennete", "--taille"):
            i += 1
            opts[a[2:]] = int(argv[i])
        else:
            sys.exit(f"Option inconnue : {a}")
        i += 1
    return T, opts


def mois_depuis(date, aujourd_hui):
    if not date:
        return None
    a, m = int(date[:4]), int(date[5:7]) if len(date) >= 7 else 6
    return (aujourd_hui.year - a) * 12 + aujourd_hui.month - m


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    T, o = options(sys.argv)
    if (T / "etat.json").exists():
        sys.exit(f"{T} existe déjà : choisis un autre dossier de travail.")
    _, corpus = lire_csv(CORPUS)
    _, sondages = lire_csv(SONDAGES) if SONDAGES.exists() else ([], [])
    aujourd_hui = datetime.date.today()

    if o["mode"] == "tout":
        ids = [r["id"] for r in corpus]
    elif o["mode"] == "themes":
        themes = set(o["valeurs"])
        inconnus = themes - {r["theme"] for r in corpus}
        if inconnus:
            sys.exit(f"Thèmes inconnus : {', '.join(sorted(inconnus))}")
        ids = [r["id"] for r in corpus if r["theme"] in themes]
    elif o["mode"] == "ids":
        connus = {r["id"] for r in corpus}
        inconnus = [i for i in o["valeurs"] if i not in connus]
        if inconnus:
            sys.exit(f"Identifiants inconnus : {', '.join(inconnus)}")
        ids = o["valeurs"]
    else:
        recents = {}
        for r in sondages:
            if conv.retenu(r):
                m = mois_depuis(r["date_terrain"], aujourd_hui)
                m = 0 if m is None else m  # date inconnue : considérée comme récente
                recents[r["id"]] = min(recents.get(r["id"], 10**6), m)
        ids = [r["id"] for r in corpus if recents.get(r["id"], 10**6) > o["anciennete"]]
    if not ids:
        sys.exit("Aucune mesure à rechercher.")

    par_id = {r["id"]: r for r in corpus}
    ids = sorted(set(ids), key=lambda i: (par_id[i]["theme"], i))
    # Un lot = un thème, découpé en parts égales de `taille` mesures au plus
    lots = []
    for theme in sorted({par_id[i]["theme"] for i in ids}):
        groupe = [i for i in ids if par_id[i]["theme"] == theme]
        k = -(-len(groupe) // o["taille"])
        lots += [groupe[j::k] for j in range(k)]

    (T / "recherche").mkdir(parents=True, exist_ok=True)
    for n, lot in enumerate(lots, 1):
        ecrire_csv(T / f"recherche/lot_{n:02d}.csv", ["id", "theme", "mesure", "detail"],
                   [par_id[i] for i in lot], tout_entre_guillemets=True)
        connus = [r for r in sondages if r["id"] in set(lot)]
        ecrire_csv(T / f"recherche/connus_{n:02d}.csv", COLS_RECHERCHE, connus, tout_entre_guillemets=True)
    ecrire_etat(T, {"date": aujourd_hui.isoformat(), "selection": o, "ids": ids, "lots": len(lots),
                    "empreinte": empreinte()})

    print(f"{len(ids)} mesures en {len(lots)} lots ({o['mode']}).")
    for n, lot in enumerate(lots, 1):
        themes = sorted({par_id[i]["theme"] for i in lot})
        print(f"  lot_{n:02d} : {len(lot)} mesures — {', '.join(themes)}")
    cands = {}
    for i in ids:
        cands[par_id[i]["candidat"]] = cands.get(par_id[i]["candidat"], 0) + 1
    print("Mesures par candidat : " + ", ".join(f"{c} {k}" for c, k in sorted(cands.items())))


if __name__ == "__main__":
    main()
