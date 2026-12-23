// Fundorte der Sammelobjekte und Aufträge (data/fundorte.json): jeder einzelne Fundort ist ein eigener Punkt auf der Karte
// und einzeln abhakbar. Reine Logik ohne DOM, darum testbar. Die Haken liegen wie alle anderen im Durchgang (punkte).
import { istGefunden, istVerborgen } from './fortschritt.js';
import { FUND_ZEICHEN } from './arten.js';

export const GENAUIGKEIT = ['genau', 'nah', 'ungefaehr'];

// Piktogramm eines Fundorts: das seiner Untergruppe, wenn sie ein eigenes hat (Revierfahne neben den Gang Operations einer Gang), sonst das der Art
export const fundZeichen = (f, kat) => kat?.untergruppen?.find((u) => u.id === f.untergruppe)?.zeichen ?? kat?.zeichen;

// Zweitplätze: Ein Fundort mit Feld auch steht zusätzlich in einer zweiten Art (auch_ug: Untergruppe dort), als derselbe Punkt mit
// demselben Haken. Beim Laden kommt dafür ein zweiter Eintrag mit gleicher ID und zweit: true dazu; wer alle Fundorte zählt
// oder durchsucht, lässt die Einträge mit zweit weg.
export const mitZweitplaetzen = (liste) => [...liste, ...liste.filter((f) => f.auch).map((f) => ({ ...f, kat: f.auch, untergruppe: f.auch_ug, zweit: true }))];

// Kommt ein Fahrzeug nach dem Mitnehmen wieder? Der Fundort nennt im Feld wieder einen Schlüssel des Verzeichnisses wiederkehr
// (stufe: ja, nein oder offen, dazu ein Satz). Ohne Feld gibt es nichts zu sagen (Sammelobjekte, Aufträge).
export const WIEDER_STUFEN = ['ja', 'nein', 'offen'];
export const fundWieder = (fundorte, f) => (f?.wieder ? fundorte.wiederkehr?.[f.wieder] ?? null : null);

// Fundorte, die der Durchgang sehen darf (Spoilerfrei verbirgt spätere Kapitel und Verräterisches)
export function sichtbareFundorte(fundorte, spoilerfrei, stand) {
  return fundorte.fundorte.filter((f) => !istVerborgen(f, null, spoilerfrei, stand));
}

// Was gerade auf der Karte steht: nur gewählte Kategorien, im gewählten County, auf Wunsch ohne Abgehakte.
// Was die Suche zuletzt gefunden hat (gesucht), bleibt immer stehen.
export function fundorteAufKarte(sichtbar, { kats, countys, ohneGefundene, profil, gesucht }) {
  const treffer = sichtbar.filter((f) => gesucht?.has(f.id) || (kats.has(f.kat)
    && (!countys?.size || countys.has(f.county))
    && !(ohneGefundene && istGefunden(profil, f.id))));
  // steht ein Punkt in beiden Arten auf der Karte, bleibt nur der Zweitplatz (seine Farbe und sein Zeichen)
  const zweit = new Set(treffer.filter((f) => f.zweit).map((f) => f.id));
  return zweit.size ? treffer.filter((f) => f.zweit || !zweit.has(f.id)) : treffer;
}

// Fortschritt der Fundorte je County: gesamt und fertig zählen alle (auch was Spoilerfrei verbirgt, damit die Summe stimmt),
// die Aufteilung nach Art nennt nur Sichtbares. Zweitplätze zählen nicht doppelt.
export function fundorteJeCounty(alle, sichtbar, profil) {
  const sicht = new Set(sichtbar.map((f) => f.id)); const je = {};
  for (const f of alle) {
    if (f.zweit) continue;
    const c = (je[f.county] ??= { gesamt: 0, fertig: 0, verborgen: 0, arten: {} }); const an = istGefunden(profil, f.id);
    c.gesamt++; if (an) c.fertig++;
    if (!sicht.has(f.id)) { c.verborgen++; continue; }
    const a = (c.arten[f.kat] ??= { gesamt: 0, fertig: 0 }); a.gesamt++; if (an) a.fertig++;
  }
  return je;
}

// Stand je Kategorie: gesamt zählt alle Fundorte (auch verborgene, damit die Summe stimmt), sichtbar die gerade erlaubten
export function fundortStand(fundorte, katId, profil, sichtbar) {
  const alle = fundorte.fundorte.filter((f) => f.kat === katId);
  const zu = sichtbar ? sichtbar.filter((f) => f.kat === katId).length : alle.length;
  return { gesamt: alle.length, sichtbar: zu, fertig: alle.filter((f) => istGefunden(profil, f.id)).length };
}

