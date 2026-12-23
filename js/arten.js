// Arten der Orte (Läden, Dienste, Aktivitäten, Verkehr): einzeln schaltbar, jede mit eigenem Piktogramm.
// Die Piktogramme sind eigene Zeichnungen in der Formensprache der Ingame-Karte (flache Umrisse), keine Rockstar-Grafik.
// tags sind die Schlagworte aus data/gtadb.json (Feld art) und aus data/orte.json (Feld arten). Die Reihenfolge der Liste
// entscheidet, welches Zeichen ein Ort mit mehreren Arten bekommt (Pfandhaus mit Waffen: Ammu-Nation).

export const ART_GRUPPEN = [
  { id: 'laden', name_de: 'Läden', name_en: 'Shops', farbe: '--vc-art-laden' },
  { id: 'auto', name_de: 'Auto', name_en: 'Cars', farbe: '--vc-art-auto' },
  { id: 'nacht', name_de: 'Essen und Nacht', name_en: 'Food and nightlife', farbe: '--vc-art-nacht' },
  { id: 'aktiv', name_de: 'Aktivitäten', name_en: 'Activities', farbe: '--vc-art-aktiv' },
  { id: 'dienst', name_de: 'Dienste', name_en: 'Services', farbe: '--vc-art-dienst' },
  { id: 'verkehr', name_de: 'Verkehr', name_en: 'Transport', farbe: '--vc-art-verkehr' }
];

export const ARTEN = [
  { id: 'ammunation', gruppe: 'laden', name_de: 'Ammu-Nation und Waffen', name_en: 'Ammu-Nation and guns', tags: ['guns'], farbe: '--vc-art-waffen' },
  // Tankstelle vor Supermarkt, Parkplatz vor Hotel: gtadb führt Tankstellen oft nur als Supermarkt und Hotelparkplätze als Hotel
  { id: 'tankstelle', gruppe: 'auto', name_de: 'Tankstelle', name_en: 'Gas station', tags: ['gas'] },
  { id: 'parkplatz', gruppe: 'verkehr', name_de: 'Parkplatz', name_en: 'Parking lot', tags: ['parkplatz'] },
  { id: 'kleidung', gruppe: 'laden', name_de: 'Kleidung und Schuhe', name_en: 'Clothing and shoes', tags: ['clothes', 'shoes'] },
  { id: 'friseur', gruppe: 'laden', name_de: 'Friseur', name_en: 'Barber', tags: ['hair'] },
  { id: 'tattoo', gruppe: 'laden', name_de: 'Tattoo', name_en: 'Tattoo', tags: ['tattoos'] },
  { id: 'pfandhaus', gruppe: 'laden', name_de: 'Pfandhaus', name_en: 'Pawn shop', tags: ['pawn'] },
  { id: 'supermarkt', gruppe: 'laden', name_de: 'Supermarkt und Spirituosen', name_en: 'Supermarket and liquor', tags: ['supermarket', 'liquor'] },
  { id: 'elektronik', gruppe: 'laden', name_de: 'Elektronik', name_en: 'Electronics', tags: ['electronics'] },
  { id: 'juwelier', gruppe: 'laden', name_de: 'Juwelier', name_en: 'Jeweler', tags: ['jewelry', 'diamonds'] },
  { id: 'apotheke', gruppe: 'laden', name_de: 'Apotheke', name_en: 'Pharmacy', tags: ['pharmacy'] },
  { id: 'modshop', gruppe: 'auto', name_de: 'Mod Shop', name_en: 'Mod shop', tags: ['modshop'] },
  { id: 'payspray', gruppe: 'auto', name_de: 'Pay ’n’ Spray', name_en: 'Pay ’n’ Spray', tags: ['pay\'n\'spray'] },
  { id: 'werkstatt', gruppe: 'auto', name_de: 'Werkstatt', name_en: 'Garage and repairs', tags: ['carshop', 'bikeshop'] },
  { id: 'autohaendler', gruppe: 'auto', name_de: 'Autohändler', name_en: 'Car dealer', tags: ['cardealer'] },
  { id: 'waschanlage', gruppe: 'auto', name_de: 'Waschanlage', name_en: 'Car wash', tags: ['carwash'] },
  { id: 'bar', gruppe: 'nacht', name_de: 'Bar', name_en: 'Bar', tags: ['bar', 'drinks'] },
  { id: 'stripclub', gruppe: 'nacht', name_de: 'Stripclub', name_en: 'Strip club', tags: ['stripclub'] },
  { id: 'nachtclub', gruppe: 'nacht', name_de: 'Nachtclub', name_en: 'Nightclub', tags: ['nightclub'] },
  { id: 'restaurant', gruppe: 'nacht', name_de: 'Restaurant und Imbiss', name_en: 'Restaurant and food', tags: ['restaurant', 'fastfood', 'food', 'cafe', 'vendor', 'ice'] },
  { id: 'schiessstand', gruppe: 'aktiv', name_de: 'Schießstand', name_en: 'Shooting range', tags: ['shootingrange'], farbe: '--vc-art-waffen', leuchten: true },
  { id: 'rennstrecke', gruppe: 'aktiv', name_de: 'Rennstrecke', name_en: 'Racetrack', tags: ['racetrack'] },
  { id: 'golf', gruppe: 'aktiv', name_de: 'Golf', name_en: 'Golf', tags: ['golf'] },
  { id: 'tennis', gruppe: 'aktiv', name_de: 'Tennis', name_en: 'Tennis', tags: ['tennis'] },
  { id: 'fitness', gruppe: 'aktiv', name_de: 'Fitnessstudio', name_en: 'Gym', tags: ['gym'] },
  { id: 'volleyball', gruppe: 'aktiv', name_de: 'Volleyball', name_en: 'Volleyball', tags: ['volleyball'] },
  { id: 'riesenrad', gruppe: 'aktiv', name_de: 'Riesenrad', name_en: 'Ferris wheel', tags: ['ferriswheel'] },
  { id: 'polizei', gruppe: 'dienst', name_de: 'Polizei und Gefängnis', name_en: 'Police and jail', tags: ['police', 'jail'] },
  { id: 'krankenhaus', gruppe: 'dienst', name_de: 'Krankenhaus', name_en: 'Hospital', tags: ['hospital'] },
  { id: 'bank', gruppe: 'dienst', name_de: 'Bank und Kreditbüro', name_en: 'Bank and payday loans', tags: ['bank', 'loans'] },
  { id: 'hotel', gruppe: 'dienst', name_de: 'Hotel', name_en: 'Hotel', tags: ['hotel'] },
  { id: 'hafen', gruppe: 'verkehr', name_de: 'Hafen und Marina', name_en: 'Harbor and marina', tags: ['marina'] },
  { id: 'flughafen', gruppe: 'verkehr', name_de: 'Flughafen', name_en: 'Airport', tags: ['airport', 'airbase'] },
  { id: 'bahn', gruppe: 'verkehr', name_de: 'Bahnhof', name_en: 'Train station', tags: ['train'] },
  { id: 'metro', gruppe: 'verkehr', name_de: 'Metro und Hochbahn', name_en: 'Metro and Metromover', tags: ['metro', 'metromover'] },
  { id: 'bus', gruppe: 'verkehr', name_de: 'Bushaltestelle', name_en: 'Bus stop', tags: ['bus'] }
];

