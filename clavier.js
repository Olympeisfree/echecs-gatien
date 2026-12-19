/* Les échecs de Gatien — le jeu au clavier, pour l'ordinateur : les quatre flèches promènent un grand cadre
   doré de bouton en bouton et de case en case, la barre d'espace (ou Entrée) appuie là où il est. Un enfant
   qui ne manie pas encore la souris joue ainsi sans viser.
   Ce fichier ne contient que le calcul (sans écran) : quel est le voisin d'un rectangle dans une direction ?
   app.js mesure les boutons et les cases, et pose le cadre. */
(function (racine, fabrique) {
  'use strict';
  if (typeof module === 'object' && module.exports) { module.exports = fabrique(); }
  else { racine.Clavier = fabrique(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SENS = { ArrowUp: 'haut', ArrowDown: 'bas', ArrowLeft: 'gauche', ArrowRight: 'droite' };

  /** La direction d'une touche fléchée ('haut', 'bas', 'gauche', 'droite'), ou null. */
  function sens(touche) { return SENS[touche] || null; }
  /** Vrai pour les touches qui appuient : la barre d'espace et Entrée. */
  function choisit(touche) { return touche === ' ' || touche === 'Spacebar' || touche === 'Enter'; }

  /** Le voisin de « depuis » dans une direction, parmi des rectangles { x, y, w, h } : son rang dans la
      liste, ou -1 s'il n'y a rien de ce côté. On préfère ce qui est en face (les deux se recouvrent dans
      l'autre sens), puis le plus proche ; à égalité, celui dont le milieu est le mieux aligné. */
  function voisin(depuis, rectangles, direction) {
    var horizontal = direction === 'gauche' || direction === 'droite';
    var signe = (direction === 'droite' || direction === 'bas') ? 1 : -1;
    var milieu = function (r) { return horizontal ? r.x + r.w / 2 : r.y + r.h / 2; };
    var taille = function (r) { return horizontal ? r.w : r.h; };
    var milieuAutre = function (r) { return horizontal ? r.y + r.h / 2 : r.x + r.w / 2; };
    var debutAutre = function (r) { return horizontal ? r.y : r.x; };
    var finAutre = function (r) { return horizontal ? r.y + r.h : r.x + r.w; };
    var meilleur = -1, note = Infinity;
    rectangles.forEach(function (r, rang) {
      var avance = signe * (milieu(r) - milieu(depuis));
      /* Pas de ce côté : le rectangle de départ lui-même, ou un voisin posé presque à la même hauteur (le
         petit écran vidéo d'une carte de monde n'est pas « au-dessus » de sa carte). */
      if (!(avance > Math.max(2, Math.min(taille(r), taille(depuis)) / 4))) { return; }
      var ecart = Math.max(0, debutAutre(r) - finAutre(depuis), debutAutre(depuis) - finAutre(r));
      var decale = Math.abs(milieuAutre(r) - milieuAutre(depuis));
      if (ecart > 0 && avance < decale / 2) { return; }    // pas en face et bien plus de côté que devant : ce n'est pas « par là »
      var n = avance + 3 * ecart + 0.25 * decale;
      if (n < note) { note = n; meilleur = rang; }
    });
    return meilleur;
  }

  return { sens: sens, choisit: choisit, voisin: voisin };
});
