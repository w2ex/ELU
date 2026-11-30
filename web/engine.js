// Moteur du jeu : logique pure, sans DOM (utilisable dans le navigateur et sous Node pour les tests).
(function (root) {
  "use strict";

  const CONFIG = {
    valeurInitiale: 50,
    nbTours: 50,
    pointsParUnite: 2,
    min: 0,
    max: 100,
  };

  /** Toutes les feuilles accessibles depuis un nœud. */
  function feuilles(node) {
    if (node.feuille) return [node.feuille];
    if (node.type === "oui_non") return feuilles(node.oui);
    return node.options.flatMap((o) => feuilles(o.suite));
  }

  /** Effet d'un « non » : inverse de l'effet moyen des feuilles sous le nœud (en unités). */
  function effetNon(node, n) {
    const fs = feuilles(node.oui);
    const moy = new Array(n).fill(0);
    for (const f of fs) f.effet.forEach((v, i) => (moy[i] += v / fs.length));
    return moy.map((v) => -v);
  }

  function melanger(arr, rng) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function nouvellePartie(data, rng = Math.random, config = {}) {
    const cfg = { ...CONFIG, ...config };
    const valeurs = {};
    data.indicateurs.forEach((k) => (valeurs[k] = cfg.valeurInitiale));
    const pioche = melanger(data.dossiers, rng).slice(0, cfg.nbTours);
    return {
      cfg,
      indicateurs: data.indicateurs,
      valeurs,
      pioche,
      tour: 0, // nombre de dossiers traités
      dossier: pioche[0],
      noeud: pioche[0].racine,
      chemin: [], // libellés des réponses données dans le dossier en cours
      historique: [],
      statut: "en_cours", // en_cours | defaite | victoire
      causeDefaite: null,
    };
  }

  /** Applique un effet (en unités) et renvoie les variations réellement appliquées (en points). */
  function appliquer(etat, effet) {
    const delta = {};
    etat.indicateurs.forEach((k, i) => {
      const avant = etat.valeurs[k];
      const apres = Math.min(etat.cfg.max, Math.max(etat.cfg.min, avant + effet[i] * etat.cfg.pointsParUnite));
      etat.valeurs[k] = apres;
      delta[k] = apres - avant;
    });
    return delta;
  }

  /**
   * Clôt le dossier en cours.
   * `retenues` : ids des mesures appliquées ; `ecartees` : ids des mesures refusées (cas du « non »).
   */
  function terminerDossier(etat, decision, effet, retenues, ecartees) {
    const delta = appliquer(etat, effet);
    etat.historique.push({
      dossier: etat.dossier.id,
      titre: etat.dossier.titre,
      chemin: etat.chemin.slice(),
      decision,
      retenues,
      ecartees,
      delta,
    });
    etat.tour += 1;
    const tombe = etat.indicateurs.find((k) => etat.valeurs[k] <= etat.cfg.min);
    if (tombe) {
      etat.statut = "defaite";
      etat.causeDefaite = tombe;
    } else if (etat.tour >= etat.pioche.length) {
      etat.statut = "victoire";
    }
    return { decision, delta, retenues, ecartees };
  }

  /** Passe au dossier suivant (à appeler après l'affichage du résultat). */
  function dossierSuivant(etat) {
    if (etat.statut !== "en_cours") return;
    etat.dossier = etat.pioche[etat.tour];
    etat.noeud = etat.dossier.racine;
    etat.chemin = [];
  }

  /**
   * Répond au nœud courant.
   * - nœud oui_non : reponse = "oui" | "non"
   * - nœud choix   : reponse = 0 | 1 (indice de l'option)
   * Renvoie null si le dossier continue, sinon { decision, delta, retenues, ecartees }.
   */
  function repondre(etat, reponse) {
    if (etat.statut !== "en_cours") throw new Error("Partie terminée");
    const n = etat.noeud;
    let suite;
    if (n.type === "oui_non") {
      if (reponse === "non") {
        etat.chemin.push("Non");
        const ecartees = feuilles(n.oui).flatMap((f) => f.mesures);
        return terminerDossier(etat, "Statu quo : ne rien changer", effetNon(n, etat.indicateurs.length), [], ecartees);
      }
      if (reponse !== "oui") throw new Error("Réponse attendue : oui ou non");
      etat.chemin.push("Oui");
      suite = n.oui;
    } else {
      const opt = n.options[reponse];
      if (!opt) throw new Error("Option inconnue");
      etat.chemin.push(opt.libelle);
      suite = opt.suite;
    }
    if (suite.feuille) return terminerDossier(etat, suite.feuille.libelle, suite.feuille.effet, suite.feuille.mesures, []);
    etat.noeud = suite;
    return null;
  }

  const api = { CONFIG, feuilles, effetNon, nouvellePartie, repondre, dossierSuivant };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Moteur = api;
})(typeof window !== "undefined" ? window : globalThis);