const NACH_ID = new Map(ARTEN.map((a) => [a.id, a]));
const NACH_TAG = new Map(ARTEN.flatMap((a) => a.tags.map((tag) => [tag, a.id])));
const FARBE = new Map(ART_GRUPPEN.map((g) => [g.id, g.farbe]));
export const artMit = (id) => NACH_ID.get(id);
export const artFarbe = (id) => NACH_ID.get(id)?.farbe ?? FARBE.get(NACH_ID.get(id)?.gruppe);

// Arten eines Ortes aus seinen Schlagworten, in der Reihenfolge der Liste; die erste gibt das Zeichen
export function artenAus(tags) {
  const ids = new Set((tags ?? []).map((tag) => NACH_TAG.get(tag)).filter(Boolean));
  return ARTEN.filter((a) => ids.has(a.id)).map((a) => a.id);
}
export const artenVon = (ort) => artenAus([...(ort.art ?? []), ...(ort.arten ?? [])]);

// Einträge des Reiters Nachschlagen und Zeilen der 100-%-Liste, zu denen es Orte einer Art auf der Karte gibt
export const ARTEN_ZU = {
  't-schiessstand': ['schiessstand'], 'schiessstand-gold': ['schiessstand'],
  't-golf': ['golf'], 'minigolf-kurse': ['golf'], 't-rennen': ['rennstrecke'], 't-renn-challenges': ['rennstrecke'], 'rennen-gewonnen': ['rennstrecke'], 'renn-challenges-gold': ['rennstrecke'],
  't-fitness': ['fitness'], 't-stripclubs': ['stripclub'], 't-bars-nachtleben': ['bar', 'nachtclub'],
  'f-versteck-ammu-nation': ['ammunation'], 'f-versteck-kleiderladen': ['kleidung'], 'f-versteck-friseur': ['friseur'], 'f-versteck-pay-n-spray': ['payspray']
};

