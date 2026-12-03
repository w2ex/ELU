"""Contrôle les sorties des agents aveugles, produit la fiche de relecture puis, sur demande, intègre les changements.

Usage :
  python3 -I integrer.py <dossier_de_travail>               contrôle et écrit <travail>/fiche_relecture.md
  python3 -I integrer.py <dossier_de_travail> --appliquer   en plus, écrit data/ et régénère web/data.js

Lit <travail>/etat.json, notation/lot_NN_notes.csv et dossiers/sortie.json.
Code de sortie 1 si une erreur empêche l'intégration.
"""
import argparse
import subprocess
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from commun import (COLS_CORPUS, COLS_IMPACTS, COLS_NOTATION_SORTIE, DATA, IND, ROOT, STATUT_RETIRE,  # noqa: E402
                    ecrire_csv, ecrire_json, empreintes, erreurs_structure, feuilles, lire_csv, lire_json, remplacer_mesures)

ABREV = dict(zip(IND, ["Bud", "Pop", "Éco", "Coh", "Séc", "Env"]))


def entier(v, bas, haut):
    try:
        n = int(v)
    except ValueError:
        return None
    return n if str(n) == v.lstrip("+") and bas <= n <= haut else None


def lire_notes(travail, etat, erreurs):
    """Notes des lots, indexées par code."""
    attendus = {etat["codes"][c["id"]] for c in etat["changements"] if c["action"] != "retrait"}
    notes = {}
    for lot in etat["lots"]:
        f = travail / "notation" / lot.replace(".csv", "_notes.csv")
        if not f.exists():
            erreurs.append(f"{f.name} manquant")
            continue
        entete, lignes = lire_csv(f)
        if entete != COLS_NOTATION_SORTIE:
            erreurs.append(f"{f.name} : en-tête {entete}")
            continue
        _, entree = lire_csv(travail / "notation" / lot)
        codes_lot = {r["code"] for r in entree}
        for n, r in enumerate(lignes, 2):
            ou = f"{f.name}:{n}"
            if r["code"] not in codes_lot:
                erreurs.append(f"{ou} : code {r['code']!r} absent du lot")
                continue
            if r["code"] in notes:
                erreurs.append(f"{ou} : code {r['code']} noté deux fois")
            for k in IND:
                if entier(r[k], -3, 3) is None:
                    erreurs.append(f"{ou} : {k} = {r[k]!r} (entier de -3 à 3)")
            if bool(r["refus_indicateur"]) != bool(r["refus_valeur"]):
                erreurs.append(f"{ou} : refus_indicateur et refus_valeur vont ensemble")
            elif r["refus_indicateur"] and (r["refus_indicateur"] not in IND or entier(r["refus_valeur"], -2, 2) is None):
                erreurs.append(f"{ou} : effet de refus invalide")
            if len(r["justification"]) > 200:
                erreurs.append(f"{ou} : justification de {len(r['justification'])} caractères (200 au plus)")
            notes[r["code"]] = r
        manquants = codes_lot - {r["code"] for r in lignes}
        if manquants:
            erreurs.append(f"{f.name} : {len(manquants)} mesure(s) non notée(s)")
    if not erreurs and set(notes) != attendus:
        erreurs.append("les notes ne couvrent pas exactement les mesures à noter")
    return notes


def lire_placement(travail, etat, dossiers, erreurs_globales):
    """Applique dossiers/sortie.json aux dossiers anonymisés ; renvoie la nouvelle liste (codes) et les ids touchés."""
    erreurs = []
    nouveaux, touches = _placement(travail, etat, dossiers, erreurs)
    erreurs_globales.extend(erreurs)
    return nouveaux, touches


