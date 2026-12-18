/* Les échecs de Gatien — les histoires de Galop : de petits films d'une trentaine de secondes, racontés et
   animés sur un plateau, un par monde : quatre sur les pièces, et celui du vrai échiquier.
   Ce fichier ne contient que le scénario (sans écran ni son) ; app.js le joue. Chaque coup montré est un
   vrai coup d'échecs : les tests le vérifient scène par scène.

   Une histoire : { id, titre, monde (le monde qu'elle ouvre, ou rien), pieces (dessin de sa tuile),
   taille (cases de côté), scenes }. Une scène : { dit, duree (minimum, en ms), actes }.
   Un acte : [moment en ms, sorte, ...] ; les cases se notent (colonne, ligne), ligne 0 en haut, les blancs
   en bas ; une pièce se nomme couleur + lettre (+ numéro) : « bT » tour blanche, « nP3 » pion noir.
     pose,   [[nom, col, lig], ...], classe   des pièces arrivent
     va,     nom, col, lig                    la pièce glisse jusqu'à la case (vide)
     saute,  nom, col, lig                    pareil, en bondissant (le cavalier, le grand saut du pion)
     croque, nom, col, lig, victime           la pièce prend la victime qui est sur la case
     range,  nom, col, lig                    retour à sa place entre deux scènes (pas un coup du jeu)
     marque, [[col, lig], ...], sorte         cases montrées : « point » (défaut) ou « danger »
     efface                                   plus de cases montrées
     effet,  noms | 'b' | 'n', classe         grand, danse, bloque, vise, ou '' pour revenir au calme
     devient, nom, lettre                     le pion se transforme
     vide                                     tout le monde s'en va */
