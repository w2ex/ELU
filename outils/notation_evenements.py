"""Notation à l'aveugle des effets des événements (data/evenements.json).

    python3 -I outils/notation_evenements.py exporter <entree.csv> [E021 E022 …]
        Écrit le fichier d'entrée du noteur : une ligne par réaction (code, phase, situation, reaction,
        consequence), sans les effets déjà notés. Les conséquences différées n'y figurent pas :
        le noteur note seulement l'effet immédiat. Avec une liste d'identifiants, seuls ces événements sont exportés.

    python3 -I outils/notation_evenements.py importer <notes.csv> [--partiel]
        Relit la sortie du noteur (code, budget, popularite, …, justification, a_revoir), la contrôle
        et reporte les effets dans data/evenements.json (champs « effet », « justification », « a_revoir »).
        Avec --partiel, les réactions absentes du fichier gardent leurs notes actuelles.

Codes : « E001-1 » et « E001-2 » pour les deux réactions d'un événement à choix, « E003-0 » pour un événement subi.
Consignes du noteur : outils/consignes_evenements.md.
"""
import csv
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FICHIER = ROOT / "data/evenements.json"
IND = ["budget", "popularite", "economie", "cohesion_sociale", "securite_defense", "environnement"]
PHASES = {"campagne": "campagne électorale", "mandat": "mandat présidentiel", "toutes": "campagne ou mandat"}


def reactions(evs):
    """(code, événement, dictionnaire de la réaction) pour chaque réaction à noter."""
    for e in evs:
        if e["type"] == "subi":
            yield f"{e['id']}-0", e, e
        else:
            for i, o in enumerate(e["options"], 1):
                yield f"{e['id']}-{i}", e, o


def exporter(chemin, ids=()):
    evs = json.loads(FICHIER.read_text(encoding="utf-8"))
    if ids:
        inconnus = set(ids) - {e["id"] for e in evs}
        if inconnus:
            sys.exit(f"Identifiants inconnus : {sorted(inconnus)}")
        evs = [e for e in evs if e["id"] in ids]
    with open(chemin, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, quoting=csv.QUOTE_ALL)
        w.writerow(["code", "phase", "situation", "reaction", "consequence"])
        n = 0
        for code, e, r in reactions(evs):
            reaction = "(événement subi : aucune réaction à choisir)" if e["type"] == "subi" else r["libelle"]
            w.writerow([code, PHASES[e["phase"]], f"{e['titre']}. {e['texte']}", reaction, r.get("consequence", "")])
            n += 1
    print(f"{n} réactions -> {chemin}")


def importer(chemin, partiel=False):
    evs = json.loads(FICHIER.read_text(encoding="utf-8"))
    attendus = {code: (e, r) for code, e, r in reactions(evs)}
    lignes = list(csv.DictReader(open(chemin, encoding="utf-8")))
    erreurs = []
    vus = set()
    for l in lignes:
        code = l.get("code", "")
        if code not in attendus:
            erreurs.append(f"code inconnu : {code!r}")
            continue
        vus.add(code)
        e, r = attendus[code]
        effet = {}
        for k in IND:
            try:
                v = int(l[k])
            except (KeyError, ValueError):
                erreurs.append(f"{code} : « {k} » n'est pas un entier")
                continue
            limite = 10 if e["phase"] == "campagne" else 15
            if not -limite <= v <= limite:
                erreurs.append(f"{code} : « {k} » hors de ±{limite}")
            if v and e["phase"] == "campagne" and k != "popularite":
                erreurs.append(f"{code} : effet sur « {k} » interdit en campagne")
            if v:
                effet[k] = v
        r["effet"] = effet
        r["justification"] = l.get("justification", "")
        if l.get("a_revoir"):
            r["a_revoir"] = l["a_revoir"]
        else:
            r.pop("a_revoir", None)
    manquants = sorted(set(attendus) - vus)
    if manquants and not partiel:
        erreurs.append(f"codes manquants : {manquants}")
    if erreurs:
        sys.exit("Import refusé :\n- " + "\n- ".join(erreurs))
    FICHIER.write_text(json.dumps(evs, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{len(lignes)} réactions notées -> {FICHIER}")


if __name__ == "__main__":
    if len(sys.argv) < 3 or sys.argv[1] not in ("exporter", "importer"):
        sys.exit(__doc__)
    if sys.argv[1] == "exporter":
        exporter(sys.argv[2], sys.argv[3:])
    else:
        importer(sys.argv[2], partiel="--partiel" in sys.argv[3:])
