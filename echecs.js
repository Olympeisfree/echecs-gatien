/* Les échecs de Gatien — le moteur : les règles du jeu, sans écran.
   Un plateau de l colonnes sur h rangées (jusqu'à 8 × 8), la rangée 0 en haut, du côté des noirs ; les
   blancs montent. Pièces : P pion, T tour, F fou, C cavalier, D dame, R roi ; « X » est un rocher, que
   personne ne prend ni ne traverse. Un état ne change jamais : jouer() en rend un neuf. */
(function (racine, fabrique) {
  'use strict';
  if (typeof module === 'object' && module.exports) { module.exports = fabrique(); }
  else { racine.Echecs = fabrique(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VALEUR = { P: 100, C: 300, F: 310, T: 500, D: 900, R: 0, X: 0 };
  var DROIT = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  var BIAIS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  var AUTOUR = DROIT.concat(BIAIS);
  var SAUTS = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  var MAT = 1000000;

  var PIECES = {};
  function piece(t, c) {
    var cle = t + c;
    if (!PIECES[cle]) { PIECES[cle] = Object.freeze({ t: t, c: c }); }
    return PIECES[cle];
  }
  function adverse(c) { return c === 'b' ? 'n' : 'b'; }

  function creer(l, h) {
    var cases = [];
    for (var i = 0; i < l * h; i++) { cases.push(null); }
    return { l: l, h: h, cases: cases, trait: 'b', roque: { bR: false, bD: false, nR: false, nD: false }, ep: -1, deux: true, bord: false, passant: true, n: 0 };
  }

  function copier(e) {
    return {
      l: e.l, h: e.h, cases: e.cases.slice(), trait: e.trait,
      roque: { bR: e.roque.bR, bD: e.roque.bD, nR: e.roque.nR, nD: e.roque.nD },
      ep: e.ep, deux: e.deux, bord: e.bord, passant: e.passant, n: e.n
    };
  }

  /** Lit un plateau dessiné en lignes de texte, du haut vers le bas : majuscules = blancs, minuscules =
      noirs, « # » rocher, « * » étoile, « . » case vide. options : trait, deux (double pas du pion),
      depart ('bord' : les pions font leur premier pas depuis la rangée du bord), passant (false : sans),
      roque (ex. 'bR bD'), ep. Rend { etat, etoiles }. */
  function lire(lignes, options) {
    options = options || {};
    var h = lignes.length, l = lignes[0].length, e = creer(l, h), etoiles = [];
    lignes.forEach(function (ligne, r) {
      if (ligne.length !== l) { throw new Error('plateau irrégulier : « ' + ligne + ' »'); }
      ligne.split('').forEach(function (car, c) {
        var i = r * l + c;
        if (car === '.') { return; }
        if (car === '*') { etoiles.push(i); return; }
        if (car === '#') { e.cases[i] = piece('X', 'x'); return; }
        var t = car.toUpperCase();
        if ('PTFCDR'.indexOf(t) < 0) { throw new Error('pièce inconnue : « ' + car + ' »'); }
        e.cases[i] = piece(t, car === t ? 'b' : 'n');
      });
    });
    if (options.trait) { e.trait = options.trait; }
    if (options.deux === false) { e.deux = false; }
    if (options.depart === 'bord') { e.bord = true; }          // course des pions : ils partent de la rangée du bord
    if (options.passant === false) { e.passant = false; }       // pas de prise en passant (pas encore apprise)
    if (typeof options.ep === 'number') { e.ep = options.ep; }
    (options.roque || '').split(/\s+/).forEach(function (cle) { if (cle in e.roque) { e.roque[cle] = true; } });
    return { etat: e, etoiles: etoiles };
  }

  /** La position de départ d'une vraie partie, 8 × 8. */
  function depart() {
    return lire(['tcfdrfct', 'pppppppp', '........', '........', '........', '........', 'PPPPPPPP', 'TCFDRFCT'],
      { roque: 'bR bD nR nD' }).etat;
  }

  function trouverRoi(e, c) {
    for (var i = 0; i < e.cases.length; i++) {
      var p = e.cases[i];
      if (p && p.t === 'R' && p.c === c) { return i; }
    }
    return -1;
  }

  /** Vrai si une pièce de la couleur « par » attaque la case i. */
  function attaquee(e, i, par) {
    var l = e.l, h = e.h, c = i % l, r = (i / l) | 0, k, cc, rr, p;
    var rp = r + (par === 'b' ? 1 : -1);                 // un pion blanc attaque vers le haut
    if (rp >= 0 && rp < h) {
      for (k = -1; k <= 1; k += 2) {
        cc = c + k;
        if (cc >= 0 && cc < l) { p = e.cases[rp * l + cc]; if (p && p.t === 'P' && p.c === par) { return true; } }
      }
    }
    for (k = 0; k < 8; k++) {
      cc = c + SAUTS[k][0]; rr = r + SAUTS[k][1];
      if (cc >= 0 && cc < l && rr >= 0 && rr < h) { p = e.cases[rr * l + cc]; if (p && p.t === 'C' && p.c === par) { return true; } }
      cc = c + AUTOUR[k][0]; rr = r + AUTOUR[k][1];
      if (cc >= 0 && cc < l && rr >= 0 && rr < h) { p = e.cases[rr * l + cc]; if (p && p.t === 'R' && p.c === par) { return true; } }
    }
    for (k = 0; k < 8; k++) {
      var droit = k < 4, d = AUTOUR[k];
      cc = c + d[0]; rr = r + d[1];
      while (cc >= 0 && cc < l && rr >= 0 && rr < h) {
        p = e.cases[rr * l + cc];
        if (p) {
          if (p.c === par && (p.t === 'D' || p.t === (droit ? 'T' : 'F'))) { return true; }
          break;
        }
        cc += d[0]; rr += d[1];
      }
    }
    return false;
  }

  function enEchec(e, c) {
    var roi = trouverRoi(e, c);
    return roi >= 0 && attaquee(e, roi, adverse(c));
  }

  /** Les coups de la pièce posée en i, sans regarder si son roi reste en échec. Jamais la prise d'un roi. */
  function coupsPiece(e, i, sortie) {
    var p = e.cases[i];
    if (!p || p.c === 'x') { return sortie; }
    var l = e.l, h = e.h, c = i % l, r = (i / l) | 0, k, cc, rr, cible, a;
    function ajouter(vers, plus) {
      var en = e.cases[vers];
      var m = { de: i, a: vers, t: p.t, c: p.c, prise: en ? en.t : null };
      if (plus) { for (var cle in plus) { m[cle] = plus[cle]; } }
      sortie.push(m);
    }
    function prenable(q) { return q && q.c !== p.c && q.c !== 'x' && q.t !== 'R'; }

    if (p.t === 'P') {
      var d = p.c === 'b' ? -1 : 1, debut = p.c === 'b' ? h - (e.bord ? 1 : 2) : (e.bord ? 0 : 1), fin = p.c === 'b' ? 0 : h - 1;
      rr = r + d;
      if (rr < 0 || rr >= h) { return sortie; }
      if (!e.cases[rr * l + c]) {
        ajouter(rr * l + c, rr === fin ? { promo: 'D' } : null);
        var r2 = r + 2 * d;
        if (e.deux && h >= 5 && r === debut && r2 !== fin && !e.cases[r2 * l + c]) { ajouter(r2 * l + c, { double: true }); }
      }
      for (k = -1; k <= 1; k += 2) {
        cc = c + k;
        if (cc < 0 || cc >= l) { continue; }
        a = rr * l + cc; cible = e.cases[a];
        if (prenable(cible)) { ajouter(a, rr === fin ? { promo: 'D' } : null); }
        else if (!cible && a === e.ep) {
          var voisin = e.cases[r * l + cc];
          if (voisin && voisin.t === 'P' && voisin.c !== p.c) { ajouter(a, { passant: true, prise: 'P' }); }
        }
      }
      return sortie;
    }

    if (p.t === 'C' || p.t === 'R') {
      var pas = p.t === 'C' ? SAUTS : AUTOUR;
      for (k = 0; k < 8; k++) {
        cc = c + pas[k][0]; rr = r + pas[k][1];
        if (cc < 0 || cc >= l || rr < 0 || rr >= h) { continue; }
        cible = e.cases[rr * l + cc];
        if (!cible || prenable(cible)) { ajouter(rr * l + cc); }
      }
      if (p.t === 'R' && l === 8 && h === 8) {
        var rang = p.c === 'b' ? 56 : 0, autre = adverse(p.c);
        if (i === rang + 4 && (e.roque[p.c + 'R'] || e.roque[p.c + 'D']) && !attaquee(e, i, autre)) {
          var tour = e.cases[rang + 7];
          if (e.roque[p.c + 'R'] && tour && tour.t === 'T' && tour.c === p.c && !e.cases[rang + 5] && !e.cases[rang + 6] &&
              !attaquee(e, rang + 5, autre) && !attaquee(e, rang + 6, autre)) { ajouter(rang + 6, { roque: 'R' }); }
          tour = e.cases[rang];
          if (e.roque[p.c + 'D'] && tour && tour.t === 'T' && tour.c === p.c && !e.cases[rang + 1] && !e.cases[rang + 2] &&
              !e.cases[rang + 3] && !attaquee(e, rang + 3, autre) && !attaquee(e, rang + 2, autre)) { ajouter(rang + 2, { roque: 'D' }); }
        }
      }
      return sortie;
    }

    var sens = p.t === 'T' ? DROIT : p.t === 'F' ? BIAIS : AUTOUR;
    for (k = 0; k < sens.length; k++) {
      cc = c + sens[k][0]; rr = r + sens[k][1];
      while (cc >= 0 && cc < l && rr >= 0 && rr < h) {
        cible = e.cases[rr * l + cc];
        if (!cible) { ajouter(rr * l + cc); }
        else { if (prenable(cible)) { ajouter(rr * l + cc); } break; }
        cc += sens[k][0]; rr += sens[k][1];
      }
    }
    return sortie;
  }

  /** Joue un coup et rend le nouvel état. options.solo : le trait ne change pas (exercices à un seul camp). */
  function jouer(e, m, options) {
    var s = copier(e), p = s.cases[m.de], l = e.l;
    s.cases[m.de] = null;
    if (m.passant) { s.cases[((m.de / l) | 0) * l + (m.a % l)] = null; }
    s.cases[m.a] = m.promo ? piece(m.promo, p.c) : p;
    if (m.roque) {
      var rang = ((m.a / 8) | 0) * 8;
      if (m.roque === 'R') { s.cases[rang + 5] = s.cases[rang + 7]; s.cases[rang + 7] = null; }
      else { s.cases[rang + 3] = s.cases[rang]; s.cases[rang] = null; }
    }
    s.ep = (e.passant !== false && p.t === 'P' && Math.abs(m.a - m.de) === 2 * l) ? (m.a + m.de) / 2 : -1;
    if (p.t === 'R') { s.roque[p.c + 'R'] = false; s.roque[p.c + 'D'] = false; }
    if (l === 8 && e.h === 8) {
      [[56, 'bD'], [63, 'bR'], [0, 'nD'], [7, 'nR']].forEach(function (coin) {
        if (m.de === coin[0] || m.a === coin[0]) { s.roque[coin[1]] = false; }
      });
    }
    if (!(options && options.solo)) { s.trait = adverse(e.trait); }
    s.n = e.n + 1;
    return s;
  }

  /** Les coups permis à une couleur (celle qui a le trait, par défaut) : son roi, si elle en a un, ne reste
      jamais en échec. */
  function coupsLegaux(e, couleur) {
    couleur = couleur || e.trait;
    var tous = [], i;
    for (i = 0; i < e.cases.length; i++) {
      if (e.cases[i] && e.cases[i].c === couleur) { coupsPiece(e, i, tous); }
    }
    if (trouverRoi(e, couleur) < 0) { return tous; }
    var autre = adverse(couleur);
    return tous.filter(function (m) {
      var s = jouer(e, m, { solo: true });
      return !attaquee(s, trouverRoi(s, couleur), autre);
    });
  }

  function materielInsuffisant(e) {
    var legeres = 0;
    for (var i = 0; i < e.cases.length; i++) {
      var p = e.cases[i];
      if (!p || p.t === 'R' || p.t === 'X') { continue; }
      if (p.t === 'C' || p.t === 'F') { legeres++; } else { return false; }
    }
    return legeres <= 1 && trouverRoi(e, 'b') >= 0 && trouverRoi(e, 'n') >= 0;
  }

  /** Où en est la partie pour la couleur qui a le trait : { echec, fin } avec fin = null, 'mat', 'pat' ou 'nul'. */
  function statut(e) {
    var echec = enEchec(e, e.trait), coups = coupsLegaux(e);
    var fin = null;
    if (!coups.length) { fin = echec ? 'mat' : 'pat'; }
    else if (materielInsuffisant(e)) { fin = 'nul'; }
    return { echec: echec, fin: fin, coups: coups };
  }

  /* ---------- Le robot ---------- */

  /** Ce que vaut la position pour une couleur : le matériel, plus un petit goût pour les pions avancés et
      le centre. */
  function evaluer(e, couleur) {
    var total = 0, l = e.l, h = e.h;
    for (var i = 0; i < e.cases.length; i++) {
      var p = e.cases[i];
      if (!p || p.c === 'x') { continue; }
      var c = i % l, r = (i / l) | 0, v = VALEUR[p.t];
      if (p.t === 'P') { v += 12 * (p.c === 'b' ? h - 1 - r : r); }
      else if (p.t !== 'R') { v += 4 * (Math.min(c, l - 1 - c) + Math.min(r, h - 1 - r)); }
      total += p.c === couleur ? v : -v;
    }
    return total;
  }

  function chercher(e, profondeur, alpha, beta) {
    var coups = coupsLegaux(e);
    if (!coups.length) { return enEchec(e, e.trait) ? -MAT - profondeur : 0; }
    if (profondeur <= 0) { return evaluer(e, e.trait); }
    coups.sort(function (x, y) { return (y.prise ? VALEUR[y.prise] : 0) - (x.prise ? VALEUR[x.prise] : 0); });
    var meilleur = -Infinity;
    for (var i = 0; i < coups.length; i++) {
      var v = -chercher(jouer(e, coups[i]), profondeur - 1, -beta, -alpha);
      if (v > meilleur) { meilleur = v; }
      if (v > alpha) { alpha = v; }
      if (alpha >= beta) { break; }
    }
    return meilleur;
  }

  /** Le meilleur coup de la couleur au trait en regardant « profondeur » demi-coups ; à égalité, le hasard. */
  function meilleurCoup(e, profondeur, alea) {
    alea = alea || Math.random;
    var coups = coupsLegaux(e), notes = [];
    if (!coups.length) { return null; }
    coups.forEach(function (m) { notes.push(-chercher(jouer(e, m), profondeur - 1, -Infinity, Infinity)); });
    var haut = Math.max.apply(null, notes);
    var egaux = coups.filter(function (m, i) { return notes[i] >= haut - 5; });
    return egaux[Math.floor(alea() * egaux.length) % egaux.length];
  }

  /** Le coup du robot gentil. Niveau 1 : il joue surtout au hasard et ne fait jamais mat s'il a autre chose ;
      niveau 2 : il prend ce qui traîne ; niveau 3 : il regarde aussi la réponse. */
  function coupRobot(e, niveau, alea) {
    alea = alea || Math.random;
    var coups = coupsLegaux(e);
    if (!coups.length) { return null; }
    function auHasard(liste) { return liste[Math.floor(alea() * liste.length) % liste.length]; }
    if (niveau <= 1) {
      var doux = coups.filter(function (m) { return statut(jouer(e, m)).fin !== 'mat'; });
      if (!doux.length) { doux = coups; }
      if (alea() < 0.7) { return auHasard(doux); }
      var prises = doux.filter(function (m) { return m.prise; });
      return auHasard(prises.length ? prises : doux);
    }
    if (niveau === 2) { return alea() < 0.3 ? auHasard(coups) : meilleurCoup(e, 1, alea); }
    return alea() < 0.1 ? auHasard(coups) : meilleurCoup(e, 2, alea);
  }

  return {
    VALEUR: VALEUR, creer: creer, copier: copier, lire: lire, depart: depart, piece: piece, adverse: adverse,
    trouverRoi: trouverRoi, attaquee: attaquee, enEchec: enEchec, coupsPiece: coupsPiece, coupsLegaux: coupsLegaux,
    jouer: jouer, statut: statut, materielInsuffisant: materielInsuffisant, evaluer: evaluer,
    meilleurCoup: meilleurCoup, coupRobot: coupRobot
  };
});
