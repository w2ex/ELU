"""Génère web/data.js à partir de data/dossiers.json, data/impacts_mesures.csv et data/evenements.json.

Chaque feuille reçoit son effet : la moyenne des notes de ses mesures, en unités (1 unité = 2 points en jeu).
Les informations sur chaque mesure (candidat, source, chiffrage) sont exportées à part : le jeu ne les
affiche qu'après la décision du joueur, pour que le choix reste fait à l'aveugle.

Les événements sont contrôlés (identifiants, phases, effets, suites) avant l'export : une erreur arrête le script.

Usage : python3 outils/build_data.py
"""
import csv
import json
import sys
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


# Effets des événements, en points : ±15 au plus (±10 pour la campagne)
LIMITE = {False: 15, True: 10}


def charger_evenements():
    """Lit data/evenements.json, le contrôle et convertit les effets en listes ordonnées comme IND."""
    chemin = ROOT / "data/evenements.json"
    if not chemin.exists():
        return []
    evs = json.loads(chemin.read_text(encoding="utf-8"))
    erreurs = []
    ids = [e.get("id") for e in evs]
    doublons = {i for i in ids if ids.count(i) > 1}
    systemes = [e["systeme"] for e in evs if e.get("systeme")]
    if len(systemes) != len(set(systemes)):
        erreurs.append(f"événements « systeme » en double : {sorted(systemes)}")
    if doublons:
        erreurs.append(f"identifiants en double : {sorted(doublons)}")
    par_id = {e["id"]: e for e in evs}

    def effet(e, o, ou):
        eff = o.get("effet", {})
        for k, v in eff.items():
            if k not in IND:
                erreurs.append(f"{e['id']} ({ou}) : indicateur inconnu « {k} »")
            elif not isinstance(v, int) or not -LIMITE[e.get("phase") == "campagne"] <= v <= LIMITE[e.get("phase") == "campagne"]:
                erreurs.append(f"{e['id']} ({ou}) : « {k} » doit être un entier de ±{LIMITE[e.get('phase') == 'campagne']} au plus")
        # En campagne, seuls les effets sur la popularité comptent : on refuse les autres pour éviter les surprises
        if e.get("phase") == "campagne" and any(k != "popularite" and v for k, v in eff.items()):
            erreurs.append(f"{e['id']} ({ou}) : un événement de campagne ne peut toucher que la popularité")
        d = o.get("declenche")
        if d:
            a, b = d.get("delai", [0, 0])
            if not 0 <= a <= b:
                erreurs.append(f"{e['id']} ({ou}) : délai invalide {d.get('delai')}")
            if not 0 < d.get("probabilite", 1) <= 1:
                erreurs.append(f"{e['id']} ({ou}) : probabilité hors de ]0, 1]")
            for x in d.get("parmi", []):
                cible = par_id.get(x.get("id"))
                if not cible:
                    erreurs.append(f"{e['id']} ({ou}) : déclenche un événement inconnu « {x.get('id')} »")
                elif not cible.get("suite"):
                    erreurs.append(f"{e['id']} ({ou}) : « {cible['id']} » doit être marqué \"suite\": true")
            if not d.get("parmi"):
                erreurs.append(f"{e['id']} ({ou}) : « declenche » sans « parmi »")
        return {**o, "effet": [eff.get(k, 0) for k in IND]}

    sortie = []
    for e in evs:
        if e.get("phase") not in ("campagne", "mandat", "toutes"):
            erreurs.append(f"{e['id']} : phase invalide « {e.get('phase')} »")
        auto = e.get("automatique")
        if auto is not None and (not isinstance(auto, (int, float)) or not 0 < auto <= 1 or e.get("suite")):
            erreurs.append(f"{e['id']} : « automatique » doit être une probabilité de ]0, 1], hors événement « suite »")
        if auto is not None and not (e.get("conditions") or {}).get("seuils") and not (e.get("conditions") or {}).get("un_seuil"):
            erreurs.append(f"{e['id']} : un événement automatique doit avoir un seuil dans ses conditions")
        cond = e.get("conditions") or {}
        for cle in ("seuils", "un_seuil"):
            for k, regle in (cond.get(cle) or {}).items():
                if k not in IND or not isinstance(regle, str) or regle[:1] not in "<>" or not regle[1:].isdigit():
                    erreurs.append(f"{e['id']} : condition invalide {cle}.{k} = {regle!r} (attendu par ex. \"<15\")")
        if e.get("type") == "subi":
            opt = {k: e[k] for k in ("effet", "consequence", "drapeaux", "declenche") if k in e}
            options = [effet(e, {"libelle": "Continuer", **opt}, "effet")]
        elif e.get("type") == "choix":
            if len(e.get("options", [])) != 2:
                erreurs.append(f"{e['id']} : un événement à choix doit avoir exactement 2 options")
            options = [effet(e, o, o.get("libelle", "?")) for o in e.get("options", [])]
        else:
            erreurs.append(f"{e['id']} : type invalide « {e.get('type')} »")
            continue
        if e.get("systeme") and not e.get("suite"):
            erreurs.append(f"{e['id']} : un événement « systeme » doit aussi être marqué \"suite\": true")
        champs = ("id", "phase", "titre", "texte", "type", "conditions", "poids", "unique", "suite", "automatique", "systeme", "provisoire")
        sortie.append({**{k: e[k] for k in champs if k in e}, "options": options})
    if erreurs:
        sys.exit("Erreurs dans data/evenements.json :\n- " + "\n- ".join(erreurs))
    return sortie