// Fundorte einer Kategorie in Listenreihenfolge: nach Untergruppe (in der Reihenfolge der Kategorie), dann nach Nummer
export function fundorteSortiert(liste, kat) {
  const rang = new Map((kat?.untergruppen ?? []).map((u, i) => [u.id, i]));
  return [...liste].sort((a, b) => (rang.get(a.untergruppe) ?? 999) - (rang.get(b.untergruppe) ?? 999) || a.nr - b.nr);
}

// Welche Fundorte zu einer Zeile der 100-%-Liste gehören und wie ihre Haken dort zählen: jeder abgehakte Fundort zählt eins,
// bei Sets (sets: true) zählt jede Untergruppe, deren Fundorte alle abgehakt sind. katPraefix statt kat: alle Arten mit diesem Anfang
// (jede Gang ist eine eigene Art, ihre Gang Operations zählen zusammen in einer Zeile). ugs: nur diese Untergruppen,
// ohne: diese nicht, praefix: nur Untergruppen mit diesem Anfang, auch: zusätzlich Fundorte einer anderen Art (die vier
// Peewees-Werbetafeln sind eine eigene Aufgabe im Spielmenü und zählen trotzdem als WAiNK-Scans, ebenso die 15 No Flusher Tags). Der Zähler der Zeile ist dann der größere Wert aus
// dem, was von Hand gezählt wurde, und den Haken (so geht nichts verloren, was vorher mit Plus gezählt war).
export const ZEILE_ZAEHLT = {
  'waink-orte': { kat: 'waink', ohnePraefix: 'playlist-', auch: [{ kat: 'noflusher', ugs: ['no-flusher-tags'] }, { kat: 'peewees', ugs: ['peewees-billboards'] }] },
  'unique-playlists': { kat: 'waink', praefix: 'playlist-', sets: true },
  'cocaine-flamingos': { kat: 'flamingos' },
  'sammelkarten-sets': { kat: 'karten', sets: true },
  'kenton-sets': { kat: 'kenton', ohne: ['abgabe'], sets: true },
  'unterwasser-entdeckungen': { kat: 'unterwasser' },
  'magazine-buecher-comics': { kat: 'magazine', ohne: ['weitere-kopie', 'book-swap'] },
  'styles': { kat: 'styles', auch: [{ kat: 'uhren' }] },   // Magazin-Styles und Luxusuhren (die 34. Uhr liegt im SCOOP-Container und zählt hier nicht mit)
  'meditationsplaetze': { kat: 'meditation' },
  'rennen-gewonnen': { kat: 'rennen', ugs: ['rennen'] },
  'renn-challenges-gold': { kat: 'rennen', ugs: ['renn-challenges'] },
  'schiessstand-gold': { kat: 'schiessstaende' },
  'videospiele': { kat: 'arcade' },
  'billard-gegner': { kat: 'billard', ugs: ['billard'] },
  'minigolf-kurse': { kat: 'minigolf', ugs: ['minigolf'] },
  'basketballkoerbe': { kat: 'basketball' },
  'drohnen-zeitrennen': { kat: 'drohnen' },
  'stunts': { katPraefix: 'stunt-' },   // seit 22.12.2026 vier Arten: Stuntsprünge, Unter den Brücken, Messerflüge, Basejumps
  'brets-target-decks': { kat: 'bret', ugs: ['bret-target-decks'] },
  'gang-operations': { katPraefix: 'bande-', ugs: ['gang-operations'] },
  'bank-jobs': { kat: 'banken' },
  'payday-loan-jobs': { kat: 'payday' },
  'smash-n-grabs': { kat: 'smash' },
  'stick-ups': { kat: 'stickups' },
  'vaults': { kat: 'vaults' }
};
export function fundorteZurZeile(fundorte, zeileId, liste = fundorte.fundorte) {
  const r = ZEILE_ZAEHLT[zeileId];
  if (!r) return [];
  return liste.filter((f) => ((r.katPraefix ? f.kat.startsWith(r.katPraefix) : f.kat === r.kat) && (!r.ugs || r.ugs.includes(f.untergruppe)) && !(r.ohne ?? []).includes(f.untergruppe)
    && (!r.praefix || (f.untergruppe ?? '').startsWith(r.praefix)) && !(r.ohnePraefix && (f.untergruppe ?? '').startsWith(r.ohnePraefix)))
    || (r.auch ?? []).some((a) => f.kat === a.kat && (!a.ugs || a.ugs.includes(f.untergruppe))));
}
export function hakenZaehler(fundorte, zeileId, profil) {
  const alle = fundorteZurZeile(fundorte, zeileId);
  if (!ZEILE_ZAEHLT[zeileId]?.sets) return alle.filter((f) => istGefunden(profil, f.id)).length;
  const sets = new Map();
  for (const f of alle) sets.set(f.untergruppe, (sets.get(f.untergruppe) ?? true) && istGefunden(profil, f.id));
  return [...sets.values()].filter(Boolean).length;
}

