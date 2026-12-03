// Moteur du jeu : logique pure, sans DOM (utilisable dans le navigateur et sous Node pour les tests).
(function (root) {
  "use strict";

  const CONFIG = {
    valeurInitiale: 50,
    nbTours: 50,
    pointsParUnite: 2,
    min: 0,
    max: 100,
    mode: "campagne", // "campagne" : indicateurs, victoire et défaite ; "exploration" : ni l'un ni l'autre
    themes: null, // exploration : liste des thèmes de dossiers retenus (null = tous)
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
    // En exploration, tous les dossiers sont proposés (dans un ordre aléatoire)
    const source = cfg.mode === "exploration" && cfg.themes ? data.dossiers.filter((d) => cfg.themes.includes(d.theme)) : data.dossiers;
    if (!source.length) throw new Error("Aucun dossier pour ces thèmes");
    const nb = cfg.mode === "exploration" ? source.length : cfg.nbTours;
    const pioche = melanger(source, rng).slice(0, nb);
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
      statut: "en_cours", // en_cours | defaite | victoire | terminee (exploration)
      causeDefaite: null,
    };
  }

  /** Applique un effet (en unités) et renvoie les variations réellement appliquées (en points). */
  function appliquer(etat, effet) {
    const delta = {};
    if (etat.cfg.mode === "exploration") {
      etat.indicateurs.forEach((k) => (delta[k] = 0));
      return delta;
    }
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
    const tombe = etat.cfg.mode === "campagne" && etat.indicateurs.find((k) => etat.valeurs[k] <= etat.cfg.min);
    if (tombe) {
      etat.statut = "defaite";
      etat.causeDefaite = tombe;
    } else if (etat.tour >= etat.pioche.length) {
      etat.statut = etat.cfg.mode === "campagne" ? "victoire" : "terminee";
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
    if (suite.feuille) {
      // Les mesures des autres feuilles du dossier sont celles que le joueur n'a pas choisies
      const retenues = suite.feuille.mesures;
      const ecartees = feuilles(etat.dossier.racine).flatMap((f) => f.mesures).filter((id) => !retenues.includes(id));
      return terminerDossier(etat, suite.feuille.libelle, suite.feuille.effet, retenues, ecartees);
    }
    etat.noeud = suite;
    return null;
  }

  /**
   * Affinités du joueur avec chaque candidat, d'après l'historique.
   * Une mesure retenue = un accord pour son candidat ; une mesure écartée = un désaccord.
   * `infos(id)` renvoie { candidat, parti, theme } pour une mesure.
   * Renvoie { global: [...], parTheme: { theme: [...] } }, chaque liste triée de la plus proche à la moins proche.
   * Le tri utilise un taux lissé (accords + LISSAGE) / (rencontrées + 2 × LISSAGE) : chaque candidat part de
   * LISSAGE accords et LISSAGE désaccords fictifs, ce qui tire les petits échantillons vers 50 %.
   */
  const LISSAGE = 2;

  function affinites(historique, infos) {
    const global = new Map();
    const parTheme = new Map();
    const compter = (table, cle, m, accord) => {
      if (!table.has(cle)) table.set(cle, { candidat: m.candidat, parti: m.parti, accords: 0, rencontrees: 0 });
      const c = table.get(cle);
      c.rencontrees += 1;
      if (accord) c.accords += 1;
    };
    for (const h of historique) {
      for (const [ids, accord] of [[h.retenues || [], true], [h.ecartees || [], false]]) {
        for (const id of ids) {
          const m = infos(id);
          compter(global, m.candidat, m, accord);
          if (!parTheme.has(m.theme)) parTheme.set(m.theme, new Map());
          compter(parTheme.get(m.theme), m.candidat, m, accord);
        }
      }
    }
    const trier = (table) =>
      [...table.values()]
        .map((c) => ({ ...c, taux: c.accords / c.rencontrees, score: (c.accords + LISSAGE) / (c.rencontrees + 2 * LISSAGE) }))
        .sort((a, b) => b.score - a.score || b.rencontrees - a.rencontrees || a.candidat.localeCompare(b.candidat, "fr"));
    const themes = {};
    for (const [t, table] of parTheme) themes[t] = trier(table);
    return { global: trier(global), parTheme: themes };
  }

  const api = { CONFIG, feuilles, effetNon, nouvellePartie, repondre, dossierSuivant, affinites };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Moteur = api;
})(typeof window !== "undefined" ? window : globalThis);