// Piktogramme im Raster 24 × 24. f: Fläche in der Farbe der Art, d: dunkle Einzelheiten darauf (gerade-ungerade gefüllt),
// s: dunkle Linien. Jedes Zeichen bekommt außen einen dunklen Saum, damit es auf Straßen und Wasser gleich gut steht.
const KREIS = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0-${2 * r} 0z`;
const KACHEL = 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z';
export const ZEICHEN = {
  ammunation: { f: 'M3 6h18v4h-6.6c-.3 2.1-1.4 3-3.4 3h-1l-1 7H4l1.6-7.5H3z', d: 'M15 7.2h4.5v1H15z' },
  kleidung: { f: 'M8.2 3L3 6.6l2.4 4 2.1-1V21h9V9.6l2.1 1 2.4-4L15.8 3c-.9 1.9-6.7 1.9-7.6 0z' },
  friseur: { f: `M9 14.6L19.6 3.6l1.3 1.6-10 11.2z M15 14.6L4.4 3.6 3.1 5.2l10 11.2z ${KREIS(7.2, 18, 3.2)} ${KREIS(16.8, 18, 3.2)}`, d: `${KREIS(7.2, 18, 1.4)} ${KREIS(16.8, 18, 1.4)}` },
  tattoo: { f: 'M12 21C5 15.2 3 12 3 8.6 3 5.6 5.2 3.5 7.8 3.5c1.8 0 3.4 1 4.2 2.5.8-1.5 2.4-2.5 4.2-2.5 2.6 0 4.8 2.1 4.8 5.1 0 3.4-2 6.6-9 12.4z', d: 'M6 11.9l12-2.3v2.6l-12 2.3z' },
  pfandhaus: { f: `M5 4h14v2H5z M6.5 6h1v3h-1z M16.5 6h1v3h-1z M11.5 6h1v9h-1z ${KREIS(7, 11.2, 2.9)} ${KREIS(17, 11.2, 2.9)} ${KREIS(12, 17.6, 3.1)}` },
  supermarkt: { f: `M2 4h3.6l.8 3H21l-2 7.5H8.4l.4 1.5H19v2H7.2L4.1 6H2z ${KREIS(9.1, 20.3, 1.7)} ${KREIS(17.1, 20.3, 1.7)}` },
  elektronik: { f: 'M3 4.5h18v12H3z M10.5 16.5h3V19h-3z M8 19h8v2H8z', d: 'M5 6.5h14v8H5z' },
  juwelier: { f: 'M7 4h10l4.5 5.5L12 21 2.5 9.5z', s: 'M3 9.5h18 M9 4.2L7.6 9.5 12 20.4l4.4-10.9L15 4.2' },
  apotheke: { f: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z' },
  tankstelle: { f: 'M5 3h9v18H5z M4 20h11v2H4z M14 8h3l3 3v8h-2v-7l-1.5-1.5H14z', d: 'M7 5.5h5V10H7z' },
  modshop: { f: 'M20.5 6.6l-3 3-3-3 3-3c-2.5-1-5-.2-6.3 1.7-1 1.5-1.1 3.3-.5 4.8L3 17.8 6.2 21l7.7-7.7c1.5.6 3.3.5 4.8-.5 1.9-1.3 2.7-3.8 1.8-6.2z' },
  payspray: { f: `M7 9h8v12H7z M9 6h4v3H9z M10 3.5h2.6V6H10z ${KREIS(16.8, 4.6, 1)} ${KREIS(19.8, 2.9, 1)} ${KREIS(19.8, 6.5, 1)}`, d: 'M7 12.5h8v2.2H7z' },
  werkstatt: { f: KREIS(12, 12, 9), d: `${KREIS(12, 12, 5.8)} ${KREIS(12, 12, 2.4)}` },
  autohaendler: { f: `M2 14l2.5-1L7 8.5c.3-.5.8-.8 1.5-.8H15c.7 0 1.3.3 1.7.9l2.8 4 1.8.6c.5.2.7.6.7 1.1v3.2H2z ${KREIS(7, 17.8, 2.4)} ${KREIS(17.2, 17.8, 2.4)}`, d: `M8.4 9.3h2.9v3.2H6.6z M12.6 9.3h2.4l2.2 3.2h-4.6z ${KREIS(7, 17.8, 1)} ${KREIS(17.2, 17.8, 1)}` },
  waschanlage: { f: 'M12 3S5.5 10.6 5.5 14.8a6.5 6.5 0 0 0 13 0C18.5 10.6 12 3 12 3z', s: 'M8.8 15.2a3.3 3.3 0 0 0 2.7 3' },
  bar: { f: 'M3 4h18l-8 9v6h4v2H7v-2h4v-6z', s: 'M6.4 7.2h11.2' },
  stripclub: { f: 'M3 5c3.2.2 5.4 2.2 7.2 5.2 1.9 3 4.8 4.3 10.8 5V18h-9.5l-2.7-4v5H7v-5.5L3 9z' },
  nachtclub: { f: 'M9 4.2l11-1.7v14a3 3 0 1 1-2-2.8V7.3l-7 1.1v10.1a3 3 0 1 1-2-2.8z' },
  restaurant: { f: 'M6 3v6a2 2 0 0 0 1.5 1.9V21h2V10.9A2 2 0 0 0 11 9V3H9.8v5h-.7V3H7.9v5h-.7V3z M15 3c2.5 1.5 3.5 5 3 10h-1.2v8H15z' },
  schiessstand: { f: KREIS(12, 12, 9.5), d: `${KREIS(12, 12, 7)} ${KREIS(12, 12, 4.7)} ${KREIS(12, 12, 2.4)}` },
  rennstrecke: { f: 'M4 3h2v19H4z M6 4h14v10H6z', d: 'M9.5 4H13v3.33H9.5z M16.5 4H20v3.33h-3.5z M6 7.33h3.5v3.34H6z M13 7.33h3.5v3.34H13z M9.5 10.67H13V14H9.5z M16.5 10.67H20V14h-3.5z' },
  golf: { f: `M8 3h1.8v17H8z M9.8 3.4l9 3.4-9 3.4z M3 20.2a6 1.8 0 1 0 12 0a6 1.8 0 1 0-12 0z ${KREIS(18.2, 18.6, 1.8)}` },
  tennis: { f: `M3.5 9.2a6 6.8 0 1 0 12 0a6 6.8 0 1 0-12 0z M12.4 14.4l1.9-1.8 7.2 7.3-1.9 1.8z ${KREIS(19.2, 5, 2)}`, d: 'M5.3 9.2a4.2 5 0 1 0 8.4 0a4.2 5 0 1 0-8.4 0z M8.9 4.4h1.2v9.6H8.9z M5.5 8.6h8v1.2h-8z' },
  fitness: { f: 'M2 9.5h2.5v5H2z M5 6.5h3v11H5z M8 10.8h8v2.4H8z M16 6.5h3v11h-3z M19.5 9.5H22v5h-2.5z' },
  volleyball: { f: KREIS(12, 12, 9), s: 'M12 3c-2.2 3.2-2 7 0 9 M12 12c3-.9 6.8.3 8.5 3 M12 12c-1.2 2.8-4.2 5.5-7.8 5.2' },
  riesenrad: { f: `M4.5 9.9h15v1.2h-15z M11.4 3h1.2v15h-1.2z M6.3 5.6l.85-.85 10.6 10.6-.85.85z M17.7 5.6l-.85-.85-10.6 10.6.85.85z M11.2 11L6.8 21.5h1.9L12 13.6l3.3 7.9h1.9L12.8 11z ${[[19.5, 10.5], [17.3, 15.8], [12, 18], [6.7, 15.8], [4.5, 10.5], [6.7, 5.2], [12, 3], [17.3, 5.2]].map(([x, y]) => KREIS(x, y, 1.7)).join(' ')} ${KREIS(12, 10.5, 1.9)}` },
  polizei: { f: 'M12 2.5l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z', d: 'M12 7l1.12 2.96 3.16.15-2.47 1.98.84 3.05L12 13.4l-2.65 1.74.84-3.05-2.47-1.98 3.16-.15z' },
  krankenhaus: { f: KACHEL, d: 'M7.5 6.5H10v4.2h4V6.5h2.5v11H14v-4.2h-4v4.2H7.5z' },
  bank: { f: 'M12 2.5L21.5 8v1.8h-19V8z M5 11h2.5v6.5H5z M10.75 11h2.5v6.5h-2.5z M16.5 11H19v6.5h-2.5z M3 19h18v2.5H3z' },
  hotel: { f: `M2 6h2v7h18v6.5h-2V17H4v2.5H2z ${KREIS(7, 10, 2)} M10 9h8.5a3.5 3.5 0 0 1 3.5 3.5v.5H10z` },
  hafen: { f: `${KREIS(12, 4.8, 2.3)} M11 7h2v13h-2z M8 9.5h8v1.8H8z M4 13l3.5.5-1.1 1.3c1.2 2.2 3.2 3.6 5.6 3.8 2.4-.2 4.4-1.6 5.6-3.8l-1.1-1.3L20 13l.3 3.6-1.1-1c-1.4 3.2-4 5.4-7.2 5.8-3.2-.4-5.8-2.6-7.2-5.8l-1.1 1z`, d: KREIS(12, 4.8, 1) },
  flughafen: { f: 'M12 2c1 0 1.6 1.2 1.6 3v4.2L22 14.5v2.1L13.6 14v4.4l2.6 2V22L12 20.8 7.8 22v-1.6l2.6-2V14L2 16.6v-2.1l8.4-5.3V5c0-1.8.6-3 1.6-3z' },
  bahn: { f: 'M7 2.5h10a3 3 0 0 1 3 3V16a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V5.5a3 3 0 0 1 3-3z M7.5 19L5 22.5h2.3L9.5 19z M16.5 19l2.5 3.5h-2.3L14.5 19z', d: `M6.5 6h11v5h-11z ${KREIS(8, 15, 1.3)} ${KREIS(16, 15, 1.3)}` },
  metro: { f: KREIS(12, 12, 9.5), d: 'M6.5 17V7H9l3 5.5L15 7h2.5v10h-2.3v-5.8l-2.3 4.2h-1.8l-2.3-4.2V17z' },
  bus: { f: 'M5 3h14a2 2 0 0 1 2 2v13H3V5a2 2 0 0 1 2-2z M5 18h3.5v3H5z M15.5 18H19v3h-3.5z', d: `M5.5 6h13v5.5h-13z ${KREIS(7, 15, 1.2)} ${KREIS(17, 15, 1.2)}` },
  parkplatz: { f: KACHEL, d: 'M8.5 6.5h4.7a3.8 3.8 0 0 1 0 7.6H11v3.4H8.5z M11 8.8v3h2a1.5 1.5 0 0 0 0-3z' }
};

// Piktogramme der Fundorte (data/fundorte.json, Feld zeichen der Kategorien), gleiche Formensprache, eigene Zeichnungen
export const FUND_ZEICHEN = {
  // besondere Fahrzeuge: der Wagen der Autohändler; SCOOP-Container: Schiffscontainer mit Rippen
  sonderwagen: ZEICHEN.autohaendler,
  container: { f: 'M2 6.5h20v11.5H2z', d: 'M4.6 8.6h1.7v7.3H4.6z M8 8.6h1.7v7.3H8z M11.4 8.6h1.7v7.3h-1.7z M14.8 8.6h1.7v7.3h-1.7z M18.2 8.6h1.2v7.3h-1.2z' },
  waink: { f: 'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z', d: `M8 4.5h8V17H8z ${KREIS(12, 10.7, 2.6)} M11 19h2v1.2h-2z` },
  flamingo: { f: `${KREIS(8, 4.2, 2.1)} M6.2 3.9L3.2 6.6l3.3-.9z M6.6 5.4c-1.7 2.6-1.4 4.8 1.4 6l1-1.6c-1.6-.8-1.9-2.1-1-3.8z M8.4 9.6c2.2-2 7.3-2.4 10.3-.6 1.4.8 2.2 2 2.5 3.6-2.4-.4-3.6 1.5-6.6 2.4-3 .8-5.6-1.4-6.2-5.4z M13 14.3h1.3V22H13z M13.2 18.2l-3.1 2 .7 1 2.6-1.7z` },
  // zwei gefächerte Karten mit Stern, damit sie neben dem Handy der WAiNK-Orte nicht wie ein Rechteck aussehen
  sammelkarte: { f: 'M2.6 6.6L11.6 4.2 15.4 18.6 6.4 21z M10.3 2.6L20.2 4.7 17 19.8 7.1 17.7z', d: 'M9.5 2.5l1.2.25L7.6 17.9l-1.2-.25z M13.4 7.8L14.2 10.0L16.5 10.1L14.7 11.5L15.3 13.8L13.4 12.4L11.5 13.8L12.1 11.5L10.3 10.1L12.6 10.0z' },
  schluessel: { f: `${KREIS(7.5, 12, 5.2)} M11.8 10.7H22v2.6h-1.8v3.2h-2.6v-3.2h-1.4v2.2h-2.6v-2.2h-1.8z`, d: KREIS(6.6, 12, 2) },
  auftrag: { f: 'M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8l-5.5 4.5V17H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', d: 'M10.8 5.2h2.4v6.2h-2.4z M10.8 12.6h2.4V15h-2.4z' },
  schatz: { f: 'M3 9.5A5 5 0 0 1 8 4.5h8a5 5 0 0 1 5 5v1H3z M3 12h18v8.5H3z', d: 'M10.4 9.6h3.2v5h-3.2z M3 10.5h18V12H3z' },
  tauchen: { f: `${KREIS(8, 7, 3)} ${KREIS(15.5, 4.2, 2)} ${KREIS(16.5, 10.8, 2.4)} M2 15.6c2.5-2 5-2 7.5 0s5 2 7.5 0 3.5-1.6 5 0V21H2z`, d: `${KREIS(7.2, 6.2, 1)} M4 18.4c1.6-1 3-1 4.6 0s3 1 4.6 0 3-1 4.6 0 2.4-.8 3.2 0v.9c-.8-.8-1.6-.8-3.2 0s-3 1-4.6 0-3-1-4.6 0-3 1-4.6 0z` },
  magazin: { f: 'M2 5c3.5-1 6.8-.6 9.2 1.2V21C8.8 19.4 5.5 19 2 20z M22 5c-3.5-1-6.8-.6-9.2 1.2V21c2.4-1.6 5.7-2 9.2-1z' },
  meditation: { f: 'M12 3c2 2.5 2.8 5.5 2 9-.5 1.6-1.2 2.7-2 3.5-.8-.8-1.5-1.9-2-3.5-.8-3.5 0-6.5 2-9z M3 8.6c3.5.3 6.2 2.6 7.5 6.6l.3 1.5C7.2 16.3 4 13.6 3 8.6z M21 8.6c-3.5.3-6.2 2.6-7.5 6.6l-.3 1.5c3.6-.4 6.8-3.1 7.8-8.1z M3 18.6c3-.8 6-.8 9 .5 3-1.3 6-1.3 9-.5v2c-3-.8-6-.6-9 .8-3-1.4-6-1.6-9-.8z' },
  basketball: { f: KREIS(12, 12, 9.5), s: 'M2.5 12h19 M12 2.5v19 M5.6 5.2c3 3 3 10.6 0 13.6 M18.4 5.2c-3 3-3 10.6 0 13.6' },
  drohne: { f: `${KREIS(5.5, 5.5, 3)} ${KREIS(18.5, 5.5, 3)} ${KREIS(5.5, 18.5, 3)} ${KREIS(18.5, 18.5, 3)} M6.4 5l5.6 5.6L17.6 5l1.4 1.4-5.6 5.6 5.6 5.6-1.4 1.4-5.6-5.6-5.6 5.6L5 17.6l5.6-5.6L5 6.4z M9 9h6v6H9z`, d: `${KREIS(5.5, 5.5, 1)} ${KREIS(18.5, 5.5, 1)} ${KREIS(5.5, 18.5, 1)} ${KREIS(18.5, 18.5, 1)} ${KREIS(12, 12, 1.4)}` },
  arcade: { f: `${KREIS(12, 5.5, 3.4)} M10.9 8h2.2v6.5h-2.2z M3 14h18a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1z`, d: `${KREIS(15.5, 17.5, 1.3)} ${KREIS(18.8, 17.5, 1.3)} M5 16.9h4.6v1.2H5z` },
  billard: { f: `${KREIS(15.2, 15.2, 6.4)} M2 4.3L4.3 2l7.4 7.4-2.3 2.3z`, d: KREIS(13.7, 13.7, 2.1) },
  stunt: { f: `M2 21.5L14.5 12.8v8.7z M12.8 8.6l7.2-4.2 2 3.5-7.2 4.2z ${KREIS(15.2, 11.6, 1.5)} ${KREIS(20.6, 8.4, 1.5)}` },
  tier: { f: `${KREIS(5.8, 10.2, 2.3)} ${KREIS(9.4, 5.4, 2.3)} ${KREIS(14.6, 5.4, 2.3)} ${KREIS(18.2, 10.2, 2.3)} M12 11c3 0 6.2 4.5 6.2 7.3 0 2-1.6 2.9-3 2.9-1.3 0-2-.6-3.2-.6s-1.9.6-3.2.6c-1.4 0-3-.9-3-2.9C5.8 15.5 9 11 12 11z` },
  // Überfälle und Gangs (Zeilen der 100-%-Liste mit Orten): Totenkopf, Bank, Geldsack, zerbrochenes Fenster, Kasse, Tresor
  gang: { f: `${KREIS(12, 10, 8)} M7.5 15h9v5.5a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1z`, d: `${KREIS(8.8, 10, 2.2)} ${KREIS(15.2, 10, 2.2)} M11.2 13.2h1.6l-.8 2z M10 18h1v3h-1z M13 18h1v3h-1z` },
  bankhaus: { f: 'M12 2L22 7.5V9H2V7.5z M3 19.5h18V22H3z M4.5 10.5h3v7.5h-3z M10.5 10.5h3v7.5h-3z M16.5 10.5h3v7.5h-3z' },
  geldsack: { f: 'M9 2h6l-1.6 3.2h-2.8z M10.2 6h3.6c4.5 2.2 7.2 6.5 7.2 10.4C21 20 18.4 22 12 22s-9-2-9-5.6C3 12.5 5.7 8.2 10.2 6z', d: 'M11.2 11h1.6v8h-1.6z M9.4 13h5.2v1.4H9.4z M9.4 15.6h5.2V17H9.4z' },
  scherben: { f: 'M3 3h18v18H3z', d: 'M5.2 5.2h5.6l-1.6 4.4 3 1.2-2.6 8H5.2z M12.6 5.2h6.2v6l-3.4-1.4z M18.8 13.2v5.6h-6.6l2.4-6.2z' },
  kasse: { f: 'M5 4h9v4H5z M3 9h18l1 11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z', d: 'M6 5.2h7v1.6H6z M5 12h2v2H5z M9 12h2v2H9z M13 12h2v2h-2z M5 16h10v2H5z M17 12h3v6h-3z' },
  tresor: { f: 'M3 3h18a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1h-1v2h-3v-2H7v2H4v-2H3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z', d: `${KREIS(11, 11.5, 4.6)} M18 8h1.6v7H18z` },
  // Aufgaben aus dem Spielmenü Erkundung: Sprühdose (1010s Streetart), Werbetafel (Peewees), Vermisstenplakat (Gellhorns Touristen), Fahne (Gang-Revier)
  farbklecks: { f: 'M12 2.8c4.7 0 8.4 3.3 8.4 7.5 0 2.4-1.2 4.5-3.1 5.9v3.6a1.35 1.35 0 0 1-2.7 0v-2.2c-.5.1-1 .2-1.5.2v4.1a1.35 1.35 0 0 1-2.7 0v-4.2c-.6-.1-1.1-.2-1.6-.4v1.9a1.35 1.35 0 0 1-2.7 0v-3.5C4.5 14.3 3.6 12.4 3.6 10.3c0-4.2 3.7-7.5 8.4-7.5z', d: `${KREIS(12, 10.2, 4.3)} ${KREIS(12, 10.2, 2.5)} ${KREIS(12, 10.2, 1)}` },
  werbetafel: { f: 'M1.5 3h21v11h-21z M6 14h2.4v8H6z M15.6 14H18v8h-2.4z', d: `M4 5.6h8.6v1.9H4z M4 9.2h6v1.9H4z ${KREIS(17.2, 8.5, 2.6)}` },
  vermisst: { f: 'M5 2h14a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z', d: `${KREIS(12, 8.2, 2.7)} M7.4 16.4c0-2.7 2-4.2 4.6-4.2s4.6 1.5 4.6 4.2v.6H7.4z M7.4 18.6h9.2V20H7.4z` },
  revier: { f: 'M3.5 2H6v20H3.5z M7 3.4c3-1.5 5.4 1.5 8.4.5 1.7-.5 3-1.1 4.6-1.9v10c-1.6.9-2.9 1.4-4.6 1.8-3 .7-5.4-1.7-8.4-.4z', d: `${KREIS(13, 7.6, 2)}` },
  // Autowrack (Finde Autos für Wyman) und Zielkarte (Brets Target Decks)
  wrack: { f: `M2.5 12.2l2.2-5.4a2 2 0 0 1 1.9-1.3h10.8a2 2 0 0 1 1.9 1.3l2.2 5.4v6.3H2.5z M3.6 18.5h3.6V21H3.6z M16.8 18.5h3.6V21h-3.6z`, d: `M6.9 7.6h10.2l1.5 3.9H5.4z ${KREIS(6.6, 15, 1.5)} ${KREIS(17.4, 15, 1.5)} M10.6 5.5l1.2 3-1.6 1.2 1.4 1.8h1.3l-1-1.6 1.6-1.3-1.2-3.1z` },
  zielkarte: { f: 'M5 2h14a1.5 1.5 0 0 1 1.5 1.5v17A1.5 1.5 0 0 1 19 22H5a1.5 1.5 0 0 1-1.5-1.5v-17A1.5 1.5 0 0 1 5 2z', d: `M12 7.4a4.6 4.6 0 1 0 0 9.2a4.6 4.6 0 1 0 0-9.2z M12 9.4a2.6 2.6 0 1 1 0 5.2a2.6 2.6 0 1 1 0-5.2z ${KREIS(12, 12, 1)}`, s: 'M12 4.3v2.4 M12 17.3v2.4 M5.7 12h1.8 M16.5 12h1.8' },
  // Reihen mit Belohnung: Sprühdose (Ahol Street Art), Toilette (No Flusher Tags), Armbanduhr (Luxusuhren)
  spruehdose: { f: `M8 9.2h8a1 1 0 0 1 1 1V21a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V10.2a1 1 0 0 1 1-1z M9.2 5.6h5.6l1.2 2.6H8z M10.6 2.6h2.8v2.2h-2.8z ${KREIS(6.6, 3.7, 0.95)} ${KREIS(3.7, 2.6, 0.85)} ${KREIS(3.9, 5.6, 0.85)}`, d: 'M7 12.6h10v4.8H7z' },
  spuelung: { f: 'M4.8 2.5h7v9.4h-7z M3.6 12.6h17c0 3.9-2.3 6.5-5.8 7.3V22H7.2v-3.3c-2.3-1.2-3.6-3.3-3.6-6.1z', d: 'M6.6 4.4h3.4v1.7H6.6z M7 14.4h10.4c-.6 1.6-1.9 2.7-3.8 3.2H9.4c-1.2-.7-2-1.8-2.4-3.2z' },
  // Flugzeug von oben, Hubschrauber von der Seite, Landeplatz mit H
  flugzeug: { f: 'M12 1.5c1.2 0 1.9 1.4 1.9 3.2v4.4l8.6 5v2.5l-8.6-2.5v4.5l2.7 2V22.5L12 21.3l-4.6 1.2v-1.9l2.7-2v-4.5l-8.6 2.5v-2.5l8.6-5V4.7c0-1.8.7-3.2 1.9-3.2z' },
  helikopter: { f: 'M3 3.2h17v1.9h-7.6v1.7h1.2c4 0 7.1 2.9 7.1 6.4 0 1.8-1.3 3-3.2 3H10c-1.6 0-2.7-1-3.2-2.5L6 11.4l-3.6-.6L1 7.2h1.9l1.5 1.5 5.9-.4V5.1H3z M8 18.6h12.5v1.9H8z M10.4 16h1.6v3.4h-1.6z M16 16h1.6v3.4H16z', d: 'M14 8.6c2.6.1 4.5 1.7 4.8 3.8H14z' },
  landeplatz: { f: KREIS(12, 12, 10), d: 'M7.6 6.5h2.6v4.2h3.6V6.5h2.6v11h-2.6v-4.4h-3.6v4.4H7.6z' },
  // Stunts mit eigenem Zeichen: Messerflug (Flugzeug von vorn, auf die Kante gekippt), Unter den Brücken (Bogenbrücke mit Pfeil hindurch), Basejump (Fallschirm mit Springer)
  fallschirm: { f: `M2 10.6a10 9 0 0 1 20 0z M2 10.6h1.7l7.2 6.6h2.2l7.2-6.6H22l-8.4 8.2h-3.2z ${KREIS(12, 20.6, 2.3)}`, d: 'M8.7 10.6c0-3.3 1.2-6.2 3.3-8.2 2.1 2 3.3 4.9 3.3 8.2h-1.3c0-2.4-.7-4.6-2-6.3-1.3 1.7-2 3.9-2 6.3z' },
  messerflug: { f: `M10.3 1h3.4l1 8.4H9.3z M9.3 14.6h5.4l-1 8.4h-3.4z ${KREIS(12, 12, 4.1)} M15.4 10.8h6.6v2.4h-6.6z M19.9 8.8H22v6.4h-2.1z`, d: KREIS(12, 12, 1.8) },
  bruecke: { f: 'M1 5.5h22v3.2H1z M2.8 8.7h3.4V21H2.8z M17.8 8.7h3.4V21h-3.4z M6.2 8.7h11.6v6.3a5.8 6.3 0 0 0-11.6 0z M7.6 16.9h4.6v-1.8l4.2 2.9-4.2 2.9v-1.8H7.6z' },
  // Verkehrsflugzeug von oben mit zwei Triebwerken, Panzer von der Seite
  verkehrsflugzeug: { f: 'M12 1c1 0 1.6 1.3 1.6 3v5.1l8.9 6.6v2l-8.9-3v4.5l2.9 2.2V23L12 21.9 7.5 23v-1.6l2.9-2.2v-4.5l-8.9 3v-2l8.9-6.6V4c0-1.7.6-3 1.6-3z M5.6 10.4h1.9v3.4H5.6z M16.5 10.4h1.9v3.4h-1.9z' },
  panzer: { f: 'M8 5.6h7.4l1.3 2.2h6.3v1.6h-5.8l.6 1.4H6.2z M3.2 11.6h17.6l2.2 2.6H1z M4.4 15h15.2a2.9 2.9 0 0 1 0 5.8H4.4a2.9 2.9 0 0 1 0-5.8z', d: `${KREIS(5.2, 17.9, 1.5)} ${KREIS(9.7, 17.9, 1.5)} ${KREIS(14.3, 17.9, 1.5)} ${KREIS(18.8, 17.9, 1.5)}` },
  // Strangers & Freaks: Kopf und Schultern mit Fragezeichen
  fremder: { f: `${KREIS(12, 7.2, 5.2)} M3 22.5c0-5.2 3.9-8.3 9-8.3s9 3.1 9 8.3z`, d: 'M10.1 5.9c0-1.3.9-2.1 2-2.1 1.2 0 2 .8 2 1.8 0 1.6-1.6 1.5-1.6 3h-1.1c0-1.9 1.5-1.9 1.5-3 0-.5-.3-.8-.8-.8s-.9.4-.9 1.1z M11.3 9.6h1.3v1.3h-1.3z' },
  // Safe: Kasten mit Drehknopf und Griff
  safe: { f: 'M3 3.5h18v15.5H3z M5 19h3.4v2H5z M15.6 19H19v2h-3.4z', d: `${KREIS(10.5, 11.2, 3.4)} M16.6 7h1.6v8.4h-1.6z` },
  // Magazin-Style: Handspiegel mit Glanzpunkt
  style: { f: `${KREIS(12, 8.6, 7)} M10.4 15h3.2v7.5h-3.2z`, d: 'M12 3.8l1.1 3.3 3.3 1.1-3.3 1.1L12 12.6l-1.1-3.3-3.3-1.1 3.3-1.1z' },
  // besondere Waffe: Pistole mit Stern darüber; Arcade-Automat von vorn
  sonderwaffe: { f: 'M2 10.5h16.5v3.8h-6c-.3 1.9-1.3 2.7-3.1 2.7h-.9l-.9 5.5H2.9l1.5-6H2z M19 1l1.1 2.9L23 5l-2.9 1.1L19 9l-1.1-2.9L15 5l2.9-1.1z', d: 'M13 11.6h4v.9h-4z' },
  automat: { f: 'M6.5 1.5h11l1.3 5.2v3.1l-1.3 1.2v11.5h-11V11L5.2 9.8V6.7z', d: `M8.3 3.6h7.4v4.4H8.3z ${KREIS(9.6, 12.4, 1.1)} ${KREIS(13.2, 12.4, 0.9)} ${KREIS(15.6, 12.4, 0.9)} M9 16.2h6v3.6H9z` },
  // dauerhafte Boni: Scheibe mit Pfeil nach oben
  bonus: { f: KREIS(12, 12, 10), d: 'M12 5.2l5.6 6.3h-3.5v7.3H9.9v-7.3H6.4z' },
  uhr: { f: `M8.6 1.5h6.8l.9 5.2H7.7z M7.7 17.3h8.6l-.9 5.2H8.6z ${KREIS(12, 12, 7)}`, d: 'M11.2 7.4h1.6v4.2l3.1 1.9-.8 1.4-3.9-2.4z' },
  // Fisch (Angeln: Fisch-Hotspots, Steg und Köder)
  fisch: { f: 'M2 12c2.6-4 6-5.8 9.6-5.8 3 0 5.4 1.2 7.2 3.2L22 6.8v10.4l-3.2-2.6c-1.8 2-4.2 3.2-7.2 3.2-3.6 0-7-1.8-9.6-5.8z', d: `${KREIS(6.8, 11, 1.2)} M11.2 8.6c1.3 2.2 1.3 4.6 0 6.8l-1.3-.7c1-1.8 1-3.6 0-5.4z` }
};

// Piktogramm als SVG-Text. farbe und dunkel sind CSS-Farben (auch var(...)), für ein Bild auf der Leinwand fertige Werte.
export function zeichenSvg(id, farbe, dunkel, groesse = 24) {
  const z = ZEICHEN[id] ?? FUND_ZEICHEN[id];
  if (!z) return '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 28 28" width="${groesse}" height="${groesse}" aria-hidden="true" focusable="false">`
    + `<path d="${z.f}" style="fill:${dunkel};stroke:${dunkel};stroke-width:3.4;stroke-linejoin:round"/>`
    + `<path d="${z.f}" style="fill:${farbe}"/>`
    + (z.d ? `<path d="${z.d}" fill-rule="evenodd" style="fill:${dunkel}"/>` : '')
    + (z.s ? `<path d="${z.s}" style="fill:none;stroke:${dunkel};stroke-width:1.4;stroke-linecap:round;stroke-linejoin:round"/>` : '')
    + '</svg>';
}
