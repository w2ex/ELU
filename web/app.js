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
  const ecrans = ["ecran-accueil", "ecran-dossier", "ecran-mesure", "ecran-fin"];
  const STATUTS = { programme_officiel: "Programme officiel", declaration: "Déclaration rapportée par la presse" };
  const DUREE_ANIM = 1600; // ms : durée d'affichage des variations sur les jauges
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
    zone.hidden = false;
    majJauges();
  }

  /** Met à jour les jauges ; si `delta` est fourni, anime les variations. */
  function majJauges(delta) {
    etat.indicateurs.forEach((k) => {
      const v = etat.valeurs[k];
      const j = $(`j-${k}`);
      j.querySelector(".niveau").style.width = `${Math.max(0, Math.min(100, v))}%`;
      j.setAttribute("aria-valuenow", String(arrondi(v)));
      j.classList.toggle("danger", v <= 15);
      j.classList.toggle("alerte", v > 15 && v <= 30);

      // La valeur n'est pas affichée : seule la variation apparaît, le temps de l'animation.
      const d = delta ? arrondi(delta[k]) : 0;
      if (!d) return;
      // Badge de variation qui s'élève puis s'efface
      j.querySelectorAll(".variation").forEach((b) => b.remove());
      const badge = el("span", { class: `variation ${d > 0 ? "hausse" : "baisse"}`, "aria-hidden": "true" }, d > 0 ? `+${d}` : `${d}`);
      j.querySelector(".jauge-entete").append(badge);
      setTimeout(() => badge.remove(), DUREE_ANIM);
      // Éclair sur la barre
      j.classList.remove("flash-hausse", "flash-baisse");
      void j.offsetWidth; // relance l'animation si elle était déjà en cours
      j.classList.add(d > 0 ? "flash-hausse" : "flash-baisse");
    });
    $("tour").textContent = `Tour ${Math.min(etat.tour + 1, etat.pioche.length)} / ${etat.pioche.length}`;
  }


  // --- Dossier --------------------------------------------------------------
  function afficherDossier() {
    const d = etat.dossier;
    const n = etat.noeud;
    $("d-theme").textContent = d.theme;
    $("d-titre").textContent = d.titre;
    $("d-fil").replaceChildren(...etat.chemin.map((c) => el("li", {}, c)));
    $("d-question").textContent = n.question;

    const rep = $("d-reponses");
    rep.replaceChildren();
    if (n.type === "oui_non") {
      rep.append(bouton("Oui", () => repondre("oui")), bouton("Non", () => repondre("non")));
    } else {
      n.options.forEach((o, i) => rep.append(bouton(o.libelle, () => repondre(i))));
    }
    montrer("ecran-dossier");
    rep.querySelector("button").focus({ preventScroll: true });
  }

  /** Bloque brièvement les boutons pour éviter qu'un double-clic réponde à la question suivante. */
  function verrouillerReponses(ms) {
    const bs = $("d-reponses").querySelectorAll("button");
    bs.forEach((b) => (b.disabled = true));
    setTimeout(() => bs.forEach((b) => (b.disabled = false)), ms);
  }

  function bouton(texte, action) {
    const b = el("button", { class: "bouton", type: "button" }, texte);
    b.addEventListener("click", action);
    return b;
  }

  function repondre(r) {
    const res = Moteur.repondre(etat, r);
    if (!res) return afficherDossier(); // sous-question
    majJauges(res.delta); // animation des jauges, en même temps que la carte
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
    if (m.justification) bloc.append(el("p", { class: "detail" }, el("span", { class: "etiquette" }, "Pourquoi ces effets"), el("br"), m.justification));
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

  function afficherMesure(res) {
    const contenu = $("m-contenu");
    if (res.retenues.length) {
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
    $("m-suivant").textContent = etat.statut === "en_cours" ? "Dossier suivant" : "Voir le bilan";
    montrer("ecran-mesure");
    // Bref verrou : un double-clic sur la réponse ne doit pas valider la carte
    const b = $("m-suivant");
    b.disabled = true;
    setTimeout(() => {
      b.disabled = false;
      b.focus({ preventScroll: true });
    }, 350);
  }

  function suivant() {
    if (etat.statut !== "en_cours") return afficherFin();
    Moteur.dossierSuivant(etat);
    afficherDossier();
    verrouillerReponses(350);
  }

  // --- Fin ------------------------------------------------------------------
  function afficherFin() {
    const victoire = etat.statut === "victoire";
    $("f-titre").textContent = victoire ? "Campagne menée à son terme" : "Campagne interrompue";
    $("f-texte").textContent = victoire
      ? `Vous avez tranché ${etat.tour} dossiers sans qu'aucun indicateur ne s'effondre.`
      : `Au tour ${etat.tour}, l'indicateur « ${NOMS[etat.causeDefaite]} » est tombé à 0.`;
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
    $("f-historique").replaceChildren(
      ...etat.historique.map((h) =>
        el("li", {}, el("strong", {}, h.titre), " — ", h.decision, " ", el("span", { class: "chemin" }, `(${h.chemin.join(" › ")})`))
      )
    );
    montrer("ecran-fin");
  }

  // --- Démarrage ------------------------------------------------------------
  function commencer() {
    const p = Number(document.querySelector('input[name="diff"]:checked').value);
    etat = Moteur.nouvellePartie(window.GAME_DATA, Math.random, { pointsParUnite: p });
    construireJauges();
    $("tour").hidden = false;
    afficherDossier();
  }

  $("commencer").addEventListener("click", commencer);
  $("m-suivant").addEventListener("click", suivant);
  $("rejouer").addEventListener("click", () => {
    $("jauges").hidden = true;
    $("tour").hidden = true;
    montrer("ecran-accueil");
  });
})();
