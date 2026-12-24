// Reine Logik ohne DOM: Durchgänge, Abhaken, Zähler der 100-%-Liste, Spoiler-Regeln, Export und Import.
// Jeder Eintrag trägt seinen Zeitstempel. So lassen sich zwei Stände Punkt für Punkt
// zusammenführen: der jüngere Eintrag gewinnt (last write wins).

export const EXPORT_FORMAT = 'vice-companion-fortschritt';
export const EXPORT_VERSION = 2;

export function neuesProfil(name, zeit = Date.now(), id = `p-${zeit.toString(36)}-${Math.random().toString(36).slice(2, 7)}`) {
  return { id, name: String(name || 'Durchgang').slice(0, 40), erstellt: zeit, kapitel: 1, punkte: {}, zaehler: {} };
}

// ---- Abhaken (Orte, eigene Pins, Missionen, Haken-Zeilen) ----
export function istGefunden(profil, id) { return Boolean(profil?.punkte?.[id]?.an); }

export function umschalten(profil, id, zeit = Date.now()) {
  return { ...profil, punkte: { ...profil.punkte, [id]: { an: !istGefunden(profil, id), zeit } } };
}

// „Ich bin bei Mission X“: was dafür sicher schon gespielt ist und noch keinen Haken trägt. Das sind alle Pflichtmissionen
// der Kapitel davor und im eigenen Kapitel nur, was das Spiel zwingend vorher verlangt (Feld `vor`: direkte Vorgänger, hier
// über alle Stufen verfolgt). Die Kapitel sind nicht linear, die Liste folgt dem „Story Recap“ des Spiels: Was nur in der
// Liste darüber steht, ist nicht sicher gespielt. Optionale Missionen zählen nur, wenn sie selbst ein Vorgänger sind.
// (Dennis am 24.12.2026 im Dropdown: „Optionale auslassen“, „Nur sichere Vorgänger“.) Ohne `vor` gilt die Liste.
export function missionenDavor(profil, missionen, id) {
  const kapitel = missionen?.kapitel ?? []; const kap = kapitel.find((k) => k.missionen.some((m) => m.id === id));
  if (!kap) return [];
  const nachId = new Map(kap.missionen.map((m) => [m.id, m])); const i = kap.missionen.findIndex((m) => m.id === id);
  const sicher = new Set(); const offen = [...(nachId.get(id).vor ?? kap.missionen.slice(0, i).filter((m) => !m.optional).map((m) => m.id))];
  while (offen.length) { const v = offen.pop(); if (sicher.has(v) || v === id || !nachId.has(v)) continue; sicher.add(v); offen.push(...(nachId.get(v).vor ?? [])); }
  const frueher = kapitel.filter((k) => k.nr < kap.nr).flatMap((k) => k.missionen).filter((m) => !m.optional);
  return [...frueher, ...kap.missionen.filter((m) => sicher.has(m.id))].map((m) => m.id).filter((x) => !istGefunden(profil, x));
}
// Mehrere Haken auf einmal setzen oder nehmen, alle mit derselben Zeit
export function setzeHaken(profil, ids, an, zeit = Date.now()) {
  return { ...profil, punkte: { ...profil.punkte, ...Object.fromEntries(ids.map((id) => [id, { an, zeit }])) } };
}

// ---- Zähler der 100-%-Liste ----
export function zaehlerWert(profil, id) { return profil?.zaehler?.[id]?.wert ?? 0; }

export function setzeZaehler(profil, id, wert, zeit = Date.now(), max = Infinity) {
  const w = Math.max(0, Math.min(max, Math.round(Number(wert) || 0)));
  return { ...profil, zaehler: { ...(profil.zaehler || {}), [id]: { wert: w, zeit } } };
}

// ausHaken: was abgehakte Fundorte für diese Zeile zählen (js/fundorte.js, hakenZaehler); es gilt der größere Wert
export function zeileStand(zeile, profil, ausHaken = 0) {
  if (zeile.art === 'haken') { const an = istGefunden(profil, zeile.id); return { wert: an ? 1 : 0, noetig: 1, erfuellt: an }; }
  const wert = Math.max(zaehlerWert(profil, zeile.id), ausHaken);
  return { wert, noetig: zeile.noetig, erfuellt: wert >= zeile.noetig };
}

