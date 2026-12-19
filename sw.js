/* Les échecs de Gatien — service worker : garde l'appli sur le téléphone pour qu'elle marche sans internet.
   Chaque fichier vient d'abord du téléphone (ouverture immédiate), puis se met à jour en coulisse : une
   nouvelle version publiée apparaît à l'ouverture suivante. Changer VERSION vide l'ancienne réserve. */
const VERSION = 'echecs-gatien-v10';
const FICHIERS = [
  './',
  'index.html',
  'style.css',
  'echecs.js',
  'niveaux.js',
  'dessins.js',
  'sons.js',
  'coach.js',
  'histoires.js',
  'clavier.js',
  'app.js',
  'manifest.webmanifest',
  'fonts/fredoka-latin-wght-normal.woff2',
  'fonts/playpen-sans-latin-wght-normal.woff2',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
];

self.addEventListener('install', (evenement) => {
  evenement.waitUntil(
    caches.open(VERSION).then((reserve) => reserve.addAll(FICHIERS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (evenement) => {
  evenement.waitUntil(
    caches.keys()
      .then((noms) => Promise.all(noms.filter((nom) => nom !== VERSION).map((nom) => caches.delete(nom))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (evenement) => {
  const demande = evenement.request;
  if (demande.method !== 'GET' || new URL(demande.url).origin !== self.location.origin) { return; }
  evenement.respondWith((async () => {
    const reserve = await caches.open(VERSION);
    const garde = await reserve.match(demande, { ignoreSearch: true });
    const frais = fetch(demande.url, { cache: 'no-cache' })
      .then((reponse) => {
        if (reponse && reponse.ok) { reserve.put(demande.url.split('?')[0], reponse.clone()); }
        return reponse;
      })
      .catch(() => null);
    if (garde) { evenement.waitUntil(frais); return garde; }
    const reponse = await frais;
    if (reponse) { return reponse; }
    if (demande.mode === 'navigate') {
      const page = await reserve.match('index.html');
      if (page) { return page; }
    }
    return Response.error();
  })());
});
