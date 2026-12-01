// Updates des Spiels (Patches): reine Logik ohne DOM (getestet in test/updates.test.mjs).
// Die Daten stehen in data/updates.json: offizielle Punkte aus Rockstars Patchnotes und Beobachtungen aus Presse und
// Spielerberichten, beides in eigenen Worten. Ein Eintrag gehört zu genau einem Update.

export const UPD_ARTEN = ['neu', 'behoben', 'besser', 'geaendert', 'schlechter'];
// Bereiche in der Reihenfolge, in der der Reiter sie zeigt
export const UPD_BEREICHE = ['geschichte', 'stabilitaet', 'figur', 'welt', 'polizei', 'waffen', 'fahrzeuge', 'wirtschaft', 'aktivitaeten', 'karte', 'bedienung', 'grafik', 'leistung', 'ton', 'sonstiges'];
export const UPD_HERKUNFT = ['alle', 'offiziell', 'beobachtet'];
export const UPD_PLATTFORMEN = ['alle', 'ps5', 'ps5pro', 'xbox', 'xbox-x', 'xbox-s'];
export const UPD_SICHER = ['belegt', 'einzelquelle', 'unbestaetigt'];
export const UPD_ANHAENGE = ['bekannt_offen', 'unveraendert', 'angekuendigt'];
// Auswahl nach Konsole: zur PlayStation zählt auch die Pro, zur Xbox beide Series-Modelle
const FAMILIE = { ps5: ['ps5', 'ps5pro'], xbox: ['xbox', 'xbox-x', 'xbox-s'] };

// Spoilerfrei bleibt ein Eintrag ganz weg, solange sein Kapitel über dem des Durchgangs liegt
// (er nennt dann eine Mission, eine Figur oder einen Schauplatz von später).
export const updVerborgen = (e, spoilerfrei, stand) => spoilerfrei && (e.ab_kapitel ?? 1) > stand;

// Passt ein Eintrag zur Auswahl? arten: Menge (leer heißt alle), herkunft: alle | offiziell | beobachtet,
// bereich: '' oder einer aus UPD_BEREICHE, plattform: '' | ps5 | xbox (Einträge für alle Plattformen passen immer).
export function updPasst(e, { arten, herkunft = 'alle', bereich = '', plattform = '' } = {}) {
  if (arten?.size && !arten.has(e.art)) return false;
  if (herkunft === 'offiziell' && !e.offiziell) return false;
  if (herkunft === 'beobachtet' && e.offiziell) return false;
  if (bereich && e.bereich !== bereich) return false;
  if (plattform && e.plattform !== 'alle' && !(FAMILIE[plattform] ?? [plattform]).includes(e.plattform)) return false;
  return true;
}

// Was der Reiter von einem Update zeigt: sichtbar (nach Spoilerschutz und Auswahl, in der Reihenfolge der Datei),
// verborgen (Zahl der Einträge, die Spoilerfrei zurückhält) mit dem frühesten Kapitel, ab dem es mehr gibt,
// und gefiltert (Zahl der Einträge, die nur die Auswahl ausblendet). immer: ID, die trotz Auswahl bleibt (Treffer der Suche).
export function updSicht(eintraege, updateId, { spoilerfrei = true, stand = 1, filter = {}, immer = null } = {}) {
  const alle = eintraege.filter((e) => e.update === updateId);
  const offen = alle.filter((e) => !updVerborgen(e, spoilerfrei, stand));
  const zu = alle.filter((e) => updVerborgen(e, spoilerfrei, stand));
  const sichtbar = offen.filter((e) => e.id === immer || updPasst(e, filter));
  return {
    gesamt: alle.length, sichtbar, verborgen: zu.length, spaeter: zu.length ? Math.min(...zu.map((e) => e.ab_kapitel)) : null,
    gefiltert: offen.length - sichtbar.length
  };
}

// Zahl der Einträge je Art, in der Reihenfolge von UPD_ARTEN
export function updZahlen(eintraege) {
  return Object.fromEntries(UPD_ARTEN.map((a) => [a, eintraege.filter((e) => e.art === a).length]));
}