def charger_scenarios_fin():
    """Scénarios de fin de partie (data/scenarios_fin.json) : une alerte, puis une fin, sans effet chiffré."""
    scenarios = json.loads((ROOT / "data/scenarios_fin.json").read_text(encoding="utf-8"))
    erreurs = []
    ids = [s.get("id") for s in scenarios]
    if len(ids) != len(set(ids)):
        erreurs.append("identifiants en double")
    for s in scenarios:
        if s.get("indicateur") not in IND:
            erreurs.append(f"{s.get('id')} : indicateur inconnu « {s.get('indicateur')} »")
        if s.get("phase") not in ("campagne", "mandat"):
            erreurs.append(f"{s.get('id')} : phase invalide « {s.get('phase')} »")
        for carte in ("alerte", "fin"):
            if not all((s.get(carte) or {}).get(c) for c in ("titre", "texte")):
                erreurs.append(f"{s.get('id')} : « {carte} » doit avoir un titre et un texte")
    # Toute défaite possible doit avoir son scénario (en campagne, seule la popularité bouge)
    couverts = {(s.get("phase"), s.get("indicateur")) for s in scenarios}
    for cle in [("campagne", "popularite")] + [("mandat", k) for k in IND]:
        if cle not in couverts:
            erreurs.append(f"aucun scénario pour {cle[1]} ({cle[0]})")
    if erreurs:
        sys.exit("Erreurs dans data/scenarios_fin.json :\n- " + "\n- ".join(erreurs))
    return scenarios


def charger_candidatures_retirees():
    """Candidats qui ne se présentent plus (data/candidatures_retirees.json) : leurs mesures restent dans le jeu."""
    chemin = ROOT / "data/candidatures_retirees.json"
    if not chemin.exists():
        return {}
    retirees = json.loads(chemin.read_text(encoding="utf-8"))
    inconnus = set(retirees) - {m["candidat"] for m in mesures.values()}
    if inconnus:
        sys.exit(f"Erreur dans data/candidatures_retirees.json : candidat(s) inconnu(s) {sorted(inconnus)}")
    return retirees


evenements = charger_evenements()
candidatures_retirees = charger_candidatures_retirees()
scenarios_fin = charger_scenarios_fin()
dest = ROOT / "web/data.js"
dest.parent.mkdir(exist_ok=True)
dest.write_text("// Fichier généré par outils/build_data.py — ne pas modifier à la main.\n"
                f"window.GAME_DATA = {json.dumps({'indicateurs': IND, 'dossiers': out, 'mesures': mesures, 'evenements': evenements, 'scenariosFin': scenarios_fin, 'candidaturesRetirees': candidatures_retirees}, ensure_ascii=False)};\n",
                encoding="utf-8")
print(f"{len(out)} dossiers, {len(evenements)} événements, {len(scenarios_fin)} scénarios de fin -> {dest}")