export function checklisteStand(checkliste, profil, ausHaken = () => 0) {
  let gesamt = 0; let erfuellt = 0; let anteil = 0;
  for (const g of checkliste.gruppen) {
    for (const z of g.zeilen) {
      const s = zeileStand(z, profil, ausHaken(z.id)); gesamt++;
      if (s.erfuellt) erfuellt++;
      anteil += Math.min(1, s.wert / s.noetig);
    }
  }
  return { gesamt, erfuellt, prozent: gesamt ? Math.floor((100 * anteil) / gesamt) : 0 };
}

// ---- Kapitel und Spoiler ----
// Durchgänge von vor dem 26.11.2026 haben kein Kapitel. Bis dahin verbarg Spoilerfrei fest Kapitel 4 und 5, das bleibt für sie so.
export const KAPITEL_ALT = 3;

// Kapitel, in dem der Durchgang steht: die eigene Angabe, angehoben durch abgehakte Missionen späterer Kapitel.
// Das Anheben wird nicht gespeichert: Nimmst du einen versehentlichen Haken zurück, gilt wieder deine Angabe.
export function kapitelStand(profil, missionen) {
  let stand = Number.isInteger(profil?.kapitel) ? profil.kapitel : KAPITEL_ALT;
  for (const kap of missionen?.kapitel ?? []) if (kap.nr > stand && kap.missionen.some((m) => istGefunden(profil, m.id))) stand = kap.nr;
  return Math.max(1, Math.min(5, stand));
}

// Spoilerfrei verbirgt: Kategorien mit spoiler (Geheimnisse), alles, was erst nach dem eigenen Kapitel kommt (ab_kapitel),
// und Einträge mit spoiler ohne Kapitelangabe.
export function istVerborgen(eintrag, kategorie, spoilerfrei, stand = KAPITEL_ALT) {
  if (!spoilerfrei) return false;
  if (kategorie?.spoiler) return true;
  if (eintrag?.ab_kapitel != null) return eintrag.ab_kapitel > stand;
  return Boolean(eintrag?.spoiler);
}

// Die Hinweise einer Zeile der 100-%-Liste sind nach Kapitel gestaffelt (hinweise: [{ab, de, en}]), ebenso einzelne Einträge
// ihrer Unterliste (ab). Spoilerfrei zeigt nur, was bis zum eigenen Kapitel passt; spaeter nennt das Kapitel, ab dem mehr kommt.
export function sichtbareHinweise(zeile, spoilerfrei, stand = KAPITEL_ALT) {
  const alle = zeile.hinweise ?? []; const liste = zeile.unterliste ?? [];
  if (!spoilerfrei) return { teile: alle, unterliste: liste, spaeter: null };
  const rest = [...alle, ...liste].map((h) => h.ab ?? 1).filter((ab) => ab > stand);
  return { teile: alle.filter((h) => (h.ab ?? 1) <= stand), unterliste: liste.filter((u) => (u.ab ?? 1) <= stand), spaeter: rest.length ? Math.min(...rest) : null };
}

// Anzeigename einer Mission. In Kapiteln nach dem eigenen gibt es spoilerfrei nur die Nummer.
export function missionsName(mission, kapitel, spoilerfrei, texte, stand = KAPITEL_ALT) {
  const nr = mission.id.split('-')[1];
  if (spoilerfrei && kapitel.nr > stand) return `${texte.mission} ${kapitel.nr}.${nr}`;
  return (texte.sprache === 'de' ? mission.name_de : null) ?? mission.name ?? `${texte.mission} ${kapitel.nr}.${nr} (${texte.geschwaerzt})`;
}

// ---- Filter, Zählen, nächstes Ziel für Pins ----
export function passtZumFilter(pin, filter) {
  if (!filter) return true;
  if (filter.countys?.size && !filter.countys.has(pin.county)) return false;
  // Kategorien und Arten ergänzen sich: es passt, was zu einer gewählten Kategorie oder zu einer gewählten Art gehört
  const kat = filter.kategorien?.size; const art = filter.arten?.size;
  if ((kat || art) && !(kat && filter.kategorien.has(pin.kat)) && !(art && pin.artIds?.some((a) => filter.arten.has(a)))) return false;
  if (filter.versteck && !pin.versteck) return false;
  return true;
}