(function (racine, fabrique) {
  'use strict';
  if (typeof module === 'object' && module.exports) { module.exports = fabrique(); }
  else { racine.Histoires = fabrique(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function rangee(couleur, lettre, lig, nombre) {
    var liste = [];
    for (var col = 0; col < nombre; col++) { liste.push([couleur + lettre + (col + 1), col, lig]); }
    return liste;
  }

  var LISTE = [
    {
      id: 'pions', titre: 'Le pion', monde: 'pions', pieces: ['P'], taille: 6,
      scenes: [
        { dit: 'Voici le pion. C’est le plus petit, mais il est très courageux !', duree: 3500,
          actes: [[500, 'pose', [['bP1', 2, 4]], 'grand']] },
        { dit: 'Il avance tout droit, une seule case à la fois. Et jamais en arrière !', duree: 4500,
          actes: [[0, 'effet', ['bP1'], ''], [800, 'marque', [[2, 3]]], [1600, 'va', 'bP1', 2, 3],
            [2600, 'marque', [[2, 2]]], [3400, 'va', 'bP1', 2, 2]] },
        { dit: 'Pour son tout premier pas, il a le droit de sauter deux cases !', duree: 4500,
          actes: [[300, 'pose', [['bP2', 4, 4]]], [1300, 'marque', [[4, 3], [4, 2]]], [2600, 'saute', 'bP2', 4, 2]] },
        { dit: 'Pour croquer, il va en biais : une case devant, sur le côté.', duree: 5000,
          actes: [[300, 'pose', [['nC', 3, 1]]], [1500, 'marque', [[1, 1], [3, 1]]], [3000, 'croque', 'bP1', 3, 1, 'nC']] },
        { dit: 'Tout droit, il ne croque pas. Si quelqu’un est devant lui, il est bloqué !', duree: 4500,
          actes: [[300, 'pose', [['nP', 4, 1]]], [1800, 'effet', ['bP2'], 'bloque'], [3200, 'effet', ['bP2'], 'bloque']] },
        { dit: 'Et quand il arrive tout en haut, surprise : il se transforme en dame !', duree: 4500,
          actes: [[600, 'va', 'bP1', 3, 0], [1900, 'devient', 'bP1', 'D']] }
      ]
    },
    {
      id: 'tour-fou', titre: 'La tour et le fou', monde: 'tour-fou', pieces: ['T', 'F'], taille: 5,
      scenes: [
        { dit: 'Voici la tour. Elle ressemble à un petit château !', duree: 3500,
          actes: [[500, 'pose', [['bT', 0, 4]], 'grand']] },
        { dit: 'Elle roule tout droit : devant, derrière, à gauche, à droite. Aussi loin qu’elle veut !', duree: 5500,
          actes: [[0, 'effet', ['bT'], ''],
            [600, 'marque', [[0, 3], [0, 2], [0, 1], [0, 0], [1, 4], [2, 4], [3, 4], [4, 4]]],
            [2200, 'va', 'bT', 0, 0], [3800, 'va', 'bT', 4, 0]] },
        { dit: 'Mais elle ne saute pas par-dessus les autres : elle s’arrête juste avant.', duree: 5000,
          actes: [[300, 'pose', [['bP', 4, 3]]], [1500, 'va', 'bT', 4, 2], [2900, 'effet', ['bT'], 'bloque']] },
        { dit: 'Voici le fou. Il glisse en biais, comme sur un toboggan !', duree: 5000,
          actes: [[0, 'vide'], [500, 'pose', [['bF', 2, 4]], 'grand'], [1800, 'effet', ['bF'], ''],
            [2000, 'marque', [[1, 3], [0, 2], [3, 3], [4, 2]]], [3200, 'va', 'bF', 0, 2]] },
        { dit: 'Il reste toujours sur des cases de la même couleur.', duree: 4000,
          actes: [[600, 'va', 'bF', 2, 0], [2200, 'va', 'bF', 4, 2]] },
        { dit: 'La tour et le fou croquent la pièce qui est au bout de leur chemin. Miam !', duree: 4500,
          actes: [[300, 'pose', [['nC', 2, 4], ['bT', 0, 0], ['nP', 0, 3]]],
            [1800, 'croque', 'bT', 0, 3, 'nP'], [3200, 'croque', 'bF', 2, 4, 'nC']] }
      ]
    },
    {
      id: 'cavalier', titre: 'Le cavalier', monde: 'cavalier', pieces: ['C'], taille: 5,
      scenes: [
        { dit: 'C’est moi, Galop, le cavalier ! Je ne marche pas : je saute !', duree: 3500,
          actes: [[500, 'pose', [['bC', 2, 4]], 'grand']] },
        { dit: 'Je saute en L : deux cases tout droit, puis une case sur le côté.', duree: 5500,
          actes: [[0, 'effet', ['bC'], ''], [700, 'marque', [[2, 3], [2, 2], [3, 2]]], [3000, 'saute', 'bC', 3, 2]] },
        { dit: 'Encore ! Deux cases tout droit, et une sur le côté.', duree: 4500,
          actes: [[500, 'marque', [[2, 2], [1, 2], [1, 1]]], [2500, 'saute', 'bC', 1, 1]] },
        { dit: 'Je suis le seul à pouvoir sauter par-dessus les autres. Hop !', duree: 4500,
          actes: [[0, 'range', 'bC', 2, 4], [400, 'pose', [['bP1', 1, 3], ['bP2', 2, 3], ['bP3', 3, 3]]], [2200, 'saute', 'bC', 1, 2]] },
        { dit: 'Et si je me pose sur une pièce noire, je la croque !', duree: 4500,
          actes: [[300, 'pose', [['nT', 3, 1]]], [1500, 'marque', [[3, 1]]], [2600, 'croque', 'bC', 3, 1, 'nT']] },
        { dit: 'À toi de sauter en L, comme moi !', duree: 2500,
          actes: [[300, 'effet', ['bC'], 'danse']] }
      ]
    },
    {
      id: 'dame-roi', titre: 'La dame et le roi', monde: 'dame-roi', pieces: ['D', 'R'], taille: 5,
      scenes: [
        { dit: 'Voici la dame. C’est la pièce la plus forte de toutes !', duree: 3500,
          actes: [[500, 'pose', [['bD', 2, 4]], 'grand']] },
        { dit: 'Elle va tout droit, comme la tour…', duree: 3500,
          actes: [[0, 'effet', ['bD'], ''], [500, 'marque', [[2, 3], [2, 2], [2, 1], [2, 0]]], [1800, 'va', 'bD', 2, 1]] },
        { dit: '… et en biais, comme le fou. Aussi loin qu’elle veut !', duree: 4500,
          actes: [[400, 'marque', [[1, 0], [3, 0], [1, 2], [0, 3], [3, 2], [4, 3]]], [1800, 'va', 'bD', 4, 3], [3200, 'va', 'bD', 4, 0]] },
        { dit: 'Voici le roi. Il va partout lui aussi, mais d’une seule case à la fois.', duree: 5500,
          actes: [[0, 'vide'], [500, 'pose', [['bR', 2, 3]], 'grand'], [1800, 'effet', ['bR'], ''],
            [2000, 'marque', [[1, 2], [2, 2], [3, 2], [1, 3], [3, 3], [1, 4], [2, 4], [3, 4]]],
            [3400, 'va', 'bR', 2, 2], [4600, 'va', 'bR', 1, 2]] },
        { dit: 'Le roi est très précieux. Il ne va jamais sur une case en danger !', duree: 5000,
          actes: [[300, 'pose', [['nT', 0, 0]]], [1300, 'marque', [[0, 1], [0, 2], [0, 3], [0, 4], [1, 0], [2, 0], [3, 0], [4, 0]], 'danger'],
            [3000, 'effet', ['bR'], 'bloque']] },
        { dit: 'Si une pièce l’attaque, on dit : échec ! Le roi doit vite se mettre à l’abri.', duree: 5500,
          actes: [[0, 'efface'], [500, 'va', 'nT', 1, 0], [1500, 'effet', ['bR'], 'vise'], [3300, 'va', 'bR', 2, 3]] }
      ]
    },
    {
      id: 'echiquier', titre: 'Le vrai échiquier', monde: 'parties', pieces: ['R', 'D'], taille: 8,
      scenes: [
        { dit: 'Voici le vrai échiquier, tout grand ! Il y a toujours une case claire en bas à droite.', duree: 5000,
          actes: [[2200, 'marque', [[7, 7]]]] },
        { dit: 'Les tours se rangent dans les coins.', duree: 4000,
          actes: [[0, 'efface'], [500, 'pose', [['bT1', 0, 7], ['bT2', 7, 7]]], [1700, 'pose', [['nT1', 0, 0], ['nT2', 7, 0]]]] },
        { dit: 'À côté des tours, les cavaliers. Et à côté des cavaliers, les fous.', duree: 5500,
          actes: [[500, 'pose', [['bC1', 1, 7], ['bC2', 6, 7], ['nC1', 1, 0], ['nC2', 6, 0]]],
            [2800, 'pose', [['bF1', 2, 7], ['bF2', 5, 7], ['nF1', 2, 0], ['nF2', 5, 0]]]] },
        { dit: 'La dame se met sur la case de sa couleur : la dame blanche sur une case claire.', duree: 5500,
          actes: [[600, 'pose', [['bD', 3, 7]]], [1500, 'marque', [[3, 7]]], [3000, 'pose', [['nD', 3, 0]]]] },
        { dit: 'Le roi se met juste à côté de sa dame.', duree: 3500,
          actes: [[0, 'efface'], [600, 'pose', [['bR', 4, 7], ['nR', 4, 0]]]] },
        { dit: 'Devant, les huit pions font un mur pour protéger tout le monde.', duree: 5000,
          actes: [[500, 'pose', rangee('b', 'P', 6, 8)], [2300, 'pose', rangee('n', 'P', 1, 8)]] },
        { dit: 'Tout est prêt ! Ce sont toujours les blancs qui jouent en premier.', duree: 4500,
          actes: [[600, 'effet', 'b', 'danse']] }
      ]
    }
  ];

  /** L'histoire demandée, le prénom glissé dans le texte ; null si elle n'existe pas. */
  function trouver(id, prenom) {
    for (var i = 0; i < LISTE.length; i++) {
      if (LISTE[i].id === id) {
        var h = LISTE[i];
        return { id: h.id, titre: h.titre, monde: h.monde, pieces: h.pieces, taille: h.taille,
          scenes: h.scenes.map(function (s) { return { dit: s.dit.replace('{prenom}', prenom || 'champion'), duree: s.duree, actes: s.actes }; }) };
      }
    }
    return null;
  }

  /** L'histoire à raconter avant d'entrer dans un monde : celle du début tant qu'elle n'a pas été vue, puis
      celle du monde ; null quand tout a été vu. */
  function avant(mondeId, vues) {
    vues = vues || {};
    for (var i = 0; i < LISTE.length; i++) {
      if (LISTE[i].monde === mondeId && !vues[LISTE[i].id]) { return LISTE[i].id; }
    }
    return null;
  }

  /** La durée prévue d'une histoire, en secondes (même calcul que la voix : 500 ms + 65 ms par caractère). */
  function duree(histoire) {
    return histoire.scenes.reduce(function (total, s) { return total + Math.max(s.duree, 500 + 65 * s.dit.length) + 450; }, 0) / 1000;
  }

  return { LISTE: LISTE, trouver: trouver, avant: avant, duree: duree };
});