const ID = /^f-[a-z0-9-]{2,120}$/;
export function pruefeFundorte(fundorte, karte) {
  const fehler = [];
  if (!fundorte) return ['Fundorte fehlen'];
  const countys = new Set([...karte.countys.map((c) => c.id), 'see']);
  const kats = new Map();
  for (const k of fundorte.kategorien) {
    if (kats.has(k.id)) fehler.push(`Fundort-Kategorie ${k.id}: doppelt`);
    kats.set(k.id, k);
    if (!k.name_de || !k.name_en) fehler.push(`Fundort-Kategorie ${k.id}: Name fehlt`);
    if (!FUND_ZEICHEN[k.zeichen] && !['schiessstand', 'rennstrecke', 'golf', 'fitness', 'nachtclub'].includes(k.zeichen)) fehler.push(`Fundort-Kategorie ${k.id}: Piktogramm ${k.zeichen} fehlt`);
    if (!/^--vc-/.test(k.farbe ?? '')) fehler.push(`Fundort-Kategorie ${k.id}: Farbe muss ein Token sein`);
    for (const u of k.untergruppen ?? []) if (u.zeichen && !FUND_ZEICHEN[u.zeichen]) fehler.push(`Fundort-Kategorie ${k.id}: Piktogramm ${u.zeichen} der Untergruppe ${u.id} fehlt`);
  }
  for (const [k, w] of Object.entries(fundorte.wiederkehr ?? {})) if (!WIEDER_STUFEN.includes(w.stufe) || !w.text_de || !w.text_en) fehler.push(`Wiederkehr ${k}: Stufe oder Text fehlt`);
  const ids = new Set();
  for (const f of fundorte.fundorte) {
    if (f.wieder && !fundorte.wiederkehr?.[f.wieder]) fehler.push(`Fundort ${f.id}: unbekannte Wiederkehr ${f.wieder}`);
    if (!ID.test(f.id)) fehler.push(`Fundort ${f.id}: ID ungültig`);
    if (ids.has(f.id)) fehler.push(`Fundort ${f.id}: ID doppelt`);
    ids.add(f.id);
    const k = kats.get(f.kat);
    if (!k) fehler.push(`Fundort ${f.id}: unbekannte Kategorie ${f.kat}`);
    else if (f.untergruppe && !(k.untergruppen ?? []).some((u) => u.id === f.untergruppe)) fehler.push(`Fundort ${f.id}: unbekannte Untergruppe ${f.untergruppe}`);
    if (f.auch && !(kats.get(f.auch)?.untergruppen ?? []).some((u) => u.id === f.auch_ug)) fehler.push(`Fundort ${f.id}: Zweitplatz ${f.auch} oder seine Untergruppe ${f.auch_ug} fehlt`);
    if (!countys.has(f.county)) fehler.push(`Fundort ${f.id}: unbekanntes County ${f.county}`);
    if (!(f.x >= 0 && f.x <= karte.breite && f.y >= 0 && f.y <= karte.hoehe)) fehler.push(`Fundort ${f.id}: liegt außerhalb der Karte`);
    if (!f.name || !f.lage_de || !f.lage_en) fehler.push(`Fundort ${f.id}: Name oder Lage fehlt`);
    if (Boolean(f.hinweis_de) !== Boolean(f.hinweis_en)) fehler.push(`Fundort ${f.id}: Hinweis nur in einer Sprache`);
    if (!GENAUIGKEIT.includes(f.genau)) fehler.push(`Fundort ${f.id}: Genauigkeit ungültig`);
    if (f.ab_kapitel != null && !(Number.isInteger(f.ab_kapitel) && f.ab_kapitel >= 1 && f.ab_kapitel <= 5)) fehler.push(`Fundort ${f.id}: ab_kapitel ungültig`);
  }
  return fehler;
}
