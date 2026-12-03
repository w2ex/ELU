"""Contrôle les CSV de recherche et prépare les fichiers anonymisés pour la notation et le placement.

Usage : python3 -I preparer.py <dossier_de_travail> [--taille-lot 40]

Lit <travail>/recherche/*.csv et écrit :
  etat.json                     changements prévus et table de correspondance code <-> id (à ne jamais donner aux agents aveugles)
  notation/lot_NN.csv           entrées du noteur aveugle (code, mesure, chiffrage)
  dossiers/dossiers.json        dossiers existants, identifiants remplacés par des codes
  dossiers/mesures.csv          mesures à placer (code, mesure, theme, nature)
Code de sortie 1 si des erreurs bloquent la suite : rien n'est écrit dans ce cas.
"""
import argparse
import json
import random
import re
import secrets
import sys
from collections import Counter
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from commun import (ACTIONS, COLS_NOTATION_ENTREE, COLS_RECHERCHE, DATA, LONGUEUR_MAX_MESURE,  # noqa: E402
                    STATUT_RETIRE, STATUTS, THEMES, ROOT, ecrire_csv, ecrire_json, empreintes, lire_csv, lire_json,
                    remplacer_mesures)


def normaliser(texte):
    return re.sub(r"\s+", " ", texte.lower()).strip()


