/* Les échecs de Gatien — les sons et la voix.
   Les sons sont fabriqués par le navigateur (Web Audio), doux et courts : aucun fichier. La voix est celle du
   téléphone (synthèse vocale en français, sans réseau) : elle lit les consignes à un enfant qui ne lit pas
   encore. Sur le serveur d'essai (localhost), tout se tait ; « ?son » au bout de l'adresse fait entendre. */
(function (racine) {
  'use strict';

  var reglages = { sons: true, voix: true, remplacements: [] };
  var contexte = null, journal = [];

  var muet = false;
  try {
    muet = /^(localhost|.+\.localhost|127\.0\.0\.1|\[::1\])$/.test(racine.location.hostname) &&
      !/[?&]son(=|&|$)/.test(racine.location.search);
  } catch (e) { muet = false; }

  function noter(sorte, quoi) {
    journal.push({ sorte: sorte, quoi: quoi });
    if (journal.length > 60) { journal.shift(); }
  }

  /* ---------- Les sons ---------- */

  function audio() {
    if (contexte) { return contexte; }
    var Classe = racine.AudioContext || racine.webkitAudioContext;
    if (!Classe) { return null; }
    try { contexte = new Classe(); } catch (e) { contexte = null; }
    return contexte;
  }

  /** Une note douce : une onde ronde qui s'éteint vite. */
  function note(frequence, debut, duree, volume, forme, glisse) {
    var ctx = audio();
    if (!ctx) { return; }
    var t = ctx.currentTime + debut, osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = forme || 'sine';
    osc.frequency.setValueAtTime(frequence, t);
    if (glisse) { osc.frequency.exponentialRampToValueAtTime(glisse, t + duree); }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(t); osc.stop(t + duree + 0.03);
  }

  var PARTITIONS = {
    touche: function () { note(520, 0, 0.07, 0.05, 'sine'); },
    pose: function () { note(240, 0, 0.11, 0.16, 'triangle', 150); },
    prise: function () { note(330, 0, 0.09, 0.14, 'triangle', 200); note(495, 0.07, 0.14, 0.12, 'sine'); },
    etoile: function () { note(880, 0, 0.16, 0.11, 'sine'); note(1320, 0.08, 0.24, 0.1, 'sine'); },
    doux: function () { note(300, 0, 0.16, 0.07, 'sine', 240); },
    indice: function () { note(660, 0, 0.12, 0.08, 'sine'); note(990, 0.1, 0.2, 0.07, 'sine'); },
    echec: function () { note(440, 0, 0.14, 0.1, 'triangle'); note(554, 0.13, 0.2, 0.1, 'triangle'); },
    bravo: function () {
      [523, 659, 784, 1047].forEach(function (f, i) { note(f, i * 0.13, 0.3, 0.12, 'triangle'); });
      note(1319, 0.52, 0.5, 0.09, 'sine');
    },
    ouvre: function () { note(392, 0, 0.12, 0.09, 'sine'); note(587, 0.1, 0.2, 0.09, 'sine'); }
  };

  function jouer(nom) {
    noter('son', nom);
    if (muet || !reglages.sons || !PARTITIONS[nom]) { return; }
    var ctx = audio();
    if (!ctx) { return; }
    try {
      if (ctx.state === 'suspended') { ctx.resume(); }
      PARTITIONS[nom]();
    } catch (e) { /* un son manqué ne casse rien */ }
  }

  /* ---------- La voix ---------- */

  var synthese = null;
  try { synthese = racine.speechSynthesis || null; } catch (e) { synthese = null; }
  var voixFrancaise = null, voixLues = false, claude = null, enCours = null, jeton = 0, finEstimee = 0;

  function lireVoix() {
    if (!synthese) { return; }
    var liste = [];
    try { liste = synthese.getVoices() || []; } catch (e) { liste = []; }
    voixLues = liste.length > 0;
    var francaises = liste.filter(function (v) { return /^fr([-_]|$)/i.test(v.lang || ''); });
    voixFrancaise = francaises.filter(function (v) { return /^fr[-_]FR/i.test(v.lang); })[0] || francaises[0] || null;
  }
  if (synthese) {
    lireVoix();
    try { synthese.addEventListener('voiceschanged', lireVoix); } catch (e) { /* liste lue au départ */ }
  }
  /* La voix de Claude, seulement dans une page Claude qui l'offre : elle prend le relais quand le téléphone
     n'a pas de voix française. */
  try {
    if (racine.claude && typeof racine.claude.use === 'function') {
      racine.claude.use('tts').then(function (t) { claude = t || null; }, function () { claude = null; });
    }
  } catch (e) { claude = null; }

  /** 'appareil', 'claude' ou 'aucune'. L'appareil d'abord : immédiat et sans réseau ; sans voix française,
      mieux vaut se taire que lire avec un accent. */
  function moteur() {
    if (synthese && !(voixLues && !voixFrancaise)) { return 'appareil'; }
    return claude ? 'claude' : 'aucune';
  }

  function oral(texte) {
    var t = String(texte);
    reglages.remplacements.forEach(function (r) { t = t.split(r[0]).join(r[1]); });
    return t.replace(/\s+/g, ' ').trim();
  }
  function dureeLecture(texte) { return Math.min(12000, 500 + texte.length * 65); }

  /** Vrai tant qu'une phrase est (sans doute) encore en train d'être dite. */
  function parleEncore() {
    if (Date.now() < finEstimee) { return true; }
    try { return !muet && moteur() === 'appareil' && !!synthese.speaking; } catch (e) { return false; }
  }

  var finCourante = null, minuterieFin = 0;
  function finir(valeur) {
    racine.clearTimeout(minuterieFin);
    var f = finCourante; finCourante = null;
    if (f) { f(valeur); }
  }

  function taire() {
    jeton++; finEstimee = 0; enCours = null;
    finir(false);
    try { if (synthese) { synthese.cancel(); } } catch (e) { /* rien à taire */ }
    try { if (claude) { claude.stop(); } } catch (e) { /* rien à taire */ }
  }

  /** Dit une phrase à voix haute. Une phrase ordinaire coupe la précédente ; une phrase « légère » (un
      encouragement, un commentaire) ne coupe jamais personne : si le coach parle encore, elle se tait.
      Rend vrai si la phrase est dite (ou le serait, hors essai muet). options.fin(vrai) est appelée quand la
      phrase est finie, options.fin(faux) si une autre la coupe ; sans voix, après le temps de la lire. */
  function dire(texte, options) {
    var leger = !!(options && options.leger), parle = oral(texte);
    if (!parle) { return false; }
    var fin = (options && typeof options.fin === 'function') ? options.fin : null;
    if (leger && parleEncore()) { noter('voix-sautee', texte); if (fin) { fin(false); } return false; }
    noter('voix', texte);
    var occupee = false;
    try { occupee = !!(synthese && (synthese.speaking || synthese.pending)); } catch (e) { occupee = false; }
    taire();
    finEstimee = Date.now() + dureeLecture(parle);
    var moi = jeton, lecture = dureeLecture(parle), depart = Date.now();
    finCourante = fin;
    function finie() { if (moi === jeton && fin && finCourante === fin) { finir(true); } }
    function apres(ms) { if (fin) { racine.clearTimeout(minuterieFin); minuterieFin = racine.setTimeout(finie, Math.max(0, ms)); } }
    function auRythmeDeLaLecture() { apres(lecture * 0.8 - (Date.now() - depart)); }
    if (muet || !reglages.voix || !reglages.sons) { auRythmeDeLaLecture(); return true; }
    var m = moteur();
    if (m === 'claude') {
      apres(lecture + 8000);
      try { claude.speak(parle, { language: 'fr', rate: 0.9 }).then(finie, auRythmeDeLaLecture); }   // voix refusée : le texte reste à l'écran
      catch (e) { auRythmeDeLaLecture(); }
      return true;
    }
    if (m !== 'appareil') { auRythmeDeLaLecture(); return true; }
    var enonce;
    try { enonce = new racine.SpeechSynthesisUtterance(parle); } catch (e) { auRythmeDeLaLecture(); return true; }
    apres(lecture + 3000);
    enonce.onerror = auRythmeDeLaLecture;
    if (voixFrancaise) { enonce.voice = voixFrancaise; enonce.lang = voixFrancaise.lang; } else { enonce.lang = 'fr-FR'; }
    enonce.rate = 0.9; enonce.pitch = 1.05;
    enonce.onend = function () { if (moi === jeton) { finEstimee = 0; enCours = null; finie(); } };
    enCours = enonce;                              // gardé en mémoire : sinon la fin se perd sur certains navigateurs
    function parler() {
      if (moi !== jeton) { return; }
      try { synthese.resume(); } catch (e) { /* rien à reprendre */ }
      try { synthese.speak(enonce); } catch (e) { /* pas de voix : l'appli reste jouable */ }
    }
    // Voix libre : parler tout de suite, dans le geste du doigt (les iPhone y tiennent). Après avoir coupé
    // une phrase, laisser passer un instant : sans cela Chrome Android avale la nouvelle.
    if (occupee) { racine.setTimeout(parler, 70); } else { parler(); }
    return true;
  }

  racine.Sons = {
    regler: function (r) {
      if (!r) { return; }
      ['sons', 'voix', 'remplacements'].forEach(function (cle) { if (cle in r) { reglages[cle] = r[cle]; } });
      if (!reglages.sons || !reglages.voix) { taire(); }
    },
    jouer: jouer, dire: dire, taire: taire, oral: oral,
    muet: function () { return muet; },
    parleEncore: parleEncore, moteur: moteur,
    /** Essais seulement : fait comme si la phrase en cours venait de finir. */
    finDePhrase: function () { finEstimee = 0; },
    journal: function () { return journal.slice(); }
  };
})(typeof self !== 'undefined' ? self : this);