// Einträge für die Suche: jedes Update mit Namen und Fassungen, jeder sichtbare Eintrag mit seinem Text in beiden Sprachen,
// dazu die Anhänge (liste nennt, in welchem).
export function updSuche(daten, sprache, spoilerfrei, stand) {
  const text = (e) => e[`text_${sprache}`] ?? e.text_de;
  const updates = daten.updates.map((u) => ({
    gruppe: 'update', art: 'update', id: u.id, name: (sprache === 'en' && u.name_en) || u.name, gewicht: 3, update: u,
    zusatz: `${u.name} ${u.name_en ?? ''} ${Object.values(u.fassungen ?? {}).join(' ')} ${u.datum} update updates patch patches patchnotes patch notes title update fassung version hotfix`
  }));
  const eintraege = daten.eintraege.filter((e) => !updVerborgen(e, spoilerfrei, stand)).map((e) => ({
    gruppe: 'update', art: 'updeintrag', id: e.id, name: text(e), gewicht: 0, eintrag: e,
    zusatz: `${e.text_de} ${e.text_en} ${e.art} ${e.bereich} update patch`
  }));
  const anhaenge = [...UPD_ANHAENGE, 'ohne_fund'].flatMap((liste) => (daten[liste] ?? []).filter((e) => !updVerborgen(e, spoilerfrei, stand)).map((e) => ({
    gruppe: 'update', art: 'updanhang', id: e.id, name: text(e), gewicht: 0, eintrag: e, liste, zusatz: `${e.text_de} ${e.text_en} update patch`
  })));
  return [...updates, ...eintraege, ...anhaenge];
}

// Prüft data/updates.json; liefert Fehlertexte (leer heißt in Ordnung). Rein, darum testbar.
export function pruefeUpdates(daten) {
  const fehler = []; const ids = new Set();
  const neu = (id, was) => { if (!/^[a-z0-9-]{2,120}$/.test(id) || ids.has(id)) fehler.push(`${was}: ID ungültig oder doppelt (${id})`); ids.add(id); };
  const kapitelOk = (k) => Number.isInteger(k) && k >= 1 && k <= 5;
  const quellen = new Set((daten.quellen ?? []).map((q) => q.id));
  for (const q of daten.quellen ?? []) if (!q.titel || !/^https:\/\//.test(q.url)) fehler.push(`Quelle ${q.id}: Titel oder Link fehlt`);
  const updates = new Set();
  for (const u of daten.updates ?? []) {
    neu(u.id, 'Update'); updates.add(u.id);
    if (!u.name || !/^\d{4}-\d\d-\d\d$/.test(u.datum) || !u.kurz_de || !u.kurz_en) fehler.push(`Update ${u.id}: Name, Datum oder Kurztext fehlt`);
    if (!u.quellen?.length || u.quellen.some((q) => !quellen.has(q))) fehler.push(`Update ${u.id}: Quelle fehlt oder unbekannt`);
  }
  for (const e of daten.eintraege ?? []) {
    neu(e.id, 'Eintrag');
    if (!updates.has(e.update)) fehler.push(`Eintrag ${e.id}: unbekanntes Update ${e.update}`);
    if (!UPD_ARTEN.includes(e.art)) fehler.push(`Eintrag ${e.id}: unbekannte Art ${e.art}`);
    if (!UPD_BEREICHE.includes(e.bereich)) fehler.push(`Eintrag ${e.id}: unbekannter Bereich ${e.bereich}`);
    if (!UPD_PLATTFORMEN.includes(e.plattform)) fehler.push(`Eintrag ${e.id}: unbekannte Plattform ${e.plattform}`);
    if (!UPD_SICHER.includes(e.sicher)) fehler.push(`Eintrag ${e.id}: unbekannte Sicherheit ${e.sicher}`);
    if (typeof e.offiziell !== 'boolean') fehler.push(`Eintrag ${e.id}: offiziell fehlt`);
    if (!e.text_de || !e.text_en) fehler.push(`Eintrag ${e.id}: Text fehlt`);
    if (!kapitelOk(e.ab_kapitel)) fehler.push(`Eintrag ${e.id}: ab_kapitel ungültig`);
    if (!e.quellen?.length || e.quellen.some((q) => !quellen.has(q))) fehler.push(`Eintrag ${e.id}: Quelle fehlt oder unbekannt`);
  }
  // Anhänge: bekannte offene Probleme, was die Updates nicht angefasst haben, Angekündigtes (alle mit Quelle),
  // dazu ohne_fund: wonach gesucht und nichts gefunden wurde (ohne Quelle, ohne Kapitel)
  for (const liste of UPD_ANHAENGE) {
    for (const e of daten[liste] ?? []) {
      neu(e.id, liste);
      if (!e.text_de || !e.text_en || !kapitelOk(e.ab_kapitel)) fehler.push(`${liste} ${e.id}: Text fehlt oder ab_kapitel ungültig`);
      if (!e.quellen?.length || e.quellen.some((q) => !quellen.has(q))) fehler.push(`${liste} ${e.id}: Quelle fehlt oder unbekannt`);
      if (!UPD_SICHER.includes(e.sicher) || typeof e.offiziell !== 'boolean') fehler.push(`${liste} ${e.id}: Sicherheit oder Herkunft fehlt`);
    }
  }
  for (const e of daten.ohne_fund ?? []) { neu(e.id, 'ohne_fund'); if (!e.text_de || !e.text_en) fehler.push(`ohne_fund ${e.id}: Text fehlt`); }
  return fehler;
}