def motifs_identifiants(corpus):
    """Noms de candidats et sigles de partis qui ne doivent pas apparaître dans ce que voient les agents aveugles."""
    mots = set()
    for r in corpus:
        mots.add(r["candidat"])
        mots.update(p for p in re.split(r"[\s-]+", r["candidat"]) if len(p) > 3 and p[0].isupper())
        if r["parti"]:
            mots.add(r["parti"])
    mots -= {"Marine"}  # prénom porté par deux candidates : le nom complet reste détecté
    return [(m, re.compile(rf"(?<!\w){re.escape(m)}(?!\w)")) for m in sorted(mots)]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("travail", type=Path)
    ap.add_argument("--taille-lot", type=int, default=40)
    args = ap.parse_args()
    travail = args.travail.resolve()

    _, corpus = lire_csv(DATA / "mesures_candidats.csv")
    par_id = {r["id"]: r for r in corpus}
    dossiers = lire_json(DATA / "dossiers.json")
    candidats = {r["candidat"]: r["parti"] for r in corpus}
    motifs = motifs_identifiants(corpus)
    existants = {(r["candidat"], normaliser(r["mesure"])): r["id"] for r in corpus}

    fichiers = sorted((travail / "recherche").glob("*.csv"))
    if not fichiers:
        sys.exit(f"Aucun CSV dans {travail / 'recherche'}")

    erreurs, avertissements, changements, vus_ids, vus_textes = [], [], [], set(), set()
    for f in fichiers:
        entete, lignes = lire_csv(f)
        if entete != COLS_RECHERCHE:
            erreurs.append(f"{f.name} : en-tête {entete}, attendu {COLS_RECHERCHE}")
            continue
        for n, r in enumerate(lignes, 2):
            ou = f"{f.name}:{n}"
            a = r["action"]
            if a not in ACTIONS:
                erreurs.append(f"{ou} : action {a!r} inconnue")
                continue
            if r["candidat"] not in candidats:
                avertissements.append(f"{ou} : candidat {r['candidat']!r} absent du corpus (nouveau candidat ?)")
            if a in ("modification", "retrait"):
                ancien = par_id.get(r["id"])
                if not ancien:
                    erreurs.append(f"{ou} : {a} d'un id inconnu {r['id']!r}")
                    continue
                if ancien["candidat"] != r["candidat"]:
                    erreurs.append(f"{ou} : {r['id']} appartient à {ancien['candidat']}, pas à {r['candidat']}")
                if ancien["statut"] == STATUT_RETIRE:
                    erreurs.append(f"{ou} : {r['id']} est déjà marquée comme retirée")
                if r["id"] in vus_ids:
                    erreurs.append(f"{ou} : {r['id']} apparaît dans plusieurs changements")
                vus_ids.add(r["id"])
            elif r["id"]:
                erreurs.append(f"{ou} : un ajout ne doit pas avoir d'id (il est attribué automatiquement)")
            if not r["source_url"].startswith("http"):
                erreurs.append(f"{ou} : source {r['source_url']!r}")
            if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", r["date_source"]):
                erreurs.append(f"{ou} : date {r['date_source']!r} (format AAAA-MM-JJ)")
            if a == "retrait":
                changements.append({"action": a, "id": r["id"], "candidat": r["candidat"], "detail": r["detail"],
                                    "source_url": r["source_url"], "date_source": r["date_source"]})
                continue
            if r["theme"] not in THEMES:
                erreurs.append(f"{ou} : thème {r['theme']!r}")
            if r["statut"] not in STATUTS:
                erreurs.append(f"{ou} : statut {r['statut']!r}")
            if not r["mesure"]:
                erreurs.append(f"{ou} : intitulé vide")
            if len(r["mesure"]) > LONGUEUR_MAX_MESURE:
                erreurs.append(f"{ou} : intitulé trop long ({len(r['mesure'])} > {LONGUEUR_MAX_MESURE})")
            for champ in ("mesure", "chiffrage"):
                for mot, rx in motifs:
                    if rx.search(r[champ]):
                        avertissements.append(f"{ou} : NEUTRALITÉ « {mot} » dans {champ}, lu par les agents aveugles "
                                              "(corriger, sauf faux positif évident)")
            cle = (r["candidat"], normaliser(r["mesure"]))
            if cle in vus_textes:
                erreurs.append(f"{ou} : doublon dans la recherche")
            vus_textes.add(cle)
            if a == "ajout" and cle in existants:
                erreurs.append(f"{ou} : déjà dans le corpus ({existants[cle]}) ; utiliser « modification »")
            changements.append({"action": a, **{k: r[k] for k in COLS_RECHERCHE if k != "action"}})

    if erreurs:
        print(f"{len(erreurs)} erreur(s), rien n'a été préparé :")
        for e in erreurs:
            print("  -", e)
        for w in avertissements:
            print("  ! ", w)
        sys.exit(1)

    # Identifiants des ajouts, à la suite du corpus.
    suivant = max(int(i[1:]) for i in par_id) + 1
    for c in changements:
        if c["action"] == "ajout":
            c["id"] = f"M{suivant:03d}"
            suivant += 1

    # Codes aléatoires : les identifiants M… suivent l'ordre des candidats et trahiraient l'auteur.
    tous_ids = list(par_id) + [c["id"] for c in changements if c["action"] == "ajout"]
    codes = set()
    while len(codes) < len(tous_ids):
        codes.add("X" + secrets.token_hex(3).upper())
    codes = list(codes)
    random.SystemRandom().shuffle(codes)
    code_de = dict(zip(tous_ids, codes))

    # Entrées du noteur : ajouts et modifications, mélangés, par lots.
    a_noter = [c for c in changements if c["action"] != "retrait"]
    random.SystemRandom().shuffle(a_noter)
    lots = []
    for i in range(0, len(a_noter), args.taille_lot):
        nom = f"lot_{len(lots) + 1:02d}.csv"
        lignes = [{"code": code_de[c["id"]], "mesure": c["mesure"], "chiffrage": c["chiffrage"]}
                  for c in a_noter[i:i + args.taille_lot]]
        ecrire_csv(travail / "notation" / nom, COLS_NOTATION_ENTREE, lignes, tout_entre_guillemets=True)
        lots.append(nom)

    # Entrées du placement : dossiers anonymisés et mesures à placer.
    anonymes = [{"id": d["id"], "titre": d["titre"], "theme": d["theme"],
                 "racine": remplacer_mesures(d["racine"], code_de.get)} for d in dossiers]
    # Un dossier par ligne : plus facile à parcourir pour l'agent que du JSON indenté.
    (travail / "dossiers").mkdir(parents=True, exist_ok=True)
    (travail / "dossiers" / "dossiers.json").write_text(
        "[\n" + ",\n".join(json.dumps(d, ensure_ascii=False) for d in anonymes) + "\n]\n", encoding="utf-8")
    a_placer = [{"code": code_de[c["id"]], "mesure": c["mesure"], "theme": c["theme"],
                 "nature": "nouvelle" if c["action"] == "ajout" else "modifiee"} for c in a_noter]
    a_placer.sort(key=lambda x: x["code"])
    ecrire_csv(travail / "dossiers" / "mesures.csv", ["code", "mesure", "theme", "nature"], a_placer,
               tout_entre_guillemets=True)

    ecrire_json(travail / "etat.json", {
        "date": date.today().isoformat(),
        "empreintes": empreintes(),
        "changements": changements,
        "codes": code_de,
        "lots": lots,
    }, indent=2)

    compte = Counter(c["action"] for c in changements)
    print(f"Préparé dans {travail.relative_to(ROOT) if travail.is_relative_to(ROOT) else travail} :")
    print(f"  {compte['ajout']} ajout(s) ({', '.join(c['id'] for c in changements if c['action'] == 'ajout') or '-'})")
    print(f"  {compte['modification']} modification(s), {compte['retrait']} retrait(s)")
    print(f"  {len(lots)} lot(s) à noter : {', '.join(lots) or '-'}")
    print(f"  {len(a_placer)} mesure(s) à placer dans les dossiers")
    for c, n in Counter(c["candidat"] for c in changements).most_common():
        print(f"    {c} : {n}")
    for w in avertissements:
        print("  ! ", w)


main()
