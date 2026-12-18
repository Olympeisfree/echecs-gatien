/* Les échecs de Gatien — les cinq mondes, leurs défis, et la logique d'un défi (sans écran).
   Un défi « solo » : seul l'enfant joue, les pièces noires ne bougent pas. Buts : etoiles (tout ramasser),
   captures (tout croquer), promotion (un pion arrive en haut), echec, mat, roque, passant, sauver (le roi
   sort de l'échec). Un défi « robot » : course (pions, le premier en face gagne) ou partie (vraies règles). */
(function (racine, fabrique) {
  'use strict';
  if (typeof module === 'object' && module.exports) { module.exports = fabrique(require('./echecs.js')); }
  else { racine.Niveaux = fabrique(racine.Echecs); }
})(typeof self !== 'undefined' ? self : this, function (Echecs) {
  'use strict';

  var MONDES = [
    {
      id: 'pions', nom: 'Les pions', pieces: ['P'], dit: 'Le monde des pions.',
      defis: [
        { titre: 'En avant !', dit: 'Le pion avance tout droit, une case à la fois. Ramasse les trois étoiles !',
          but: 'etoiles', deux: false, plateau: ['.....', '..*..', '..*..', '..*..', '..P..'] },
        { titre: 'Le grand saut', dit: 'D’habitude, le pion avance d’une seule case. Mais pour son tout premier pas, il a le droit d’en sauter deux ! Saute jusqu’aux étoiles !',
          but: 'etoiles', plateau: ['......', '......', '.*..*.', '......', '.P..P.', '......'] },
        { titre: 'Croque en biais', dit: 'Le pion croque en biais, juste devant lui. Croque les deux pièces noires !',
          but: 'captures', deux: false, plateau: ['.....', '.#.t.', '..c..', '.P...', '.....'] },
        { titre: 'Le chemin est bouché', dit: 'Le pion ne croque jamais tout droit. Passe par le côté pour attraper l’étoile !',
          but: 'etoiles', deux: false, plateau: ['.....', '..*..', '.pc..', '.P...', '.....'] },
        { titre: 'Jusqu’au bout', dit: 'Emmène ton pion tout en haut. Il va se transformer en dame !',
          but: 'promotion', deux: false, plateau: ['.....', '.....', '...t.', '..P..', '.....'] },
        { titre: 'La course des pions', dit: 'Fais la course avec le robot ! Pour son premier pas, chaque pion peut sauter deux cases. Le premier arrivé en face a gagné !',
          but: 'course', depart: 'bord', passant: false, plateau: ['pppp', '....', '....', '....', '....', 'PPPP'] }
      ]
    },
    {
      id: 'tour-fou', nom: 'La tour et le fou', pieces: ['T', 'F'], dit: 'Le monde de la tour et du fou.',
      defis: [
        { titre: 'La tour roule', dit: 'La tour roule tout droit, aussi loin qu’elle veut. Ramasse les étoiles !',
          but: 'etoiles', plateau: ['*...*', '.....', '.....', '.....', 'T...*'] },
        { titre: 'Les rochers', dit: 'La tour ne saute pas par-dessus les rochers. Trouve le chemin !',
          but: 'etoiles', plateau: ['*.#.*', '..#..', 'T....', '..#..', '..#.*'] },
        { titre: 'La tour croque', dit: 'La tour croque la pièce qui est au bout de son chemin. Croque-les toutes !',
          but: 'captures', plateau: ['p...c', '.....', '.....', '.....', 'T...f'] },
        { titre: 'Le fou glisse', dit: 'Le fou glisse en biais, aussi loin qu’il veut. Ramasse les étoiles !',
          but: 'etoiles', plateau: ['..*..', '.....', '*...*', '.....', '..F..'] },
        { titre: 'Le fou malin', dit: 'Le fou reste toujours sur la même couleur. Contourne le rocher !',
          but: 'etoiles', plateau: ['.*...', '....*', '.....', '*.#..', '.F...'] },
        { titre: 'L’équipe', dit: 'La tour et le fou font équipe. Croque les trois pièces noires !',
          but: 'captures', plateau: ['t...f', '.....', '..p..', '.....', 'T...F'] }
      ]
    },
    {
      id: 'cavalier', nom: 'Le cavalier', pieces: ['C'], dit: 'Le monde du cavalier.',
      defis: [
        { titre: 'Le saut en L', dit: 'Le cavalier saute en L : deux cases tout droit, puis une sur le côté. Saute sur l’étoile !',
          but: 'etoiles', plateau: ['.....', '..*..', '.....', '.C...', '.....'] },
        { titre: 'Par-dessus !', dit: 'Le cavalier est le seul qui saute par-dessus les autres. Saute par-dessus les rochers !',
          but: 'etoiles', plateau: ['....*', '..*..', '###..', '.C#..', '..#..'] },
        { titre: 'Trois sauts', dit: 'Un saut, puis un autre, puis encore un. Ramasse les trois étoiles !',
          but: 'etoiles', plateau: ['..*..', '....*', '..*..', '.....', '.C...'] },
        { titre: 'Le cavalier croque', dit: 'Le cavalier croque la pièce sur laquelle il atterrit. Croque-les toutes !',
          but: 'captures', plateau: ['.....', '.p...', '...t.', 'f....', '..C..'] },
        { titre: 'Le détour', dit: 'Les étoiles sont trop près ! Il faut deux sauts pour les attraper.',
          but: 'etoiles', plateau: ['.....', '.....', '*....', '.....', 'C...*'] },
        { titre: 'Le champion des sauts', dit: 'Saute entre les rochers et croque les deux pions.',
          but: 'captures', plateau: ['p.#.p', '.....', '.....', '#...#', '..C..'] }
      ]
    },
    {
      id: 'dame-roi', nom: 'La dame et le roi', pieces: ['D', 'R'], dit: 'Le monde de la dame et du roi.',
      defis: [
        { titre: 'La dame va partout', dit: 'La dame est la plus forte. Elle va tout droit et en biais. Ramasse les étoiles !',
          but: 'etoiles', plateau: ['*...*', '.....', '..D..', '.....', '*...*'] },
        { titre: 'La dame croque tout', dit: 'Avec la dame, croque les quatre pièces noires !',
          but: 'captures', plateau: ['t...c', '.....', '..p..', '.....', 'D...f'] },
        { titre: 'Les petits pas du roi', dit: 'Le roi avance d’une seule case, dans tous les sens. Monte l’escalier d’étoiles !',
          but: 'etoiles', plateau: ['.....', '...*.', '..*..', '.*...', 'R....'] },
        { titre: 'Le roi prudent', dit: 'Le roi ne va jamais sur une case rouge : la tour noire le croquerait. Fais le tour !',
          but: 'etoiles', danger: true, plateau: ['..t..', '.....', 'R...*', '..#..', '.....'] },
        { titre: 'Sauve le roi !', dit: 'Oh ! La tour noire attaque ton roi. C’est échec ! Mets vite ton roi à l’abri.',
          but: 'sauver', danger: true, plateau: ['.....', '..t..', '.....', '.....', '..R..'] },
        { titre: 'La dame à la rescousse', dit: 'La tour noire attaque ton roi. Croque-la avec ta dame !',
          but: 'captures', danger: true, plateau: ['..t..', '.....', '....D', '.....', '..R..'] }
      ]
    },
    {
      id: 'parties', nom: 'Les parties', pieces: ['R', 'C'], dit: 'Le monde des parties.',
      defis: [
        { titre: 'Échec !', dit: 'Attaque le roi noir avec ta tour. Quand on attaque le roi, on dit : échec !',
          but: 'echec', plateau: ['..r..', '.....', '.....', '.....', 'T...R'] },
        { titre: 'Échec et mat', dit: 'Attaque le roi noir pour qu’il ne puisse plus se sauver. C’est échec et mat : tu gagnes !',
          but: 'mat', plateau: ['..r..', 'T....', '.....', '.....', 'R...T'] },
        { titre: 'Le bisou de la dame', dit: 'Pose ta dame juste devant le roi noir. Ton roi la protège : échec et mat !',
          but: 'mat', plateau: ['..r..', '....D', '..R..', '.....', '.....'] },
        { titre: 'Le roque', dit: 'Le roque met ton roi à l’abri : le roi fait deux pas vers la tour, et la tour saute par-dessus. Glisse ton roi de deux cases !',
          but: 'roque', roque: 'bR bD',
          plateau: ['....r...', 'ppp..ppp', '........', '........', '........', '........', 'PPP..PPP', 'T...R..T'] },
        { titre: 'La prise en passant', dit: 'Le pion noir a sauté deux cases, juste à côté du tien. Croque-le en passant : va en biais, derrière lui !',
          but: 'passant', trait: 'n', prelude: { de: [3, 1], a: [3, 3] },
          plateau: ['.....', '...p.', '.....', '..P..', '.....', '.....'] },
        { titre: 'Ta première partie', dit: 'Une vraie petite partie contre le robot ! Attrape son roi : échec et mat.',
          but: 'partie', deux: false, plateau: ['..r..', 'p.p.p', '.....', '.....', '.PPP.', 'T.R.D'] },
        { titre: 'Les petits échecs', dit: 'Toutes les pièces sont là, sur un petit plateau. À toi de jouer !',
          but: 'partie', deux: false, plateau: ['tcdrct', 'pppppp', '......', '......', 'PPPPPP', 'TCDRCT'] },
        { titre: 'La grande partie', dit: 'Voici le vrai jeu d’échecs, avec toutes ses pièces. Bonne partie !',
          but: 'partie', roque: 'bR bD nR nD',
          plateau: ['tcfdrfct', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'TCFDRFCT'] }
      ]
    }
  ];

  MONDES.forEach(function (monde, m) {
    monde.numero = m + 1;
    monde.defis.forEach(function (defi, d) { defi.id = (m + 1) + '-' + (d + 1); defi.monde = m; defi.rang = d; });
  });

  var UN_COUP = { echec: true, mat: true, roque: true, passant: true, sauver: true };
  var ROBOT = { course: true, partie: true };

  function estRobot(defi) { return !!ROBOT[defi.but]; }
  function estUnCoup(defi) { return !!UN_COUP[defi.but]; }

  function trouver(id) {
    for (var m = 0; m < MONDES.length; m++) {
      for (var d = 0; d < MONDES[m].defis.length; d++) { if (MONDES[m].defis[d].id === id) { return MONDES[m].defis[d]; } }
    }
    return null;
  }

  /** Une situation de jeu neuve pour un défi : { defi, etat, etoiles, n, dernier }. Le prélude (le coup noir
      qui précède, pour la prise en passant) n'est pas encore joué : voir apresPrelude. */
  function creer(defi) {
    var lu = Echecs.lire(defi.plateau, { deux: defi.deux, roque: defi.roque, trait: defi.trait, depart: defi.depart, passant: defi.passant });
    return { defi: defi, etat: lu.etat, etoiles: lu.etoiles, n: 0, dernier: null };
  }

  /** Le coup du prélude, tel que le moteur le connaît, ou null. */
  function coupPrelude(situation) {
    var p = situation.defi.prelude;
    if (!p) { return null; }
    var l = situation.etat.l, de = p.de[1] * l + p.de[0], a = p.a[1] * l + p.a[0];
    var coups = Echecs.coupsLegaux(situation.etat, 'n').filter(function (m) { return m.de === de && m.a === a; });
    return coups[0] || null;
  }

  function apresPrelude(situation) {
    var m = coupPrelude(situation);
    if (!m) { return situation; }
    return { defi: situation.defi, etat: Echecs.jouer(situation.etat, m), etoiles: situation.etoiles, n: 0, dernier: null };
  }

  /** Les cases traversées par un coup, arrivée comprise : une pièce qui glisse ramasse les étoiles sur son
      chemin, le cavalier seulement là où il atterrit. */
  function chemin(etat, m) {
    if (m.t === 'C') { return [m.a]; }
    var l = etat.l, c = m.de % l, r = (m.de / l) | 0, c1 = m.a % l, r1 = (m.a / l) | 0;
    var dc = Math.sign(c1 - c), dr = Math.sign(r1 - r), liste = [];
    while (c !== c1 || r !== r1) { c += dc; r += dr; liste.push(r * l + c); }
    return liste;
  }

  /** Les coups que l'enfant peut jouer. */
  function coups(situation) { return Echecs.coupsLegaux(situation.etat, 'b'); }

  /** Joue un coup de l'enfant dans un défi solo. */
  function appliquer(situation, m) {
    var passe = chemin(situation.etat, m);
    return {
      defi: situation.defi,
      etat: Echecs.jouer(situation.etat, m, { solo: true }),
      etoiles: situation.etoiles.filter(function (i) { return passe.indexOf(i) < 0; }),
      n: situation.n + 1,
      dernier: m
    };
  }

  function resteDesNoirs(etat) {
    return etat.cases.some(function (p) { return p && p.c === 'n' && p.t !== 'R'; });
  }

  /** Vrai quand le but du défi solo est atteint. */
  function gagne(situation) {
    var e = situation.etat, m = situation.dernier;
    switch (situation.defi.but) {
      case 'etoiles': return situation.etoiles.length === 0;
      case 'captures': return !resteDesNoirs(e);
      case 'promotion': return !!(m && m.promo);
      case 'echec': return !!m && Echecs.enEchec(e, 'n');
      case 'mat': {
        if (!m) { return false; }
        var s = Echecs.copier(e); s.trait = 'n';
        return Echecs.statut(s).fin === 'mat';
      }
      case 'roque': return !!(m && m.roque);
      case 'passant': return !!(m && m.passant);
      case 'sauver': return !!m && !Echecs.enEchec(e, 'b');
      default: return false;
    }
  }

  function cle(situation) {
    var texte = '';
    for (var i = 0; i < situation.etat.cases.length; i++) {
      var p = situation.etat.cases[i];
      texte += p ? (p.c === 'n' ? p.t.toLowerCase() : p.t) : '.';
    }
    return texte + '|' + situation.etoiles.join(',') + '|' + situation.etat.ep;
  }

  /** Le plus court chemin vers le but : la liste des coups, [] si c'est déjà gagné, null s'il n'y en a plus
      aucun, undefined si la recherche a dû s'arrêter avant de savoir. */
  function resoudre(situation, limite) {
    limite = limite || 30000;
    if (estRobot(situation.defi)) { return undefined; }
    if (situation.dernier && gagne(situation)) { return []; }
    if (estUnCoup(situation.defi)) {
      var directs = coups(situation).filter(function (m) { return gagne(appliquer(situation, m)); });
      return directs.length ? [directs[0]] : null;
    }
    var vus = {}, file = [{ s: situation, route: [] }], tete = 0;
    vus[cle(situation)] = true;
    while (tete < file.length) {
      if (file.length > limite) { return undefined; }
      var noeud = file[tete++], liste = coups(noeud.s);
      for (var i = 0; i < liste.length; i++) {
        var suite = appliquer(noeud.s, liste[i]), route = noeud.route.concat([liste[i]]);
        if (gagne(suite)) { return route; }
        var k = cle(suite);
        if (!vus[k]) { vus[k] = true; file.push({ s: suite, route: route }); }
      }
    }
    return null;
  }

  /** Les étoiles d'un défi solo réussi : 3 sans indice et sans trop de détours, sinon 2, au moins 1. */
  function etoilesGagnees(nbCoups, nbIndices, minimum) {
    if (nbIndices === 0 && nbCoups <= minimum + 1) { return 3; }
    if (nbIndices <= 1 && nbCoups <= minimum + 4) { return 2; }
    return 1;
  }

  /** Les étoiles d'une partie contre le robot : gagner 3, faire égalité 2, avoir joué jusqu'au bout 1. */
  function etoilesPartie(resultat) { return resultat === 'gagne' ? 3 : resultat === 'egal' ? 2 : 1; }

  /* ---------- La progression ---------- */

  function etoilesMonde(etoiles, monde) {
    return monde.defis.reduce(function (somme, defi) { return somme + (etoiles[defi.id] || 0); }, 0);
  }
  function mondeFini(etoiles, monde) {
    return monde.defis.every(function (defi) { return (etoiles[defi.id] || 0) > 0; });
  }
  /** Un monde s'ouvre quand tous les défis du monde d'avant sont réussis (ou quand un parent a tout ouvert). */
  function mondeOuvert(etoiles, m, toutOuvert) {
    return toutOuvert || m === 0 || mondeFini(etoiles, MONDES[m - 1]);
  }
  /** Dans un monde ouvert, un défi s'ouvre quand celui d'avant est réussi. */
  function defiOuvert(etoiles, defi, toutOuvert) {
    if (toutOuvert) { return true; }
    if (!mondeOuvert(etoiles, defi.monde, false)) { return false; }
    return defi.rang === 0 || (etoiles[MONDES[defi.monde].defis[defi.rang - 1].id] || 0) > 0;
  }
  /** Le défi qui suit, dans le même monde puis dans le suivant, ou null après le dernier. */
  function suivant(defi) {
    var monde = MONDES[defi.monde];
    if (defi.rang + 1 < monde.defis.length) { return monde.defis[defi.rang + 1]; }
    return defi.monde + 1 < MONDES.length ? MONDES[defi.monde + 1].defis[0] : null;
  }
  function total(etoiles) {
    return MONDES.reduce(function (somme, monde) { return somme + etoilesMonde(etoiles, monde); }, 0);
  }

  return {
    MONDES: MONDES, trouver: trouver, estRobot: estRobot, estUnCoup: estUnCoup, creer: creer, coupPrelude: coupPrelude,
    apresPrelude: apresPrelude, chemin: chemin, coups: coups, appliquer: appliquer, gagne: gagne, resoudre: resoudre,
    etoilesGagnees: etoilesGagnees, etoilesPartie: etoilesPartie, etoilesMonde: etoilesMonde, mondeFini: mondeFini,
    mondeOuvert: mondeOuvert, defiOuvert: defiOuvert, suivant: suivant, total: total
  };
});
