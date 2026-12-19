/* Les échecs de Gatien — l'écran : accueil, mondes, plateau tactile, indice, fête et espace parent.
   Les règles sont dans echecs.js, les défis dans niveaux.js, les sons dans sons.js, les dessins dans dessins.js,
   ce que dit Galop, le coach, dans coach.js, et ses histoires animées dans histoires.js. */
(function (racine) {
  'use strict';

  var Echecs = racine.Echecs, Niveaux = racine.Niveaux, Sons = racine.Sons, Dessins = racine.Dessins, Coach = racine.Coach, Histoires = racine.Histoires, Clavier = racine.Clavier;
  var doc = racine.document, scene = doc.getElementById('scene');

  /* ---------- La sauvegarde (sur ce téléphone seulement) ---------- */

  var CLE = 'echecs-gatien-v1';
  var PAR_DEFAUT = { sons: true, voix: true, robot: 1, aideL: true, prenom: 'Gatien', prenomOral: 'Gassien', toutOuvert: false,
    coach: true, alerte: true, objectif: 3, pause: 15 };
  var donnees = { v: 1, etoiles: {}, reglages: {}, carnet: Coach.carnet(null), histoires: {} };
  /* Ce que le coach sait de la séance en cours (rien n'en est gardé) : temps de jeu, salut déjà dit. */
  var seance = { secondes: 0, salue: false, rang: 0, invites: {} };

  function charger() {
    var lu = null;
    try { lu = JSON.parse(racine.localStorage.getItem(CLE) || 'null'); } catch (e) { lu = null; }
    donnees = { v: 1, etoiles: {}, reglages: {}, carnet: Coach.carnet(lu && lu.carnet), histoires: {} };
    if (lu && typeof lu === 'object') {
      Histoires.LISTE.forEach(function (histoire) {
        if (lu.histoires && lu.histoires[histoire.id] === true) { donnees.histoires[histoire.id] = true; }
      });
      if (lu.etoiles && typeof lu.etoiles === 'object') {
        Object.keys(lu.etoiles).forEach(function (id) {
          var n = lu.etoiles[id] | 0;
          if (Niveaux.trouver(id) && n > 0) { donnees.etoiles[id] = Math.min(3, n); }
        });
      }
      if (lu.reglages && typeof lu.reglages === 'object') { donnees.reglages = lu.reglages; }
    }
    Object.keys(PAR_DEFAUT).forEach(function (cle) {
      if (typeof donnees.reglages[cle] !== typeof PAR_DEFAUT[cle]) { donnees.reglages[cle] = PAR_DEFAUT[cle]; }
    });
    donnees.reglages.robot = Math.max(1, Math.min(3, donnees.reglages.robot | 0));
    if ([2, 3, 5].indexOf(donnees.reglages.objectif) < 0) { donnees.reglages.objectif = PAR_DEFAUT.objectif; }
    if ([0, 10, 15, 20].indexOf(donnees.reglages.pause) < 0) { donnees.reglages.pause = PAR_DEFAUT.pause; }
    appliquerReglages();
  }
  function garder() {
    try { racine.localStorage.setItem(CLE, JSON.stringify(donnees)); } catch (e) { /* sans mémoire, on joue quand même */ }
  }
  function aujourdhui() { return Coach.jour(new Date()); }
  function prenom() { return (donnees.reglages.prenom || '').trim() || 'champion'; }
  function appliquerReglages() {
    var r = donnees.reglages, ecrit = (r.prenom || '').trim(), oral = (r.prenomOral || '').trim();
    Sons.regler({ sons: r.sons, voix: r.voix, remplacements: (ecrit && oral && oral !== ecrit) ? [[ecrit, oral]] : [] });
  }

  /* ---------- Petits outils d'écran ---------- */

  function h(balise, attributs, enfants) {
    var e = doc.createElement(balise), cle;
    for (cle in (attributs || {})) {
      var v = attributs[cle];
      if (v === null || v === undefined || v === false) { continue; }
      if (cle === 'texte') { e.textContent = insecable(v); }
      else if (cle === 'dessin') { e.innerHTML = v; }               // seulement nos dessins SVG, jamais un texte saisi
      else if (cle.slice(0, 2) === 'on') { e.addEventListener(cle.slice(2), v); }
      else { e.setAttribute(cle, v === true ? '' : v); }
    }
    (enfants || []).forEach(function (enfant) { if (enfant) { e.appendChild(enfant); } });
    return e;
  }
  /** Pas de « ! », de « ? » ni de « : » seul en début de ligne : l'espace d'avant devient insécable. */
  function insecable(texte) { return String(texte).replace(/ ([!?:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'); }
  function attendre(ms) { return new Promise(function (ok) { racine.setTimeout(ok, ms); }); }
  function auHasard(liste) { return liste[Math.floor(Math.random() * liste.length)]; }
  function bouton(classe, nom, dessin, action, texte) {
    return h('button', { type: 'button', 'class': classe, 'aria-label': nom, onclick: action },
      [h('span', { 'class': 'bouton__dessin', dessin: dessin }), texte ? h('span', { 'class': 'bouton__mot', texte: texte }) : null]);
  }
  function notes(n, classe) {
    var rang = h('span', { 'class': 'notes ' + (classe || ''), 'aria-label': n + ' étoile' + (n > 1 ? 's' : '') + ' sur 3' });
    for (var i = 1; i <= 3; i++) { rang.appendChild(h('span', { 'class': 'notes__une', dessin: Dessins.etoile(i <= n) })); }
    return rang;
  }
  /** La grande affiche d'une histoire : on dirait un écran de cinéma, avec un gros bouton lecture. Un appui
      et l'histoire se lance ; « suite » dit où revenir après. */
  function affiche(id, suite) {
    var histoire = id ? Histoires.trouver(id) : null, neuve = !!histoire && donnees.histoires[id] !== true;
    return h('button', { type: 'button', 'class': 'affiche' + (neuve ? ' affiche--neuve' : ''),
      'aria-label': histoire ? 'Regarder la vidéo : ' + histoire.titre + (neuve ? ' (nouvelle)' : '') : 'Toutes les vidéos de Galop',
      onclick: function () { Sons.jouer('ouvre'); if (histoire) { voir(id, suite); } else { aller('cinema'); } } }, [
      h('span', { 'class': 'affiche__ecran', dessin: (histoire ? histoire.pieces : ['P', 'C', 'D']).map(function (t) { return Dessins.piece(t, 'b'); }).join('') }),
      h('span', { 'class': 'affiche__mots' }, [
        h('span', { 'class': 'affiche__titre', texte: histoire ? (neuve ? 'Nouvelle vidéo' : 'La vidéo') : 'Les vidéos' }),
        h('span', { 'class': 'affiche__petit', texte: histoire ? histoire.titre : 'Tout revoir' })]),
      h('span', { 'class': 'affiche__jouer', dessin: Dessins.picto('suivant') })
    ]);
  }
  function histoireDuMonde(mondeId) { return Histoires.LISTE.filter(function (x) { return x.monde === mondeId; })[0]; }
  /** La prochaine vidéo à mettre en avant sur l'accueil : la première pas encore vue parmi celles des mondes
      ouverts, dans l'ordre ; null quand tout a été vu. */
  function prochaineVideo() {
    for (var i = 0; i < Histoires.LISTE.length; i++) {
      var x = Histoires.LISTE[i], m = -1;
      Niveaux.MONDES.forEach(function (monde, k) { if (monde.id === x.monde) { m = k; } });
      if (donnees.histoires[x.id] !== true && (m < 0 || Niveaux.mondeOuvert(donnees.etoiles, m, donnees.reglages.toutOuvert))) { return x.id; }
    }
    return null;
  }
  function boutonSon() {
    var b = bouton('rond rond--son', 'Couper ou remettre le son', '', function () {
      donnees.reglages.sons = !donnees.reglages.sons;
      garder(); appliquerReglages(); peindre();
      if (donnees.reglages.sons) { Sons.jouer('touche'); }
    });
    function peindre() {
      b.firstChild.innerHTML = Dessins.picto(donnees.reglages.sons ? 'son' : 'muet');
      b.setAttribute('aria-pressed', donnees.reglages.sons ? 'false' : 'true');
    }
    peindre();
    return b;
  }

  /* ---------- Les écrans ---------- */

  var vue = { ecran: 'accueil', monde: 0, defi: null };
  var partie = null;                                  // le défi en cours, quand l'écran est « jeu »
  var conte = { id: 'pions', suite: null };           // l'histoire à raconter, et où aller ensuite

  /** Raconte une histoire, puis fait ce que « suite » demande (par défaut : retour à l'accueil). */
  function voir(id, suite) {
    conte = { id: id, suite: suite || function () { aller('accueil'); } };
    aller('histoire');
  }

  function aller(ecran, monde, defi) {
    if (partie) { partie.quitter(); partie = null; }
    Sons.taire();
    /* Aucune vidéo ne s'impose : elles sont mises en avant sur l'accueil et dans chaque monde, et le coach les propose. */
    vue = { ecran: ecran, monde: monde === undefined ? vue.monde : monde, defi: defi || null };
    afficher();
  }

  function afficher() {
    scene.innerHTML = '';
    var sansMonde = vue.ecran === 'accueil' || vue.ecran === 'histoire' || vue.ecran === 'cinema';
    doc.body.className = 'ecran-' + vue.ecran + (sansMonde ? '' : ' monde-' + Niveaux.MONDES[vue.monde].id);
    if (vue.ecran === 'monde') { ecranMonde(); }
    else if (vue.ecran === 'histoire') { ecranHistoire(); }
    else if (vue.ecran === 'cinema') { ecranCinema(); }
    else if (vue.ecran === 'jeu') { ecranJeu(); }
    else { ecranAccueil(); }
    revoirClavier();
  }

  /* ---------- Le clavier (ordinateur) : les flèches bougent un grand cadre doré, la barre d'espace appuie ---------- */

  var clavier = { visible: false, cible: null, cadre: null, minuterie: 0, explique: false };

  /** Là où le clavier agit : la fête quand elle est à l'écran, sinon la page. (L'espace parent se manie à la
      souris : le clavier le laisse tranquille.) */
  function zoneClavier() { return doc.querySelector('.fete') || scene; }
  function ciblesClavier() {
    var liste = zoneClavier().querySelectorAll('button:not([disabled]):not(.parent-bouton), .plateau .case');
    return Array.prototype.filter.call(liste, function (e) { var c = e.getBoundingClientRect(); return c.width > 0 && c.height > 0; });
  }
  /** Où poser le cadre en arrivant sur un écran : là où l'enfant a le plus de chances de vouloir appuyer. */
  function departClavier(liste) {
    var zone = zoneClavier(), choix = null, ouverts;
    if (zone !== scene) { choix = zone.querySelector('.gros'); }
    else if (vue.ecran === 'jeu') { choix = zone.querySelector('.coach-choix button') || (partie && partie.caseClavier ? partie.caseClavier() : null); }
    else if (vue.ecran === 'monde') { choix = zone.querySelector('.defi-tuile:not(.ferme):not(.reussi)') || zone.querySelector('.defi-tuile'); }
    else if (vue.ecran === 'histoire') { choix = zone.querySelector('.gros--suivant'); }
    else if (vue.ecran === 'accueil') {
      ouverts = zone.querySelectorAll('.monde-carte:not(.ferme)');
      choix = zone.querySelector('.affiche--neuve') || ouverts[ouverts.length - 1];
    }
    return (choix && liste.indexOf(choix) >= 0) ? choix : (liste[0] || null);
  }
  function rectangle(e) { var c = e.getBoundingClientRect(); return { x: c.left, y: c.top, w: c.width, h: c.height }; }
  function poserCadre() {
    var cadre = clavier.cadre, e = clavier.cible;
    if (!cadre) { return; }
    if (!clavier.visible || !e) { cadre.hidden = true; return; }
    var r = rectangle(e), surCase = e.classList.contains('case'), marge = surCase ? 0 : 6;
    cadre.hidden = false;
    cadre.classList.toggle('cadre-clavier--case', surCase);
    cadre.style.left = (r.x - marge) + 'px'; cadre.style.top = (r.y - marge) + 'px';
    cadre.style.width = (r.w + 2 * marge) + 'px'; cadre.style.height = (r.h + 2 * marge) + 'px';
  }
  /** Le cadre suit l'écran : si ce qu'il entourait a disparu (autre écran, fête), il se repose au bon endroit. */
  function revoirClavier() {
    if (!clavier.visible) { return; }
    if (doc.querySelector('.voile')) { cacherClavier(); return; }
    var liste = ciblesClavier();
    if (liste.indexOf(clavier.cible) < 0) { clavier.cible = departClavier(liste); }
    poserCadre();
  }
  /** Le coach laisse choisir entre deux boutons : le cadre y va tout seul. */
  function viserClavier(element) { if (clavier.visible && element) { clavier.cible = element; poserCadre(); } }
  function montrerClavier() {
    if (!clavier.cadre) { clavier.cadre = h('div', { 'class': 'cadre-clavier', hidden: true, 'aria-hidden': 'true' }); doc.body.appendChild(clavier.cadre); }
    clavier.visible = true;
    if (doc.activeElement && doc.activeElement !== doc.body && doc.activeElement.blur) { doc.activeElement.blur(); }
    racine.clearInterval(clavier.minuterie);
    clavier.minuterie = racine.setInterval(revoirClavier, 250);
    revoirClavier();
    /* Une fois par séance, Galop explique les touches (sans couper une phrase en cours). */
    if (!clavier.explique && !Sons.parleEncore()) {
      clavier.explique = true;
      Sons.dire('Avec les flèches, tu bouges le cadre doré. Avec la grande barre, tu choisis !');
    }
  }
  function cacherClavier() {
    clavier.visible = false;
    racine.clearInterval(clavier.minuterie);
    poserCadre();
  }
  function appuyerClavier() {
    var e = clavier.cible;
    if (!e) { return; }
    if (e.classList.contains('case')) {
      if (partie && partie.toucher) { partie.toucher(Array.prototype.indexOf.call(e.parentNode.children, e)); }
    } else { e.click(); }
    racine.setTimeout(revoirClavier, 0);
  }
  function toucheClavier(ev) {
    var sens = Clavier.sens(ev.key), choisit = Clavier.choisit(ev.key), ou = ev.target;
    if ((!sens && !choisit) || ev.ctrlKey || ev.altKey || ev.metaKey) { return; }
    if ((ou && /^(INPUT|SELECT|TEXTAREA)$/.test(ou.tagName)) || doc.querySelector('.voile')) { return; }
    ev.preventDefault(); ev.stopPropagation();
    if (ev.type !== 'keydown') { return; }               // (au relâchement, on empêche seulement le bouton de s'activer seul)
    if (!clavier.visible) { montrerClavier(); return; }  // la première touche montre le cadre, sans rien bouger
    var liste = ciblesClavier();
    if (liste.indexOf(clavier.cible) < 0) { clavier.cible = departClavier(liste); poserCadre(); return; }
    if (sens) {
      var rang = Clavier.voisin(rectangle(clavier.cible), liste.map(rectangle), sens);
      if (rang < 0) { secouer(clavier.cadre); return; }
      clavier.cible = liste[rang];
      if (clavier.cible.scrollIntoView) { clavier.cible.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
      poserCadre();
    } else if (!ev.repeat) { appuyerClavier(); }
  }
  doc.addEventListener('keydown', toucheClavier, true);
  doc.addEventListener('keyup', toucheClavier, true);
  /* Dès qu'on reprend la souris ou le doigt, le cadre s'efface ; une flèche le fait revenir. */
  doc.addEventListener('pointerdown', function () { if (clavier.visible) { cacherClavier(); } }, true);
  racine.addEventListener('resize', poserCadre);

  function ecranAccueil() {
    var r = donnees.reglages, total = Niveaux.total(donnees.etoiles);
    var maximum = Niveaux.MONDES.reduce(function (s, m) { return s + m.defis.length * 3; }, 0);

    var parent = h('button', { type: 'button', 'class': 'parent-bouton', 'aria-label': 'Espace parent : appui long' },
      [h('span', { 'class': 'bouton__dessin', dessin: Dessins.picto('parent') })]);
    appuiLong(parent, ouvrirParent);

    var liste = h('div', { 'class': 'mondes' }, [affiche(prochaineVideo(), function () { aller('accueil'); })]);
    Niveaux.MONDES.forEach(function (monde, m) {
      var ouvert = Niveaux.mondeOuvert(donnees.etoiles, m, r.toutOuvert);
      var gagnees = Niveaux.etoilesMonde(donnees.etoiles, monde);
      var dessinPieces = monde.pieces.map(function (t) { return Dessins.piece(t, 'b'); }).join('');
      var carte = h('button', {
        type: 'button', 'class': 'monde-carte monde-carte--' + monde.id + (ouvert ? '' : ' ferme'),
        'aria-label': monde.nom + (ouvert ? ', ' + gagnees + ' étoiles' : ', fermé'),
        onclick: function () {
          if (!ouvert) {
            Sons.jouer('doux'); secouer(carte);
            Sons.dire('Termine d’abord ' + Niveaux.MONDES[m - 1].nom.toLowerCase() + ' !');
            return;
          }
          Sons.jouer('ouvre'); aller('monde', m);
        }
      }, [
        h('span', { 'class': 'monde-carte__numero', texte: String(m + 1) }),
        h('span', { 'class': 'monde-carte__pieces', dessin: ouvert ? '' : dessinPieces }),
        h('span', { 'class': 'monde-carte__texte' }, [
          h('span', { 'class': 'monde-carte__nom', texte: monde.nom }),
          ouvert
            ? h('span', { 'class': 'monde-carte__score' }, [
              h('span', { 'class': 'monde-carte__etoile', dessin: Dessins.etoile(true) }),
              h('span', { texte: gagnees + ' / ' + monde.defis.length * 3 })])
            : h('span', { 'class': 'monde-carte__cadenas', dessin: Dessins.picto('cadenas') })
        ])
      ]);
      /* Le dessin des pièces d'un monde ouvert est l'écran de sa vidéo : on le touche, elle se lance. */
      var film = histoireDuMonde(monde.id), neuve = donnees.histoires[film.id] !== true;
      var ecranVideo = !ouvert ? null : h('button', { type: 'button', 'class': 'monde-video' + (neuve ? ' monde-video--neuve' : ''),
        'aria-label': 'Regarder la vidéo : ' + film.titre + (neuve ? ' (nouvelle)' : ''),
        onclick: function () { Sons.jouer('ouvre'); voir(film.id, function () { aller('accueil'); }); } }, [
        h('span', { 'class': 'monde-video__pieces', dessin: dessinPieces }),
        h('span', { 'class': 'monde-video__jouer', dessin: Dessins.picto('suivant') })
      ]);
      liste.appendChild(h('div', { 'class': 'monde-rang' }, [carte, ecranVideo]));
    });

    /* Galop, le coach : son mot d'accueil et l'objectif du jour. Il ne propose plus de défi : l'enfant choisit
       son monde dans la liste (le bouton vert qui y menait tout droit a été retiré). */
    var mot = Coach.accueil({ prenom: prenom(), carnet: donnees.carnet, etoiles: donnees.etoiles, jour: aujourdhui(),
      cible: r.objectif, toutOuvert: r.toutOuvert });
    var points = h('span', { 'class': 'coach__points', role: 'img',
      'aria-label': 'Objectif du jour : ' + mot.objectif.fait + ' sur ' + mot.objectif.cible });
    for (var k = 0; k < mot.objectif.cible; k++) { points.appendChild(h('span', { 'class': 'coach__point' + (k < mot.objectif.fait ? ' fait' : '') })); }
    if (prochaineVideo() && Object.keys(donnees.carnet.jours).length) { mot.texte += ' Une nouvelle vidéo t’attend !'; }
    function saluer() { seance.salue = true; Sons.dire(mot.texte); }
    var coach = h('div', { 'class': 'coach' }, [
      h('button', { type: 'button', 'class': 'coach__bulle', 'aria-label': 'Écouter Galop, le coach',
        onclick: function () { Sons.jouer('touche'); saluer(); } }, [
        h('span', { 'class': 'coach__texte', texte: mot.texte }),
        h('span', { 'class': 'coach__bas' }, [
          h('span', { 'class': 'coach__mot', texte: 'Objectif du jour' }), points,
          mot.serie >= 2 ? h('span', { 'class': 'coach__serie', texte: mot.serie + ' jours de suite' }) : null])
      ])
    ]);

    scene.appendChild(h('div', { 'class': 'page page--accueil', onpointerdown: function (ev) {
      /* Le premier doigt posé hors d'un bouton : le coach dit bonjour (une voix ne part qu'après un geste). */
      if (!seance.salue && !(ev.target.closest && ev.target.closest('button'))) { saluer(); }
    } }, [
      h('header', { 'class': 'barre' }, [parent, h('span', { 'class': 'barre__milieu' }, [
        h('span', { 'class': 'aide-clavier', role: 'img', 'aria-label': 'Au clavier : les flèches pour bouger, la barre d’espace pour choisir' },
          ['←', '↑', '↓', '→'].map(function (f) { return h('span', { 'class': 'aide-clavier__touche', texte: f }); })
            .concat([h('span', { 'class': 'aide-clavier__touche aide-clavier__touche--barre', texte: 'espace' })]))
      ]), boutonSon()]),
      h('div', { 'class': 'titre' }, [
        h('span', { 'class': 'titre__mascotte', dessin: Dessins.piece('C', 'b') }),
        h('h1', { 'class': 'titre__mots' }, [
          h('span', { 'class': 'titre__petit', texte: 'Les échecs de' }),
          h('span', { 'class': 'titre__grand', texte: prenom() })
        ]),
        h('span', { 'class': 'titre__total', 'aria-label': total + ' étoiles sur ' + maximum }, [
          h('span', { 'class': 'titre__etoile', dessin: Dessins.etoile(true) }), h('span', { texte: String(total) })])
      ]),
      coach,
      liste
    ]));
  }

  function ecranMonde() {
    var monde = Niveaux.MONDES[vue.monde], r = donnees.reglages, numero = vue.monde;
    var film = histoireDuMonde(monde.id);
    var grille = h('div', { 'class': 'defis' });
    monde.defis.forEach(function (defi) {
      var ouvert = Niveaux.defiOuvert(donnees.etoiles, defi, r.toutOuvert), gagnees = donnees.etoiles[defi.id] || 0;
      var tuile = h('button', {
        type: 'button', 'class': 'defi-tuile' + (ouvert ? '' : ' ferme') + (gagnees ? ' reussi' : ''),
        'aria-label': 'Défi ' + (defi.rang + 1) + ', ' + defi.titre + (ouvert ? '' : ', fermé'),
        onclick: function () {
          if (!ouvert) { Sons.jouer('doux'); secouer(tuile); Sons.dire('Réussis d’abord le défi d’avant !'); return; }
          Sons.jouer('ouvre'); aller('jeu', vue.monde, defi.id);
        }
      }, [
        h('span', { 'class': 'defi-tuile__numero', texte: String(defi.rang + 1) }),
        h('span', { 'class': 'defi-tuile__titre', texte: defi.titre }),
        ouvert ? notes(gagnees) : h('span', { 'class': 'defi-tuile__cadenas', dessin: Dessins.picto('cadenas') }),
        Niveaux.estRobot(defi) ? h('span', { 'class': 'defi-tuile__robot', dessin: Dessins.robot }) : null
      ]);
      grille.appendChild(tuile);
    });
    scene.appendChild(h('div', { 'class': 'page page--monde' }, [
      h('header', { 'class': 'barre' }, [
        bouton('rond', 'Retour à l’accueil', Dessins.picto('retour'), function () { Sons.jouer('touche'); aller('accueil'); }),
        h('h1', { 'class': 'barre__titre', texte: monde.nom }),
        boutonSon()
      ]),
      affiche(film.id, function () { aller('monde', numero); }),
      grille
    ]));
    /* Tant que la vidéo du monde n'a pas été vue, le coach la signale, une fois par séance. Rien n'oblige. */
    if (donnees.histoires[film.id] !== true && !seance.invites[film.id]) {
      seance.invites[film.id] = true;
      Sons.dire('Tu veux voir la vidéo ? Touche la grande flèche, tout en haut !');
    }
  }

  function secouer(element) {
    element.classList.remove('secoue');
    void element.offsetWidth;
    element.classList.add('secoue');
  }

  /** Un appui tenu 1,2 seconde : l'entrée discrète de l'espace parent. */
  function appuiLong(element, action) {
    var minuterie = 0;
    function lacher() { racine.clearTimeout(minuterie); minuterie = 0; element.classList.remove('tenu'); }
    element.addEventListener('pointerdown', function () {
      lacher(); element.classList.add('tenu');
      minuterie = racine.setTimeout(function () { lacher(); action(); }, 1200);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (nom) { element.addEventListener(nom, lacher); });
    element.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
    element.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { action(); } });
  }

  /* ---------- Le jeu ---------- */

  var BRAVOS = ['Bravo', 'Super', 'Génial', 'Trop fort', 'Magnifique'];

  function ecranJeu() {
    var defi = Niveaux.trouver(vue.defi), monde = Niveaux.MONDES[defi.monde];
    var robot = Niveaux.estRobot(defi);
    var r = donnees.reglages;
    var sit, minimum = 0, historique = [], nbIndices = 0, nbRates = 0, nbRepris = 0;
    var debut = Date.now(), vus = {}, indiceMontre = null, veille = 0, relances = 0, retourBulle = 0, choixCoach = null;
    var selection = null, cibles = [], bloque = true, glisser = null, vivant = true, fini = false;
    var l = defi.plateau[0].length, ht = defi.plateau.length;

    var casesEl = h('div', { 'class': 'cases' }), calque = h('div', { 'class': 'calque' });
    var traits = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    traits.setAttribute('class', 'traits'); traits.setAttribute('viewBox', '0 0 ' + l + ' ' + ht);
    var marques = h('div', { 'class': 'marques' });         // là où la pièce choisie peut aller, au-dessus de tout
    var plateau = h('div', { 'class': 'plateau', style: '--l:' + l + ';--h:' + ht }, [casesEl, traits, calque, marques]);
    var cases = [];
    for (var i = 0; i < l * ht; i++) {
      var caseEl = h('div', { 'class': 'case ' + (((i % l) + ((i / l) | 0)) % 2 ? 'foncee' : 'claire') });
      cases.push(caseEl); casesEl.appendChild(caseEl);
    }
    var zone = h('div', { 'class': 'zone-plateau' }, [plateau]);
    var compteur = h('span', { 'class': 'compteur' });
    var bulleTexte = h('span', { 'class': 'bulle__texte' });
    var bulleQui = h('span', { 'class': 'bulle__qui' });
    /** La bulle : la phrase, et à côté le dessin de la pièce dont elle parle (jamais une autre). */
    function ecrire(texte) {
      var qui = Coach.dessine(texte, defi), cle = qui.t + qui.c;
      bulleTexte.textContent = insecable(texte);
      if (bulleQui.getAttribute('data-piece') !== cle) { bulleQui.setAttribute('data-piece', cle); bulleQui.innerHTML = Dessins.piece(qui.t, qui.c); }
    }
    ecrire(defi.dit);
    var bulle = h('button', { type: 'button', 'class': 'bulle', 'aria-label': 'Réécouter la consigne',
      onclick: function () { Sons.jouer('touche'); Sons.dire(bulleTexte.textContent.replace(/\u00a0/g, ' ')); } }, [
      bulleQui, bulleTexte,
      h('span', { 'class': 'bulle__voix', dessin: Dessins.picto('voix') })
    ]);
    var tour = robot ? h('div', { 'class': 'tour' }, [
      h('span', { 'class': 'tour__robot', dessin: Dessins.robot }), h('span', { 'class': 'tour__mot', texte: 'À toi !' })]) : null;
    var page = h('div', { 'class': 'page page--jeu' }, [
      h('header', { 'class': 'barre' }, [
        bouton('rond', 'Retour au monde', Dessins.picto('retour'), function () { Sons.jouer('touche'); aller('monde', defi.monde); }),
        h('h1', { 'class': 'barre__titre', texte: defi.titre }),
        boutonSon()
      ]),
      bulle,
      h('div', { 'class': 'sous-bulle' }, [compteur, tour]),
      zone,
      h('footer', { 'class': 'outils' }, [
        bouton('outil outil--indice', 'Un indice', Dessins.picto('ampoule'), indice, 'Indice'),
        bouton('outil', 'Annuler le dernier coup', Dessins.picto('annuler'), annuler, 'Retour'),
        bouton('outil', 'Recommencer le défi', Dessins.picto('recommencer'), function () { Sons.jouer('touche'); demarrer(); }, 'Encore')
      ])
    ]);
    scene.appendChild(page);

    /* Le plateau prend toute la place libre, en cases carrées. */
    function ajuster() {
      var cote = Math.floor(Math.min(zone.clientWidth / l, zone.clientHeight / ht, 104));
      if (cote > 0) { plateau.style.width = cote * l + 'px'; plateau.style.height = cote * ht + 'px'; }
    }
    var observateur = null;
    if (racine.ResizeObserver) { observateur = new racine.ResizeObserver(ajuster); observateur.observe(zone); }
    racine.addEventListener('resize', ajuster);
    ajuster();

    /** Le coach parle : le texte s'affiche dans la bulle et se dit. options.leger : un mot en passant, qui ne
        coupe jamais une phrase en cours et laisse la consigne revenir dans la bulle ; options.oral : ce qui
        se dit, quand ce n'est pas tout à fait ce qui s'écrit. */
    function parler(texte, options) {
      options = options || {};
      /* Un mot léger qui tomberait sur une phrase en cours ne se dit pas et ne s'écrit pas : la bulle montre
         toujours ce que la voix dit. */
      if (!Sons.dire(options.oral || texte, { leger: !!options.leger }) && options.leger) { return; }
      racine.clearTimeout(retourBulle);
      ecrire(texte);
      bulle.classList.remove('bulle--neuve'); void bulle.offsetWidth; bulle.classList.add('bulle--neuve');
      if (options.leger) {
        retourBulle = racine.setTimeout(function () { if (vivant && !fini) { ecrire(defi.dit); } }, 3500);
      }
    }

    /** Le coach veille : si rien ne bouge pendant un moment, il propose son aide, puis redit la consigne. */
    function reveiller() {
      racine.clearTimeout(veille);
      if (!r.coach || !vivant || fini) { return; }
      veille = racine.setTimeout(function () {
        if (!vivant || fini) { return; }
        if (bloque || Sons.parleEncore()) { reveiller(); return; }
        relances++;
        if (relances === 1) {
          parler(robot ? 'À toi de jouer ! Si tu veux de l’aide, touche l’ampoule.' : 'Tu veux un coup de pouce ? Touche l’ampoule !', { leger: true });
          var ampoule = page.querySelector('.outil--indice');
          ampoule.classList.remove('appelle'); void ampoule.offsetWidth; ampoule.classList.add('appelle');
          montrerCeuxQuiBougent();
          reveiller();
        } else if (relances === 2) { parler(defi.dit, { leger: true }); }
      }, 15000);
    }
    function bouge() { relances = 0; reveiller(); }

    /* ----- Dessiner ----- */

    function placer(element, index) {
      element.style.left = (index % l) * 100 / l + '%';
      element.style.top = ((index / l) | 0) * 100 / ht + '%';
    }
    function pieceEl(index) { return calque.querySelector('.piece[data-i="' + index + '"]'); }

    function dessiner() {
      calque.innerHTML = '';
      sit.etoiles.forEach(function (index) {
        var e = h('div', { 'class': 'etoile', 'data-i': index, dessin: Dessins.etoileJeu });
        placer(e, index); calque.appendChild(e);
      });
      sit.etat.cases.forEach(function (p, index) {
        if (!p) { return; }
        var e = h('div', { 'class': p.c === 'x' ? 'piece piece--rocher' : 'piece piece--' + p.c, 'data-i': index,
          dessin: p.c === 'x' ? Dessins.rocher : Dessins.piece(p.t, p.c) });
        placer(e, index); calque.appendChild(e);
      });
      peindreCases();
      peindreCompteur();
    }

    function peindreCases() {
      var e = sit.etat, roi = Echecs.trouverRoi(e, 'b'), enEchec = roi >= 0 && Echecs.attaquee(e, roi, 'n');
      cases.forEach(function (caseEl, index) {
        var classes = 'case ' + (((index % l) + ((index / l) | 0)) % 2 ? 'foncee' : 'claire');
        if (defi.danger && (!e.cases[index] || index === roi) && Echecs.attaquee(e, index, 'n')) { classes += ' danger'; }
        if (index === roi && enEchec) { classes += ' echec'; }
        if (sit.dernier && robot && (index === sit.dernier.de || index === sit.dernier.a)) { classes += ' dernier'; }
        if (index === selection) { classes += ' choisie'; }
        caseEl.className = classes;
      });
      marques.innerHTML = '';
      cibles.forEach(function (m) {                        // un point sur une case vide, un anneau autour d'une pièce ou d'une étoile
        var anneau = m.prise || sit.etoiles.indexOf(m.a) >= 0;
        var marque = h('div', { 'class': 'marque' + (anneau ? ' marque--anneau' : ''), 'data-i': m.a }, [h('span')]);
        placer(marque, m.a); marques.appendChild(marque);
      });
      peindreAideL();
    }

    /** L'aide du cavalier : le chemin en L vers chaque case où il peut sauter. */
    function peindreAideL() {
      var chemins = '';
      if (selection !== null && donnees.reglages.aideL && sit.etat.cases[selection] && sit.etat.cases[selection].t === 'C') {
        var c0 = selection % l + 0.5, r0 = ((selection / l) | 0) + 0.5;
        cibles.forEach(function (m) {
          var c1 = m.a % l + 0.5, r1 = ((m.a / l) | 0) + 0.5;
          var coude = Math.abs(c1 - c0) === 2 ? c1 + ' ' + r0 : c0 + ' ' + r1;
          chemins += '<path d="M' + c0 + ' ' + r0 + 'L' + coude + 'L' + c1 + ' ' + r1 + '"/>';
        });
      }
      traits.innerHTML = chemins;
    }

    function peindreCompteur() {
      compteur.innerHTML = '';
      if (defi.but === 'etoiles') {
        var toutes = Niveaux.creer(defi).etoiles.length, prises = toutes - sit.etoiles.length;
        for (var k = 0; k < toutes; k++) { compteur.appendChild(h('span', { 'class': 'compteur__une', dessin: Dessins.etoile(k < prises) })); }
      } else if (defi.but === 'captures') {
        sit.etat.cases.forEach(function (p) {
          if (p && p.c === 'n' && p.t !== 'R') { compteur.appendChild(h('span', { 'class': 'compteur__piece', dessin: Dessins.piece(p.t, 'n') })); }
        });
      }
    }

    function peindreTour() {
      if (!tour) { return; }
      var aLui = sit.etat.trait === 'n';
      tour.classList.toggle('tour--robot', aLui);
      tour.lastChild.textContent = insecable(aLui ? 'Le robot joue…' : 'À toi !');
    }

    /* ----- Choisir et jouer ----- */

    function coupsEnfant() {
      if (robot) { return sit.etat.trait === 'b' ? Echecs.coupsLegaux(sit.etat, 'b') : []; }
      return Niveaux.coups(sit);
    }
    function effacerIndice() {
      cases.forEach(function (caseEl) { caseEl.classList.remove('indice-de', 'indice-a'); });
      var saute = calque.querySelector('.piece.saute');
      if (saute) { saute.classList.remove('saute'); }
    }
    function choisir(index, coups) { selection = index; cibles = coups; peindreCases(); }
    function lacherChoix() { selection = null; cibles = []; peindreCases(); }
    function clignoterCibles() {
      Array.prototype.forEach.call(marques.children, function (marque) {
        marque.classList.remove('appel'); void marque.offsetWidth; marque.classList.add('appel');
      });
    }
    /** Aide douce : fait danser les pièces qui peuvent bouger. */
    function montrerCeuxQuiBougent() {
      var departs = {};
      coupsEnfant().forEach(function (m) { departs[m.de] = true; });
      Object.keys(departs).forEach(function (index) { var e = pieceEl(index); if (e) { secouerDoux(e); } });
    }
    function secouerDoux(e) { e.classList.remove('coucou'); void e.offsetWidth; e.classList.add('coucou'); }

    function caseSous(x, y) {
      var cadre = plateau.getBoundingClientRect();
      if (x < cadre.left || y < cadre.top || x >= cadre.right || y >= cadre.bottom) { return -1; }
      return Math.floor((y - cadre.top) / cadre.height * ht) * l + Math.floor((x - cadre.left) / cadre.width * l);
    }

    /** Un appui sur une case, au doigt, à la souris ou au clavier : joue le coup si la case est une des cibles
        de la pièce choisie, sinon choisit la pièce qui s'y trouve. Rend { dejaChoisie } quand une pièce vient
        d'être prise en main (le doigt peut alors la faire glisser), sinon null. */
    function toucherCase(index) {
      if (bloque || fini || glisser) { return null; }
      effacerIndice(); bouge();
      var vers = selection === null ? null : cibles.filter(function (m) { return m.a === index; })[0];
      if (vers) { jouerCoup(vers, false); return null; }
      var p = sit.etat.cases[index];
      if (p && p.c === 'b') {
        var coups = coupsEnfant().filter(function (m) { return m.de === index; });
        if (!coups.length) {
          Sons.jouer('doux'); lacherChoix();
          var e = pieceEl(index); if (e) { secouer(e); }
          montrerCeuxQuiBougent();
          return null;
        }
        var dejaChoisie = selection === index;
        Sons.jouer('touche');
        choisir(index, coups);
        if (r.coach && !vus[p.t]) { vus[p.t] = true; parler(Coach.PRESENTE[p.t], { leger: true }); }
        return { dejaChoisie: dejaChoisie };
      }
      if (selection !== null) { Sons.jouer('doux'); clignoterCibles(); } else { montrerCeuxQuiBougent(); }
      return null;
    }

    plateau.addEventListener('pointerdown', function (ev) {
      if (bloque || fini || glisser) { return; }
      var index = caseSous(ev.clientX, ev.clientY);
      if (index < 0) { return; }
      ev.preventDefault();
      var prise = toucherCase(index);
      if (!prise) { return; }
      glisser = { index: index, x: ev.clientX, y: ev.clientY, actif: false, id: ev.pointerId, element: pieceEl(index),
        dejaChoisie: prise.dejaChoisie, souris: ev.pointerType === 'mouse', leve: ev.pointerType === 'mouse' ? 0 : 0.55 };
      try { plateau.setPointerCapture(ev.pointerId); } catch (e2) { /* sans capture, le tap marche quand même */ }
    });

    plateau.addEventListener('pointermove', function (ev) {
      if (!glisser || ev.pointerId !== glisser.id) { return; }
      var cadre = plateau.getBoundingClientRect(), cote = cadre.width / l;
      if (!glisser.actif) {
        /* À la souris, une main d'enfant bouge en cliquant : la pièce ne part qu'après un tiers de case. */
        if (Math.abs(ev.clientX - glisser.x) + Math.abs(ev.clientY - glisser.y) < (glisser.souris ? Math.max(12, cote / 3) : 12)) { return; }
        glisser.actif = true; glisser.element.classList.add('glisse');
      }
      glisser.element.style.left = (ev.clientX - cadre.left - cote / 2) + 'px';
      glisser.element.style.top = (ev.clientY - cadre.top - cote / 2 - glisser.leve * cote) + 'px';
      var survol = caseSous(ev.clientX, ev.clientY - glisser.leve * cote);
      Array.prototype.forEach.call(marques.children, function (marque) {
        marque.classList.toggle('survol', +marque.getAttribute('data-i') === survol);
      });
    });

    function finGlisser(ev, annule) {
      if (!glisser || ev.pointerId !== glisser.id) { return; }
      var g = glisser; glisser = null;
      Array.prototype.forEach.call(marques.children, function (marque) { marque.classList.remove('survol'); });
      if (!g.actif) { if (g.dejaChoisie) { lacherChoix(); } return; }
      var cote = plateau.getBoundingClientRect().width / l;
      var index = annule ? -1 : caseSous(ev.clientX, ev.clientY - g.leve * cote);
      var vers = cibles.filter(function (m) { return m.a === index; })[0];
      g.element.classList.remove('glisse');
      if (vers) { placer(g.element, vers.a); jouerCoup(vers, true); return; }
      placer(g.element, g.index);
      if (index !== g.index) { Sons.jouer('doux'); clignoterCibles(); }
    }
    plateau.addEventListener('pointerup', function (ev) { finGlisser(ev, false); });
    plateau.addEventListener('pointercancel', function (ev) { finGlisser(ev, true); });

    /** Fait glisser une pièce à l'écran pour un coup (et sa tour pour un roque), efface ce qui est croqué. */
    function animer(etat, m, deposee) {
      var e = pieceEl(m.de), passe = Niveaux.chemin(etat, m);
      var prise = m.passant ? pieceEl(((m.de / l) | 0) * l + (m.a % l)) : (m.prise ? pieceEl(m.a) : null);
      if (prise) { prise.classList.add('croquee'); }
      if (e) { e.classList.add('bouge'); placer(e, m.a); }
      if (m.roque) {
        var rang = ((m.a / 8) | 0) * 8, tourEl = pieceEl(m.roque === 'R' ? rang + 7 : rang);
        if (tourEl) { tourEl.classList.add('bouge'); placer(tourEl, m.roque === 'R' ? rang + 5 : rang + 3); }
      }
      Array.prototype.forEach.call(calque.querySelectorAll('.etoile'), function (etoileEl) {
        if (passe.indexOf(+etoileEl.getAttribute('data-i')) >= 0) { etoileEl.classList.add('ramassee'); }
      });
      return attendre(deposee ? 160 : 330);
    }

    function jouerCoup(m, deposee) {
      bloque = true;
      var avant = sit;
      historique.push(sit);
      selection = null; cibles = []; peindreCases();
      animer(avant.etat, m, deposee).then(function () {
        if (!vivant) { return; }
        sit = robot
          ? { defi: defi, etat: Echecs.jouer(avant.etat, m), etoiles: [], n: avant.n + 1, dernier: m }
          : Niveaux.appliquer(avant, m);
        var ramassees = avant.etoiles.length - sit.etoiles.length;
        Sons.jouer(ramassees ? 'etoile' : m.prise ? 'prise' : 'pose');
        dessiner();
        bouge();
        if (robot) { apresCoupDePartie(m, 'b', avant.etat); } else { apresCoupSolo(m, avant); }
      });
    }

    function apresCoupSolo(m, avant) {
      if (Niveaux.gagne(sit)) { feter(Niveaux.etoilesGagnees(sit.n, nbIndices, minimum), 'gagne'); return; }
      if (Niveaux.estUnCoup(defi)) { rater('Presque ! Essaie un autre coup.'); return; }
      if (Niveaux.resoudre(sit) === null) { rater('Oh, par là c’est coincé ! Essaie un autre chemin.'); return; }
      /* Le rappel après le grand saut du pion compte : il se dit même si la consigne n'est pas finie. */
      if (r.coach) { parler(Coach.apresCoupSolo(sit, m, avant, seance.rang++), { leger: !m.double }); }
      else if (m.promo) { parler('Ton pion est devenu une dame !'); }
      bloque = false;
    }

    /** Jamais de punition : le coup qui ne mène nulle part est repris en douceur, et après deux essais
        l'indice s'allume tout seul. */
    function rater(texte) {
      nbRates++;
      Sons.jouer('doux');
      parler(texte);
      attendre(900).then(function () {
        if (!vivant) { return; }
        sit = historique.pop();
        calque.classList.add('revient'); dessiner();
        racine.setTimeout(function () { calque.classList.remove('revient'); }, 400);
        bloque = false;
        if (nbRates >= 2) { montrerIndice(false); }
      });
    }

    /* ----- Les parties contre le robot ----- */

    var rappelFait = false;
    function compterPions(etat, couleur) {
      return etat.cases.filter(function (p) { return p && p.t === 'P' && p.c === couleur; }).length;
    }
    /** 'gagne', 'egal', 'perdu' (du côté de l'enfant) ou null si la partie continue. */
    function finDePartie(m, joueur) {
      var e = sit.etat;
      if (defi.but === 'course') {
        if (m.promo) { return joueur === 'b' ? 'gagne' : 'perdu'; }
        if (!Echecs.coupsLegaux(e, 'b').length && !Echecs.coupsLegaux(e, 'n').length) {
          var ecart = compterPions(e, 'b') - compterPions(e, 'n');
          return ecart > 0 ? 'gagne' : ecart < 0 ? 'perdu' : 'egal';
        }
        return null;
      }
      var st = Echecs.statut(e);
      if (st.fin === 'mat') { return joueur === 'b' ? 'gagne' : 'perdu'; }
      if (st.fin || e.n >= 160) { return 'egal'; }
      return null;
    }

    function apresCoupDePartie(m, joueur, etatAvant) {
      var fin = finDePartie(m, joueur);
      if (fin) { feter(Niveaux.etoilesPartie(fin), fin); return; }
      if (!Echecs.coupsLegaux(sit.etat).length) {          // course : celui qui est bloqué passe son tour
        var passe = Echecs.copier(sit.etat); passe.trait = Echecs.adverse(passe.trait);
        sit = { defi: defi, etat: passe, etoiles: [], n: sit.n, dernier: sit.dernier };
      }
      peindreTour();
      var bravo = null;
      if (joueur === 'b') {
        /* Le coach regarde le coup avant que le robot réponde : une pièce offerte ? Il prévient et laisse choisir. */
        var danger = (r.alerte && defi.but === 'partie' && sit.etat.trait === 'n') ? Coach.gaffe(m, sit.etat) : null;
        if (danger) { proposerDeRejouer(danger); return; }
        bravo = r.coach ? Coach.apresCoupEnfant(m, sit.etat) : (m.promo ? 'Ton pion est devenu une dame !' : null);
        /* Un petit pas là où le grand saut était permis : le coach le rappelle, une seule fois par partie. */
        var rappel = (r.coach && !bravo && !rappelFait && etatAvant) ? Coach.rappelGrandSaut(m, etatAvant) : null;
        if (rappel) { rappelFait = true; parler(rappel); bravo = rappel; }
        else if (bravo) { parler(bravo, { leger: !m.double }); }      // le grand saut se salue toujours : c'est ce qu'on apprend
      }
      if (sit.etat.trait === 'n') { tourDuRobot(bravo ? 1500 : 750); return; }
      bloque = false;
      var echec = Echecs.enEchec(sit.etat, 'b');
      if (echec) { Sons.jouer('echec'); }
      var dit = joueur === 'n' ? Coach.apresCoupRobot(m, sit.etat) : null;
      if (dit && (echec || r.coach)) { parler(dit, { leger: !echec }); }
      else if (r.coach) { var occasion = Coach.occasion(sit.etat); if (occasion) { parler(occasion.dit, { leger: true }); } }
    }

    /** « Attention, le robot peut croquer ta dame. Tu veux rejouer ? » : le robot attend la réponse. */
    function proposerDeRejouer(danger) {
      bloque = true;
      Sons.jouer('echec');
      parler(Coach.ditGaffe(danger, prenom()));
      if (danger.sorte === 'piece') { cases[danger.a].classList.add('menace'); }
      if (tour) { tour.lastChild.textContent = insecable('Le robot t’attend'); }
      function fermer() { if (choixCoach) { choixCoach.remove(); choixCoach = null; } }
      choixCoach = h('div', { 'class': 'coach-choix', role: 'group', 'aria-label': 'Le coach te laisse choisir' }, [
        bouton('outil outil--rejouer', 'Je rejoue mon coup', Dessins.picto('annuler'), function () {
          fermer(); Sons.jouer('touche'); nbRepris++;
          sit = historique.pop();
          calque.classList.add('revient'); dessiner(); peindreTour();
          racine.setTimeout(function () { calque.classList.remove('revient'); }, 400);
          bloque = false;
          parler('D’accord ! Cherche un autre coup.');
          bouge();
        }, 'Je rejoue'),
        bouton('outil', 'Je garde mon coup', Dessins.picto('suivant'), function () {
          fermer(); Sons.jouer('touche'); peindreCases(); tourDuRobot(400);
        }, 'Je continue')
      ]);
      page.insertBefore(choixCoach, page.querySelector('.outils'));
      viserClavier(choixCoach.firstChild);
    }

    function tourDuRobot(delai) {
      bloque = true;
      attendre(delai || 750).then(function () {
        if (!vivant) { return; }
        var m = Echecs.coupRobot(sit.etat, donnees.reglages.robot);
        if (!m) { bloque = false; return; }
        var avant = sit;
        animer(avant.etat, m, false).then(function () {
          if (!vivant) { return; }
          sit = { defi: defi, etat: Echecs.jouer(avant.etat, m), etoiles: [], n: avant.n + 1, dernier: m };
          Sons.jouer(m.prise ? 'prise' : 'pose');
          dessiner();
          apresCoupDePartie(m, 'n');
        });
      });
    }

    /* ----- Indice, retour, fête ----- */

    function montrerIndice(compte) {
      var m = null;
      if (robot) { m = sit.etat.trait === 'b' ? Echecs.meilleurCoup(sit.etat, l * ht <= 36 ? 3 : 2) : null; }
      else { var route = Niveaux.resoudre(sit); m = route && route.length ? route[0] : null; }
      if (!m) { return null; }
      if (compte) { nbIndices++; }
      lacherChoix(); effacerIndice();
      cases[m.de].classList.add('indice-de'); cases[m.a].classList.add('indice-a');
      var e = pieceEl(m.de); if (e) { e.classList.add('saute'); }
      Sons.jouer('indice');
      return m;
    }
    /** Premier appui : le coach montre le coup. Second appui sur la même position d'un défi solo : il le joue
        lui-même, pour que l'enfant ne reste jamais coincé. */
    function indice() {
      if (bloque || fini) { return; }
      bouge();
      if (!robot && indiceMontre && indiceMontre.n === sit.n) {
        var coup = indiceMontre.coup; indiceMontre = null; nbIndices++;
        effacerIndice();
        parler('Je te montre : comme ça !');
        jouerCoup(coup, false);
        return;
      }
      var m = montrerIndice(true);
      if (!m) { return; }
      indiceMontre = { n: sit.n, coup: m };
      parler(Coach.expliqueIndice(m));
    }
    function annuler() {
      if (bloque || fini || !historique.length) { Sons.jouer('doux'); return; }
      Sons.jouer('touche'); bouge(); indiceMontre = null;
      sit = historique.pop();
      selection = null; cibles = [];
      calque.classList.add('revient'); dessiner(); peindreTour();
      racine.setTimeout(function () { calque.classList.remove('revient'); }, 400);
    }

    function feter(nombre, resultat) {
      fini = true; bloque = true;
      var ancien = donnees.etoiles[defi.id] || 0, mondeDejaFini = Niveaux.mondeFini(donnees.etoiles, monde);
      donnees.etoiles[defi.id] = Math.max(ancien, nombre);
      racine.clearTimeout(veille); racine.clearTimeout(retourBulle);
      compterTemps();
      Coach.noterReussite(donnees.carnet, aujourdhui(), defi.id, Math.max(0, nombre - ancien), nbIndices + nbRates + nbRepris);
      var suite = Coach.apresReussite({ carnet: donnees.carnet, jour: aujourdhui(), cible: r.objectif, minutesPause: r.pause,
        secondesSession: seance.secondes });
      if (suite.pause) { seance.secondes = 0; }          // la pause se propose une fois, puis le compteur repart
      garder();
      var nouveauMonde = !mondeDejaFini && Niveaux.mondeFini(donnees.etoiles, monde) && defi.monde + 1 < Niveaux.MONDES.length;
      var apres = Niveaux.suivant(defi);
      var titre, phrase;
      if (resultat === 'perdu') { titre = 'Bien joué !'; phrase = 'Bien joué ' + prenom() + ' ! Le robot a gagné cette fois. On rejoue ?'; }
      else if (resultat === 'egal') { titre = 'Égalité !'; phrase = 'Égalité ! Bien joué ' + prenom() + ' !'; }
      else {
        titre = auHasard(BRAVOS) + ' !';
        phrase = titre.replace(' !', '') + ' ' + prenom() + ' !' + (defi.but === 'mat' || defi.but === 'partie' ? ' Échec et mat !' : '');
      }
      if (nouveauMonde) { phrase += ' Tu as ouvert un nouveau monde !'; }
      if (suite.texte) { phrase += ' ' + suite.texte; }
      attendre(resultat === 'gagne' ? 450 : 250).then(function () {
        if (!vivant) { return; }
        Sons.jouer('bravo'); Sons.dire(phrase);
        var confettis = h('div', { 'class': 'confettis', 'aria-hidden': 'true' });
        for (var k = 0; k < 18; k++) {
          confettis.appendChild(h('span', { 'class': 'confetti confetti--' + (k % 5),
            style: 'left:' + (4 + (k * 53) % 92) + '%;animation-delay:' + (k % 6) * 0.09 + 's' }));
        }
        var rang = h('div', { 'class': 'fete__notes' });
        for (var n = 1; n <= 3; n++) {
          rang.appendChild(h('span', { 'class': 'fete__note' + (n <= nombre ? ' gagnee' : ''), style: 'animation-delay:' + (0.15 + n * 0.22) + 's',
            dessin: Dessins.etoile(n <= nombre) }));
        }
        function auSuivant() { Sons.jouer('ouvre'); aller('jeu', apres.monde, apres.id); }
        /* À l'heure de la pause, le gros bouton vert ramène à l'accueil ; continuer reste possible, en petit. */
        var actions = h('div', { 'class': 'fete__actions' }, [
          bouton('rond', 'Rejouer ce défi', Dessins.picto('recommencer'), function () { Sons.jouer('touche'); fermerFete(); demarrer(); }),
          apres && !suite.pause
            ? bouton('gros gros--suivant', 'Défi suivant', Dessins.picto('suivant'), auSuivant)
            : bouton('gros gros--suivant', 'Retour à l’accueil', Dessins.picto('maison'), function () { Sons.jouer('ouvre'); aller('accueil'); }),
          apres && suite.pause
            ? bouton('rond', 'Défi suivant', Dessins.picto('suivant'), auSuivant)
            : bouton('rond', 'Retour au monde', Dessins.picto('maison'), function () { Sons.jouer('touche'); aller('monde', defi.monde); })
        ]);
        var fete = h('div', { 'class': 'fete', role: 'dialog', 'aria-label': titre }, [
          confettis,
          h('div', { 'class': 'fete__carte' }, [
            h('span', { 'class': 'fete__qui', dessin: resultat === 'perdu' ? Dessins.robot : Dessins.piece(monde.pieces[0], 'b') }),
            h('p', { 'class': 'fete__titre', texte: titre }),
            rang,
            nouveauMonde ? h('p', { 'class': 'fete__plus', texte: 'Nouveau monde ouvert !' }) : null,
            suite.objectifAtteint ? h('p', { 'class': 'fete__plus', texte: 'Objectif du jour réussi !' }) : null,
            suite.pause ? h('p', { 'class': 'fete__plus', texte: 'C’est l’heure de la pause. À bientôt !' }) : null,
            actions
          ])
        ]);
        page.appendChild(fete);
      });
    }
    function fermerFete() {
      var fete = page.querySelector('.fete');
      if (fete) { fete.remove(); }
    }

    /* ----- Départ ----- */

    function demarrer() {
      fermerFete();
      sit = Niveaux.creer(defi);
      historique = []; nbIndices = 0; nbRates = 0; nbRepris = 0; selection = null; cibles = []; fini = false; glisser = null;
      vus = {}; indiceMontre = null; relances = 0; debut = Date.now();
      var nommee = Coach.vedette(defi);
      if (nommee.c === 'b') { vus[nommee.t] = true; }    // la consigne présente déjà cette pièce : inutile de la renommer
      if (choixCoach) { choixCoach.remove(); choixCoach = null; }
      Coach.noterEssai(donnees.carnet, defi.id);
      if (!robot) { var route = Niveaux.resoudre(Niveaux.apresPrelude(sit)); minimum = route ? route.length : 0; }
      dessiner(); peindreTour(); effacerIndice();
      parler(defi.dit, { oral: (seance.salue ? '' : 'Bonjour ' + prenom() + ' ! ') + defi.dit });
      seance.salue = true;
      reveiller();
      var prelude = Niveaux.coupPrelude(sit);
      if (!prelude) { bloque = false; return; }
      bloque = true;
      attendre(900).then(function () {
        if (!vivant) { return; }
        var avant = sit;
        return animer(avant.etat, prelude, false).then(function () {
          if (!vivant) { return; }
          sit = Niveaux.apresPrelude(avant);
          Sons.jouer('pose'); dessiner();
          bloque = false;
        });
      });
    }

    /** Le temps passé sur le défi va dans le carnet du jour et dans le compteur de la séance (pour la pause). */
    function compterTemps() {
      var secondes = Math.min(1800, (Date.now() - debut) / 1000);
      debut = Date.now();
      Coach.noterTemps(donnees.carnet, aujourdhui(), secondes);
      seance.secondes += secondes;
    }

    partie = {
      quitter: function () {
        vivant = false;
        racine.clearTimeout(veille); racine.clearTimeout(retourBulle);
        if (!fini) { compterTemps(); garder(); }
        if (observateur) { observateur.disconnect(); }
        racine.removeEventListener('resize', ajuster);
      },
      /* Le clavier : appuyer sur une case (un second appui sur la pièce choisie la repose), et la case où
         poser le cadre en arrivant : la pièce choisie, sinon la première qui peut bouger. */
      toucher: function (index) { var prise = toucherCase(index); if (prise && prise.dejaChoisie) { lacherChoix(); } },
      caseClavier: function () {
        var index = selection, coups;
        if (index === null) { coups = coupsEnfant(); index = coups.length ? coups[0].de : -1; }
        if (index < 0) { sit.etat.cases.forEach(function (p, k) { if (p && p.c === 'b') { index = k; } }); }
        return cases[index < 0 ? Math.floor(l * ht / 2) : index];
      },
      /* Pour les essais : où en est le défi, sans toucher à l'écran. */
      etat: function () {
        var lignes = [];
        for (var rr = 0; rr < ht; rr++) {
          lignes.push(sit.etat.cases.slice(rr * l, rr * l + l).map(function (p) {
            return !p ? '.' : p.c === 'x' ? '#' : p.c === 'n' ? p.t.toLowerCase() : p.t;
          }).join(''));
        }
        return { defi: defi.id, bloque: bloque, fini: fini, n: sit.n, trait: sit.etat.trait, etoiles: sit.etoiles.slice(), indices: nbIndices, lignes: lignes,
          choix: !!choixCoach, bulle: bulleTexte.textContent.replace(/\u00a0/g, ' '), dessin: bulleQui.getAttribute('data-piece') };
      }
    };
    demarrer();
  }

  /* ---------- L'espace parent ---------- */

  function ouvrirParent() {
    var r = donnees.reglages, confirme = false;
    function interrupteur(nom, cle, aide) {
      var b = h('button', { type: 'button', 'class': 'interrupteur', role: 'switch', id: 'reglage-' + cle, onclick: function () {
        r[cle] = !r[cle]; garder(); appliquerReglages(); peindre();
      } }, [h('span', { 'class': 'interrupteur__bille' })]);
      function peindre() { b.setAttribute('aria-checked', r[cle] ? 'true' : 'false'); }
      peindre();
      return h('div', { 'class': 'reglage' }, [
        h('label', { 'class': 'reglage__nom', 'for': 'reglage-' + cle }, [h('span', { texte: nom }), aide ? h('small', { texte: aide }) : null]), b]);
    }
    function choixParmi(nom, cle, options) {
      var groupe = h('div', { 'class': 'choix choix--' + options.length, role: 'radiogroup', 'aria-label': nom });
      options.forEach(function (choix) {
        var b = h('button', { type: 'button', 'class': 'choix__un', role: 'radio', texte: choix[0], onclick: function () {
          r[cle] = choix[1]; garder();
          Array.prototype.forEach.call(groupe.children, function (autre) { autre.setAttribute('aria-checked', autre === b ? 'true' : 'false'); });
        } });
        b.setAttribute('aria-checked', r[cle] === choix[1] ? 'true' : 'false');
        groupe.appendChild(b);
      });
      return h('div', { 'class': 'reglage reglage--pile' }, [h('span', { 'class': 'reglage__nom', texte: nom }), groupe]);
    }
    var bilan = h('div', { 'class': 'bilan' }, [h('h3', { texte: 'Le carnet du coach' })].concat(
      Coach.bilan(donnees.carnet, donnees.etoiles, aujourdhui()).map(function (ligne) { return h('p', { texte: ligne }); })));
    function champ(id, nom, cle, aide) {
      var saisie = h('input', { type: 'text', id: id, 'class': 'champ', maxlength: '20', autocomplete: 'off', value: r[cle],
        oninput: function () { r[cle] = saisie.value.slice(0, 20); garder(); appliquerReglages(); } });
      return h('div', { 'class': 'reglage reglage--champ' }, [
        h('label', { 'class': 'reglage__nom', 'for': id }, [h('span', { texte: nom }), aide ? h('small', { texte: aide }) : null]), saisie]);
    }
    var effacer = h('button', { type: 'button', 'class': 'danger-bouton', texte: 'Effacer les étoiles et le carnet', onclick: function () {
      if (!confirme) { confirme = true; effacer.textContent = insecable('Sûr ? Toucher encore pour tout effacer'); effacer.classList.add('danger-bouton--sur'); return; }
      donnees.etoiles = {}; donnees.carnet = Coach.carnet(null); garder();
      confirme = false; effacer.textContent = 'Étoiles et carnet effacés'; effacer.classList.remove('danger-bouton--sur'); effacer.disabled = true;
    } });
    function fermer() { voile.remove(); afficher(); }
    var voile = h('div', { 'class': 'voile', role: 'dialog', 'aria-label': 'Espace parent' }, [
      h('div', { 'class': 'parents' }, [
        h('header', { 'class': 'parents__tete' }, [
          h('h2', { texte: 'Espace parent' }),
          bouton('rond rond--petit', 'Fermer', Dessins.picto('fermer'), fermer)
        ]),
        bilan,
        champ('champ-prenom', 'Prénom', 'prenom'),
        champ('champ-prenom-oral', 'Prénom, comme il se dit', 'prenomOral', 'Si la voix le prononce mal. « Gassien » se lit ga-sien.'),
        interrupteur('Voix du coach', 'voix', 'Galop lit les consignes et parle à l’enfant.'),
        interrupteur('Le coach commente les coups', 'coach', 'Encouragements, nom des pièces, relance quand rien ne bouge.'),
        interrupteur('Le coach prévient avant une gaffe', 'alerte', 'En partie : « le robot peut croquer ta dame, tu veux rejouer ? »'),
        choixParmi('Objectif du jour', 'objectif', [['2 défis', 2], ['3 défis', 3], ['5 défis', 5]]),
        choixParmi('Pause conseillée après', 'pause', [['10 min', 10], ['15 min', 15], ['20 min', 20], ['Jamais', 0]]),
        interrupteur('Aide du cavalier', 'aideL', 'Dessine le chemin en L de chaque saut.'),
        choixParmi('Force du robot', 'robot', [['Très doux', 1], ['Doux', 2], ['Malin', 3]]),
        interrupteur('Ouvrir tous les mondes', 'toutOuvert', 'Sans attendre les étoiles.'),
        effacer,
        h('p', { 'class': 'parents__note', texte: 'Les étoiles sont gardées sur ce téléphone seulement. 3 étoiles : sans indice et sans détour.' })
      ])
    ]);
    if (partie) { partie.quitter(); partie = null; }
    doc.body.appendChild(voile);
  }

  /* ---------- Les histoires de Galop : de petits films animés et racontés (scénarios dans histoires.js) ---------- */

  function ecranHistoire() {
    var histoire = Histoires.trouver(conte.id, prenom()) || Histoires.trouver('pions', prenom());
    var scenes = histoire.scenes, n = histoire.taille, pas = 100 / n, suite = conte.suite;
    var rang = -1, vivant = true, minuteries = [], pieces = {};
    seance.salue = true;

    var cases = h('div', { 'class': 'conte__cases' });
    cases.style.gridTemplateColumns = cases.style.gridTemplateRows = 'repeat(' + n + ', 1fr)';
    for (var i = 0; i < n * n; i++) {
      var caseEl = h('div', { 'class': 'case ' + (((i % n) + ((i / n) | 0)) % 2 ? 'foncee' : 'claire') });
      caseEl.style.animationDelay = Math.round(i * 900 / (n * n)) + 'ms';
      cases.appendChild(caseEl);
    }
    var marques = h('div', { 'class': 'conte__marques' });
    var calque = h('div', { 'class': 'conte__pieces' });
    var plateau = h('div', { 'class': 'conte__plateau conte__plateau--nait', 'aria-hidden': 'true' }, [cases, marques, calque]);
    var texte = h('p', { 'class': 'conte__texte', 'aria-live': 'polite' });
    var points = h('div', { 'class': 'conte__points', 'aria-hidden': 'true' }, scenes.map(function () { return h('span'); }));
    var depart = bouton('gros gros--suivant', 'Continuer', Dessins.picto('suivant'), function () { Sons.jouer('ouvre'); finir(); });
    var revoir = bouton('rond', 'Revoir l’histoire', Dessins.picto('recommencer'), function () { Sons.jouer('touche'); rejouer(); });
    var toutes = bouton('rond', 'Toutes les vidéos de Galop', Dessins.picto('film'), function () { Sons.jouer('ouvre'); donnees.histoires[histoire.id] = true; garder(); aller('cinema'); });
    var bas = h('div', { 'class': 'conte__bas' }, [revoir, depart, toutes]);
    bas.hidden = true;

    function plusTard(ms, action) { minuteries.push(racine.setTimeout(function () { if (vivant) { action(); } }, ms)); }
    function oublier() { minuteries.forEach(function (m) { racine.clearTimeout(m); }); minuteries = []; }

    function placer(e, col, lig) { e.style.left = (col * pas) + '%'; e.style.top = (lig * pas) + '%'; e.style.width = e.style.height = pas + '%'; }
    function habiller(e, classe) { e.className = 'conte__piece'; void e.offsetWidth; if (classe) { e.className = 'conte__piece ' + classe; } }
    /** Pose (ou déplace) une pièce : nom = couleur + lettre (+ numéro). */
    function poser(nom, col, lig, classe) {
      var e = pieces[nom];
      if (!e) {
        e = pieces[nom] = h('div', { 'class': 'conte__piece', dessin: Dessins.piece(nom.charAt(1), nom.charAt(0)) });
        calque.appendChild(e);
      }
      placer(e, col, lig); habiller(e, classe);
    }
    function partir(nom) {
      var e = pieces[nom];
      if (!e) { return; }
      delete pieces[nom];
      e.className = 'conte__piece part';
      racine.setTimeout(function () { e.remove(); }, 450);
    }
    function effacer() { marques.innerHTML = ''; }
    function ceux(qui) { return Array.isArray(qui) ? qui : Object.keys(pieces).filter(function (nom) { return nom.charAt(0) === qui; }); }
    function bond(nom) { return nom.charAt(1) === 'C' ? 'bondit' : ''; }

    /* Chaque sorte d'acte : ce qu'elle montre, et le son qui va avec (ou rien). */
    var ACTES = {
      pose: function (a) { a[2].forEach(function (p) { poser(p[0], p[1], p[2], 'arrive ' + (a[3] || '')); }); return 'pose'; },
      va: function (a) { effacer(); poser(a[2], a[3], a[4], bond(a[2])); return 'pose'; },
      saute: function (a) { effacer(); poser(a[2], a[3], a[4], 'bondit'); return 'pose'; },
      range: function (a) { poser(a[2], a[3], a[4], ''); return null; },
      croque: function (a) {
        effacer(); poser(a[2], a[3], a[4], bond(a[2]) || 'devant');
        plusTard(600, function () { partir(a[5]); Sons.jouer('prise'); });
        return null;
      },
      marque: function (a) {
        effacer();
        a[2].forEach(function (c) {
          var m = h('div', { 'class': 'conte__marque' + (a[3] === 'danger' ? ' conte__marque--danger' : '') }, [h('span')]);
          placer(m, c[0], c[1]); marques.appendChild(m);
        });
        return 'touche';
      },
      efface: function () { effacer(); return null; },
      effet: function (a) {
        ceux(a[2]).forEach(function (nom) { if (pieces[nom]) { habiller(pieces[nom], a[3]); } });
        return a[3] === 'vise' ? 'echec' : (a[3] === 'bloque' ? 'doux' : null);
      },
      devient: function (a) {
        var e = pieces[a[2]];
        if (e) { e.innerHTML = Dessins.piece(a[3], a[2].charAt(0)); habiller(e, 'arrive'); }
        return 'etoile';
      },
      vide: function () { effacer(); Object.keys(pieces).forEach(partir); return null; }
    };

    function jouerScene(k) {
      if (!vivant) { return; }
      rang = k;
      var scene = scenes[k], moments = {};
      oublier();
      Array.prototype.forEach.call(points.children, function (p, j) { p.className = j < k ? 'vu' : (j === k ? 'ici' : ''); });
      texte.textContent = insecable(scene.dit);
      texte.classList.remove('conte__texte--neuf'); void texte.offsetWidth; texte.classList.add('conte__texte--neuf');
      /* Les actes d'un même moment partent ensemble, avec un seul son. */
      scene.actes.forEach(function (acte) { (moments[acte[0]] = moments[acte[0]] || []).push(acte); });
      Object.keys(moments).forEach(function (moment) {
        plusTard(+moment, function () {
          var son = null;
          moments[moment].forEach(function (acte) { son = ACTES[acte[1]](acte) || son; });
          if (son) { Sons.jouer(son); }
        });
      });
      /* La scène suivante attend la fin de la phrase ET la fin de l'animation. */
      var parole = new Promise(function (ok) { Sons.dire(scene.dit, { fin: ok }); });
      Promise.all([parole, attendre(scene.duree)]).then(function (fins) {
        if (!vivant || rang !== k || fins[0] === false) { return; }
        if (k + 1 < scenes.length) { plusTard(450, function () { jouerScene(k + 1); }); }
        else { bas.hidden = false; Sons.jouer('bravo'); }
      });
    }
    function rejouer() {
      oublier(); Sons.taire(); effacer();
      Object.keys(pieces).forEach(function (nom) { pieces[nom].remove(); });
      pieces = {}; bas.hidden = true;
      plateau.classList.remove('conte__plateau--nait'); void plateau.offsetWidth; plateau.classList.add('conte__plateau--nait');
      jouerScene(0);
    }
    function finir() {
      donnees.histoires[histoire.id] = true; garder();
      if (suite) { suite(); } else { aller('accueil'); }
    }

    scene.appendChild(h('div', { 'class': 'page page--conte' }, [
      h('header', { 'class': 'barre' }, [
        bouton('rond', 'Passer l’histoire', Dessins.picto('fermer'), function () { Sons.jouer('touche'); finir(); }),
        h('h1', { 'class': 'barre__titre', texte: histoire.titre }),
        boutonSon()
      ]),
      plateau, texte, points, bas
    ]));

    partie = {
      quitter: function () { vivant = false; oublier(); },
      etat: function () {
        return { histoire: histoire.id, rang: rang, fin: !bas.hidden, texte: texte.textContent.replace(/ /g, ' '),
          pieces: Object.keys(pieces).sort(), marques: marques.children.length };
      }
    };
    jouerScene(0);
  }

  /** Le cinéma de Galop : toutes les histoires, à revoir quand on veut. */
  function ecranCinema() {
    var liste = h('div', { 'class': 'films' });
    Histoires.LISTE.forEach(function (histoire) {
      var dejaVue = donnees.histoires[histoire.id] === true;
      liste.appendChild(h('button', {
        type: 'button', 'class': 'film' + (dejaVue ? ' film--vu' : ''), 'aria-label': 'Histoire : ' + histoire.titre + (dejaVue ? ', déjà vue' : ''),
        onclick: function () { Sons.jouer('ouvre'); voir(histoire.id, function () { aller('cinema'); }); }
      }, [
        h('span', { 'class': 'film__pieces', dessin: histoire.pieces.map(function (t) { return Dessins.piece(t, 'b'); }).join('') }),
        h('span', { 'class': 'film__titre', texte: histoire.titre }),
        h('span', { 'class': 'film__jouer', dessin: Dessins.picto('suivant') })
      ]));
    });
    scene.appendChild(h('div', { 'class': 'page page--cinema' }, [
      h('header', { 'class': 'barre' }, [
        bouton('rond', 'Retour à l’accueil', Dessins.picto('retour'), function () { Sons.jouer('touche'); aller('accueil'); }),
        h('h1', { 'class': 'barre__titre', texte: 'Le cinéma de Galop' }),
        boutonSon()
      ]),
      liste
    ]));
  }

  /* ---------- Démarrage ---------- */

  function lancer(reprise) {
    charger();
    /* (Une page rechargée pendant l'histoire revient à l'accueil : une voix ne part qu'après un geste.) */
    if (reprise && (reprise.ecran === 'monde' || reprise.ecran === 'jeu') && Niveaux.MONDES[reprise.monde]) {
      var defi = reprise.ecran === 'jeu' ? Niveaux.trouver(reprise.defi) : null;
      vue = { ecran: reprise.ecran === 'jeu' && !defi ? 'monde' : reprise.ecran, monde: reprise.monde, defi: defi ? defi.id : null };
    }
    afficher();
  }

  doc.addEventListener('gesturestart', function (ev) { ev.preventDefault(); });
  doc.addEventListener('contextmenu', function (ev) { if (ev.target.closest && ev.target.closest('.plateau')) { ev.preventDefault(); } });

  /* Dans une page Claude, une nouvelle version recharge la page : on revient au même écran. */
  var chaud = racine.claude && racine.claude.hot;
  if (chaud && chaud.snapshot && chaud.ready) {
    chaud.snapshot(function () { return { ecran: vue.ecran, monde: vue.monde, defi: vue.defi }; });
    chaud.ready(function (repris) { lancer(repris || {}); });
  } else { lancer({}); }

  /* Hors ligne : l'appli se garde sur le téléphone. Jamais sur le serveur d'essai (sauf « ?sw=1 »), ni dans
     une page qui en héberge une autre. */
  try {
    var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(racine.location.hostname);
    if ('serviceWorker' in racine.navigator && racine.top === racine &&
        (local ? /[?&]sw=1/.test(racine.location.search) : racine.location.protocol === 'https:')) {
      racine.navigator.serviceWorker.register('sw.js').catch(function () { /* sans réserve, l'appli marche en ligne */ });
    }
  } catch (e) { /* page hébergée : pas de service worker */ }

  racine.EchecsGatien = { vue: function () { return vue; }, partie: function () { return partie ? partie.etat() : null; }, aller: aller, voir: voir,
    clavier: function () { return { visible: clavier.visible, cible: clavier.cible }; } };
})(typeof self !== 'undefined' ? self : this);