// ---- Nachschlagen (Ausrüstung, Sammlung, Aktivitäten, Herausforderungen, Flucht) ----
// Einträge eines Bereichs, die der Durchgang sehen darf, und wie viele Spoilerfrei noch verbirgt (mit dem Kapitel, ab dem mehr kommt).
export function nachschlagenSicht(nachschlagen, bereichId, spoilerfrei, stand = KAPITEL_ALT) {
  const alle = nachschlagen.eintraege.filter((e) => e.bereich === bereichId);
  const sichtbar = alle.filter((e) => !istVerborgen(e, null, spoilerfrei, stand));
  const rest = alle.filter((e) => istVerborgen(e, null, spoilerfrei, stand)).map((e) => e.ab_kapitel).filter(Number.isInteger);
  return { sichtbar, verborgen: alle.length - sichtbar.length, spaeter: rest.length ? Math.min(...rest) : null };
}

// Zähler eines Bereichs: abhakbar ist alles außer Einträgen und Gruppen mit abhaken: false. Verborgene zählen mit, damit die Summe stimmt.
export function nachschlagenStand(nachschlagen, bereichId, profil) {
  const bereich = nachschlagen.bereiche.find((b) => b.id === bereichId);
  if (!bereich || bereich.abhaken === false) return { gesamt: 0, fertig: 0 };
  const ohne = new Set(nachschlagen.gruppen.filter((g) => g.abhaken === false).map((g) => g.id));
  const zaehlbar = nachschlagen.eintraege.filter((e) => e.bereich === bereichId && e.abhaken !== false && !ohne.has(e.gruppe));
  return { gesamt: zaehlbar.length, fertig: zaehlbar.filter((e) => istGefunden(profil, e.id)).length };
}

export function zaehlen(pins, profil, filter) {
  let gesamt = 0; let gefunden = 0;
  for (const p of pins) {
    if (!passtZumFilter(p, filter)) continue;
    gesamt++;
    if (istGefunden(profil, p.id)) gefunden++;
  }
  return { gesamt, gefunden, offen: gesamt - gefunden };
}

export function zaehlenJeCounty(pins, profil) {
  const je = {};
  for (const p of pins) {
    je[p.county] ??= { gesamt: 0, gefunden: 0 };
    je[p.county].gesamt++;
    if (istGefunden(profil, p.id)) je[p.county].gefunden++;
  }
  return je;
}

// Nächstes offenes Ziel zur Position {x, y}; ohne Position das erste offene in Listenreihenfolge.
export function naechstesOffenes(pins, profil, filter, position) {
  let bestes = null; let abstand = Infinity;
  for (const p of pins) {
    if (!passtZumFilter(p, filter) || istGefunden(profil, p.id)) continue;
    if (!position) return { pin: p, abstand: null };
    const d = Math.hypot(p.x - position.x, p.y - position.y);
    if (d < abstand) { abstand = d; bestes = p; }
  }
  return bestes ? { pin: bestes, abstand } : null;
}

// Die n nächsten offenen Ziele zur Position, das nächste zuerst; ohne Position die ersten n in Listenreihenfolge.
export function naechsteOffene(pins, profil, filter, position, n = 10) {
  const offen = pins.filter((p) => passtZumFilter(p, filter) && !istGefunden(profil, p.id));
  if (!position) return offen.slice(0, n).map((pin) => ({ pin, abstand: null }));
  return offen.map((pin) => ({ pin, abstand: Math.hypot(pin.x - position.x, pin.y - position.y) })).sort((a, b) => a.abstand - b.abstand).slice(0, n);
}

// Was zuletzt abgehakt wurde, das Jüngste zuerst (jeder Haken trägt seine Zeit, auch alte)
export function zuletztAbgehakt(profil, n = 20) {
  return Object.entries(profil?.punkte ?? {}).filter(([, e]) => e.an).map(([id, e]) => ({ id, zeit: e.zeit })).sort((a, b) => b.zeit - a.zeit).slice(0, n);
}

