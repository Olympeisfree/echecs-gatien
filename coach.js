/* Les échecs de Gatien — Galop, le coach : ce qu'il dit, quand il le dit, et le carnet qu'il tient.
   Sans écran ni son : ce fichier choisit les phrases et lit le jeu (une pièce en danger, une occasion à
   saisir), app.js les fait entendre. Le coach encourage toujours, ne gronde jamais, et laisse l'enfant
   décider : il prévient, il propose, il ne joue à sa place que si on le lui demande. */
(function (racine, fabrique) {
  'use strict';
  if (typeof module === 'object' && module.exports) { module.exports = fabrique(require('./echecs.js'), require('./niveaux.js')); }
  else { racine.Coach = fabrique(racine.Echecs, racine.Niveaux); }
})(typeof self !== 'undefined' ? self : this, function (Echecs, Niveaux) {
  'use strict';

  var NOM = { P: 'pion', T: 'tour', F: 'fou', C: 'cavalier', D: 'dame', R: 'roi' };
  var FEMININ = { T: true, D: true };
  function le(t) { return (FEMININ[t] ? 'la ' : 'le ') + NOM[t]; }
  function ton(t) { return (FEMININ[t] ? 'ta ' : 'ton ') + NOM[t]; }
  function son(t) { return (FEMININ[t] ? 'sa ' : 'son ') + NOM[t]; }

  /* Ce que le coach dit la première fois qu'on touche une pièce dans un défi. */
  var PRESENTE = {
    P: 'C’est le pion. Il avance tout droit.',
    T: 'C’est la tour. Elle roule tout droit.',
    F: 'C’est le fou. Il glisse en biais.',
    C: 'C’est le cavalier. Il saute en L.',
    D: 'C’est la dame. Elle va partout !',
    R: 'C’est le roi. Il avance d’une seule case.'
  };
  var NOMBRES = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit'];
  var OUI = ['Oui !', 'Bien vu !', 'Joli coup !', 'Comme ça !', 'Très bien !'];

  /* ---------- Le dessin de la bulle : toujours la pièce dont la phrase parle ---------- */

  var MOTS = { pion: 'P', tour: 'T', fou: 'F', cavalier: 'C', dame: 'D', roi: 'R' };
  var CHERCHE = /(^|[^a-zà-ÿ])((?:(sa|son|ses)\s+)?(pion|tour|fou|cavalier|dame|roi)s?(\s+noire?s?)?)(?![a-zà-ÿ])/i;

  /** La première pièce nommée dans une phrase : { t, c } (noire si la phrase dit « noir » ou « sa tour »),
      ou null si la phrase n'en nomme aucune. */
  function sujets(texte) {
    var reste = String(texte).replace(/\u00a0/g, ' '), liste = [], m;
    while ((m = CHERCHE.exec(reste))) {
      liste.push({ t: MOTS[m[4].toLowerCase()], c: (m[3] || m[5]) ? 'n' : 'b' });
      reste = reste.slice(m.index + m[0].length);
    }
    return liste;
  }
  function sujet(texte) { return sujets(texte)[0] || null; }
  /** La pièce à dessiner pour un défi quand la phrase n'en nomme pas : la première pièce de sa consigne qui
      est bien sur son plateau, sinon la première pièce blanche du plateau (le roi en dernier). */
  function vedette(defi) {
    var cases = defi.plateau.join('');
    var dites = sujets(defi.dit).filter(function (q) { return cases.indexOf(q.c === 'n' ? q.t.toLowerCase() : q.t) >= 0; });
    if (dites.length) { return dites[0]; }
    var blanches = cases.replace(/[^PTFCDR]/g, '');
    return { t: blanches.replace(/R/g, '').charAt(0) || blanches.charAt(0) || 'P', c: 'b' };
  }
  function dessine(texte, defi) { return sujet(texte) || vedette(defi); }

  function tourner(liste, rang) { return liste[((rang % liste.length) + liste.length) % liste.length]; }

  /* ---------- Pendant un défi ---------- */

  /** Après un bon coup dans un défi solo : ce qui reste à faire, en peu de mots. */
  function apresCoupSolo(situation, coup, avant, rang) {
    var but = situation.defi.but;
    if (coup.promo) { return 'Ton pion est devenu une dame !'; }
    if (coup.double) { return 'Un grand saut ! Maintenant, ce pion avance d’une seule case à la fois.'; }
    if (but === 'etoiles' && situation.etoiles.length < avant.etoiles.length) {
      var reste = situation.etoiles.length;
      return reste === 1 ? 'Plus qu’une étoile !' : 'Encore ' + NOMBRES[reste] + ' étoiles !';
    }
    if (but === 'captures' && coup.prise) {
      var noirs = situation.etat.cases.filter(function (p) { return p && p.c === 'n' && p.t !== 'R'; }).length;
      return noirs === 1 ? 'Croqué ! Plus qu’une pièce.' : 'Croqué ! Encore ' + NOMBRES[noirs] + ' pièces.';
    }
    return tourner(OUI, rang || 0);
  }

  /** L'indice, dit avec le nom de la pièce. */
  function expliqueIndice(coup) {
    if (coup.roque) { return 'Regarde : le roi fait deux pas vers la tour.'; }
    if (coup.prise) { return 'Regarde : ' + le(coup.t) + ' peut croquer cette pièce !'; }
    return 'Regarde : ' + le(coup.t) + ' peut aller là !';
  }

  /* ---------- Pendant une partie contre le robot ---------- */

  function attaquants(etat, coups, cible) { return coups.filter(function (m) { return m.a === cible; }); }

  /** Ce que le camp au trait peut gagner de mieux en une prise : { coup, gain } ou null. Une prise sur une
      case défendue coûte la pièce qui prend. */
  function meilleurePrise(etat) {
    var camp = etat.trait, autre = Echecs.adverse(camp), meilleur = null;
    Echecs.coupsLegaux(etat).forEach(function (m) {
      if (!m.prise) { return; }
      var apres = Echecs.jouer(etat, m);
      var gain = Echecs.VALEUR[m.prise] - (Echecs.attaquee(apres, m.a, autre) ? Echecs.VALEUR[m.promo || m.t] : 0);
      if (!meilleur || gain > meilleur.gain) { meilleur = { coup: m, gain: gain }; }
    });
    return meilleur;
  }

  function matEnUn(etat) {
    var coups = Echecs.coupsLegaux(etat);
    for (var i = 0; i < coups.length; i++) {
      if (Echecs.statut(Echecs.jouer(etat, coups[i])).fin === 'mat') { return coups[i]; }
    }
    return null;
  }

  /** Le coup que l'enfant vient de jouer met-il une pièce en danger ? Rend { sorte: 'mat' } si le robot peut
      faire mat, { sorte: 'piece', t, a } si le robot peut croquer une pièce qui compte (au moins un cavalier
      ou un fou, net de ce que l'enfant vient de croquer), sinon null. « apres » : l'état après le coup. */
  function gaffe(coup, apres) {
    if (apres.trait !== 'n' || Echecs.statut(apres).fin) { return null; }
    if (matEnUn(apres)) { return { sorte: 'mat' }; }
    var prise = meilleurePrise(apres);
    if (!prise) { return null; }
    var perte = prise.gain - (coup.prise ? Echecs.VALEUR[coup.prise] : 0);
    if (perte < 250) { return null; }
    return { sorte: 'piece', t: prise.coup.prise, a: prise.coup.a };
  }
  function ditGaffe(g, prenom) {
    if (g.sorte === 'mat') { return 'Attention ' + prenom + ' ! Le robot pourrait attraper ton roi. Tu veux rejouer ton coup ?'; }
    return 'Attention ' + prenom + ' ! Le robot peut croquer ' + ton(g.t) + '. Tu veux rejouer ton coup ?';
  }

  /** Au début du tour de l'enfant : une occasion à lui souffler, sans lui montrer le coup. */
  function occasion(etat) {
    if (etat.trait !== 'b') { return null; }
    if (matEnUn(etat)) { return { sorte: 'mat', dit: 'Tu peux faire échec et mat en un seul coup ! Cherche bien.' }; }
    var prise = meilleurePrise(etat);
    if (prise && prise.gain >= 300) {
      return { sorte: 'prise', t: prise.coup.prise, dit: 'Regarde bien : tu peux croquer ' + son(prise.coup.prise) + ' sans danger.' };
    }
    return null;
  }

  /** Le commentaire d'un coup de l'enfant dans une partie. */
  function apresCoupEnfant(coup, apres) {
    if (coup.promo) { return 'Ton pion est devenu une dame !'; }
    if (Echecs.enEchec(apres, 'n')) { return 'Échec au roi noir !'; }
    if (coup.roque) { return 'Tu as roqué : ton roi est à l’abri.'; }
    if (coup.prise) { return 'Tu as croqué ' + son(coup.prise) + ', bravo !'; }
    if (coup.double) { return 'Un grand saut de deux cases, bravo !'; }
    return null;
  }
  /** Le pion vient de faire un petit pas alors que, pour ce premier pas, il pouvait en sauter deux : le coach
      le rappelle (une idée, pas un reproche). avant : l'état d'avant le coup. */
  function rappelGrandSaut(coup, avant) {
    if (coup.t !== 'P' || coup.double || coup.prise) { return null; }
    var pouvait = Echecs.coupsLegaux(avant).some(function (m) { return m.de === coup.de && m.double; });
    return pouvait ? 'Bien ! Et tu sais, pour son premier pas, un pion peut aussi sauter deux cases.' : null;
  }
  /** Le commentaire d'un coup du robot : jamais de reproche. */
  function apresCoupRobot(coup, apres) {
    if (Echecs.enEchec(apres, 'b')) { return 'Échec ! Protège ton roi.'; }
    if (coup.prise && coup.prise !== 'P') { return 'Le robot a croqué ' + ton(coup.prise) + '. Ce n’est pas grave, on continue !'; }
    return null;
  }

  /* ---------- Le carnet : ce que le coach retient, jour après jour ---------- */

  function jour(date) {
    function deux(n) { return (n < 10 ? '0' : '') + n; }
    return date.getFullYear() + '-' + deux(date.getMonth() + 1) + '-' + deux(date.getDate());
  }
  function veille(cle) {
    var p = cle.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2] - 1);
    return jour(d);
  }

  /** Remet d'aplomb un carnet lu dans la mémoire du téléphone (ou en crée un). */
  function carnet(lu) {
    var c = { jours: {}, defis: {} };
    if (!lu || typeof lu !== 'object') { return c; }
    Object.keys(lu.jours || {}).forEach(function (cle) {
      var j = lu.jours[cle];
      if (/^\d{4}-\d{2}-\d{2}$/.test(cle) && j && typeof j === 'object') {
        c.jours[cle] = { reussis: Math.max(0, j.reussis | 0), secondes: Math.max(0, j.secondes | 0), etoiles: Math.max(0, j.etoiles | 0) };
      }
    });
    Object.keys(lu.defis || {}).forEach(function (id) {
      var d = lu.defis[id];
      if (Niveaux.trouver(id) && d && typeof d === 'object') {
        c.defis[id] = { essais: Math.max(0, d.essais | 0), reussites: Math.max(0, d.reussites | 0), aides: Math.max(0, d.aides | 0) };
      }
    });
    return c;
  }
  function pageDuJour(c, cle) {
    if (!c.jours[cle]) { c.jours[cle] = { reussis: 0, secondes: 0, etoiles: 0 }; }
    var cles = Object.keys(c.jours).sort();
    while (cles.length > 60) { delete c.jours[cles.shift()]; }
    return c.jours[cle];
  }
  function pageDuDefi(c, id) {
    if (!c.defis[id]) { c.defis[id] = { essais: 0, reussites: 0, aides: 0 }; }
    return c.defis[id];
  }
  function noterEssai(c, id) { pageDuDefi(c, id).essais++; }
  function noterTemps(c, cle, secondes) { pageDuJour(c, cle).secondes += Math.max(0, Math.min(1800, Math.round(secondes))); }
  /** Un défi réussi : aides = indices demandés + coups repris en douceur. */
  function noterReussite(c, cle, id, etoilesNouvelles, aides) {
    var page = pageDuJour(c, cle), defi = pageDuDefi(c, id);
    page.reussis++; page.etoiles += Math.max(0, etoilesNouvelles | 0);
    defi.reussites++; defi.aides += Math.max(0, aides | 0);
  }

  /** Le nombre de jours de suite où l'enfant a réussi au moins un défi (aujourd'hui compris s'il a joué). */
  function serie(c, cle) {
    var n = 0, k = (c.jours[cle] && c.jours[cle].reussis > 0) ? cle : veille(cle);
    while (c.jours[k] && c.jours[k].reussis > 0) { n++; k = veille(k); }
    return n;
  }
  function objectif(c, cle, cible) {
    var fait = c.jours[cle] ? c.jours[cle].reussis : 0;
    return { fait: fait, cible: cible, atteint: fait >= cible };
  }

  function pluriel(n, mot) { return n + ' ' + mot + (n > 1 ? 's' : ''); }

  /** L'accueil du coach : { texte } à afficher et à dire, selon ce qu'il sait de l'enfant. Il ne nomme aucun
      défi : l'enfant choisit lui-même son monde. */
  function accueil(o) {
    var c = o.carnet, cle = o.jour, obj = objectif(c, cle, o.cible);
    var dejaVenu = Object.keys(c.jours).length > 0, aujourdhui = !!c.jours[cle], s = serie(c, cle);
    var phrases = [];
    if (!dejaVenu) {
      phrases.push('Bonjour ' + o.prenom + ' ! Je suis Galop, ton coach.');
      phrases.push('On apprend les échecs ensemble ? Touche le pion pour commencer !');
      return { texte: phrases.join(' '), objectif: obj, serie: s };
    }
    if (!aujourdhui) {
      phrases.push('Bonjour ' + o.prenom + ' ! Content de te revoir.');
      if (s >= 2) { phrases.push('Tu as joué ' + s + ' jours de suite, bravo !'); }
      phrases.push('Aujourd’hui, on essaie de réussir ' + pluriel(obj.cible, 'défi') + '.');
    } else if (obj.atteint) {
      phrases.push('Objectif du jour réussi, ' + o.prenom + ' ! Tu peux continuer pour le plaisir.');
    } else {
      var reste = obj.cible - obj.fait;
      phrases.push(obj.fait ? 'Bien joué ' + o.prenom + ' ! Encore ' + pluriel(reste, 'défi') + ' pour ton objectif du jour.'
        : 'Coucou ' + o.prenom + ' ! Encore ' + pluriel(reste, 'défi') + ' pour ton objectif du jour.');
    }
    phrases.push('Choisis ton monde !');
    return { texte: phrases.join(' '), objectif: obj, serie: s };
  }

  /** Ce que le coach ajoute à la fête : objectif du jour atteint, pause conseillée. */
  function apresReussite(o) {
    var obj = objectif(o.carnet, o.jour, o.cible), phrases = [];
    var vientDAtteindre = obj.fait === obj.cible;
    if (vientDAtteindre) { phrases.push('Objectif du jour réussi !'); }
    var pause = o.minutesPause > 0 && o.secondesSession >= o.minutesPause * 60;
    if (pause) { phrases.push('Tu as bien travaillé. C’est l’heure de faire une pause !'); }
    return { texte: phrases.join(' '), objectifAtteint: vientDAtteindre, pause: pause };
  }

  /** Le carnet du coach pour le parent : des lignes à lire. */
  function bilan(c, etoiles, cle) {
    var cles = Object.keys(c.jours), secondes = 0, reussis = 0;
    cles.forEach(function (k) { secondes += c.jours[k].secondes; reussis += c.jours[k].reussis; });
    var tous = [];
    Niveaux.MONDES.forEach(function (monde) { tous = tous.concat(monde.defis); });
    var finis = tous.filter(function (d) { return etoiles[d.id] > 0; }).length;
    var durs = tous.filter(function (d) { return c.defis[d.id] && c.defis[d.id].reussites > 0; })
      .map(function (d) { return { defi: d, aides: c.defis[d.id].aides / c.defis[d.id].reussites }; })
      .filter(function (x) { return x.aides >= 2; })
      .sort(function (x, y) { return y.aides - x.aides; }).slice(0, 3);
    var jourJ = c.jours[cle] || { reussis: 0, secondes: 0, etoiles: 0 };
    var lignes = [
      'Aujourd’hui : ' + pluriel(jourJ.reussis, 'défi') + ' réussi' + (jourJ.reussis > 1 ? 's' : '') + ', ' + Math.round(jourJ.secondes / 60) + ' min de jeu.',
      'En tout : ' + pluriel(cles.length, 'jour') + ' de jeu, ' + Math.round(secondes / 60) + ' min, ' + pluriel(finis, 'défi') + ' réussi' + (finis > 1 ? 's' : '') + ' sur ' + tous.length + '.',
      'Série en cours : ' + pluriel(serie(c, cle), 'jour') + ' de suite.'
    ];
    if (durs.length) {
      lignes.push('Il a eu besoin d’aide sur : ' + durs.map(function (x) { return '« ' + x.defi.titre + ' »'; }).join(', ') + '.');
    }
    return lignes;
  }

  return {
    NOM: NOM, PRESENTE: PRESENTE, sujet: sujet, vedette: vedette, dessine: dessine, le: le, ton: ton, son: son, apresCoupSolo: apresCoupSolo, expliqueIndice: expliqueIndice,
    meilleurePrise: meilleurePrise, gaffe: gaffe, ditGaffe: ditGaffe, occasion: occasion, apresCoupEnfant: apresCoupEnfant, rappelGrandSaut: rappelGrandSaut,
    apresCoupRobot: apresCoupRobot, jour: jour, carnet: carnet, noterEssai: noterEssai, noterTemps: noterTemps,
    noterReussite: noterReussite, serie: serie, objectif: objectif, accueil: accueil,
    apresReussite: apresReussite, bilan: bilan
  };
});
