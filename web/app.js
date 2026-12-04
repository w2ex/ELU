// Interface du jeu : affichage et interactions. La logique est dans engine.js.
(function () {
  "use strict";

  const NOMS = {
    budget: "Budget",
    popularite: "Popularité",
    economie: "Économie",
    cohesion_sociale: "Cohésion sociale",
    securite_defense: "Sécurité / Défense",
    environnement: "Environnement",
  };
  const $ = (id) => document.getElementById(id);
  const ecrans = ["ecran-accueil", "ecran-themes", "ecran-dossier", "ecran-mesure", "ecran-election", "ecran-fin"];
  const STATUTS = {
    programme_officiel: "Programme officiel",
    declaration: "Déclaration rapportée par la presse",
    retiree: "Mesure abandonnée par le candidat",
  };
  let etat = null;

  function montrer(id) {
    ecrans.forEach((e) => ($(e).hidden = e !== id));
  }

  function el(tag, attrs = {}, ...enfants) {
    const n = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => (k === "class" ? (n.className = v) : n.setAttribute(k, v)));
    enfants.forEach((c) => n.append(c));
    return n;
  }

  function arrondi(v) {
    return Math.round(v);
  }

  // --- Jauges ---------------------------------------------------------------
  function construireJauges() {
    const zone = $("jauges");
    zone.replaceChildren();
    etat.indicateurs.forEach((k) => {
      zone.append(
        el("div", { class: "jauge", id: `j-${k}`, role: "meter", "aria-label": NOMS[k], "aria-valuemin": "0", "aria-valuemax": "100" },
          el("div", { class: "jauge-entete" }, el("span", {}, NOMS[k])),
          el("div", { class: "piste" }, el("div", { class: "niveau" })))
      );
    });
    // Repère du seuil d'élection sur la jauge de popularité (pendant la campagne)
    const seuil = el("div", { class: "seuil", title: `Seuil d'élection : ${etat.cfg.campagne.seuilPopularite}` });
    seuil.style.left = `${etat.cfg.campagne.seuilPopularite}%`;
    $("j-popularite").querySelector(".piste").append(seuil);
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

  /** Retire les badges et contours laissés par la décision précédente. */
  function effacerVariations() {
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
    if (apresDossier && derniere && etat.tour < etat.pioche.length) rang = Math.max(1, rang - 1);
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
    etat.indicateurs.forEach((k) => {
      const v = etat.valeurs[k];
      const j = $(`j-${k}`);
      j.querySelector(".niveau").style.width = `${Math.max(0, Math.min(100, v))}%`;
      j.setAttribute("aria-valuenow", String(arrondi(v)));
      j.classList.toggle("danger", v <= 15);
      j.classList.toggle("alerte", v > 15 && v <= 30);

      // La valeur n'est pas affichée : seule la variation apparaît, jusqu'au dossier suivant.
      const d = delta ? arrondi(delta[k]) : 0;
      if (!d) return;
      // Badge de variation, visible jusqu'à effacerVariations()
      j.querySelectorAll(".variation").forEach((b) => b.remove());
      const badge = el("span", { class: `variation ${d > 0 ? "hausse" : "baisse"}`, "aria-hidden": "true" }, d > 0 ? `+${d}` : `${d}`);
      j.querySelector(".jauge-entete").append(badge);
      j.classList.add(d > 0 ? "touchee-hausse" : "touchee-baisse");
      // Éclair sur la barre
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
  let derniereCarte = "dossier"; // nature de la dernière décision : "dossier" | "evenement"

  /** Affiche ce qui attend le joueur : un événement s'il y en a un, sinon la question du dossier. */
  function afficherTour() {
    if (!exploration()) majCompteur();
    if (etat.evenement) afficherEvenement();
    else afficherDossier();
  }

  /** Carte d'événement : même geste que les dossiers ; un événement subi se fait glisser d'un côté ou de l'autre. */
  function afficherEvenement() {
    const ev = etat.evenement;
    carteEvenement = true;
    $("d-carte").classList.add("evenement");
    $("d-carte").classList.remove("debat");
    $("d-theme").textContent = etiquetteEvenement(ev);
    $("d-titre").textContent = ev.titre;
    $("d-fil").replaceChildren();
    $("d-question").textContent = ev.texte;
    const subi = ev.type === "subi";
    cote = subi
      ? { gauche: { libelle: "Continuer", reponse: 0 }, droite: { libelle: "Continuer", reponse: 0 } }
      : { gauche: { libelle: ev.options[0].libelle, reponse: 0 }, droite: { libelle: ev.options[1].libelle, reponse: 1 } };
    $("d-carte").querySelector(".tampon-gauche").textContent = cote.gauche.libelle;
    $("d-carte").querySelector(".tampon-droite").textContent = cote.droite.libelle;
    $("d-reponses").replaceChildren(...(subi
      ? [bouton("Continuer →", () => carteDossier.jeter("droite"), "droite")]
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
    $("d-theme").textContent = debat ? `Débat d'entre-deux-tours · ${d.theme}` : d.theme;
    $("d-titre").textContent = d.titre;
    $("d-fil").replaceChildren(...etat.chemin.map((c) => el("li", {}, c)));
    $("d-question").textContent = n.question;

    const p = d.engagement;
    $("d-carte").classList.toggle("engagement", !!p);
    if (p) {
      // Engagement : rappel de la promesse, sans le nom du candidat (déjà révélé en campagne, inutile ici)
      $("d-theme").textContent = `Engagement de campagne · ${d.theme}`;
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
  const sansAnimation = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function glissable(carte, { ecran, action, entree = false, survol = false }) {
    const tGauche = carte.querySelector(".tampon-gauche");
    const tDroite = carte.querySelector(".tampon-droite");
    let apercuDx = 0; // décalage de l'amorce en cours (0 = carte au repos)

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
      carte.style.transition = "transform .22s ease-out";
      deplacer(cible);
      // Tampon plus lisible que la simple proportion au seuil
      if (cible) (cible > 0 ? tDroite : tGauche).style.opacity = 0.55;
    }
    function reinitialiser() {
      apercuDx = 0;
      carte.style.transition = "none";
      carte.style.opacity = "";
      deplacer(0);
      carte.classList.remove("entree");
      void carte.offsetWidth; // relance l'animation d'entrée
      carte.classList.add("entree");
    }
    function jeter(sens) {
      if (verrou || $(ecran).hidden) return;
      verrou = true;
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
    const res = Moteur.reagir(etat, r);
    derniereCarte = "evenement";
    majJauges(res.delta);
    afficherConsequence(res);
  }

  function etiquetteEvenement(ev) {
    if ((ev.systeme || "").includes("debat")) return "Débat d'entre-deux-tours";
    return etat.phase === "campagne" ? "Événement de campagne" : "Événement";
  }

  function afficherConsequence({ evenement: ev, option, delta, election }) {
    electionEnAttente = !!election; // le verdict du débat clôt la campagne
    $("m-etiquette").textContent = etiquetteEvenement(ev);
    $("m-titre").textContent = ev.type === "subi" ? ev.titre : option.libelle;
    const contenu = [];
    if (option.consequence) contenu.push(el("p", { class: "consequence" }, option.consequence));
    if (!Object.values(delta).some((d) => Math.round(d))) contenu.push(el("p", { class: "discret" }, "Aucun effet immédiat sur vos indicateurs."));
    if (ev.provisoire) contenu.push(el("p", { class: "note-campagne" }, "Événement provisoire, en attente du catalogue définitif."));
    $("m-contenu").replaceChildren(...contenu);
    const fin = etat.statut !== "en_cours" && !electionEnAttente;
    $("m-suivant").textContent = electionEnAttente ? "Soir d'élection" : fin ? "Voir le bilan" : etat.evenement ? "Continuer" : "Voir le dossier";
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

  /** Bloc détaillé d'une mesure retenue. */
  function blocRetenue(id) {
    const m = window.GAME_DATA.mesures[id];
    const bloc = el("section", { class: "bloc-mesure" },
      el("p", { class: "auteur" }, el("strong", {}, m.candidat), ` (${m.parti})`, el("span", { class: "statut" }, STATUTS[m.statut] || m.statut)),
      el("p", { class: "intitule" }, m.intitule));
    if (m.detail) bloc.append(el("p", { class: "detail" }, el("span", { class: "etiquette" }, "Précisions et chiffrage"), el("br"), m.detail));
    if (m.justification && !exploration()) bloc.append(el("p", { class: "detail" }, el("span", { class: "etiquette" }, "Pourquoi ces effets"), el("br"), m.justification));
    bloc.append(lienSource(m));
    return bloc;
  }

  /** Ligne compacte d'une mesure écartée. */
  function ligneEcartee(id) {
    const m = window.GAME_DATA.mesures[id];
    return el("li", {}, m.intitule, " — ", el("strong", {}, m.candidat), ` (${m.parti}) · `,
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

  /** Points (au niveau de difficulté courant) d'un bonus ou malus d'engagement. */
  const pointsEngagement = (v) => Math.round(v * etat.cfg.pointsParUnite / 2);

  function afficherMesure(res) {
    const contenu = $("m-contenu");
    if (res.promesse) {
      const cfg = etat.cfg.mandat.engagements;
      const p = res.promesse;
      $("m-etiquette").textContent = res.tenue ? "Promesse tenue" : "Promesse rompue";
      $("m-titre").textContent = p.decision;
      const explication = res.tenue
        ? `La mesure s'applique : ses effets touchent désormais vos indicateurs. Tenir parole vous vaut +${pointsEngagement(cfg.bonusTenue)} en popularité.`
        : `Vous renoncez à cette promesse${p.debat ? ", faite en direct pendant le débat" : ""} : ${pointsEngagement(p.debat ? cfg.malusRompueDebat : cfg.malusRompue)} en popularité.`;
      contenu.replaceChildren(el("p", { class: "consequence" }, explication), ...p.retenues.map(blocRetenue));
    } else if (res.retenues.length) {
      $("m-etiquette").textContent = res.retenues.length > 1 ? "Mesure retenue — proposée par plusieurs candidats" : "Mesure retenue";
      $("m-titre").textContent = res.decision;
      contenu.replaceChildren(...res.retenues.map(blocRetenue), blocAutres(res.retenues));
    } else {
      $("m-etiquette").textContent = "Statu quo";
      $("m-titre").textContent = "Vous avez écarté ce dossier";
      contenu.replaceChildren(
        el("p", { class: "discret" }, res.ecartees.length > 1 ? "Mesures proposées par les candidats sur ce sujet :" : "Mesure proposée :"),
        el("ul", { class: "ecartees" }, ...res.ecartees.map(ligneEcartee)));
    }
    const derniere = etat.historique[etat.historique.length - 1];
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
    const fin = etat.statut !== "en_cours" && !electionEnAttente;
    const verdict = !fin && etat.evenement && (etat.evenement.systeme || "").startsWith("debat_");
    $("m-suivant").textContent = electionEnAttente ? "Soir d'élection" : fin ? "Voir le bilan" : verdict ? "Verdict du débat" : exploration() ? "Continuer l'exploration" : "Dossier suivant";
    $("m-bilan").hidden = !exploration() || fin;
    $("m-carte").querySelectorAll(".tampon").forEach((t) => (t.textContent = electionEnAttente ? "Élection" : fin ? "Bilan" : "Suivant"));
    carteMesure.reinitialiser();
    montrer("ecran-mesure");
    $("m-carte").focus({ preventScroll: true });
    // Bref verrou : un double appui sur la réponse ne doit pas faire passer la carte
    verrouillerReponses(350);
  }

  let electionEnAttente = false; // la carte affichée est la dernière de la campagne

  function suivant() {
    effacerVariations();
    if (electionEnAttente) return afficherElection();
    if (etat.statut !== "en_cours") return afficherFin();
    // Après un événement, le tour n'est pas fini : autre événement en attente, ou question du dossier
    if (derniereCarte === "dossier") Moteur.dossierSuivant(etat);
    afficherTour();
    verrouillerReponses(350);
  }

  // --- Soir d'élection ------------------------------------------------------
  function afficherElection() {
    electionEnAttente = false;
    const { popularite, seuil, elu } = etat.election;
    const p = arrondi(popularite);
    $("e-titre").textContent = elu ? "Vous remportez l'élection" : "Vous perdez l'élection";
    $("e-texte").textContent = elu
      ? `Votre popularité atteint ${p} sur 100, au-dessus du seuil de ${seuil}. Vous allez gouverner pendant ${etat.cfg.mandat.tours} tours : vos décisions agiront désormais sur les six indicateurs.`
      : `Votre popularité atteint ${p} sur 100 : il fallait ${seuil} pour être élu.`;
    $("e-score").textContent = `${p} / ${seuil} requis`;
    const jauge = $("e-jauge");
    jauge.querySelector(".niveau").style.width = `${Math.max(0, Math.min(100, popularite))}%`;
    jauge.querySelector(".seuil").style.left = `${seuil}%`;
    jauge.classList.toggle("danger", !elu);

    // Engagements : effets cumulés des promesses (mesures retenues), hors popularité
    const somme = etat.indicateurs.map((_, i) => etat.promesses.reduce((s, p) => s + p.effet[i], 0));
    const lignes = etat.indicateurs.map((k, i) => [k, arrondi(somme[i] * etat.cfg.pointsParUnite)]).filter(([k]) => k !== "popularite");
    const nb = etat.promesses.length;
    const nbDebat = etat.promesses.filter((p) => p.debat).length;
    const aTenir = etat.planEngagements.size;
    $("e-programme").replaceChildren(
      el("h2", {}, "Vos engagements"),
      el("p", {}, nb
        ? `${nb} promesse${nb > 1 ? "s" : ""} pendant la campagne, dont ${nbDebat} pendant le débat.` +
          (elu ? ` ${aTenir} d'entre elles reviendront pendant le mandat : les tenir appliquera leurs effets, les rompre vous coûtera en popularité.` : "")
        : "Vous n'avez fait aucune promesse : vous avez choisi le statu quo à chaque dossier."),
      el("p", { class: "discret" }, elu
        ? "Effets cumulés de toutes vos promesses si elles étaient tenues :"
        : "Effets cumulés de vos promesses, si elles avaient été tenues :"),
      el("ul", { class: "effets" }, ...lignes.map(([k, v]) => el("li", {}, NOMS[k], " ",
        el("span", { class: v > 0 ? "hausse" : v < 0 ? "baisse" : "neutre" }, v > 0 ? `+${v}` : v < 0 ? `${v}` : "="))))
    );
    $("e-continuer").textContent = elu ? "Commencer le mandat" : "Voir le bilan";
    montrer("ecran-election");
    window.scrollTo(0, 0);
  }

  function apresElection() {
    if (etat.statut !== "en_cours") return afficherFin();
    Moteur.dossierSuivant(etat);
    majJauges(); // passage au mandat : toutes les jauges redeviennent actives
    afficherTour();
    verrouillerReponses(350);
  }

  // --- Fin ------------------------------------------------------------------
  function afficherFin() {
    $("f-promesses").hidden = true;
    $("accueil").hidden = true;
    $("tour").hidden = true;
    $("f-valeurs").hidden = exploration();
    $("f-exploration").hidden = !exploration();
    $("f-details").hidden = exploration();
    if (exploration()) {
      $("f-titre").textContent = "Bilan de votre exploration";
      $("f-texte").textContent = etat.statut === "terminee"
        ? `Vous avez parcouru les ${etat.tour} dossiers proposés.`
        : `Vous avez tranché ${etat.tour} dossier${etat.tour > 1 ? "s" : ""} sur ${etat.pioche.length}.`;
      bilanExploration();
      montrer("ecran-fin");
      window.scrollTo(0, 0);
      return;
    }
    const { rang } = Moteur.tourDansPhase(etat);
    const textes = {
      victoire: ["Mandat mené à son terme", `Vous avez gouverné pendant ${etat.cfg.mandat.tours} tours sans qu'aucun indicateur ne s'effondre.`],
      battu: ["Élection perdue", etat.election && `Votre popularité atteignait ${arrondi(etat.election.popularite)} sur 100 au soir de l'élection : il fallait ${etat.election.seuil}.`],
      defaite: etat.phase === "mandat"
        ? ["Mandat interrompu", `Au tour ${rang} du mandat, l'indicateur « ${NOMS[etat.causeDefaite]} » est tombé à 0.`]
        : ["Campagne interrompue", `Au tour ${rang} de la campagne, l'indicateur « ${NOMS[etat.causeDefaite]} » est tombé à 0.`],
    };
    const [titre, texte] = textes[etat.statut] || ["Partie terminée", ""];
    $("f-titre").textContent = titre;
    $("f-texte").textContent = texte;
    const promesses = etat.promesses || [];
    const compte = (s) => promesses.filter((p) => p.statut === s).length;
    $("f-promesses").hidden = !etat.election || !etat.election.elu || !promesses.length;
    $("f-promesses").textContent = `Promesses de campagne : ${compte("tenue")} tenue${compte("tenue") > 1 ? "s" : ""}, ` +
      `${compte("rompue")} rompue${compte("rompue") > 1 ? "s" : ""}, ${compte("non_abordee")} non abordée${compte("non_abordee") > 1 ? "s" : ""} pendant le mandat.`;
    $("f-valeurs").replaceChildren(
      ...etat.indicateurs.map((k) => {
        const v = Math.max(0, Math.min(100, etat.valeurs[k]));
        const niveau = el("div", { class: "niveau" });
        niveau.style.width = `${v}%`;
        return el("li", { class: `jauge${v <= 15 ? " danger" : v <= 30 ? " alerte" : ""}` },
          el("div", { class: "jauge-entete" }, el("span", {}, NOMS[k])),
          el("div", { class: "piste" }, niveau));
      })
    );
    $("f-historique").replaceChildren(...etat.historique.map(ligneHistorique));
    montrer("ecran-fin");
  }

  // --- Bilan du mode Exploration -------------------------------------------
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
      out.push(pastille(c), c.candidat, el("span", { class: "parti" }, ` (${c.parti})`));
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
          el("span", {}, el("strong", {}, c.candidat), ` (${c.parti})`),
          el("span", { class: "discret" }, `${pct(c)} % · ${c.accords}/${c.rencontrees}`)),
        el("div", { class: "piste" }, barre));
    }));
  }

  function bilanExploration() {
    const zone = $("f-exploration");
    const infos = (id) => window.GAME_DATA.mesures[id];
    const a = Moteur.affinites(etat.historique, infos);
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
        el("p", {}, "Vous n'avez retenu aucune mesure : aucun candidat ne se dégage. Explorez davantage de dossiers pour affiner le résultat.")));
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
          `Résultat peu significatif : il repose sur moins de ${MIN_MESURES} mesures. Continuez l'exploration pour l'affiner.`));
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
          ? [el("strong", {}, premiers.map((c) => c.candidat).join(", ")), el("span", { class: "discret" }, ` ${pct(t)} % (${t.accords}/${t.rencontrees})`)]
          : [el("span", { class: "discret" }, "aucune mesure retenue")];
        return el("details", {},
          el("summary", {}, el("span", { class: "theme-nom" }, theme), " — ", ...resume),
          classement(liste));
      })));

    // 3. Récapitulatif des mesures retenues, par thème
    const retenues = etat.historique.flatMap((h) => h.retenues.map((id) => ({ id, ...infos(id) })));
    const parTheme = new Map();
    retenues.forEach((m) => parTheme.set(m.theme, [...(parTheme.get(m.theme) || []), m]));
    zone.append(el("h3", {}, `Les mesures que vous avez retenues (${retenues.length})`));
    if (!retenues.length) zone.append(el("p", { class: "discret" }, "Aucune : vous avez choisi le statu quo à chaque dossier."));
    [...parTheme.keys()].sort((x, y) => x.localeCompare(y, "fr")).forEach((theme) => {
      zone.append(el("h4", {}, theme), el("ul", { class: "recap" }, ...parTheme.get(theme).map((m) =>
        el("li", {}, m.intitule, " — ", el("strong", {}, m.candidat), ` (${m.parti}) · `,
          el("a", { href: m.source, target: "_blank", rel: "noopener noreferrer" }, "source")))));
    });

    const statuQuo = etat.historique.filter((h) => !h.retenues.length);
    if (statuQuo.length) {
      zone.append(el("details", { class: "statu-quo" },
        el("summary", {}, `Dossiers où vous avez choisi le statu quo (${statuQuo.length})`),
        el("ul", { class: "recap" }, ...statuQuo.map((h) => el("li", {}, h.titre)))));
    }

    zone.append(el("p", { class: "discret avertissement" },
      "Ce calcul ne porte que sur les mesures rencontrées, issues d'un corpus limité (30 mesures au plus par candidat). " +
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
    const p = Number(document.querySelector('input[name="diff"]:checked').value);
    const tous = $("themes-liste").querySelectorAll("input").length;
    const choisis = themesCoches();
    const themes = mode === "exploration" && choisis.length < tous ? choisis : null;
    etat = Moteur.nouvellePartie(window.GAME_DATA, Math.random, { pointsParUnite: p, mode, themes });
    electionEnAttente = false;
    if (mode === "jeu") construireJauges();
    else $("jauges").hidden = true;
    majCompteur();
    $("tour").hidden = false;
    $("accueil").hidden = false;
    derniereCarte = "dossier";
    afficherTour();
  }

  function retourAccueil() {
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
  $("e-continuer").addEventListener("click", apresElection);
  $("explorer").addEventListener("click", () => {
    montrer("ecran-themes");
    window.scrollTo(0, 0);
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