// ---- Notiz an einem Fundort oder festen Ort, je Durchgang ----
// Eine geleerte Notiz bleibt als leerer Eintrag mit Zeit stehen: So gewinnt das Löschen beim Zusammenführen gegen einen älteren Text.
export const NOTIZ_LAENGE = 240;
export function notizVon(profil, id) { return profil?.notizen?.[id]?.text ?? ''; }
export function setzeNotiz(profil, id, text, zeit = Date.now()) {
  return { ...profil, notizen: { ...(profil.notizen || {}), [id]: { text: String(text ?? '').trim().slice(0, NOTIZ_LAENGE), zeit } } };
}

// ---- Rundenplaner ----
// Eine Runde über die nächsten offenen Punkte: immer zum nächsten noch nicht besuchten (ab der Position, sonst ab dem ersten offenen),
// danach Kreuzungen auflösen (2-opt bei festem Start). Nur Luftlinie: Wasser, Brücken und Straßen kennt die Rechnung nicht.
export const RUNDE_HALTE = 25;
const strecke = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function rundePlanen(pins, profil, filter, position, n = RUNDE_HALTE) {
  const rest = pins.filter((p) => passtZumFilter(p, filter) && !istGefunden(profil, p.id));
  const weg = []; let ort = position ?? null;
  while (weg.length < n && rest.length) {
    let i = 0;
    if (ort) { let best = Infinity; rest.forEach((p, j) => { const d = strecke(ort, p); if (d < best) { best = d; i = j; } }); }
    ort = rest.splice(i, 1)[0]; weg.push(ort);
  }
  const kette = position ? [position, ...weg] : weg;
  for (let besser = true; besser;) {
    besser = false;
    for (let a = 1; a < kette.length - 1; a++) for (let b = a + 1; b < kette.length; b++) {
      const ende = b + 1 < kette.length;
      const vorher = strecke(kette[a - 1], kette[a]) + (ende ? strecke(kette[b], kette[b + 1]) : 0);
      const nachher = strecke(kette[a - 1], kette[b]) + (ende ? strecke(kette[a], kette[b + 1]) : 0);
      if (nachher < vorher - 1e-9) { kette.splice(a, b - a + 1, ...kette.slice(a, b + 1).reverse()); besser = true; }
    }
  }
  return position ? kette.slice(1) : kette;
}
// Länge einer Runde in Karteneinheiten, ab der Position, wenn es eine gibt
export function rundeLaenge(halte, position) {
  let summe = 0; let ort = position ?? halte[0];
  for (const h of halte) { if (ort) summe += strecke(ort, h); ort = h; }
  return summe;
}

// ---- Merkliste, je Durchgang ----
// Ein Stern an allem, was eine ID hat (Fundort, Ort, Fahrzeug, Eintrag, Mission, Erfolg, Cheat, Sender). Wie bei den Haken
// bleibt ein zurückgenommener Stern mit Zeit stehen, damit das Entfernen beim Zusammenführen gegen einen älteren Stand gewinnt.
export const hatStern = (profil, id) => profil?.merk?.[id]?.an === true;
export function sternWechsel(profil, id, zeit = Date.now()) {
  return { ...profil, merk: { ...(profil.merk || {}), [id]: { an: !hatStern(profil, id), zeit } } };
}
// IDs mit Stern, zuletzt gemerkte zuerst
export const mitStern = (profil) => Object.entries(profil?.merk ?? {}).filter(([, e]) => e.an).sort((a, b) => b[1].zeit - a[1].zeit).map(([id]) => id);

// ---- Neu seit dem letzten Besuch ----
// data/neu.json führt je Stand der App, was dazukam (nr steigt). gesehen ist die höchste Nummer, die dieses Gerät schon gezeigt hat;
// beim allerersten Start gibt es nichts zu melden (gesehen fehlt), dann gilt der jetzige Stand als gesehen.
export function neuheiten(liste, gesehen) {
  if (!Number.isFinite(gesehen)) return [];
  return (liste ?? []).filter((e) => e.nr > gesehen).sort((a, b) => b.nr - a.nr);
}
export const neuStand = (liste) => Math.max(0, ...(liste ?? []).map((e) => e.nr));