def _placement(travail, etat, dossiers, erreurs):
    f = travail / "dossiers" / "sortie.json"
    if not f.exists():
        erreurs.append("dossiers/sortie.json manquant")
        return None, {}
    sortie = lire_json(f)
    anonymes = {d["id"]: d for d in lire_json(travail / "dossiers" / "dossiers.json")}
    connus = set(etat["codes"].values())
    resultat, touches = dict(anonymes), {}
    for d_id in sortie.get("supprimes", []):
        if d_id not in anonymes:
            erreurs.append(f"suppression d'un dossier inconnu {d_id}")
        resultat.pop(d_id, None)
        touches[d_id] = "supprimé"
    suivant = max(int(d["id"][1:]) for d in dossiers) + 1
    for d in sortie.get("dossiers", []):
        d_id = str(d.get("id", ""))
        if d_id in anonymes:
            touches[d_id] = "modifié"
        elif d_id.startswith("NOUVEAU"):
            d_id = f"D{suivant:03d}"
            suivant += 1
            touches[d_id] = "nouveau"
        else:
            erreurs.append(f"dossier {d_id!r} : id inconnu (D… existant ou NOUVEAU-n)")
            continue
        for k in ("titre", "theme"):
            if not str(d.get(k, "")).strip():
                erreurs.append(f"{d_id} : {k} vide")
        erreurs.extend(f"{d_id} : {e}" for e in erreurs_structure(d.get("racine")))
        resultat[d_id] = {"id": d_id, "titre": d.get("titre", ""), "theme": d.get("theme", ""), "racine": d.get("racine")}
    if erreurs:
        return None, touches
    places = Counter(m for d in resultat.values() for fe in feuilles(d["racine"]) for m in fe["mesures"])
    for m, n in places.items():
        if m not in connus:
            erreurs.append(f"code inconnu {m} dans les dossiers")
        elif n > 1:
            erreurs.append(f"{m} placé {n} fois")
    for m in connus - set(places):
        erreurs.append(f"{m} n'est placé dans aucun dossier")
    return list(resultat.values()), touches


def effet(ids, impacts):
    vals = [[int(impacts[i][k]) for k in IND] for i in ids]
    moy = [sum(v[j] for v in vals) / len(vals) for j in range(len(IND))]
    return " ".join(f"{ABREV[k]}{m:+.2g}" for k, m in zip(IND, moy) if m) or "aucun effet"


