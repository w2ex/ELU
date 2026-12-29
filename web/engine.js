// Moteur du jeu : logique pure, sans DOM (utilisable dans le navigateur et sous Node pour les tests).
(function (root) {
  "use strict";

  const CONFIG = {
    valeurInitiale: 35, // valeur de départ des indicateurs…
    valeursInitiales: { popularite: 20 }, // …sauf ceux-ci
    pointsParUnite: 2, // points par unité d'impact d'une mesure (niveau de difficulté unique)
    plafondRefusPopularite: 2, // un « non » ne rapporte pas plus de 2 unités de popularité
    min: 0,
    max: 100,
    seuilAlerte: 10, // sous cette valeur, un indicateur déclenche l'alerte de son scénario de fin
    dossiersSeulParCandidat: 15, // mode jeu : dossiers disponibles par partie où un candidat est seul à s'exprimer (null = pas de limite)
    mode: "jeu", // "jeu" : campagne puis mandat, avec indicateurs ; "exploration" : ni indicateurs ni fin
    themes: null, // exploration : liste des thèmes de dossiers retenus (null = tous)
    // Mode jeu : une campagne, puis, si le joueur est élu, un mandat.
    // En campagne, les dossiers sont des promesses : seule la popularité bouge ; les autres effets
    // s'accumulent dans le programme. Au dernier tour de campagne, il faut atteindre le seuil de popularité.
    // `evenements` : nombre d'événements tirés au hasard dans la phase (hors conséquences différées).
    // `debat` : les derniers tours de la campagne forment le débat d'entre-deux-tours. Leurs effets sur la
    // popularité sont multipliés ; un verdict (gagné, nul, perdu) suit, selon le score cumulé en unités.
    campagne: {
      tours: 20, seuilPopularite: 50, evenements: 4,
      debat: { tours: 5, multiplicateur: 2, seuilVictoire: 3, seuilDefaite: -1 },
    },
    // `engagements` : promesses de campagne qui reviennent pendant le mandat, à la place de dossiers ordinaires.
    // Tenir une promesse applique ses effets (hors popularité, déjà comptée en campagne) et un bonus ;
    // la rompre coûte un malus de popularité, plus lourd pour une promesse faite pendant le débat.
    // Bonus et malus sont en points, comme les effets des événements.
    mandat: {
      tours: 30, evenements: 6,
      engagements: { nombre: 10, bonusTenue: 2, malusRompue: -6, malusRompueDebat: -10 },
    },
  };
  const POPULARITE = "popularite";
  // Les effets des événements, bonus et malus sont notés directement en points (facteur 1).
  const EN_POINTS = 1;

  /** Toutes les feuilles accessibles depuis un nœud. */
  function feuilles(node) {
    if (node.feuille) return [node.feuille];
    if (node.type === "oui_non") return feuilles(node.oui);
    return node.options.flatMap((o) => feuilles(o.suite));
  }

  /**
   * Effet d'un « non » : inverse de l'effet moyen des feuilles sous le nœud (en unités).
   * Si `iPopularite` est donné, le gain de popularité d'un refus est plafonné à `plafond`.
   */
  function effetNon(node, n, iPopularite = -1, plafond = Infinity) {
    const fs = feuilles(node.oui);
    const moy = new Array(n).fill(0);
    for (const f of fs) f.effet.forEach((v, i) => (moy[i] += v / fs.length));
    return moy.map((v, i) => (i === iPopularite ? Math.min(-v, plafond) : -v));
  }

  function melanger(arr, rng) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /**
   * Limite la place de chaque candidat dans une partie : parmi les dossiers où un seul candidat s'exprime, on en garde
   * `limite` au plus par candidat, tirés au sort. Les dossiers où plusieurs candidats s'expriment sont toujours gardés.
   */
  function echantillonner(dossiers, mesures, limite, rng) {
    if (limite == null || !mesures) return dossiers;
    const compte = {};
    const ecartes = new Set();
    melanger(dossiers, rng).forEach((dossier) => {
      const auteurs = new Set(feuilles(dossier.racine).flatMap((f) => f.mesures).map((id) => mesures[id].candidat));
      if (auteurs.size !== 1) return;
      const [candidat] = auteurs;
      compte[candidat] = (compte[candidat] || 0) + 1;
      if (compte[candidat] > limite) ecartes.add(dossier);
    });
    return dossiers.filter((d) => !ecartes.has(d));
  }

  function nouvellePartie(data, rng = Math.random, config = {}) {
    const cfg = { ...CONFIG, ...config };
    cfg.campagne = { ...CONFIG.campagne, ...config.campagne };
    cfg.campagne.debat = { ...CONFIG.campagne.debat, ...(config.campagne || {}).debat };
    cfg.mandat = { ...CONFIG.mandat, ...config.mandat };
    cfg.mandat.engagements = { ...CONFIG.mandat.engagements, ...(config.mandat || {}).engagements };
    const valeurs = {};
    data.indicateurs.forEach((k) => (valeurs[k] = cfg.valeursInitiales[k] ?? cfg.valeurInitiale));
    // En exploration, tous les dossiers sont proposés (dans un ordre aléatoire)
    const source = cfg.mode === "exploration" && cfg.themes ? data.dossiers.filter((d) => cfg.themes.includes(d.theme)) : data.dossiers;
    if (!source.length) throw new Error("Aucun dossier pour ces thèmes");
    const pioche = cfg.mode === "exploration" ? melanger(source, rng) : piocheJeu(data, cfg, rng);
    const etat = {
      cfg,
      indicateurs: data.indicateurs,
      valeurs,
      pioche,
      tour: 0, // nombre de dossiers traités
      dossier: pioche[0],
      noeud: pioche[0].racine,
      chemin: [], // libellés des réponses données dans le dossier en cours
      historique: [],
      statut: "en_cours", // en_cours | defaite | battu (élection perdue) | victoire (mandat achevé) | terminee (exploration)
      causeDefaite: null,
      phase: cfg.mode === "exploration" ? null : "campagne", // campagne | mandat
      programme: new Array(data.indicateurs.length).fill(0), // effets promis en campagne (en unités), pas encore appliqués
      election: null, // { popularite, seuil, elu } une fois la campagne terminée
      debat: { score: 0, verdict: null }, // score : somme des effets sur la popularité (en unités, avant multiplication)
      promesses: [], // mesures retenues en campagne : { id, dossier, titre, theme, decision, retenues, effet, debat, tour, statut }
      planEngagements: new Map(), // tour du mandat → promesse qui y revient
      // Événements (mode jeu seulement)
      rng,
      catalogue: cfg.mode === "jeu" ? data.evenements || [] : [],
      planEvenements: cfg.mode === "jeu" ? planifierEvenements(cfg, rng) : new Set(), // tours où un événement est tiré
      aSuivre: [], // conséquences différées : [{ id, tour }]
      drapeaux: {}, // décisions marquantes : nom → tour où le drapeau a été posé
      dejaVus: new Set(),
      file: [], // événements à présenter avant le dossier du tour
      evenement: null, // événement en attente de réaction (avant le dossier courant)
      scenariosFin: cfg.mode === "jeu" ? data.scenariosFin || [] : [],
      alertes: {}, // « phase:indicateur » → { scenario, tour } : scénario de fin annoncé, conservé jusqu'au bout
      fin: null, // scénario qui conclut la partie en cas de défaite
    };
    preparerTour(etat);
    return etat;
  }

  /** Le dossier peut-il faire bouger la popularité ? (au moins une de ses mesures la touche) */
  function touchePopularite(dossier, indicateurs) {
    const i = indicateurs.indexOf(POPULARITE);
    return feuilles(dossier.racine).some((f) => f.effet[i] !== 0);
  }

  /**
   * Dossiers du mode jeu : la campagne ne tire que des dossiers qui touchent la popularité (seul indicateur
   * qui y bouge) ; le mandat tire parmi tous les autres. Les dossiers disponibles sont d'abord tirés au sort pour
   * limiter les dossiers où un candidat est seul à s'exprimer (voir `echantillonner`). Un dossier ne revient pas d'une phase à l'autre.
   */
  function piocheJeu(data, cfg, rng) {
    const [utiles, autres] = [[], []];
    const disponibles = echantillonner(data.dossiers, data.mesures, cfg.dossiersSeulParCandidat, rng);
    melanger(disponibles, rng).forEach((d) => (touchePopularite(d, data.indicateurs) ? utiles : autres).push(d));
    const campagne = utiles.slice(0, cfg.campagne.tours);
    const mandat = melanger([...utiles.slice(cfg.campagne.tours), ...autres], rng).slice(0, cfg.mandat.tours);
    return [...campagne, ...mandat];
  }

  // --- Événements -------------------------------------------------------------
  /** Tours (indices globaux) où un événement aléatoire sera tiré : jamais au premier tour de la partie. */
  function planifierEvenements(cfg, rng) {
    const plage = (debut, fin) => Array.from({ length: Math.max(0, fin - debut) }, (_, i) => debut + i);
    const c = cfg.campagne.tours;
    const debutDebat = c - (cfg.campagne.debat.tours || 0); // pas d'événement aléatoire pendant le débat
    return new Set([
      ...melanger(plage(1, debutDebat), rng).slice(0, cfg.campagne.evenements),
      ...melanger(plage(c, c + cfg.mandat.tours), rng).slice(0, cfg.mandat.evenements),
    ]);
  }

  const phaseOk = (ev, phase) => ev.phase === "toutes" || ev.phase === phase;
  const evenementParId = (etat, id) => etat.catalogue.find((e) => e.id === id);

  /** Seuil du type "<40" ou ">60" appliqué à la valeur d'un indicateur. */
  function seuilAtteint(etat, k, regle) {
    const v = etat.valeurs[k];
    const n = Number(regle.slice(1));
    return regle[0] === "<" ? v < n : v > n;
  }

  /**
   * Conditions facultatives d'un événement :
   * { tours: [min, max] (rang dans la phase), seuils: { k: "<40" } (tous), un_seuil: { k: "<40" } (au moins un),
   *   drapeaux: [] (tous posés), sans: [] (aucun posé) }.
   */
  function conditionsRemplies(etat, ev) {
    const c = ev.conditions || {};
    const { rang } = tourDansPhase(etat);
    if (c.tours && (rang < c.tours[0] || rang > c.tours[1])) return false;
    if (!Object.entries(c.seuils || {}).every(([k, r]) => seuilAtteint(etat, k, r))) return false;
    const un = Object.entries(c.un_seuil || {});
    if (un.length && !un.some(([k, r]) => seuilAtteint(etat, k, r))) return false;
    if ((c.drapeaux || []).some((d) => !(d in etat.drapeaux))) return false;
    if ((c.sans || []).some((d) => d in etat.drapeaux)) return false;
    return true;
  }

  /** Tire un événement aléatoire admissible (pondéré par `poids`), ou null. Les événements `suite` ne sont jamais tirés. */
  function tirerEvenement(etat) {
    const admissibles = etat.catalogue.filter((ev) => !ev.suite && !ev.automatique && disponible(etat, ev));
    const total = admissibles.reduce((s, ev) => s + (ev.poids || 1), 0);
    let r = etat.rng() * total;
    for (const ev of admissibles) if ((r -= ev.poids || 1) < 0) return ev;
    return null;
  }

  /** Événement de la bonne phase, pas encore vu (s'il est unique) et dont les conditions sont remplies. */
  function disponible(etat, ev) {
    return phaseOk(ev, etat.phase) && !(ev.unique !== false && etat.dejaVus.has(ev.id)) && conditionsRemplies(etat, ev);
  }

  /**
   * Événement automatique : il survient, hors quota, quand ses conditions sont remplies, avec la probabilité
   * `automatique` à chaque tour. Un seul par tour, pour éviter l'avalanche.
   */
  function evenementAutomatique(etat) {
    for (const ev of melanger(etat.catalogue.filter((e) => e.automatique && !e.suite), etat.rng)) {
      if (disponible(etat, ev) && etat.rng() < ev.automatique) return ev;
    }
    return null;
  }

  // --- Scénarios de fin ---------------------------------------------------------
  const cleAlerte = (etat, k) => `${etat.phase}:${k}`;
  const scenariosPour = (etat, k) => etat.scenariosFin.filter((s) => s.indicateur === k && s.phase === etat.phase);

  /**
   * Un indicateur ne peut pas tomber à 0 sans que le joueur ait été alerté : tant que l'alerte n'a pas eu lieu,
   * il s'arrête juste au-dessus. Au tour de l'alerte, les événements ne peuvent pas non plus conclure la partie :
   * le joueur tranche au moins un dossier après avoir été prévenu.
   */
  function protege(etat, k, parEvenement) {
    if (!scenariosPour(etat, k).length) return false;
    const alerte = etat.alertes[cleAlerte(etat, k)];
    return !alerte || (parEvenement && alerte.tour === etat.tour);
  }

  /**
   * Alertes des indicateurs passés sous le seuil, sous forme d'événements subis sans effet. Le scénario est tiré
   * au sort une fois pour toutes. Le débat n'est pas interrompu : l'indicateur y reste protégé.
   */
  function nouvellesAlertes(etat) {
    if (enDebat(etat)) return [];
    return etat.indicateurs.flatMap((k) => {
      const possibles = scenariosPour(etat, k);
      if (etat.valeurs[k] >= etat.cfg.seuilAlerte || !possibles.length || etat.alertes[cleAlerte(etat, k)]) return [];
      const scenario = possibles[Math.floor(etat.rng() * possibles.length)];
      etat.alertes[cleAlerte(etat, k)] = { scenario, tour: etat.tour };
      return [{
        id: `alerte-${scenario.id}`, alerte: k, phase: etat.phase, type: "subi", ...scenario.alerte,
        options: [{ libelle: "Continuer", effet: etat.indicateurs.map(() => 0) }],
      }];
    });
  }

  /**
   * Prépare les événements du tour courant : alertes de fin, conséquences arrivées à échéance, événement automatique,
   * puis événement aléatoire prévu.
   */
  function preparerTour(etat) {
    if (etat.cfg.mode !== "jeu") return;
    const file = [];
    // Pendant le débat, rien ne vient l'interrompre : seule sa carte d'ouverture, au premier tour
    if (enDebat(etat)) {
      const ouverture = etat.tour === debutDebat(etat) && evenementSysteme(etat, "debut_debat");
      etat.file = ouverture ? [ouverture] : [];
      etat.evenement = etat.file[0] || null;
      return;
    }
    etat.aSuivre = etat.aSuivre.filter((s) => {
      const ev = evenementParId(etat, s.id);
      if (s.tour > etat.tour || !phaseOk(ev, etat.phase)) return true; // pas encore : on attend la bonne phase
      file.push(ev);
      return false;
    });
    file.unshift(...nouvellesAlertes(etat));
    const auto = evenementAutomatique(etat);
    if (auto) file.push(auto);
    if (etat.planEvenements.has(etat.tour)) {
      const ev = tirerEvenement(etat);
      if (ev && !file.includes(ev)) file.push(ev);
    }
    etat.file = file;
    etat.evenement = file[0] || null;
  }

  /**
   * Programme une conséquence différée : { delai: [min, max], probabilite, parmi: [{ id, poids }] }.
   * Un délai de 0 la présente tout de suite, avant le dossier du tour.
   */
  function programmerSuite(etat, d) {
    if (etat.rng() >= (d.probabilite ?? 1)) return;
    const parmi = d.parmi;
    const total = parmi.reduce((s, x) => s + (x.poids || 1), 0);
    let r = etat.rng() * total;
    const choisi = parmi.find((x) => (r -= x.poids || 1) < 0) || parmi[parmi.length - 1];
    const [a, b] = d.delai;
    const tour = etat.tour + a + Math.floor(etat.rng() * (b - a + 1));
    const ev = evenementParId(etat, choisi.id);
    if (tour <= etat.tour && phaseOk(ev, etat.phase)) {
      etat.file.unshift(ev); // conséquence immédiate : elle passe avant les autres événements du tour
      etat.evenement = ev;
    } else {
      etat.aSuivre.push({ id: choisi.id, tour });
    }
  }

  /**
   * Réagit à l'événement en attente. Pour un événement « subi », `choix` est ignoré.
   * Renvoie { evenement, option, delta }.
   */
  function reagir(etat, choix) {
    if (etat.statut !== "en_cours") throw new Error("Partie terminée");
    const ev = etat.evenement;
    if (!ev) throw new Error("Aucun événement en attente");
    const option = ev.options[ev.type === "subi" ? 0 : choix];
    if (!option) throw new Error("Option inconnue");
    etat.dejaVus.add(ev.id);
    etat.file.shift();
    etat.evenement = etat.file[0] || null;
    // Effet en points ; un événement de campagne ne touche que la popularité
    const delta = appliquer(etat, option.effet, false, EN_POINTS, true);
    (option.drapeaux || []).forEach((d) => (etat.drapeaux[d] = etat.tour));
    if (option.declenche) programmerSuite(etat, option.declenche);
    etat.historique.push({
      type: "evenement", evenement: ev.id, titre: ev.titre, chemin: [],
      decision: ev.alerte ? "Alerte" : ev.type === "subi" ? "Événement" : option.libelle,
      retenues: [], ecartees: [], delta, phase: etat.phase,
    });
    let election = null;
    // Le verdict du débat clôt la campagne
    if (!verifierDefaite(etat) && (ev.systeme || "").startsWith("debat_") && ev.systeme !== "debut_debat") election = cloreCampagne(etat);
    if (etat.statut === "en_cours" && !election) {
      etat.file.unshift(...nouvellesAlertes(etat)); // l'événement a pu faire passer un indicateur sous le seuil
      etat.evenement = etat.file[0] || null;
    }
    return { evenement: ev, option, delta, election };
  }

  // --- Débat d'entre-deux-tours ------------------------------------------------
  const debutDebat = (etat) => etat.cfg.campagne.tours - (etat.cfg.campagne.debat.tours || 0);
  const evenementSysteme = (etat, nom) => etat.catalogue.find((e) => e.systeme === nom) || null;

  /** Le tour courant fait-il partie du débat d'entre-deux-tours ? */
  function enDebat(etat) {
    return etat.cfg.mode === "jeu" && etat.phase === "campagne" && !etat.election
      && (etat.cfg.campagne.debat.tours || 0) > 0 && etat.tour >= debutDebat(etat) && etat.tour < etat.cfg.campagne.tours;
  }

  /** Verdict du débat d'après le score cumulé : "gagne", "nul" ou "perdu". */
  function verdictDebat(etat) {
    const { seuilVictoire, seuilDefaite } = etat.cfg.campagne.debat;
    const s = etat.debat.score;
    return s >= seuilVictoire ? "gagne" : s <= seuilDefaite ? "perdu" : "nul";
  }

  /** Défaite si un indicateur atteint le minimum (mode jeu). Renvoie true si la partie s'arrête. */
  function verifierDefaite(etat) {
    const tombe = etat.cfg.mode === "jeu" && etat.indicateurs.find((k) => etat.valeurs[k] <= etat.cfg.min);
    if (!tombe) return false;
    etat.statut = "defaite";
    etat.causeDefaite = tombe;
    etat.fin = (etat.alertes[cleAlerte(etat, tombe)] || {}).scenario || null;
    etat.evenement = null;
    return true;
  }

  /** Nombre de tours de la phase en cours et rang du tour courant dans cette phase (à partir de 1). */
  function tourDansPhase(etat) {
    const c = etat.cfg.campagne.tours;
    if (etat.phase === "mandat") return { rang: Math.min(etat.tour - c + 1, etat.cfg.mandat.tours), total: etat.cfg.mandat.tours };
    if (etat.phase === "campagne") return { rang: Math.min(etat.tour + 1, c), total: c };
    return { rang: Math.min(etat.tour + 1, etat.pioche.length), total: etat.pioche.length };
  }

  /**
   * Applique un effet (en unités) et renvoie les variations réellement appliquées (en points).
   * En campagne, seule la popularité bouge : si `promesse`, les autres effets vont au programme,
   * sinon (événement) ils sont ignorés.
   * `facteur` : points par unité d'effet (par défaut pointsParUnite, pour les mesures).
   * Un indicateur protégé (voir `protege`) s'arrête un point au-dessus du minimum.
   */
  function appliquer(etat, effet, promesse = true, facteur = etat.cfg.pointsParUnite, parEvenement = false) {
    const delta = {};
    if (etat.cfg.mode === "exploration") {
      etat.indicateurs.forEach((k) => (delta[k] = 0));
      return delta;
    }
    const campagne = etat.phase === "campagne";
    etat.indicateurs.forEach((k, i) => {
      const avant = etat.valeurs[k];
      // Promesse de campagne : l'effet sur les autres indicateurs ne vaut que si la mesure est appliquée
      if (campagne && k !== POPULARITE) {
        if (promesse) etat.programme[i] += effet[i];
        delta[k] = 0;
        return;
      }
      const plancher = protege(etat, k, parEvenement) ? etat.cfg.min + 1 : etat.cfg.min;
      const apres = Math.min(etat.cfg.max, Math.max(plancher, avant + Math.round(effet[i] * facteur)));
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
    const debat = enDebat(etat);
    // Une mesure retenue en campagne devient une promesse (un statu quo n'engage à rien)
    if (etat.cfg.mode === "jeu" && etat.phase === "campagne" && retenues.length) {
      const { rang } = tourDansPhase(etat);
      etat.promesses.push({
        id: `P${etat.promesses.length + 1}`, dossier: etat.dossier.id, titre: etat.dossier.titre, theme: etat.dossier.theme,
        decision, retenues, effet: effet.slice(), debat, tour: rang, statut: "non_abordee",
      });
    }
    if (debat) {
      // Annonce faite en direct à une heure de grande écoute : l'effet sur la popularité est multiplié
      const i = etat.indicateurs.indexOf(POPULARITE);
      etat.debat.score += effet[i];
      effet = effet.map((v, k) => (k === i ? v * etat.cfg.campagne.debat.multiplicateur : v));
    }
    const delta = appliquer(etat, effet);
    etat.historique.push({
      dossier: etat.dossier.id,
      titre: etat.dossier.titre,
      chemin: etat.chemin.slice(),
      decision,
      retenues,
      ecartees,
      delta,
      phase: etat.phase,
      debat,
    });
    return { decision, delta, retenues, ecartees, election: avancer(etat, debat) };
  }

  /** Fin de tour : passe au tour suivant et vérifie défaite, fin de campagne ou fin de partie. Renvoie l'élection éventuelle. */
  function avancer(etat, debat = false) {
    etat.tour += 1;
    etat.noeud = null; // dossier clos : plus de réponse possible avant dossierSuivant()
    const jeu = etat.cfg.mode === "jeu";
    let election = null;
    if (verifierDefaite(etat)) {
      // partie perdue
    } else if (jeu && etat.phase === "campagne" && etat.tour >= etat.cfg.campagne.tours) {
      // Fin du débat : la carte du verdict passe avant le soir d'élection
      const carte = debat && evenementSysteme(etat, `debat_${verdictDebat(etat)}`);
      if (carte) {
        etat.debat.verdict = verdictDebat(etat);
        etat.file = [carte];
        etat.evenement = carte;
      } else {
        election = cloreCampagne(etat);
      }
    } else if (etat.tour >= etat.pioche.length) {
      etat.statut = jeu ? "victoire" : "terminee";
    }
    return election;
  }

  /**
   * Fin de campagne : le joueur est élu si sa popularité atteint le seuil.
   * La phase reste « campagne » jusqu'à dossierSuivant(), qui ouvre le mandat.
   */
  function cloreCampagne(etat) {
    const seuil = etat.cfg.campagne.seuilPopularite;
    const popularite = etat.valeurs[POPULARITE];
    etat.election = { popularite, seuil, elu: popularite >= seuil };
    if (!etat.election.elu) etat.statut = "battu";
    else if (etat.cfg.mandat.tours <= 0) etat.statut = "victoire";
    else planifierEngagements(etat);
    return etat.election;
  }

  // --- Engagements --------------------------------------------------------------
  /** Choisit les promesses qui reviendront pendant le mandat (celles du débat d'abord) et leurs tours. */
  function planifierEngagements(etat) {
    const n = Math.min(etat.cfg.mandat.engagements.nombre, etat.promesses.length, etat.cfg.mandat.tours);
    const [debat, autres] = [[], []];
    melanger(etat.promesses, etat.rng).forEach((p) => (p.debat ? debat : autres).push(p));
    const choisies = [...debat, ...autres].slice(0, n);
    const c = etat.cfg.campagne.tours;
    const tours = melanger(Array.from({ length: etat.cfg.mandat.tours }, (_, i) => c + i), etat.rng).slice(0, n);
    choisies.forEach((p, i) => etat.planEngagements.set(tours[i], p));
  }

  /** Dossier d'engagement : une seule question, tenir ou rompre la promesse. */
  function dossierEngagement(p) {
    return {
      id: `engagement-${p.id}`, titre: p.titre, theme: p.theme, engagement: p,
      racine: { type: "oui_non", question: `Pendant la campagne, vous avez promis : « ${p.decision} ». Tenez-vous cette promesse ?`,
        oui: { feuille: { libelle: p.decision, mesures: p.retenues, effet: p.effet } } },
    };
  }

  /** Réponse à un engagement : "oui" = tenir, "non" = rompre. */
  function repondreEngagement(etat, reponse) {
    const p = etat.dossier.engagement;
    const cfg = etat.cfg.mandat.engagements;
    const tenue = reponse === "oui";
    const i = etat.indicateurs.indexOf(POPULARITE);
    // Effets de la mesure, sans la popularité (déjà gagnée en campagne)
    const d1 = appliquer(etat, tenue ? p.effet.map((v, k) => (k === i ? 0 : v)) : p.effet.map(() => 0));
    const points = tenue ? cfg.bonusTenue : p.debat ? cfg.malusRompueDebat : cfg.malusRompue;
    const d2 = appliquer(etat, etat.indicateurs.map((k) => (k === POPULARITE ? points : 0)), false, EN_POINTS);
    const delta = {};
    etat.indicateurs.forEach((k) => (delta[k] = d1[k] + d2[k]));
    p.statut = tenue ? "tenue" : "rompue";
    const decision = tenue ? "Promesse tenue" : "Promesse rompue";
    etat.chemin.push(tenue ? "Oui" : "Non");
    etat.historique.push({
      type: "engagement", dossier: etat.dossier.id, titre: p.titre, chemin: etat.chemin.slice(), decision,
      retenues: tenue ? p.retenues : [], ecartees: tenue ? [] : p.retenues, delta, phase: etat.phase, promesse: p,
    });
    return { decision, delta, retenues: tenue ? p.retenues : [], ecartees: tenue ? [] : p.retenues, promesse: p, tenue, election: avancer(etat) };
  }

  /** Passe au dossier suivant (à appeler après l'affichage du résultat). */
  function dossierSuivant(etat) {
    if (etat.statut !== "en_cours" || etat.evenement) return; // un événement (verdict du débat) doit d'abord être traité
    if (etat.phase === "campagne" && etat.election) etat.phase = "mandat"; // lendemain d'élection
    const p = etat.planEngagements.get(etat.tour);
    etat.dossier = p ? dossierEngagement(p) : etat.pioche[etat.tour]; // un engagement prend la place du dossier
    etat.noeud = etat.dossier.racine;
    etat.chemin = [];
    preparerTour(etat);
  }

  /**
   * Répond au nœud courant.
   * - nœud oui_non : reponse = "oui" | "non"
   * - nœud choix   : reponse = 0 | 1 (indice de l'option)
   * Renvoie null si le dossier continue, sinon { decision, delta, retenues, ecartees }.
   */
  function repondre(etat, reponse) {
    if (etat.statut !== "en_cours") throw new Error("Partie terminée");
    if (etat.evenement) throw new Error("Un événement attend une réaction");
    if (!etat.noeud) throw new Error("Dossier déjà tranché : appeler dossierSuivant()");
    if (etat.dossier.engagement) return repondreEngagement(etat, reponse);
    const n = etat.noeud;
    let suite;
    if (n.type === "oui_non") {
      if (reponse === "non") {
        etat.chemin.push("Non");
        const ecartees = feuilles(n.oui).flatMap((f) => f.mesures);
        return terminerDossier(etat, "Statu quo : ne rien changer", effetNon(n, etat.indicateurs.length, etat.indicateurs.indexOf(POPULARITE), etat.cfg.plafondRefusPopularite), [], ecartees);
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

  const api = { CONFIG, feuilles, echantillonner, effetNon, nouvellePartie, repondre, reagir, dossierSuivant, tourDansPhase, enDebat, affinites };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Moteur = api;
})(typeof window !== "undefined" ? window : globalThis);