// ---- Sicherung ----
// Wie viele Haken, Zähler und eigene Pins seit der letzten Sicherung (Export) neu oder geändert sind
export function seitSicherung(profile, pins, gesichert = 0) {
  let n = 0;
  for (const p of profile) for (const e of [...Object.values(p.punkte ?? {}), ...Object.values(p.zaehler ?? {}), ...Object.values(p.notizen ?? {}), ...Object.values(p.merk ?? {})]) if (e.zeit > gesichert) n++;
  for (const p of pins) if ((p.zeit ?? 0) > gesichert) n++;
  return n;
}
// Eine Sicherung ist fällig nach vielen Änderungen oder wenn die letzte Wochen her ist und es Neues gibt
export const SICHERUNG_AB = 100;
export const SICHERUNG_TAGE = 28;
export function sicherungFaellig(aenderungen, gesichert = 0, jetzt = Date.now()) {
  return aenderungen >= SICHERUNG_AB || (aenderungen > 0 && gesichert > 0 && jetzt - gesichert > SICHERUNG_TAGE * 86400000);
}

// ---- Eigene Pins ----
// Farbiger Ring um einen eigenen Pin: Am Pin steht nur die Kennung, die Farbe dazu kennt die Oberfläche (RING_TOKEN in app.js).
export const RING_FARBEN = ['rot', 'orange', 'gelb', 'gruen', 'blau', 'magenta', 'weiss'];
export function neuerPin({ x, y, art, name, notiz, county, ring }, zeit = Date.now(), id = `pin-${zeit.toString(36)}-${Math.random().toString(36).slice(2, 7)}`) {
  return {
    id, kat: 'eigen', art: String(art || 'sonstiges').slice(0, 40), name: String(name || '').trim().slice(0, 60),
    notiz: String(notiz || '').trim().slice(0, 240), x: Math.round(x), y: Math.round(y), county: county || null, erstellt: zeit, zeit,
    ...(RING_FARBEN.includes(ring) ? { ring } : {})
  };
}

// Eigenen Pin ändern (verschieben, andere Art, Name, Notiz, Ring): ID und Entstehungszeit bleiben, die Zeit wird neu.
// So gewinnt die Änderung beim Zusammenführen, in der Sicherung und im Link „Pins teilen“.
export function pinGeaendert(pin, aenderung, zeit = Date.now()) {
  return { ...neuerPin({ ...pin, ...aenderung }, pin.erstellt, pin.id), zeit };
}

// ---- Export, Import ----
export function exportieren(profile, pins = [], zeit = Date.now()) {
  return { format: EXPORT_FORMAT, version: EXPORT_VERSION, exportiert: zeit, profile, pins };
}

const ID = /^[a-z0-9-]{1,120}$/;
const PIN_WEITE = 4000;      // großzügig über der Karte (1452 × 2026 Einheiten); was weiter draußen liegt, ist kein Pin

function pruefeProfil(p) {
  if (!p || typeof p !== 'object') throw new Error('Profil fehlt');
  if (typeof p.id !== 'string' || !ID.test(p.id)) throw new Error('Profil ohne gültige ID');
  if (typeof p.name !== 'string') throw new Error(`Profil ${p.id} ohne Namen`);
  if (!p.punkte || typeof p.punkte !== 'object') throw new Error(`Profil ${p.id} ohne Punkte`);
  const punkte = {}; const zaehler = {};
  for (const [id, e] of Object.entries(p.punkte)) {
    if (!ID.test(id) || !e || typeof e.an !== 'boolean' || !Number.isFinite(e.zeit)) continue;
    punkte[id] = { an: e.an, zeit: e.zeit };
  }
  for (const [id, e] of Object.entries(p.zaehler || {})) {
    if (!ID.test(id) || !e || !Number.isFinite(e.wert) || !Number.isFinite(e.zeit) || e.wert < 0) continue;
    zaehler[id] = { wert: Math.round(e.wert), zeit: e.zeit };
  }
  const notizen = {};
  for (const [id, e] of Object.entries(p.notizen || {})) {
    if (!ID.test(id) || !e || typeof e.text !== 'string' || !Number.isFinite(e.zeit)) continue;
    notizen[id] = { text: e.text.trim().slice(0, NOTIZ_LAENGE), zeit: e.zeit };
  }
  const merk = {};
  for (const [id, e] of Object.entries(p.merk || {})) {
    if (!ID.test(id) || !e || typeof e.an !== 'boolean' || !Number.isFinite(e.zeit)) continue;
    merk[id] = { an: e.an, zeit: e.zeit };
  }
  const kapitel = Number.isInteger(p.kapitel) && p.kapitel >= 1 && p.kapitel <= 5 ? { kapitel: p.kapitel } : {};
  return { id: p.id, name: p.name.slice(0, 40), erstellt: Number(p.erstellt) || 0, ...kapitel, punkte, zaehler, ...(Object.keys(notizen).length ? { notizen } : {}), ...(Object.keys(merk).length ? { merk } : {}) };
}