def arbre(node, impacts, corpus, marques, retrait=0):
    pad = "  " * retrait
    if "feuille" in node:
        f = node["feuille"]
        lignes = [f"{pad}- 🍃 **{f['libelle']}** — {effet(f['mesures'], impacts)}"]
        for m in f["mesures"]:
            lignes.append(f"{pad}  _{m} ({corpus[m]['candidat']}){marques.get(m, '')}_")
        return lignes
    if node["type"] == "oui_non":
        return ([f"{pad}- ❓ {node['question']}", f"{pad}  - Oui →"]
                + arbre(node["oui"], impacts, corpus, marques, retrait + 2))
    lignes = [f"{pad}- 🔀 {node['question']}"]
    for o in node["options"]:
        lignes.append(f"{pad}  - **{o['libelle']}** →")
        lignes += arbre(o["suite"], impacts, corpus, marques, retrait + 2)
    return lignes


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("travail", type=Path)
    ap.add_argument("--appliquer", action="store_true")
    args = ap.parse_args()
    travail = args.travail.resolve()

    etat = lire_json(travail / "etat.json")
    if etat.get("empreintes") != empreintes():
        sys.exit("data/ a changé depuis la préparation : relancer preparer.py.")
    id_de = {code: i for i, code in etat["codes"].items()}
    _, corpus_l = lire_csv(DATA / "mesures_candidats.csv")
    _, impacts_l = lire_csv(DATA / "impacts_mesures.csv")
    dossiers = lire_json(DATA / "dossiers.json")

    erreurs = []
    notes = lire_notes(travail, etat, erreurs)
    nouveaux_dossiers, touches = lire_placement(travail, etat, dossiers, erreurs)
    if erreurs:
        print(f"{len(erreurs)} erreur(s) :")
        for e in erreurs:
            print("  -", e)
        sys.exit(1)

    # Nouvel état des données.
    corpus = {r["id"]: dict(r) for r in corpus_l}
    impacts = {r["id"]: dict(r) for r in impacts_l}
    anciens_impacts = {i: dict(r) for i, r in impacts.items()}
    for c in etat["changements"]:
        i = c["id"]
        if c["action"] == "retrait":
            r = corpus[i]
            r["statut"] = STATUT_RETIRE
            r["detail"] = (r["detail"] + f" [Retirée le {c['date_source']} : {c['detail']} {c['source_url']}]").strip()
            continue
        corpus[i] = {k: c[k] for k in COLS_CORPUS}
        n = notes[etat["codes"][i]]
        impacts[i] = {"id": i, "candidat": c["candidat"], "theme": c["theme"], "mesure": c["mesure"],
                      **{k: n[k].lstrip("+") for k in COLS_IMPACTS[4:]}}
    dossiers_finaux = [{**d, "racine": remplacer_mesures(d["racine"], id_de.get)} for d in nouveaux_dossiers]
    dossiers_finaux.sort(key=lambda d: d["id"])
    # Dossiers non réorganisés dont une mesure a changé : leurs effets changent aussi.
    nature_de = {c["id"]: c["action"] for c in etat["changements"]}
    for d in dossiers_finaux:
        if d["id"] not in touches:
            actions = {nature_de[m] for fe in feuilles(d["racine"]) for m in fe["mesures"] if m in nature_de}
            if actions:
                touches[d["id"]] = " et ".join(sorted({"modification": "notes modifiées",
                                                       "retrait": "contient une mesure retirée"}[a] for a in actions))

    # Avertissements : mesures au même intitulé notées différemment.
    avert = []
    par_texte = {}
    for i, r in impacts.items():
        par_texte.setdefault(r["mesure"].lower(), []).append(i)
    for ids in par_texte.values():
        if len({tuple(impacts[i][k] for k in IND) for i in ids}) > 1 and any(etat["codes"][i] in notes for i in ids):
            avert.append(f"intitulés identiques, notes différentes : {', '.join(ids)}")

    # Fiche de relecture.
    marques = {}
    out = [f"# Mise à jour des mesures du {etat['date']} — fiche de relecture", ""]
    compte = Counter(c["action"] for c in etat["changements"])
    out += [f"{compte['ajout']} ajout(s), {compte['modification']} modification(s), {compte['retrait']} retrait(s). "
            f"{len(touches)} dossier(s) touché(s). Effets en unités.", ""]
    if avert:
        out += ["## ⚠️ À vérifier", ""] + [f"- {a}" for a in avert] + [""]
    for titre, action in (("Ajouts", "ajout"), ("Modifications", "modification"), ("Retraits", "retrait")):
        cs = [c for c in etat["changements"] if c["action"] == action]
        if not cs:
            continue
        out += [f"## {titre}", ""]
        for c in sorted(cs, key=lambda c: (c["candidat"], c["id"])):
            i = c["id"]
            marques[i] = {"ajout": " · nouvelle", "modification": " · modifiée", "retrait": " · retirée"}[action]
            if action == "retrait":
                out += [f"### {i} — {c['candidat']}", f"- Mesure : {corpus[i]['mesure']}",
                        f"- Motif : {c['detail']}", f"- Source : {c['source_url']} ({c['date_source']})", ""]
                continue
            n = notes[etat["codes"][i]]
            out += [f"### {i} — {c['candidat']} ({c['parti']}) · {c['theme']}", f"- **{c['mesure']}**"]
            if action == "modification":
                out.append(f"- Ancien intitulé : {anciens_impacts[i]['mesure']}")
                out.append(f"- Anciennes notes : {effet([i], anciens_impacts)}")
            out.append(f"- Notes : {effet([i], impacts)}"
                       + (f" ; refus : {n['refus_indicateur']} {n['refus_valeur']}" if n["refus_indicateur"] else ""))
            out.append(f"- Justification : {n['justification']}")
            if n["a_revoir"]:
                out.append(f"- À revoir : {n['a_revoir']}")
            if c["chiffrage"]:
                out.append(f"- Chiffrage : {c['chiffrage']}")
            out += [f"- Détail : {c['detail']}", f"- Source : {c['source_url']} ({c['date_source']}, {c['statut']})", ""]
    if touches:
        out += ["## Dossiers", ""]
        anciens = {d["id"]: d for d in dossiers}
        finaux = {d["id"]: d for d in dossiers_finaux}
        for d_id, nature in sorted(touches.items()):
            d = finaux.get(d_id) or anciens[d_id]
            out += [f"### {d_id} — {d['titre']} ({d['theme']}) · {nature}", ""]
            if nature not in ("nouveau", "supprimé"):
                out += ["Avant :", ""] + arbre(anciens[d_id]["racine"], anciens_impacts, corpus, {}) + ["", "Après :", ""]
            if nature != "supprimé":
                out += arbre(d["racine"], impacts, corpus, marques)
            out.append("")
    (travail / "fiche_relecture.md").write_text("\n".join(out), encoding="utf-8")
    print(f"Fiche de relecture : {travail / 'fiche_relecture.md'}")
    for a in avert:
        print("  ! ", a)

    if not args.appliquer:
        return
    ecrire_csv(DATA / "mesures_candidats.csv", COLS_CORPUS, corpus.values(), tout_entre_guillemets=True)
    ecrire_csv(DATA / "impacts_mesures.csv", COLS_IMPACTS, impacts.values())
    ecrire_json(DATA / "dossiers.json", dossiers_finaux)
    print(f"data/ mis à jour : {len(corpus)} mesures, {len(dossiers_finaux)} dossiers")
    r = subprocess.run([sys.executable, "-I", str(ROOT / "outils/build_data.py")], cwd=ROOT,
                       capture_output=True, text=True)
    print(r.stdout.strip() or r.stderr.strip())
    sys.exit(r.returncode)


main()
