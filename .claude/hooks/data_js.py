"""Hooks Claude Code autour de web/data.js, fichier généré par outils/build_data.py.

  pre  : refuse toute édition directe de web/data.js (PreToolUse).
  post : régénère web/data.js après une modification de ses sources (PostToolUse).
"""
import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(os.environ.get("CLAUDE_PROJECT_DIR") or Path(__file__).resolve().parents[2]).resolve()
GENERE = "web/data.js"
SOURCES = {"data/dossiers.json", "data/impacts_mesures.csv", "data/mesures_candidats.csv", "outils/build_data.py"}


def chemin_relatif(entree):
    p = (entree.get("tool_input") or {}).get("file_path")
    if not p:
        return None
    try:
        return Path(p).resolve().relative_to(ROOT).as_posix()
    except ValueError:
        return None


def main():
    mode = sys.argv[1]
    rel = chemin_relatif(json.load(sys.stdin))
    if mode == "pre" and rel == GENERE:
        print(f"{GENERE} est généré : modifie plutôt ses sources ({', '.join(sorted(SOURCES))}), "
              "il sera régénéré automatiquement.", file=sys.stderr)
        sys.exit(2)
    if mode == "post" and rel in SOURCES:
        r = subprocess.run([sys.executable, "-I", str(ROOT / "outils/build_data.py")],
                           cwd=ROOT, capture_output=True, text=True)
        if r.returncode != 0:
            print(f"Échec de la régénération de {GENERE} après la modification de {rel} :\n{r.stderr}",
                  file=sys.stderr)
            sys.exit(2)
        print(f"{GENERE} régénéré : {r.stdout.strip()}")


main()
