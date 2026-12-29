// Interface du jeu : affichage et interactions. La logique est dans engine.js.
(function () {
  "use strict";

  const NOMS = {
    budget: "Budget",
    popularite: "Popularité",
    economie: "Économie",
    cohesion_sociale: "Cohésion sociale",
    securite_defense: "Sécurité / Défense",
    environnement: "Écologie",
  };
  // Sur téléphone, seuls ces noms tiennent sous les anneaux
  const NOMS_COURTS = { cohesion_sociale: "Cohésion", securite_defense: "Sécurité" };
  // Icône de chaque indicateur, au centre de son anneau (24 × 24)
  const ICONES = {
    budget: '<path d="M18 6.5a7 7 0 1 0 0 11M4 10.3h9.5M4 13.7h9.5"/>',
    popularite: '<path d="M12 20S3.5 15 3.5 9A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2c0 6-8.5 11-8.5 11z"/>',
    economie: '<path d="M3 20h18M6 20v-6M11 20V9M16 20V4"/>',
    cohesion_sociale: '<circle cx="8.5" cy="8" r="3"/><circle cx="16" cy="9" r="2.5"/><path d="M2.5 19c0-4 2.5-6 6-6s6 2 6 6M16 14c3.5 0 5.5 2 5.5 5"/>',
    securite_defense: '<path d="M12 3l7.5 3v5.5c0 5-3.5 8-7.5 9.5-4-1.5-7.5-4.5-7.5-9.5V6z"/>',
    environnement: '<path d="M5 19C5 9 11 4 20 4c0 9-5 14-12 14M5 21c1-5 4-8 8-10"/>',
  };
  const $ = (id) => document.getElementById(id);
  const ecrans = ["ecran-accueil", "ecran-themes", "ecran-dossier", "ecran-mesure", "ecran-fin"];
  const STATUTS = {
    programme_officiel: "Programme officiel",
    declaration: "Déclaration rapportée par la presse",
    retiree: "Mesure abandonnée par le candidat",
  };
  // Thèmes des dossiers : couleur du liseré des cartes, encre de l'icône posée sur cette couleur, tracé de l'icône (24 × 24).
  // Choix sans lien avec les couleurs des partis (COULEURS_PARTIS, réservées au bilan).
  const THEMES = {
    "Économie": { couleur: "#6cc0f5", encre: "#000", icone: '<path d="M3 17l6-6 4 4 8-9"/><path d="M15 6h6v6"/>' }, // bleu clair, courbe
    "Fiscalité": { couleur: "#1d46b8", encre: "#fff", icone: '<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>' }, // bleu foncé, pourcentage
    "Budget et dette": { couleur: "#8a4be0", encre: "#fff", icone: '<path d="M12 3v9h9"/><circle cx="12" cy="12" r="9"/><path d="M12 12l-6 6.5"/>' }, // violet, camembert
    "Travail et emploi": { couleur: "#8f1218", encre: "#fff", icone: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M8.5 8V4h7v4M3 13.5h18"/>' }, // rouge foncé, mallette
    "Retraites": { couleur: "#a3a8b0", encre: "#000", icone: '<path d="M6 3h12M6 21h12"/><path d="M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/>' }, // gris, sablier
    "Pouvoir d'achat et social": { couleur: "#f79ac6", encre: "#000", icone: '<path d="M2 4h3l3 11h10l3-8H6"/><circle cx="9" cy="19.5" r="1.5"/><circle cx="17" cy="19.5" r="1.5"/>' }, // rose, chariot
    "Santé": { couleur: "#f4655f", encre: "#000", icone: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>' }, // rouge clair, croix
    "Éducation": { couleur: "#f28a1c", encre: "#000", icone: '<path d="M12 4L1.5 9.5 12 15l10.5-5.5z"/><path d="M6 12v5c3.5 3 8.5 3 12 0v-5M22.5 9.5V16"/>' }, // orange, toque
    "Sécurité et justice": { couleur: "#000000", encre: "#fff", icone: '<path d="M12 3v18M7 21h10M4 6h16"/><path d="M5 6l-3 8h6zM19 6l-3 8h6z"/>' }, // noir, balance
    "Immigration": { couleur: "#7d4a24", encre: "#fff", icone: '<rect x="4" y="2.5" width="16" height="19" rx="2"/><circle cx="12" cy="10" r="4"/><path d="M8.5 17.5h7"/>' }, // marron, passeport
    "Défense": { couleur: "#555b66", encre: "#fff", icone: '<path d="M12 2.5l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z"/>' }, // gris foncé, bouclier
    "Agriculture": { couleur: "#17693a", encre: "#fff", icone: '<path d="M12 22V10"/><path d="M12 10c0-4 3-7 8-7 0 5-3 7-8 7zM12 15c0-3.5-3-6-8-6 0 4.5 3 6 8 6z"/>' }, // vert foncé, pousse
    "Énergie et climat": { couleur: "#7fd45a", encre: "#000", icone: '<path d="M13.5 2L4 14h7l-1 8 10-13h-7z"/>' }, // vert clair, éclair
    "Logement": { couleur: "#f7dc2e", encre: "#000", icone: '<path d="M2.5 11.5L12 3l9.5 8.5"/><path d="M5 9.5V21h14V9.5M10 21v-6h4v6"/>' }, // jaune, maison
    "Institutions": { couleur: "#c39a2e", encre: "#000", icone: '<path d="M3 9l9-6 9 6zM3 21h18M6 12v6M10 12v6M14 12v6M18 12v6"/>' }, // doré, monument à colonnes
    "Europe et international": { couleur: "#12b5ab", encre: "#000", icone: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><ellipse cx="12" cy="12" rx="4" ry="9"/>' }, // turquoise, globe
    "Numérique": { couleur: "#e9ecf2", encre: "#000", icone: '<rect x="6" y="6" width="12" height="12" rx="1.5"/><path d="M9.5 2v4M14.5 2v4M9.5 18v4M14.5 18v4M2 9.5h4M2 14.5h4M18 9.5h4M18 14.5h4"/>' }, // blanc argenté, puce
    "Culture et société": { couleur: "#cf2fc0", encre: "#fff", icone: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>' }, // magenta, note de musique
  };
  // Événements : pas de thème ni de liseré, seulement une icône (cloche) au violet de leur carte
  const EVENEMENT = { couleur: "#b99af0", encre: "#000", icone: '<path d="M6 16V10a6 6 0 0 1 12 0v6l2 2H4z"/><path d="M10 21h4M12 4V2"/>' };
  // Alerte et fin d'un scénario catastrophe : carte rouge sombre, triangle de danger
  const CATASTROPHE = { couleur: "#ff8a80", encre: "#000", icone: '<path d="M12 3.5L2 20.5h20z"/><path d="M12 10v5M12 17.4v.2"/>' };
  // Mandat mené à son terme : carte dorée, coupe
  const VICTOIRE = { couleur: "#f0c75e", encre: "#000", icone: '<path d="M7 3.5h10V9a5 5 0 0 1-10 0z"/><path d="M7 5H3.5c0 3.5 1.5 5 4 5.5M17 5h3.5c0 3.5-1.5 5-4 5.5M12 14v4M8 20.5h8M9.5 18h5"/>' };
  const CARTE_VICTOIRE = {
    etiquette: "Fin du mandat · Victoire",
    titre: "La passation de pouvoir",
    texte: "Dans la cour de l'Élysée, la garde républicaine vous rend les honneurs une dernière fois. Vous transmettez les codes nucléaires à la personne qui vous succède, puis vous franchissez les grilles à pied. Vous avez traversé les crises, le pays est toujours debout et votre mandat entre dans l'histoire.",
    habillage: VICTOIRE,
  };
  // Soir d'élection : carte purement textuelle, selon le résultat
  const CARTES_ELECTION = {
    elu: {
      etiquette: "Soir d'élection",
      titre: "Vous remportez l'élection",
      texte: "Il est 20 heures. Votre visage s'affiche sur tous les écrans du pays et la foule laisse éclater sa joie. La France vous a choisi pour la diriger. Demain, vous entrerez à l'Élysée.",
      habillage: EVENEMENT,
      bouton: "Entrer à l'Élysée",
      tampon: "Élysée",
      confettis: true,
    },
    battu: {
      etiquette: "Soir d'élection",
      titre: "Vous perdez l'élection",
      texte: "Il est 20 heures. Le visage qui s'affiche sur les écrans n'est pas le vôtre. À votre quartier général, les drapeaux retombent et les militants se taisent. Vous montez une dernière fois à la tribune pour reconnaître votre défaite. L'Élysée attendra.",
      habillage: EVENEMENT,
    },
  };
  // Prise de fonction, après l'élection remportée : ouvre le mandat, hors du moteur comme CARTE_INTRO
  const CARTE_INVESTITURE = {
    etiquette: "Prise de fonction",
    titre: "Votre premier jour à l'Élysée",
    texte: "Vous remontez le tapis rouge de la cour d'honneur. On vous confie les codes nucléaires, puis vingt et un coups de canon résonnent dans Paris. Les portes se referment, le silence retombe. Sur votre bureau, une pile de dossiers vous attend déjà.",
    regle: "Désormais, vos décisions agissent sur les six indicateurs. Si l'un d'eux tombe à 0, votre mandat s'arrête. Et certaines de vos promesses vont se rappeler à vous.",
    bouton: "Ouvrir le premier dossier",
    tampon: "Premier dossier", // court : sur téléphone, il ne doit pas cacher les anneaux
    type: "subi",
  };
  // Carte d'ouverture du mode jeu : elle pose le contexte, hors du moteur (ni tour, ni effet, ni historique)
  const CARTE_INTRO = {
    etiquette: "Début de la campagne",
    titre: "Votre candidature est lancée",
    texte: "Vous venez d'annoncer votre candidature devant la France entière. Faites-vous connaître et faites triompher vos idées pour atteindre la fonction suprême : la présidence de la République !",
    regle: "Sur chaque dossier, la France attend votre position. Vous allez devoir faire des choix. Prenez position en faisant glisser les cartes d'un côté ou de l'autre.",
    bouton: "Entrer en campagne",
    type: "subi",
  };
  let etat = null;

  function montrer(id) {
    ecrans.forEach((e) => ($(e).hidden = e !== id));
    // L'accueil a son propre titre : la marque de l'en-tête n'y est pas répétée
    $("marque").hidden = id === "ecran-accueil";
  }

  function el(tag, attrs = {}, ...enfants) {
    const n = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => (k === "class" ? (n.className = v) : n.setAttribute(k, v)));
    enfants.forEach((c) => n.append(c));
    return n;
  }

  /**
   * Liseré de la couleur du thème sur une carte, et étiquette « icône + thème · précision ».
   * Sans thème (événement), la carte garde son aspect propre et l'étiquette se réduit à l'icône (`sansTheme`) et à la précision.
   */
  function habillerCarte(carte, etiquette, theme, precision = "", sansTheme = EVENEMENT) {
    const t = theme ? THEMES[theme] : sansTheme;
    carte.classList.toggle("catastrophe", t === CATASTROPHE);
    carte.classList.toggle("victoire", t === VICTOIRE);
    carte.classList.toggle("a-theme", !!(theme && t));
    if (t) {
      carte.style.setProperty("--theme", t.couleur);
      carte.style.setProperty("--theme-encre", t.encre);
    }
    const contenu = [];
    if (t) {
      const icone = el("span", { class: "icone-theme", "aria-hidden": "true" });
      icone.innerHTML = `<svg viewBox="0 0 24 24">${t.icone}</svg>`;
      contenu.push(icone);
    }
    contenu.push([theme, precision].filter(Boolean).join(" · "));
    etiquette.replaceChildren(...contenu);
  }

  function arrondi(v) {
    return Math.round(v);
  }

  // --- Jauges ---------------------------------------------------------------
  function construireJauges() {
    const zone = $("jauges");
    zone.replaceChildren();
    etat.indicateurs.forEach((k) => {
      const anneau = el("div", { class: "anneau" });
      // pathLength = 100 : la longueur de l'arc est directement la valeur de l'indicateur
      anneau.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">
        <circle class="fond" cx="24" cy="24" r="20"/>
        <circle class="arc" cx="24" cy="24" r="20" pathLength="100" transform="rotate(-90 24 24)"/>
        <g class="icone" transform="translate(13.5 13.5) scale(.875)">${ICONES[k]}</g></svg>`;
      zone.append(
        el("div", { class: "jauge", id: `j-${k}`, role: "meter", "aria-label": NOMS[k], "aria-valuemin": "0", "aria-valuemax": "100" },
          anneau,
          el("div", { class: "jauge-nom", "aria-hidden": "true" },
            el("span", { class: "nom-long" }, NOMS[k]), el("span", { class: "nom-court" }, NOMS_COURTS[k] || NOMS[k])))
      );
    });
    // Repère du seuil d'élection sur l'anneau de popularité (pendant la campagne)
    const seuil = el("div", { class: "seuil", title: `Seuil d'élection : ${etat.cfg.campagne.seuilPopularite}` });
    seuil.style.transform = `rotate(${etat.cfg.campagne.seuilPopularite * 3.6}deg)`;
    $("j-popularite").querySelector(".anneau").append(seuil);
    zone.hidden = false;
    majJauges();
  }

  /** Pendant la campagne, les jauges autres que la popularité sont atténuées et le seuil est affiché. */
  function majPhase() {
    const campagne = etat.phase === "campagne";
    $("jauges").classList.toggle("phase-campagne", campagne);
    const s = $("j-popularite") && $("j-popularite").querySelector(".seuil");
    if (s) s.hidden = !campagne;
  }

  /** Ampleur d'une variation, en nombre de chevrons : 1 à 3 points, 4 à 7, 8 et plus. */
  const ampleur = (d) => (Math.abs(d) >= 8 ? 3 : Math.abs(d) >= 4 ? 2 : 1);

  /** Chevrons empilés, vers le haut (hausse) ou vers le bas (baisse). */
  function chevrons(d) {
    const n = ampleur(d);
    const [pointe, base] = d > 0 ? [1.5, 5.5] : [5.5, 1.5];
    const trace = Array.from({ length: n }, (_, i) => `M1.5 ${base + 5 * i}L6.5 ${pointe + 5 * i}L11.5 ${base + 5 * i}`).join("");
    const h = 5 * n + 2;
    return `<svg viewBox="0 0 13 ${h}" style="aspect-ratio: 13 / ${h}"><path d="${trace}"/></svg>`;
  }

  /** Variations en toutes lettres, pour les lecteurs d'écran : « Budget : forte baisse ». */
  function annoncerVariations(delta) {
    const force = ["légère ", "forte ", "très forte "];
    $("annonce").textContent = etat.indicateurs.filter((k) => arrondi(delta[k]))
      .map((k) => `${NOMS[k]} : ${force[ampleur(delta[k]) - 1]}${delta[k] > 0 ? "hausse" : "baisse"}`).join(", ");
  }

  /** Retire les badges et contours laissés par la décision précédente. */
  function effacerVariations() {
    $("annonce").textContent = "";
    document.querySelectorAll(".variation").forEach((b) => b.remove());
    document.querySelectorAll(".jauge").forEach((j) => j.classList.remove("touchee-hausse", "touchee-baisse", "flash-hausse", "flash-baisse"));
  }

  /** Met à jour les jauges ; si `delta` est fourni, anime les variations. */
  function exploration() {
    return etat && etat.cfg.mode === "exploration";
  }

  /**
   * En-tête : phase et tour. Sur la carte de détail d'un dossier (`apresDossier`), le moteur est déjà
   * passé au tour suivant : on affiche encore le tour qui vient d'être tranché.
   */
  function majCompteur(apresDossier = false) {
    let { rang, total } = Moteur.tourDansPhase(etat);
    const derniere = etat.historique[etat.historique.length - 1];
    // etat.tour compte les tours tranchés : c'est le rang, dans la phase, du dossier qui vient de l'être
    if (apresDossier && derniere) rang = Math.max(1, Math.min(etat.tour - (etat.phase === "mandat" ? etat.cfg.campagne.tours : 0), total));
    const debat = apresDossier ? !!(derniere && derniere.debat) : Moteur.enDebat(etat);
    if (exploration()) {
      $("tour").textContent = `Dossier ${rang} / ${total}`;
      return;
    }
    $("tour").replaceChildren(el("span", { class: "phase" }, etat.phase === "mandat" ? "Mandat" : "Campagne"), ` — tour ${rang} / ${total}`,
      debat ? el("span", { class: "phase-debat" }, " · Débat") : "");
  }

  function majJauges(delta, apresDossier = false) {
    majCompteur(apresDossier);
    if (exploration()) return; // pas d'indicateurs en mode Exploration
    majPhase();
    if (delta) annoncerVariations(delta);
    etat.indicateurs.forEach((k) => {
      const v = etat.valeurs[k];
      const j = $(`j-${k}`);
      const arc = j.querySelector(".arc");
      arc.style.strokeDasharray = `${Math.max(0, Math.min(100, v))} 100`;
      arc.style.opacity = v > 0 ? 1 : 0; // sinon, l'extrémité arrondie laisserait un point à 0
      j.setAttribute("aria-valuenow", String(arrondi(v)));
      j.classList.toggle("critique", v < etat.cfg.seuilAlerte);
      j.classList.toggle("danger", v <= 15);
      j.classList.toggle("alerte", v > 15 && v <= 30);

      // La valeur n'est pas affichée : seule la variation apparaît, jusqu'au dossier suivant.
      const d = delta ? arrondi(delta[k]) : 0;
      if (!d) return;
      // Badge de variation, visible jusqu'à effacerVariations()
      j.querySelectorAll(".variation").forEach((b) => b.remove());
      const badge = el("span", { class: `variation ${d > 0 ? "hausse" : "baisse"}`, "aria-hidden": "true" });
      badge.innerHTML = chevrons(d);
      j.querySelector(".anneau").append(badge);
      j.classList.add(d > 0 ? "touchee-hausse" : "touchee-baisse");
      // Éclair autour de l'anneau
      j.classList.remove("flash-hausse", "flash-baisse");
      void j.offsetWidth; // relance l'animation si elle était déjà en cours
      j.classList.add(d > 0 ? "flash-hausse" : "flash-baisse");
    });
  }


  // --- Dossier --------------------------------------------------------------
  // Choix proposés par la carte courante : glisser à gauche / à droite.
  // oui_non : gauche = Non, droite = Oui. choix : gauche = 1re option, droite = 2e option.
  let cote = { gauche: null, droite: null };
  let verrou = false; // empêche une double réponse pendant les transitions
  let carteEvenement = false; // la carte affichée est un événement (et non une question de dossier)
  let contexteEnCours = false; // une carte de contexte est affichée (début de campagne, prise de fonction)
  let derniereCarte = "dossier"; // nature de la dernière décision : "dossier" | "evenement"

  /** Affiche ce qui attend le joueur : un événement s'il y en a un, sinon la question du dossier. */
  function afficherTour() {
    if (!exploration()) majCompteur();
    if (etat.evenement) afficherEvenement();
    else afficherDossier();
  }

  /** Carte d'événement : même geste que les dossiers ; un événement subi se fait glisser d'un côté ou de l'autre. */
  function afficherEvenement(ev = etat.evenement) {
    carteEvenement = true;
    $("d-carte").classList.add("evenement");
    $("d-carte").classList.remove("debat", "engagement");
    habillerCarte($("d-carte"), $("d-theme"), null, etiquetteEvenement(ev), ev.alerte ? CATASTROPHE : EVENEMENT);
    $("d-titre").textContent = ev.titre;
    $("d-fil").replaceChildren();
    $("d-question").replaceChildren(ev.texte, ev.regle ? el("span", { class: "regle" }, ev.regle) : "");
    const subi = ev.type === "subi";
    const libelleSubi = ev.bouton || "Continuer";
    cote = subi
      ? { gauche: { libelle: libelleSubi, reponse: 0 }, droite: { libelle: libelleSubi, reponse: 0 } }
      : { gauche: { libelle: ev.options[0].libelle, reponse: 0 }, droite: { libelle: ev.options[1].libelle, reponse: 1 } };
    $("d-carte").querySelector(".tampon-gauche").textContent = ev.tampon || cote.gauche.libelle;
    $("d-carte").querySelector(".tampon-droite").textContent = ev.tampon || cote.droite.libelle;
    $("d-reponses").replaceChildren(...(subi
      ? [bouton(`${libelleSubi} →`, () => carteDossier.jeter("droite"), "droite")]
      : [bouton(`← ${cote.gauche.libelle}`, () => carteDossier.jeter("gauche"), "gauche"),
         bouton(`${cote.droite.libelle} →`, () => carteDossier.jeter("droite"), "droite")]));
    $("d-reponses").classList.toggle("unique", subi);
    carteDossier.reinitialiser();
    montrer("ecran-dossier");
    $("d-carte").focus({ preventScroll: true });
  }

  function afficherDossier() {
    carteEvenement = false;
    $("d-carte").classList.remove("evenement");
    $("d-reponses").classList.remove("unique");
    const d = etat.dossier;
    const n = etat.noeud;
    const debat = Moteur.enDebat(etat);
    $("d-carte").classList.toggle("debat", debat);
    habillerCarte($("d-carte"), $("d-theme"), d.theme, d.engagement ? "Engagement de campagne" : debat ? "Débat d'entre-deux-tours" : "");
    $("d-titre").textContent = d.titre;
    $("d-fil").replaceChildren(...etat.chemin.map((c) => el("li", {}, c)));
    $("d-question").textContent = n.question;

    const p = d.engagement;
    $("d-carte").classList.toggle("engagement", !!p);
    if (p) {
      // Engagement : rappel de la promesse, sans le nom du candidat (déjà révélé en campagne, inutile ici)
      $("d-fil").replaceChildren(el("li", {}, `Promis au tour ${p.tour} de la campagne`), ...(p.debat ? [el("li", {}, "pendant le débat")] : []));
    }
    cote = p
      ? { gauche: { libelle: "Rompre", reponse: "non" }, droite: { libelle: "Tenir", reponse: "oui" } }
      : n.type === "oui_non"
        ? { gauche: { libelle: "Non", reponse: "non" }, droite: { libelle: "Oui", reponse: "oui" } }
        : { gauche: { libelle: n.options[0].libelle, reponse: 0 }, droite: { libelle: n.options[1].libelle, reponse: 1 } };
    $("d-carte").querySelector(".tampon-gauche").textContent = cote.gauche.libelle;
    $("d-carte").querySelector(".tampon-droite").textContent = cote.droite.libelle;

    // Boutons de secours (clic, lecteur d'écran) qui servent aussi de légende
    $("d-reponses").replaceChildren(
      bouton(`← ${cote.gauche.libelle}`, () => carteDossier.jeter("gauche"), "gauche"),
      bouton(`${cote.droite.libelle} →`, () => carteDossier.jeter("droite"), "droite"));

    carteDossier.reinitialiser();
    montrer("ecran-dossier");
    $("d-carte").focus({ preventScroll: true });
  }

  /** Bloque brièvement les réponses pour éviter qu'un double-clic réponde à la question suivante. */
  function verrouillerReponses(ms) {
    verrou = true;
    setTimeout(() => (verrou = false), ms);
  }

  function bouton(texte, action, sens) {
    const b = el("button", { class: `bouton ${sens || ""}`, type: "button" }, texte);
    b.addEventListener("click", action);
    if (sens) amorcerAuSurvol(b, () => carteDossier, sens);
    return b;
  }

  /** Survol (souris) ou focus (clavier) d'un bouton : la carte amorce le mouvement du côté indiqué. */
  function amorcerAuSurvol(b, carte, sens) {
    b.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && carte().apercu(sens));
    b.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && carte().apercu(null));
    b.addEventListener("focus", () => b.matches(":focus-visible") && carte().apercu(sens));
    b.addEventListener("blur", () => carte().apercu(null));
  }

  // --- Glisser les cartes ---------------------------------------------------
  const SEUIL = 0.28; // fraction de la largeur de la carte à dépasser pour valider
  const DEMARRAGE = 6; // px de déplacement avant de considérer qu'on glisse (sinon : simple clic, liens compris)

  /**
   * Rend une carte glissable vers la gauche ou la droite.
   * - ecran : id de l'écran où la carte est active (les flèches du clavier ne valent que là)
   * - action(sens) : appelée après la sortie de la carte, avec "gauche" ou "droite"
   * - entree : la touche Entrée vaut aussi validation (côté droit)
   * Renvoie { jeter(sens), reinitialiser() }.
   */
  const APERCU = 34; // px : amorce du mouvement montrée au survol
  const ZONE_SURVOL = 0.25; // fraction de la carte, de chaque côté, qui déclenche l'amorce au survol
  const INVITATION = { delai: 4000, duree: 2600, dx: 14, angle: 2.5 }; // carte au repos : inclinaison périodique (ms, px, degrés)
  const sansAnimation = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function glissable(carte, { ecran, action, entree = false, survol = false }) {
    const tGauche = carte.querySelector(".tampon-gauche");
    const tDroite = carte.querySelector(".tampon-droite");
    let apercuDx = 0; // décalage de l'amorce en cours (0 = carte au repos)

    /**
     * Invitation à glisser : tant que la carte est au repos, elle s'incline légèrement, un côté puis l'autre.
     * Le tampon de ce côté (« Oui », « Non »…) apparaît en même temps. Le premier côté est tiré au sort et les deux
     * reçoivent le même traitement, pour ne suggérer aucune réponse.
     */
    let minuterie = null;
    let inclinaisons = []; // animations en cours : la carte et son tampon
    let coteInvite = 1;
    function arreterInvitation() {
      clearTimeout(minuterie);
      inclinaisons.forEach((a) => a.cancel());
      inclinaisons = [];
    }
    function programmerInvitation() {
      arreterInvitation();
      if (sansAnimation) return;
      minuterie = setTimeout(() => {
        if ($(ecran).hidden) return; // reprise au prochain affichage de la carte (reinitialiser)
        if (!verrou && !depart && !apercuDx) {
          const { dx: x, angle, duree } = INVITATION;
          // Aller, courte pause le temps de lire le tampon, retour
          const animer = (cible, repos, penche) => cible.animate(
            [{ ...repos, easing: "ease-in-out" }, { ...penche, offset: 0.35 }, { ...penche, offset: 0.65, easing: "ease-in-out" }, repos], duree);
          inclinaisons = [
            animer(carte, { transform: "none" }, { transform: `translateX(${coteInvite * x}px) rotate(${coteInvite * angle}deg)` }),
            animer(coteInvite > 0 ? tDroite : tGauche, { opacity: 0 }, { opacity: 1 }),
          ];
          coteInvite = -coteInvite;
          inclinaisons[0].onfinish = programmerInvitation;
        } else programmerInvitation();
      }, INVITATION.delai);
    }

    function poserTampons(dx) {
      const p = Math.min(1, Math.abs(dx) / ((carte.offsetWidth || 320) * SEUIL));
      tDroite.style.opacity = dx > 0 ? p : 0;
      tGauche.style.opacity = dx < 0 ? p : 0;
    }
    function deplacer(dx) {
      carte.style.transform = dx ? `translateX(${dx}px) rotate(${dx / 18}deg)` : "";
      poserTampons(dx);
    }
    /**
     * Amorce le mouvement vers un côté ("gauche" | "droite"), ou revient au repos (null).
     * Sert au survol des boutons et des bords de la carte : indique ce que ferait le geste.
     */
    function apercu(sens) {
      if (verrou || depart || sansAnimation || $(ecran).hidden) return;
      const cible = sens === "droite" ? APERCU : sens === "gauche" ? -APERCU : 0;
      if (cible === apercuDx) return;
      apercuDx = cible;
      programmerInvitation(); // l'amorce remplace l'inclinaison en cours
      carte.style.transition = "transform .22s ease-out";
      deplacer(cible);
      // Tampon pleinement lisible, et non proportionnel au seuil
      if (cible) (cible > 0 ? tDroite : tGauche).style.opacity = 1;
    }
    function reinitialiser() {
      apercuDx = 0;
      carte.style.transition = "none";
      carte.style.opacity = "";
      deplacer(0);
      carte.classList.remove("entree");
      void carte.offsetWidth; // relance l'animation d'entrée
      carte.classList.add("entree");
      coteInvite = Math.random() < 0.5 ? 1 : -1;
      programmerInvitation();
    }
    function jeter(sens) {
      if (verrou || $(ecran).hidden) return;
      verrou = true;
      arreterInvitation();
      const signe = sens === "droite" ? 1 : -1;
      carte.style.transition = "transform .28s ease-in, opacity .28s ease-in";
      carte.style.transform = `translateX(${signe * window.innerWidth}px) rotate(${signe * 24}deg)`;
      carte.style.opacity = "0";
      poserTampons(signe * 1000);
      setTimeout(() => {
        verrou = false;
        action(sens);
      }, 280);
    }

    let depart = null;
    let dx = 0;
    let glisse = false;
    carte.addEventListener("pointerdown", (e) => {
      if (verrou || e.button > 0) return;
      depart = { x: e.clientX, id: e.pointerId };
      programmerInvitation();
      dx = 0;
      glisse = false;
    });
    carte.addEventListener("pointermove", (e) => {
      if (!depart || e.pointerId !== depart.id) return;
      dx = e.clientX - depart.x;
      if (!glisse && Math.abs(dx) < DEMARRAGE) return;
      if (!glisse) {
        glisse = true;
        apercuDx = 0;
        if (carte.setPointerCapture) carte.setPointerCapture(e.pointerId);
        carte.style.transition = "none";
        carte.classList.add("saisie");
      }
      deplacer(dx);
    });
    const relacher = (e) => {
      if (!depart || e.pointerId !== depart.id) return;
      depart = null;
      if (!glisse) return; // simple clic : on laisse passer (liens vers les sources)
      carte.classList.remove("saisie");
      if (Math.abs(dx) > carte.offsetWidth * SEUIL) return jeter(dx > 0 ? "droite" : "gauche");
      carte.style.transition = "transform .25s cubic-bezier(.2,.9,.3,1.3)"; // retour élastique
      deplacer(0);
    };
    carte.addEventListener("pointerup", relacher);
    carte.addEventListener("pointercancel", relacher);

    if (survol) {
      // Survol à la souris des bords gauche / droit : amorce du geste correspondant
      carte.addEventListener("pointermove", (e) => {
        if (depart || e.pointerType !== "mouse") return;
        const r = carte.getBoundingClientRect();
        const gauche = r.left - apercuDx; // position de la carte au repos (on ignore l'amorce en cours)
        const x = (e.clientX - gauche) / (r.width || 1);
        apercu(x < ZONE_SURVOL ? "gauche" : x > 1 - ZONE_SURVOL ? "droite" : null);
      });
      carte.addEventListener("pointerleave", (e) => {
        if (!depart && e.pointerType === "mouse") apercu(null);
      });
    }
    // Après un glisser, le navigateur émet un clic : on l'ignore pour ne pas ouvrir un lien par erreur
    carte.addEventListener("click", (e) => {
      if (glisse) {
        e.preventDefault();
        e.stopPropagation();
        glisse = false;
      }
    }, true);

    document.addEventListener("keydown", (e) => {
      if ($(ecran).hidden || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        jeter("droite");
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        jeter("gauche");
      } else if (entree && e.key === "Enter" && !(e.target instanceof HTMLAnchorElement)) {
        e.preventDefault();
        jeter("droite");
      }
    });
    return { jeter, reinitialiser, apercu };
  }

  let carteDossier = null; // initialisées au démarrage
  let carteMesure = null;

  /** Réaction à un événement : variations sur les jauges et carte de conséquence. */
  function reagir(r) {
    if (contexteEnCours) {
      contexteEnCours = false;
      afficherTour();
      return verrouillerReponses(350);
    }
    const res = Moteur.reagir(etat, r);
    derniereCarte = "evenement";
    if (res.evenement.alerte) return suivant(); // une alerte n'a ni effet ni conséquence à détailler
    majJauges(res.delta);
    afficherConsequence(res);
  }

  function etiquetteEvenement(ev) {
    if (ev.etiquette) return ev.etiquette;
    if (ev.alerte) return `Alerte · ${NOMS[ev.alerte]} au plus bas`;
    if ((ev.systeme || "").includes("debat")) return "Débat d'entre-deux-tours";
    return etat.phase === "campagne" ? "Événement de campagne" : "Événement";
  }

  function afficherConsequence({ evenement: ev, option, delta, election }) {
    electionEnAttente = !!election; // le verdict du débat clôt la campagne
    $("m-carte").classList.add("evenement");
    $("m-carte").classList.remove("debat");
    habillerCarte($("m-carte"), $("m-etiquette"), null, etiquetteEvenement(ev));
    $("m-titre").textContent = ev.type === "subi" ? ev.titre : option.libelle;
    const contenu = [];
    if (option.consequence) contenu.push(el("p", { class: "consequence" }, option.consequence));
    if (!Object.values(delta).some((d) => Math.round(d))) contenu.push(el("p", { class: "discret" }, "Aucun effet immédiat sur vos indicateurs."));
    if (ev.provisoire) contenu.push(el("p", { class: "note-campagne" }, "Événement provisoire, en attente du catalogue définitif."));
    $("m-contenu").replaceChildren(...contenu);
    finEnAttente = carteDeFin();
    const fin = etat.statut !== "en_cours" && !electionEnAttente && !finEnAttente;
    $("m-suivant").textContent = electionEnAttente ? "Soir d'élection" : fin ? "Voir le bilan" : finEnAttente || etat.evenement ? "Continuer" : "Voir le dossier";
    $("m-bilan").hidden = true;
    $("m-carte").querySelectorAll(".tampon").forEach((t) => (t.textContent = electionEnAttente ? "Élection" : fin ? "Bilan" : "Suivant"));
    carteMesure.reinitialiser();
    montrer("ecran-mesure");
    $("m-carte").focus({ preventScroll: true });
    verrouillerReponses(350);
  }

  function repondre(r) {
    const res = Moteur.repondre(etat, r);
    derniereCarte = "dossier";
    if (!res) return afficherDossier(); // sous-question
    majJauges(res.delta, true); // animation des jauges, en même temps que la carte
    afficherMesure(res);
  }

  // --- Carte de détail de la décision ---------------------------------------
  function domaine(url) {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return url;
    }
  }

  function dateLisible(d) {
    const [a, m, j] = (d || "").split("-");
    const mois = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
    if (!a) return "";
    if (!m) return a;
    return `${j ? Number(j) + " " : ""}${mois[Number(m) - 1]} ${a}`;
  }

  function lienSource(m) {
    const a = el("a", { href: m.source, target: "_blank", rel: "noopener noreferrer" }, domaine(m.source));
    const date = dateLisible(m.date);
    return el("p", { class: "source" }, "Source : ", a, date ? ` — ${date}` : "");
  }

  /** « candidature retirée », à la suite du nom d'un candidat qui ne se présente plus (sinon rien). */
  const estRetiree = (candidat) => candidat in (window.GAME_DATA.candidaturesRetirees || {});
  const mentionRetrait = (c) => (estRetiree(c.candidat) ? el("span", { class: "candidature-retiree" }, " candidature retirée") : "");

  /** Bloc détaillé d'une mesure retenue. */
  function blocRetenue(id) {
    const m = window.GAME_DATA.mesures[id];
    const bloc = el("section", { class: "bloc-mesure" },
      el("p", { class: "auteur" }, el("strong", {}, m.candidat), ` (${m.parti})`, mentionRetrait(m), el("span", { class: "statut" }, STATUTS[m.statut] || m.statut)),
      el("p", { class: "intitule" }, m.intitule));
    if (m.detail) bloc.append(el("p", { class: "detail" }, el("span", { class: "etiquette" }, "Précisions et chiffrage"), el("br"), m.detail));
    if (m.justification && !exploration()) bloc.append(el("p", { class: "detail" }, el("span", { class: "etiquette" }, "Pourquoi ces effets"), el("br"), m.justification));
    bloc.append(lienSource(m));
    return bloc;
  }

  /** Ligne compacte d'une mesure écartée. */
  function ligneEcartee(id) {
    const m = window.GAME_DATA.mesures[id];
    return el("li", {}, m.intitule, " — ", el("strong", {}, m.candidat), ` (${m.parti})`, mentionRetrait(m), " · ",
      el("a", { href: m.source, target: "_blank", rel: "noopener noreferrer" }, "source"));
  }

  /** Section « Et les autres candidats ? » : mesures des autres feuilles du dossier en cours. */
  function blocAutres(retenues) {
    const autres = Moteur.feuilles(etat.dossier.racine)
      .flatMap((f) => f.mesures)
      .filter((id) => !retenues.includes(id));
    const section = el("section", { class: "bloc-mesure autres" }, el("h3", {}, "Et les autres candidats ?"));
    if (autres.length) {
      section.append(el("ul", { class: "ecartees" }, ...autres.map(ligneEcartee)));
    } else {
      section.append(el("p", { class: "discret" }, "Aucun autre candidat ne propose de mesure sur ce dossier dans notre corpus."));
    }
    return section;
  }


  function afficherMesure(res) {
    $("m-carte").classList.remove("evenement");
    const contenu = $("m-contenu");
    const etiqueter = (precision) => habillerCarte($("m-carte"), $("m-etiquette"), etat.dossier.theme, precision);
    if (res.promesse) {
      const p = res.promesse;
      etiqueter(res.tenue ? "Promesse tenue" : "Promesse rompue");
      $("m-titre").textContent = p.decision;
      const explication = res.tenue
        ? `La mesure s'applique : ses effets touchent désormais vos indicateurs. Tenir parole vous fait gagner en popularité.`
        : p.debat
          ? "Vous renoncez à une promesse faite en direct pendant le débat : votre popularité chute lourdement."
          : "Vous renoncez à cette promesse : votre popularité en souffre.";
      contenu.replaceChildren(el("p", { class: "consequence" }, explication), ...p.retenues.map(blocRetenue));
    } else if (res.retenues.length) {
      etiqueter(res.retenues.length > 1 ? "Mesure retenue — proposée par plusieurs candidats" : "Mesure retenue");
      $("m-titre").textContent = res.decision;
      contenu.replaceChildren(...res.retenues.map(blocRetenue), blocAutres(res.retenues));
    } else {
      etiqueter("Statu quo");
      $("m-titre").textContent = "Vous avez écarté ce dossier";
      contenu.replaceChildren(
        el("p", { class: "discret" }, res.ecartees.length > 1 ? "Mesures proposées par les candidats sur ce sujet :" : "Mesure proposée :"),
        el("ul", { class: "ecartees" }, ...res.ecartees.map(ligneEcartee)));
    }
    const derniere = etat.historique[etat.historique.length - 1];
    $("m-carte").classList.toggle("debat", !!derniere.debat);
    if (derniere.debat) {
      contenu.append(el("p", { class: "note-campagne note-debat" },
        `Annonce faite en direct pendant le débat, reprise partout dans la presse : son effet sur votre popularité est multiplié par ${etat.cfg.campagne.debat.multiplicateur}.`));
    }
    const promesse = derniere.phase === "campagne";
    if (promesse) {
      contenu.append(el("p", { class: "note-campagne" }, res.retenues.length
        ? "Promesse de campagne : seul son effet sur votre popularité compte dès maintenant. Ses autres effets s'ajoutent à votre programme."
        : "En campagne, seul l'effet sur votre popularité compte dès maintenant."));
    }
    electionEnAttente = !!res.election;
    finEnAttente = carteDeFin();
    const fin = etat.statut !== "en_cours" && !electionEnAttente && !finEnAttente;
    const verdict = !fin && etat.evenement && (etat.evenement.systeme || "").startsWith("debat_");
    $("m-suivant").textContent = electionEnAttente ? "Soir d'élection" : fin ? "Voir le bilan" : finEnAttente ? "Continuer" : verdict ? "Verdict du débat" : exploration() ? "Continuer l'exploration" : "Dossier suivant";
    $("m-bilan").hidden = !exploration() || fin;
    $("m-carte").querySelectorAll(".tampon").forEach((t) => (t.textContent = electionEnAttente ? "Élection" : fin ? "Bilan" : "Suivant"));
    carteMesure.reinitialiser();
    montrer("ecran-mesure");
    $("m-carte").focus({ preventScroll: true });
    // Bref verrou : un double appui sur la réponse ne doit pas faire passer la carte
    verrouillerReponses(350);
  }

  let electionEnAttente = false; // la carte affichée est la dernière de la campagne
  let mandatEnAttente = false; // la carte affichée est celle de l'élection remportée
  let finEnAttente = null; // carte de fin (défaite ou victoire) à présenter avant le bilan

  /** Carte qui conclut la partie : dénouement du scénario annoncé par l'alerte, ou mandat mené à son terme. */
  function carteDeFin() {
    if (etat.statut === "victoire") return CARTE_VICTOIRE;
    if (etat.statut !== "defaite" || !etat.fin) return null;
    return { etiquette: `Fin de partie · ${NOMS[etat.fin.indicateur]} à 0`, ...etat.fin.fin, habillage: CATASTROPHE };
  }

  // --- Confettis (élection remportée) ---------------------------------------
  const CONFETTIS = { nombre: 160, duree: 6000, couleurs: ["#0055a4", "#ffffff", "#ef4135", "#f0c75e"] }; // tricolore et or
  let arreterConfettis = () => {};

  /** Pluie de confettis par-dessus la page, sans gêner les clics. Rien si le système demande de réduire les animations. */
  function lancerConfettis() {
    arreterConfettis();
    if (sansAnimation) return;
    const toile = el("canvas", { class: "confettis", "aria-hidden": "true" });
    document.body.append(toile);
    const ctx = toile.getContext("2d");
    const hasard = (a, b) => a + Math.random() * (b - a);
    const morceaux = Array.from({ length: CONFETTIS.nombre }, () => ({
      x: Math.random(), // fraction de la largeur
      depart: hasard(0, CONFETTIS.duree * 0.4), chute: hasard(2200, CONFETTIS.duree * 0.6), // ms : tous sont tombés à la fin
      l: hasard(6, 11), h: hasard(9, 16), balancement: hasard(10, 40), phase: hasard(0, 2 * Math.PI), tours: hasard(-3, 3),
      couleur: CONFETTIS.couleurs[Math.floor(Math.random() * CONFETTIS.couleurs.length)],
    }));
    let debut = null;
    let image = requestAnimationFrame(function dessiner(t) {
      debut ??= t;
      const ecoule = t - debut;
      if (ecoule >= CONFETTIS.duree) return arreterConfettis();
      const [w, h] = [window.innerWidth, window.innerHeight];
      const ratio = window.devicePixelRatio || 1;
      if (toile.width !== Math.round(w * ratio) || toile.height !== Math.round(h * ratio)) {
        toile.width = Math.round(w * ratio);
        toile.height = Math.round(h * ratio);
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, w, h);
      for (const c of morceaux) {
        const p = (ecoule - c.depart) / c.chute;
        if (p < 0 || p > 1) continue;
        const angle = c.phase + p * c.tours * 2 * Math.PI;
        ctx.save();
        ctx.translate(c.x * w + Math.sin(c.phase + p * 9) * c.balancement, -20 + p * (h + 40));
        ctx.rotate(angle);
        ctx.scale(1, Math.cos(angle * 2)); // le morceau de papier se retourne en tombant
        ctx.fillStyle = c.couleur;
        ctx.fillRect(-c.l / 2, -c.h / 2, c.l, c.h);
        ctx.restore();
      }
      image = requestAnimationFrame(dessiner);
    });
    arreterConfettis = () => {
      cancelAnimationFrame(image);
      toile.remove();
      arreterConfettis = () => {};
    };
  }

  /** Carte textuelle de fin de partie ou de soir d'élection. */
  function afficherCarteFin({ etiquette, titre, texte, habillage, bouton: libelle = "Voir le bilan", tampon = "Bilan", confettis = false }) {
    finEnAttente = null;
    $("m-carte").classList.remove("debat");
    $("m-carte").classList.toggle("evenement", habillage === EVENEMENT);
    habillerCarte($("m-carte"), $("m-etiquette"), null, etiquette, habillage);
    $("m-titre").textContent = titre;
    $("m-contenu").replaceChildren(el("p", { class: "consequence" }, texte));
    $("m-suivant").textContent = libelle;
    $("m-bilan").hidden = true;
    $("m-carte").querySelectorAll(".tampon").forEach((t) => (t.textContent = tampon));
    carteMesure.reinitialiser();
    montrer("ecran-mesure");
    $("m-carte").focus({ preventScroll: true });
    if (confettis) lancerConfettis();
    verrouillerReponses(350);
  }

  function suivant() {
    effacerVariations();
    if (electionEnAttente) {
      electionEnAttente = false;
      mandatEnAttente = etat.election.elu;
      return afficherCarteFin(CARTES_ELECTION[etat.election.elu ? "elu" : "battu"]);
    }
    if (mandatEnAttente) return commencerMandat();
    if (finEnAttente) return afficherCarteFin(finEnAttente);
    if (etat.statut !== "en_cours") return afficherFin();
    // Après un événement, le tour n'est pas fini : autre événement en attente, ou question du dossier
    if (derniereCarte === "dossier") Moteur.dossierSuivant(etat);
    afficherTour();
    verrouillerReponses(350);
  }

  /** Lendemain d'élection : passage de la campagne au mandat. */
  function commencerMandat() {
    arreterConfettis();
    mandatEnAttente = false;
    if (etat.statut !== "en_cours") return afficherFin();
    Moteur.dossierSuivant(etat);
    majJauges(); // passage au mandat : toutes les jauges redeviennent actives
    contexteEnCours = true;
    afficherEvenement(CARTE_INVESTITURE);
    verrouillerReponses(350);
  }

  // --- Fin ------------------------------------------------------------------
  function afficherFin() {
    $("f-promesses").hidden = true;
    $("accueil").hidden = true;
    $("tour").hidden = true;
    $("f-details").hidden = exploration();
    $("f-explorer").hidden = exploration(); // proposé après une partie seulement
    if (exploration()) {
      $("f-titre").textContent = "Bilan de votre exploration";
      $("f-texte").textContent = etat.statut === "terminee"
        ? `Vous avez parcouru les ${etat.tour} dossiers proposés.`
        : `Vous avez tranché ${etat.tour} dossier${etat.tour > 1 ? "s" : ""} sur ${etat.pioche.length}.`;
      bilanAffinites($("f-affinites"), etat.historique);
      montrer("ecran-fin");
      window.scrollTo(0, 0);
      return;
    }
    // Après un dossier, le moteur est déjà passé au tour suivant : etat.tour est alors le rang du dossier fatal
    const derniere = etat.historique[etat.historique.length - 1];
    const rang = derniere && derniere.type !== "evenement"
      ? etat.tour - (etat.phase === "mandat" ? etat.cfg.campagne.tours : 0)
      : Moteur.tourDansPhase(etat).rang;
    const textes = {
      victoire: ["Mandat mené à son terme", `Vous avez gouverné pendant ${etat.cfg.mandat.tours} tours sans qu'aucun indicateur ne s'effondre.`],
      battu: ["Élection perdue", etat.election && `Votre popularité atteignait ${arrondi(etat.election.popularite)} sur 100 au soir de l'élection : il fallait ${etat.election.seuil}.`],
      defaite: etat.phase === "mandat"
        ? ["Mandat interrompu", `Au tour ${rang} du mandat, l'indicateur « ${NOMS[etat.causeDefaite]} » est tombé à 0.`]
        : ["Campagne interrompue", `Au tour ${rang} de la campagne, l'indicateur « ${NOMS[etat.causeDefaite]} » est tombé à 0.`],
    };
    const [titre, texte] = textes[etat.statut] || ["Partie terminée", ""];
    $("f-titre").textContent = etat.statut === "defaite" && etat.fin ? etat.fin.fin.titre : titre;
    $("f-texte").textContent = texte;
    const promesses = etat.promesses || [];
    const compte = (s) => promesses.filter((p) => p.statut === s).length;
    $("f-promesses").hidden = !etat.election || !etat.election.elu || !promesses.length;
    $("f-promesses").textContent = `Promesses de campagne : ${compte("tenue")} tenue${compte("tenue") > 1 ? "s" : ""}, ` +
      `${compte("rompue")} rompue${compte("rompue") > 1 ? "s" : ""}, ${compte("non_abordee")} non abordée${compte("non_abordee") > 1 ? "s" : ""} pendant le mandat.`;
    bilanAffinites($("f-affinites"), decisionsFinales());
    $("f-historique").replaceChildren(...etat.historique.map(ligneHistorique));
    montrer("ecran-fin");
    window.scrollTo(0, 0);
  }

  // --- Bilan des affinités (fin de partie, dans les deux modes) -------------------------------------------
  const pct = (c) => Math.round(c.taux * 100);

  /**
   * Couleur de chaque parti, d'après les codes habituellement employés dans les médias
   * (rouges à gauche, rose pour le PS, vert pour les écologistes, jaune pour Renaissance,
   * bleus à droite, bleu marine pour le RN). Utilisée seulement dans le bilan, après les décisions.
   * Les teintes sont les mêmes en mode sombre (seule la piste des jauges y est éclaircie).
   */
  const COULEURS_PARTIS = {
    LO: "#8e1b1b",          // Lutte ouvrière : rouge sombre
    PCF: "#e2001a",         // Parti communiste : rouge vif
    LFI: "#c9184a",         // La France insoumise : rouge framboise
    LE: "#2e9e44",          // Les Écologistes : vert
    "PP-PS": "#e4559b",     // Place publique – PS : rose
    RE: "#f2b705",          // Renaissance : jaune
    Horizons: "#14a9c4",    // Horizons : turquoise
    LFH: "#7e8a97",         // La France humaniste : gris
    NE: "#5b8fd9",          // Nouvelle Énergie : bleu clair
    LR: "#1f4fa0",          // Les Républicains : bleu
    DLF: "#8a63b8",         // Debout la France : violet clair
    RN: "#13225c",          // Rassemblement national : bleu marine
    "Reconquête": "#4b2475", // Reconquête : violet foncé
  };
  const couleur = (c) => COULEURS_PARTIS[c.parti] || "var(--accent)";

  /** Pastille de la couleur du parti, devant un nom. */
  const pastille = (c) => {
    const p = el("span", { class: "pastille", "aria-hidden": "true" });
    p.style.setProperty("--couleur", couleur(c));
    return p;
  };

  /** Candidats ex æquo en tête d'une liste triée (même score lissé et même nombre de mesures). */
  function tete(liste) {
    const p = liste[0];
    return p ? liste.filter((c) => c.score === p.score && c.rencontrees === p.rencontrees) : [];
  }

  /** « A (P1), B (P2) et C (P3) » avec les partis en discret. */
  function nomsCandidats(liste) {
    const out = [];
    liste.forEach((c, i) => {
      if (i) out.push(i === liste.length - 1 ? " et " : ", ");
      out.push(pastille(c), c.candidat, el("span", { class: "parti" }, ` (${c.parti})`), mentionRetrait(c));
    });
    return out;
  }

  /** Liste de candidats avec une barre proportionnelle au taux d'accord. */
  function classement(liste) {
    return el("ol", { class: "classement" }, ...liste.map((c) => {
      const barre = el("div", { class: "niveau" });
      barre.style.width = `${pct(c)}%`;
      barre.style.setProperty("--couleur", couleur(c));
      return el("li", {},
        el("div", { class: "classement-entete" },
          el("span", {}, el("strong", {}, c.candidat), ` (${c.parti})`, mentionRetrait(c)),
          el("span", { class: "discret" }, `${pct(c)} % · ${c.accords}/${c.rencontrees}`)),
        el("div", { class: "piste" }, barre));
    }));
  }

  /**
   * Décisions du mode jeu à compter dans le bilan : les dossiers, sans les événements. Une promesse revenue
   * pendant le mandat ne compte qu'une fois, avec la dernière décision (tenue : retenue ; rompue : écartée).
   */
  function decisionsFinales() {
    const revues = new Set(etat.historique.filter((h) => h.type === "engagement").map((h) => h.promesse.dossier));
    return etat.historique.filter((h) => h.type === "engagement" || (h.type !== "evenement" && !revues.has(h.dossier)));
  }

  /** Remplit `zone` avec les affinités calculées sur `historique` (dossiers seulement, sans événement). */
  function bilanAffinites(zone, historique) {
    const infos = (id) => window.GAME_DATA.mesures[id];
    const a = Moteur.affinites(historique, infos);
    zone.replaceChildren();
    if (!a.global.length) {
      zone.append(el("p", {}, "Vous n'avez encore tranché aucun dossier : impossible de calculer vos affinités."));
      return;
    }

    // 1. Candidat le plus proche : la tête du classement ci-dessous (même tri, taux lissé).
    //    En dessous de MIN_MESURES mesures tranchées, on prévient que le résultat est peu significatif.
    const MIN_MESURES = 3;
    const candidats = a.global.filter((c) => c.accords > 0);
    if (!candidats.length) {
      zone.append(el("section", { class: "proche" },
        el("div", { class: "etiquette" }, "Candidat le plus proche de vos choix"),
        el("p", {}, "Vous n'avez retenu aucune mesure : aucun candidat ne se dégage." + (exploration() ? " Explorez davantage de dossiers pour affiner le résultat." : ""))));
    } else {
      const exaequo = tete(candidats);
      const premier = exaequo[0];
      const egalite = exaequo.length > 1;
      const n = premier.rencontrees;
      const qui = egalite ? "de chacun" : "de ce candidat";
      const phrase = n === 1
        ? `Vous avez retenu la seule mesure ${qui} que vous avez rencontrée.`
        : `${pct(premier)} % d'accord : vous avez retenu ${premier.accords} des ${n} mesures ${qui} que vous avez rencontrées.`;
      // Encadré aux couleurs du ou des candidats en tête (bandes égales en cas d'ex æquo)
      const encadre = el("section", { class: "proche colore" });
      const pas = 100 / exaequo.length;
      encadre.style.setProperty("--bande", `linear-gradient(90deg, ${exaequo
        .map((c, i) => `${couleur(c)} ${i * pas}% ${(i + 1) * pas}%`).join(", ")})`);
      encadre.style.setProperty("--couleur", couleur(premier));
      zone.append(encadre);
      encadre.append(
        el("div", { class: "etiquette" }, egalite ? "Candidats les plus proches de vos choix" : "Candidat le plus proche de vos choix"),
        el("h2", {}, ...nomsCandidats(exaequo)),
        el("p", {}, phrase),
        n >= MIN_MESURES ? "" : el("p", { class: "discret" },
          `Résultat peu significatif : il repose sur moins de ${MIN_MESURES} mesures.${exploration() ? " Continuez l'exploration pour l'affiner." : ""}`));
    }

    zone.append(el("h3", {}, "Vos affinités avec chaque candidat"),
      el("p", { class: "discret" }, "Part des mesures de chaque candidat que vous avez retenues, parmi celles que vous avez rencontrées."),
      classement(a.global));

    // 2. Affinités par thème
    const themes = Object.entries(a.parTheme)
      .map(([theme, liste]) => ({ theme, liste, total: liste.reduce((s, c) => s + c.rencontrees, 0) }))
      .sort((x, y) => y.total - x.total || x.theme.localeCompare(y.theme, "fr"));
    zone.append(el("h3", {}, "Affinités par thème"),
      el("div", { class: "themes-bilan" }, ...themes.map(({ theme, liste }) => {
        const premiers = tete(liste);
        const t = premiers[0];
        const resume = t.accords
          ? [el("strong", {}, premiers.map((c) => c.candidat + (estRetiree(c.candidat) ? " (candidature retirée)" : "")).join(", ")), el("span", { class: "discret" }, ` ${pct(t)} % (${t.accords}/${t.rencontrees})`)]
          : [el("span", { class: "discret" }, "aucune mesure retenue")];
        return el("details", {},
          el("summary", {}, el("span", { class: "theme-nom" }, theme), " — ", ...resume),
          classement(liste));
      })));

    // 3. Récapitulatif des mesures retenues, par thème
    const retenues = historique.flatMap((h) => h.retenues.map((id) => ({ id, ...infos(id) })));
    const parTheme = new Map();
    retenues.forEach((m) => parTheme.set(m.theme, [...(parTheme.get(m.theme) || []), m]));
    zone.append(el("h3", {}, `Les mesures que vous avez retenues (${retenues.length})`));
    if (!retenues.length) zone.append(el("p", { class: "discret" }, "Aucune : vous avez choisi le statu quo à chaque dossier."));
    [...parTheme.keys()].sort((x, y) => x.localeCompare(y, "fr")).forEach((theme) => {
      zone.append(el("h4", {}, theme), el("ul", { class: "recap" }, ...parTheme.get(theme).map((m) =>
        el("li", {}, m.intitule, " — ", el("strong", {}, m.candidat), ` (${m.parti})`, mentionRetrait(m), " · ",
          el("a", { href: m.source, target: "_blank", rel: "noopener noreferrer" }, "source")))));
    });

    const statuQuo = historique.filter((h) => !h.retenues.length);
    if (statuQuo.length) {
      zone.append(el("details", { class: "statu-quo" },
        el("summary", {}, `Dossiers où vous avez choisi le statu quo (${statuQuo.length})`),
        el("ul", { class: "recap" }, ...statuQuo.map((h) => el("li", {}, h.titre + (h.type === "engagement" ? " (promesse rompue)" : ""))))));
    }

    zone.append(el("p", { class: "discret avertissement" },
      "Ce calcul ne porte que sur les mesures rencontrées, issues d'un corpus limité" +
      (exploration() ? ". " : `, dont une partie est tirée au sort (${etat.cfg.dossiersSeulParCandidat} dossiers au plus par candidat parmi ceux où il est seul à s'exprimer). `) +
      "Il ne résume pas les programmes et ne constitue pas une consigne de vote."));
  }

  function ligneHistorique(h) {
    return el("li", { class: h.type === "evenement" ? "ligne-evenement" : "" },
      h.phase ? el("span", { class: "phase-etiquette" }, (h.phase === "mandat" ? "Mandat" : "Campagne") + (h.type === "evenement" ? " · événement" : h.type === "engagement" ? " · engagement" : h.debat ? " · débat" : "")) : "",
      el("strong", {}, h.titre), " — ", h.decision, ...(h.chemin.length ? [" ", el("span", { class: "chemin" }, `(${h.chemin.join(" › ")})`)] : []));
  }

  // --- Filtre des thèmes (mode Exploration) ---------------------------------
  function construireFiltreThemes() {
    const compte = new Map();
    window.GAME_DATA.dossiers.forEach((d) => compte.set(d.theme, (compte.get(d.theme) || 0) + 1));
    const themes = [...compte.keys()].sort((a, b) => a.localeCompare(b, "fr"));
    $("themes-liste").replaceChildren(...themes.map((th) => {
      const cb = el("input", { type: "checkbox", value: th });
      cb.checked = true;
      cb.addEventListener("change", majFiltreThemes);
      return el("label", { class: "puce" }, cb, el("span", {}, th, el("span", { class: "discret" }, ` ${compte.get(th)}`)));
    }));
    majFiltreThemes();
  }

  function themesCoches() {
    return [...$("themes-liste").querySelectorAll("input:checked")].map((c) => c.value);
  }

  function majFiltreThemes() {
    const tous = $("themes-liste").querySelectorAll("input").length;
    const choisis = themesCoches();
    const nbDossiers = window.GAME_DATA.dossiers.filter((d) => choisis.includes(d.theme)).length;
    $("themes-compte").textContent = choisis.length === tous ? "(tous)" : `(${choisis.length}/${tous})`;
    $("explorer-commencer").disabled = !choisis.length;
    $("explorer-commencer").textContent = choisis.length ? `Explorer ${nbDossiers} dossier${nbDossiers > 1 ? "s" : ""}` : "Choisissez au moins un thème";
  }

  function cocherTous(etatCoche) {
    $("themes-liste").querySelectorAll("input").forEach((c) => (c.checked = etatCoche));
    majFiltreThemes();
  }

  // --- Démarrage ------------------------------------------------------------
  function commencer(mode) {
    const tous = $("themes-liste").querySelectorAll("input").length;
    const choisis = themesCoches();
    const themes = mode === "exploration" && choisis.length < tous ? choisis : null;
    etat = Moteur.nouvellePartie(window.GAME_DATA, Math.random, { mode, themes });
    electionEnAttente = false;
    finEnAttente = null;
    mandatEnAttente = false;
    if (mode === "jeu") construireJauges();
    else $("jauges").hidden = true;
    majCompteur();
    $("tour").hidden = false;
    $("accueil").hidden = false;
    derniereCarte = "dossier";
    contexteEnCours = mode === "jeu";
    if (contexteEnCours) afficherEvenement(CARTE_INTRO);
    else afficherTour();
  }

  function retourAccueil() {
    arreterConfettis();
    effacerVariations();
    $("jauges").hidden = true;
    $("tour").hidden = true;
    $("accueil").hidden = true;
    etat = null;
    montrer("ecran-accueil");
  }

  carteDossier = glissable($("d-carte"), { ecran: "ecran-dossier", action: (sens) => (carteEvenement ? reagir : repondre)(cote[sens].reponse), survol: true });
  carteMesure = glissable($("m-carte"), { ecran: "ecran-mesure", action: suivant, entree: true, survol: true });
  // Le bouton « Dossier suivant » fait partir la carte à droite : son survol amorce ce mouvement
  amorcerAuSurvol($("m-suivant"), () => carteMesure, "droite");
  $("commencer").addEventListener("click", () => commencer("jeu"));
  function choisirThemes() {
    montrer("ecran-themes");
    window.scrollTo(0, 0);
  }
  $("explorer").addEventListener("click", choisirThemes);
  $("f-explorer").addEventListener("click", () => {
    retourAccueil(); // efface la partie terminée
    choisirThemes();
  });
  $("explorer-commencer").addEventListener("click", () => commencer("exploration"));
  $("themes-retour").addEventListener("click", () => montrer("ecran-accueil"));
  $("themes-tous").addEventListener("click", () => cocherTous(true));
  $("themes-aucun").addEventListener("click", () => cocherTous(false));
  $("m-bilan").addEventListener("click", () => {
    effacerVariations();
    afficherFin();
  });
  construireFiltreThemes();
  $("accueil").addEventListener("click", () => {
    // En campagne, quitter fait perdre la partie : on demande confirmation
    if (etat && etat.cfg.mode === "jeu" && etat.statut === "en_cours" && etat.tour > 0
        && !window.confirm(etat.phase === "mandat" ? "Abandonner le mandat en cours ?" : "Abandonner la campagne en cours ?")) return;
    retourAccueil();
  });
  $("m-suivant").addEventListener("click", () => carteMesure.jeter("droite"));
  $("rejouer").addEventListener("click", retourAccueil);
})();