function pruefePin(p) {
  // Nur IDs eigener Pins: Eine fremde ID wie die einer Mission oder Zeile würde deren Haken mitschalten (und das Kapitel anheben)
  if (!p || typeof p.id !== 'string' || !ID.test(p.id) || !p.id.startsWith('pin-')) return null;
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || p.x < 0 || p.y < 0 || p.x > PIN_WEITE || p.y > PIN_WEITE) return null;
  // Zeiten endlich und nicht aus der Zukunft, sonst ließe sich der Pin nie mehr ändern oder löschen
  const zeit = (z) => (Number.isFinite(z) && z > 0 ? Math.min(z, Date.now() + 86400000) : 0);
  const pin = neuerPin(p, zeit(Number(p.erstellt)), p.id);
  pin.zeit = Number.isFinite(p.zeit) ? zeit(p.zeit) : pin.erstellt;
  pin.county = typeof p.county === 'string' && ID.test(p.county) ? p.county : null;
  if (p.geloescht === true) pin.geloescht = true;
  return pin;
}

export function einlesen(text) {
  let daten;
  try { daten = typeof text === 'string' ? JSON.parse(text) : text; } catch { throw new Error('Keine gültige JSON-Datei'); }
  if (daten?.format !== EXPORT_FORMAT) throw new Error('Unbekanntes Dateiformat');
  if (!(daten.version <= EXPORT_VERSION)) throw new Error('Datei stammt aus einer neueren Version der App');
  if (!Array.isArray(daten.profile)) throw new Error('Keine Profile in der Datei');
  return {
    profile: daten.profile.map(pruefeProfil),
    pins: (Array.isArray(daten.pins) ? daten.pins : []).map(pruefePin).filter(Boolean)
  };
}

function juenger(alt, neu) {
  const out = { ...alt };
  for (const [id, e] of Object.entries(neu || {})) {
    if (!out[id] || e.zeit > out[id].zeit) out[id] = e;
  }
  return out;
}

// Führt zwei Stände desselben Profils zusammen, je Eintrag gewinnt der jüngere; beim Kapitel das höhere.
export function zusammenfuehren(alt, neu) {
  // Fehlt das Kapitel auf einer Seite (alte Sicherung), sagt sie dazu nichts: Die eigene Angabe bleibt.
  const angaben = [alt.kapitel, neu.kapitel].filter(Number.isInteger);
  const kapitel = angaben.length ? { kapitel: Math.max(...angaben) } : {};
  const notizen = alt.notizen || neu.notizen ? { notizen: juenger(alt.notizen || {}, neu.notizen || {}) } : {};
  const merk = alt.merk || neu.merk ? { merk: juenger(alt.merk || {}, neu.merk || {}) } : {};
  return { ...alt, name: neu.name || alt.name, ...kapitel, punkte: juenger(alt.punkte, neu.punkte), zaehler: juenger(alt.zaehler || {}, neu.zaehler || {}), ...notizen, ...merk };
}

export function importieren(vorhandene, eingelesene) {
  const nachId = new Map(vorhandene.map((p) => [p.id, p]));
  for (const p of eingelesene) nachId.set(p.id, nachId.has(p.id) ? zusammenfuehren(nachId.get(p.id), p) : p);
  return [...nachId.values()];
}

