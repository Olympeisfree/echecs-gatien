/* Les échecs de Gatien — les dessins : pièces, étoile, rocher, robot et pictogrammes, en SVG écrit à la main.
   Les caractères d'échecs du téléphone ne servent pas : selon l'appareil ils deviennent des émojis ou changent
   de forme. Ici chaque pièce a le même visage partout. */
(function (racine) {
  'use strict';

  var SOCLE = '<rect x="20" y="74" width="60" height="15" rx="7"/>';

  /* Chaque pièce : ses formes (remplies de la couleur du camp, contour à l'encre) et la place de ses yeux. */
  var PIECES = {
    P: { formes: '<path d="M37 76C39 63 43 56 43 47h14c0 9 4 16 6 29z"/>' + SOCLE + '<circle cx="50" cy="33" r="16"/>',
      yeux: [44, 56, 32], sourire: 'M45 39q5 4 10 0' },
    T: { formes: '<path d="M33 42h34l4 34H29z"/>' + SOCLE + '<path d="M26 16h11v8h8v-8h10v8h8v-8h11v26H26z"/>',
      yeux: [43, 57, 55], sourire: 'M45 62q5 4 10 0' },
    F: { formes: '<path d="M38 76c2-10 6-16 6-22h12c0 6 4 12 6 22z"/>' + SOCLE +
        '<path d="M50 15C63 27 67 37 63 47c-4 7-22 7-26 0-4-10 0-20 13-32z"/><circle cx="50" cy="12" r="5"/>',
      yeux: [44, 56, 39], sourire: 'M46 45q4 3 8 0', plus: '<path d="M57 22l-7 9" class="trait"/>' },
    C: { formes: SOCLE + '<path d="M32 76C32 62 40 56 42 46L30 52C24 54 18 48 22 42L38 22L40 8L50 18C66 20 76 38 72 58C70 66 70 72 70 76Z"/>',
      yeux: [40, null, 32], sourire: 'M25 47q4 2 7-1', plus: '<path d="M58 27c6 6 8 16 7 26" class="trait"/>' },
    D: { formes: '<path d="M30 46h40l-4 30H34z"/>' + SOCLE + '<path d="M27 48L19 22l17 14 14-22 14 22 17-14-8 26z"/>' +
        '<circle cx="19" cy="20" r="5"/><circle cx="50" cy="12" r="5"/><circle cx="81" cy="20" r="5"/>',
      yeux: [43, 57, 58], sourire: 'M45 65q5 4 10 0' },
    R: { formes: '<path d="M30 48h40l-4 28H34z"/>' + SOCLE + '<path d="M46 5h8v7h7v8h-7v12h-8V20h-7v-8h7z"/>' +
        '<path d="M27 50C21 36 34 28 50 35c16-7 29 1 23 15z"/>',
      yeux: [43, 57, 60], sourire: 'M45 67q5 4 10 0' }
  };

  function piece(t, c) {
    var p = PIECES[t];
    if (!p) { return ''; }
    var yeux = '<circle cx="' + p.yeux[0] + '" cy="' + p.yeux[2] + '" r="2.8"/>' +
      (p.yeux[1] === null ? '' : '<circle cx="' + p.yeux[1] + '" cy="' + p.yeux[2] + '" r="2.8"/>');
    return '<svg class="pc pc--' + c + '" viewBox="0 0 100 100" aria-hidden="true">' +
      '<g class="pc__corps">' + p.formes + '</g>' + (p.plus || '') +
      '<g class="pc__yeux">' + yeux + '</g><path class="pc__sourire" d="' + p.sourire + '"/></svg>';
  }

  var ROCHER = '<svg class="rocher" viewBox="0 0 100 100" aria-hidden="true">' +
    '<path class="rocher__corps" d="M16 82L26 48l20-18 24 6 16 26-4 20z"/>' +
    '<path class="rocher__eclat" d="M46 30l4 20-14 12M50 50l20 8"/></svg>';

  var ETOILE_TRACE = 'M50 8l12.4 25.8 28.4 3.8-20.7 19.7 5.2 28.2L50 71.8 24.7 85.5l5.2-28.2L9.2 37.6l28.4-3.8z';
  var ETOILE = '<svg class="etoile-svg" viewBox="0 0 100 100" aria-hidden="true"><path d="' + ETOILE_TRACE + '"/></svg>';

  var ROBOT = '<svg class="robot" viewBox="0 0 100 100" aria-hidden="true">' +
    '<path class="robot__trait" d="M50 22V10"/><circle class="robot__lampe" cx="50" cy="9" r="6"/>' +
    '<rect class="robot__tete" x="18" y="22" width="64" height="56" rx="16"/>' +
    '<path class="robot__trait" d="M10 44v14M90 44v14"/>' +
    '<circle class="robot__oeil" cx="37" cy="46" r="8"/><circle class="robot__oeil" cx="63" cy="46" r="8"/>' +
    '<path class="robot__trait" d="M38 63q12 8 24 0"/></svg>';

  /* Pictogrammes des boutons, au trait. */
  var TRACES = {
    retour: '<path d="M15 4l-8 8 8 8"/>',
    son: '<path d="M3 9v6h4l6 5V4L7 9z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/>',
    muet: '<path d="M3 9v6h4l6 5V4L7 9z"/><path d="M17 9l5 6M22 9l-5 6"/>',
    ampoule: '<path d="M9.5 18h5M10.5 21h3M12 3a6 6 0 00-4 10.5c.8.8 1.2 1.6 1.2 2.5h5.6c0-.9.4-1.7 1.2-2.5A6 6 0 0012 3z"/>',
    annuler: '<path d="M8 5L3 10l5 5"/><path d="M3 10h11a5.5 5.5 0 010 11h-4"/>',
    recommencer: '<path d="M20 12a8 8 0 11-2.7-6"/><path d="M20.5 3v6h-6"/>',
    maison: '<path d="M3.5 11.5L12 4l8.5 7.5V20h-5.5v-6h-6v6H3.5z"/>',
    suivant: '<path class="plein" d="M7 4.5l12.5 7.5L7 19.5z"/>',
    cadenas: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 018 0v3"/>',
    parent: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
    fermer: '<path d="M6 6l12 12M18 6L6 18"/>',
    voix: '<path d="M4 6h16v10H10l-5 4v-4H4z"/>',
    film: '<rect x="3" y="5" width="18" height="14" rx="3"/><path class="plein" d="M10 9l5.5 3-5.5 3z"/>'
  };
  function picto(nom) {
    return '<svg class="picto" viewBox="0 0 24 24" aria-hidden="true">' + (TRACES[nom] || '') + '</svg>';
  }
  /** Une petite étoile pleine ou vide, pour les notes. */
  function etoile(pleine) {
    return '<svg class="note' + (pleine ? ' note--pleine' : '') + '" viewBox="0 0 100 100" aria-hidden="true"><path d="' + ETOILE_TRACE + '"/></svg>';
  }

  racine.Dessins = { piece: piece, rocher: ROCHER, etoileJeu: ETOILE, robot: ROBOT, picto: picto, etoile: etoile };
})(typeof self !== 'undefined' ? self : this);
