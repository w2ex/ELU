"""Étape 3 de /maj-sondage : reporte la vérification à l'aveugle, simule la conversion et prépare la relecture.

Usage :
  python3 -I integrer.py T               contrôle, simulation et fiche T/fiche_relecture.md
  python3 -I integrer.py T --appliquer   écrit data/sondages_mesures.csv, met à jour les notes de popularité
                                         (outils/popularite_sondages.py) et régénère web/data.js
"""
import json
import shutil
import statistics
import subprocess
import sys
from pathlib import Path


sys.path.insert(0, str(Path(__file__).resolve().parent))
from commun import (COLS_SONDAGES, COLS_VERIF_SORTIE, DOSSIERS, IMPACTS, POPULARITE, ROOT, SONDAGES,  # noqa: E402
                    campagne, conv, ecrire_csv, empreinte, lire_csv, lire_etat)


def main():
    if len(sys.argv) not in (2, 3) or (len(sys.argv) == 3 and sys.argv[2] != "--appliquer"):
        sys.exit(__doc__)
    T = Path(sys.argv[1])
    appliquer = len(sys.argv) == 3
    etat = lire_etat(T)
    if empreinte() != etat["empreinte"]:
        sys.exit("Les données ont changé depuis la préparation : relance preparer.py dans un nouveau dossier.")

    _, proposees = lire_csv(T / "sondages_proposes.csv")
    _, cle = lire_csv(T / "verif/cle.csv")
    erreurs = []
    sortie = T / "verif/sortie.csv"
    verifs = {}
    if cle:
        if not sortie.exists():
            sys.exit(f"{sortie} manquant : lance d'abord le vérificateur.")
        entete, lignes = lire_csv(sortie)
        if entete != COLS_VERIF_SORTIE:
            erreurs.append(f"en-tête attendu : {','.join(COLS_VERIF_SORTIE)}")
        for r in lignes:
            if r["code"] in verifs:
                erreurs.append(f"{r['code']} en double")
            verifs[r["code"]] = r
            if r["correspondance"] not in ("exacte", "proche", "indirecte"):
                erreurs.append(f"{r['code']} : correspondance « {r['correspondance']} »")
            if r["sens"] not in ("direct", "inverse"):
                erreurs.append(f"{r['code']} : sens « {r['sens']} »")
            if r["exploitable"] not in ("oui", "non"):
                erreurs.append(f"{r['code']} : exploitable « {r['exploitable']} »")
        manquants = {c["code"] for c in cle} - set(verifs)
        if manquants:
            erreurs.append("codes absents : " + ", ".join(sorted(manquants)))
        if set(verifs) - {c["code"] for c in cle}:
            erreurs.append("codes inconnus : " + ", ".join(sorted(set(verifs) - {c["code"] for c in cle})))
    if erreurs:
        print("ERREURS dans verif/sortie.csv (relance le vérificateur en citant ces erreurs) :")
        print("\n".join("  - " + e for e in erreurs))
        sys.exit(1)

    for c in cle:
        r, v = proposees[int(c["ligne"])], verifs[c["code"]]
        assert r["id"] == c["id"], "verif/cle.csv ne correspond plus à sondages_proposes.csv"
        r.update({"verif_correspondance": v["correspondance"], "sens": v["sens"], "exploitable": v["exploitable"],
                  "verif_justification": v["justification"], "recherche_incomplete": ""})
    ecrire_csv(T / "sondages_mesures.csv", COLS_SONDAGES, proposees)

    # Simulation de la conversion
    _, impacts = lire_csv(IMPACTS)
    par_id = {r["id"]: r for r in impacts}
    anciens = {r["id"]: r for r in lire_csv(POPULARITE)[1]} if POPULARITE.exists() else {}
    lignes_pop, notes = conv.calculer(proposees, impacts, anciens)
    pct = {l["id"]: l["pct_retenu"] for l in lignes_pop}
    changes = [(i, int(par_id[i]["popularite"]), n) for i, n in notes.items() if n != int(par_id[i]["popularite"])]
    dossiers = json.loads(DOSSIERS.read_text(encoding="utf-8"))
    avant = campagne({}, par_id, dossiers)
    apres = campagne(notes, par_id, dossiers)
    titres = {d["id"]: d["titre"] for d in dossiers}

    avec = [l for l in lignes_pop if l["note_sondage"] != ""]
    distrib = {k: sum(int(l["note_sondage"]) == k for l in avec) for k in range(-6, 4)}
    par_cand = {}
    for r in impacts:
        par_cand.setdefault(r["candidat"], []).append((int(r["popularite"]), notes[r["id"]]))

    f = ["# Relecture : mise à jour des sondages", "",
         f"Mesures recherchées : {len(etat['ids'])} ({etat['selection']['mode']}).", "",
         f"Après mise à jour : {len(avec)} mesures notées d'après les sondages, {len(lignes_pop) - len(avec)} "
         f"gardent leur note à l'aveugle ; **{len(changes)} notes de popularité changent**.", "",
         "## Répartition des notes issues des sondages", "",
         "| Note | " + " | ".join(f"{k:+d}" for k in distrib) + " |",
         "|---|" + "---|" * len(distrib),
         "| Mesures | " + " | ".join(str(v) for v in distrib.values()) + " |", "",
         "## Moyenne de popularité par candidat (toutes mesures)", "",
         "| Candidat | Avant | Après |", "|---|---|---|"]
    f += [f"| {c} | {statistics.mean(a for a, _ in v):+.2f} | {statistics.mean(b for _, b in v):+.2f} |"
          for c, v in sorted(par_cand.items())]
    f += ["", "## Notes modifiées", "", "| Mesure | Candidat | Intitulé | Soutien retenu | Avant | Après |",
          "|---|---|---|---|---|---|"]
    f += [f"| {i} | {par_id[i]['candidat']} | {par_id[i]['mesure']} | {pct[i] + ' %' if pct[i] else '(note à l’aveugle)'} "
          f"| {a:+d} | {n:+d} |" for i, a, n in sorted(changes, key=lambda x: x[2] - x[1])]
    f += ["", "## Dossiers de campagne", "",
          "La campagne ne tire que les dossiers dont au moins une feuille touche la popularité.", "",
          f"Éligibles : {len(avant)} avant, {len(apres)} après."]
    f += [f"- entre : {d} {titres[d]}" for d in sorted(apres - avant)]
    f += [f"- sort : {d} {titres[d]}" for d in sorted(avant - apres)]
    exclus = [c for c in cle if verifs[c["code"]]["exploitable"] == "non"
              or verifs[c["code"]]["correspondance"] == "indirecte"]
    f += ["", "## Sondages écartés par la vérification à l'aveugle", ""]
    f += [f"- {c['id']} : {verifs[c['code']]['correspondance']}, exploitable {verifs[c['code']]['exploitable']} — "
          f"{verifs[c['code']]['justification']}" for c in exclus] or ["Aucun."]
    (T / "fiche_relecture.md").write_text("\n".join(f) + "\n", encoding="utf-8")

    print(f"{len(changes)} notes de popularité changent ; dossiers de campagne : {len(avant)} -> {len(apres)} "
          f"(+{len(apres - avant)}, -{len(avant - apres)}).")
    print(f"Fiche de relecture : {T / 'fiche_relecture.md'}")
    if not appliquer:
        return
    shutil.copyfile(T / "sondages_mesures.csv", SONDAGES)
    for cmd in (["python3", "-I", "outils/popularite_sondages.py"], ["python3", "outils/build_data.py"]):
        subprocess.run(cmd, cwd=ROOT, check=True)
    print("Données mises à jour. Rien n'est commité.")


if __name__ == "__main__":
    main()