// Eigene Pins zusammenführen: je Pin gewinnt der jüngere Stand (auch ein Löschvermerk).
export function pinsZusammenfuehren(vorhandene, eingelesene) {
  const nachId = new Map(vorhandene.map((p) => [p.id, p]));
  for (const p of eingelesene) {
    const alt = nachId.get(p.id);
    if (!alt || (p.zeit ?? 0) > (alt.zeit ?? 0)) nachId.set(p.id, p);
  }
  return [...nachId.values()];
}

// Was ein Zusammenführen ändern würde: Pins, die neu oder jünger sind als der eigene Stand
export function pinsNeuheiten(vorhandene, eingelesene) {
  const nachId = new Map(vorhandene.map((p) => [p.id, p]));
  return eingelesene.filter((p) => { const alt = nachId.get(p.id); return alt ? (p.zeit ?? 0) > (alt.zeit ?? 0) : !p.geloescht; });
}

// ---- Pins teilen per Link ----
// Die eigenen Pins (samt Löschvermerken) als kurzer Text für den Anker eines Links: JSON, gepackt (deflate), base64url.
// Kein Server sieht den Anker; wer den Link hat, hat die Pins.
const PINS_KENNUNG = 'mp1';
export const PINS_HOECHSTENS = 500;
const ENTPACKT_HOECHSTENS = 2_000_000;   // Bytes; ein echter Link mit 500 Pins bleibt weit darunter
// Schickt Bytes durch einen (De-)Kompressionsstrom und bricht ab, wenn mehr als hoechstens herauskommt (präparierte Links)
async function durchStrom(bytes, strom, hoechstens = Infinity) {
  const leser = new Blob([bytes]).stream().pipeThrough(strom).getReader();
  const teile = []; let n = 0;
  for (;;) {
    const { done, value } = await leser.read();
    if (done) break;
    n += value.length;
    if (n > hoechstens) { await leser.cancel(); throw new Error('zu groß'); }
    teile.push(value);
  }
  const aus = new Uint8Array(n); let ab = 0;
  for (const teil of teile) { aus.set(teil, ab); ab += teil.length; }
  return aus;
}

