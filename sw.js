// Gee Tee Auto-MAP+ (die Speicher heißen weiter mappp-…, damit alte Stände erkannt und gelöscht werden).
// Service Worker: online immer die neueste Fassung vom Server holen, offline aus dem Speicher.
// (Bis 20.11.2026 lieferte er zuerst aus dem Speicher; dadurch sah man nach Änderungen die alte Karte.)
// STAND bei jeder Änderung an der Liste hochzählen. Kartenkacheln (assets/karte/kacheln) packt js/kartenpaket.js beim ersten Start
// aus den Paketen (assets/karte/pakete) in den Speicher; was dort fehlt, landet beim Ansehen darin.
const STAND = 'mappp-2026-12-24b';
// Kartenkacheln liegen in einem eigenen Speicher, der neue App-Fassungen überlebt. Nur hochzählen, wenn die Kacheln neu gebaut wurden.
const KACHELN = 'kacheln-2026-11-27b';
// Ebenso die Fotos (assets/fotos): nicht in GERUEST, sie landen beim ersten Ansehen hier. Nur hochzählen, wenn Fotos ersetzt wurden.
const FOTOS = 'mappp-fotos-2026-11-30a';
const GERUEST = [
  './', 'index.html', 'manifest.webmanifest',
  'css/app.css', 'css/beschlag.css', 'css/sehhilfen.css', 'tokens/tokens.css',
  'js/app.js', 'js/arten.js', 'js/daten.js', 'js/fortschritt.js', 'js/geo.js', 'js/i18n.js', 'js/karte.js', 'js/kartenpaket.js', 'js/provider.js', 'js/sehhilfe.js', 'js/speicher.js', 'js/suche.js', 'js/suchworte.js', 'js/fahrzeuge.js', 'js/vergleich.js', 'js/erfolge.js', 'js/updates.js', 'js/fundorte.js', 'js/bezuege.js',
  'vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css',
  'assets/fonts/fraunces-latin-wght-normal.woff2', 'assets/fonts/fraunces-latin-ext-wght-normal.woff2',
  'assets/icons/icon.svg', 'assets/icons/icon-192.png',
  'data/karte.json', 'data/orte.json', 'data/checkliste.json', 'data/missionen.json', 'data/gtadb.json', 'data/mapheist.json', 'data/strassen.json', 'data/radio.json', 'data/nachschlagen.json', 'data/fahrzeuge.json', 'data/cheats.json', 'data/erfolge.json', 'data/fotos.json', 'data/updates.json', 'data/fundorte.json', 'data/routen.json', 'data/neu.json'
];

self.addEventListener('install', (e) => {
  // cache: 'reload' holt am HTTP-Zwischenspeicher vorbei, sonst geraten nach einem Deploy alte Dateien in den neuen Stand
  e.waitUntil(caches.open(STAND).then((c) => c.addAll(GERUEST.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  // Nur die eigenen alten Speicher löschen: unter dennismit2n.github.io liegen auch die Speicher der anderen Werkzeuge
  // (Pocketsum, Kugelblitz ...). Bis 27.11.2026 löschte diese Zeile alle fremden mit.
  const eigen = (n) => n.startsWith('mappp-') || n.startsWith('kacheln-');
  e.waitUntil(caches.keys().then((alle) => Promise.all(alle.filter((n) => eigen(n) && n !== STAND && n !== KACHELN).filter((n) => n !== FOTOS).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});

// Netz zuerst (mit kurzer Frist), Antwort im Speicher ablegen; ohne Netz der gespeicherte Stand.
// Kacheln dagegen zuerst aus dem Speicher: sie ändern sich nur, wenn KACHELN hochzählt, und jede Nachfrage beim Server
// ließ die Karte beim Schieben nachladen.
let kachelSpeicher;
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/assets/karte/pakete/') && url.pathname.endsWith('.bin')) return;   // Kartenpakete nicht noch einmal speichern, ihr Inhalt liegt ausgepackt in KACHELN
  const kachel = url.pathname.includes('/assets/karte/kacheln/');
  const foto = url.pathname.includes('/assets/fotos/');     // Fotos laufen wie Kacheln: eigener Speicher, kurze Frist
  e.respondWith((async () => {
    // Den Kachelspeicher nur einmal öffnen: beim Schieben kommen Hunderte Kacheln kurz nacheinander
    const c = await (kachel ? (kachelSpeicher ||= caches.open(KACHELN)) : caches.open(foto ? FOTOS : STAND));
    if (kachel) { const da = await c.match(e.request); if (da) return da; }
    const netz = fetch(e.request, { cache: 'no-cache' }).then((antwort) => { if (antwort.ok) c.put(e.request, antwort.clone()).catch(() => {}); return antwort; });   // voller Speicher: Kachel fehlt dann nur offline
    netz.catch(() => {});
    try {
      const frist = new Promise((_, nein) => setTimeout(() => nein(new Error('Frist')), kachel || foto ? 1000 : 4000));
      return await Promise.race([netz, frist]);
    } catch {
      // Frist um oder kein Netz: gespeicherter Stand; gibt es keinen, doch noch auf das Netz warten
      const alt = (await c.match(e.request, { ignoreSearch: true })) || (await caches.match(e.request, { ignoreSearch: true }));
      return alt || netz.catch(() => Response.error());
    }
  })());
});