export async function pinsVerpacken(pins) {
  // Erst die sichtbaren Pins, dann die Löschvermerke: Reicht der Platz nicht, fallen Vermerke weg, keine Pins.
  // Von einem gelöschten Pin reist nur der Vermerk (ID und Zeit) mit, nicht Name, Notiz oder Lage.
  const zeilen = [...pins.filter((p) => !p.geloescht), ...pins.filter((p) => p.geloescht)].slice(0, PINS_HOECHSTENS)
    .map((p) => (p.geloescht ? [p.id, '', '', '', 0, 0, null, p.erstellt, p.zeit, 1] : [p.id, p.art, p.name, p.notiz, p.x, p.y, p.county, p.erstellt, p.zeit, 0, ...(p.ring ? [p.ring] : [])]));
  const gepackt = await durchStrom(new TextEncoder().encode(JSON.stringify(zeilen)), new CompressionStream('deflate-raw'));
  let s = ''; for (const b of gepackt) s += String.fromCharCode(b);
  return `${PINS_KENNUNG}.${btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}

export async function pinsAuspacken(text) {
  const m = /^mp1\.([A-Za-z0-9_-]{1,400000})$/.exec(String(text ?? '').trim());
  if (!m) throw new Error('Kein gültiger Pin-Link');
  let zeilen;
  try {
    const roh = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(roh, (c) => c.charCodeAt(0));
    zeilen = JSON.parse(new TextDecoder().decode(await durchStrom(bytes, new DecompressionStream('deflate-raw'), ENTPACKT_HOECHSTENS)));
  } catch { throw new Error('Pin-Link ist beschädigt'); }
  if (!Array.isArray(zeilen) || zeilen.length > PINS_HOECHSTENS) throw new Error('Pin-Link ist beschädigt');
  return zeilen.map((z) => (Array.isArray(z)
    ? pruefePin({ id: z[0], art: z[1], name: z[2], notiz: z[3], x: z[4], y: z[5], county: z[6], erstellt: z[7], zeit: z[8], geloescht: z[9] === 1, ring: z[10] })
    : null)).filter(Boolean);
}

// ---- Fortschritt teilen per Link ----
// Ein Durchgang als kurzer Text für den Anker eines Links (#stand=…): Name, Kapitel, alle gesetzten Haken und die Zähler.
// Notizen und zurückgenommene Haken reisen nicht mit (dafür gibt es die Sicherung als Datei). Haken stehen gebündelt drin:
// IDs mit Nummer am Ende (f-karten-017) je Familie als Bereiche („1-16,18“), der Rest einzeln; alle tragen die Zeit des Links.
const STAND_KENNUNG = 'ms1';
export const STAND_HOECHSTENS = 20000;
const bereiche = (zahlen) => {
  const teile = []; const s = [...new Set(zahlen)].sort((a, b) => a - b);
  for (let i = 0; i < s.length; i++) { let j = i; while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++; teile.push(j > i ? `${s[i]}-${s[j]}` : String(s[i])); i = j; }
  return teile.join(',');
};
export async function standVerpacken(profil, zeit = Date.now()) {
  const h = {}; const x = [];
  for (const [id, e] of Object.entries(profil.punkte ?? {})) {
    if (!e.an) continue;
    const m = /^(.+)-(\d{1,6})$/.exec(id);
    if (m) (h[`${m[1]}-${'0'.repeat(m[2].length)}`] ??= []).push(Number(m[2])); else x.push(id);
  }
  for (const k of Object.keys(h)) h[k] = bereiche(h[k]);
  const z = Object.entries(profil.zaehler ?? {}).filter(([, e]) => e.wert > 0).map(([id, e]) => [id, e.wert]);
  const roh = { i: profil.id, n: profil.name, k: profil.kapitel ?? null, t: zeit, h, x, z };
  const gepackt = await durchStrom(new TextEncoder().encode(JSON.stringify(roh)), new CompressionStream('deflate-raw'));
  let s = ''; for (const b of gepackt) s += String.fromCharCode(b);
  return `${STAND_KENNUNG}.${btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}

// Liefert den Durchgang aus dem Link als geprüftes Profil; wirft bei kaputten oder übergroßen Links.
export async function standAuspacken(text) {
  const m = /^ms1\.([A-Za-z0-9_-]{1,400000})$/.exec(String(text ?? '').trim());
  if (!m) throw new Error('Kein gültiger Link');
  let roh;
  try {
    const bytes = Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    roh = JSON.parse(new TextDecoder().decode(await durchStrom(bytes, new DecompressionStream('deflate-raw'), ENTPACKT_HOECHSTENS)));
  } catch { throw new Error('Link ist beschädigt'); }
  if (!roh || typeof roh !== 'object' || !Number.isFinite(roh.t)) throw new Error('Link ist beschädigt');
  const zeit = Math.min(roh.t, Date.now() + 86400000); const punkte = {}; let n = 0;
  const setze = (id) => { if (++n > STAND_HOECHSTENS) throw new Error('Link ist beschädigt'); punkte[id] = { an: true, zeit }; };
  for (const [k, liste] of Object.entries(roh.h && typeof roh.h === 'object' ? roh.h : {})) {
    const f = /^(.+)-(0{1,6})$/.exec(k);
    if (!f || typeof liste !== 'string') continue;
    for (const teil of liste.split(',')) {
      const b = /^(\d{1,6})(?:-(\d{1,6}))?$/.exec(teil);
      if (!b) continue;
      for (let i = Number(b[1]); i <= Number(b[2] ?? b[1]); i++) setze(`${f[1]}-${String(i).padStart(f[2].length, '0')}`);
    }
  }
  for (const id of Array.isArray(roh.x) ? roh.x : []) if (typeof id === 'string') setze(id);
  const zaehler = {};
  for (const e of Array.isArray(roh.z) ? roh.z : []) if (Array.isArray(e) && typeof e[0] === 'string') zaehler[e[0]] = { wert: e[1], zeit };
  return pruefeProfil({ id: roh.i, name: typeof roh.n === 'string' ? roh.n : '', erstellt: zeit, kapitel: roh.k, punkte, zaehler });
}
