// Fundorte der Sammelobjekte und Aufträge (data/fundorte.json): jeder einzelne Fundort ist ein eigener Punkt auf der Karte
// und einzeln abhakbar. Reine Logik ohne DOM, darum testbar. Die Haken liegen wie alle anderen im Durchgang (punkte).
import { istGefunden, istVerborgen } from './fortschritt.js';
import { FUND_ZEICHEN } from './arten.js';

export const GENAUIGKEIT = ['genau', 'nah', 'ungefaehr'];

// Fundorte, die der Durchgang sehen darf (Spoilerfrei verbirgt spätere Kapitel und Verräterisches)
export function sichtbareFundorte(fundorte, spoilerfrei, stand) {
  return fundorte.fundorte.filter((f) => !istVerborgen(f, null, spoilerfrei, stand));
}

// Was gerade auf der Karte steht: nur gewählte Kategorien, im gewählten County, auf Wunsch ohne Abgehakte.
// Was die Suche zuletzt gefunden hat (gesucht), bleibt immer stehen.
export function fundorteAufKarte(sichtbar, { kats, countys, ohneGefundene, profil, gesucht }) {
  return sichtbar.filter((f) => gesucht?.has(f.id) || (kats.has(f.kat)
    && (!countys?.size || countys.has(f.county))
    && !(ohneGefundene && istGefunden(profil, f.id))));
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
    if (!FUND_ZEICHEN[k.zeichen] && !['schiessstand', 'rennstrecke', 'golf'].includes(k.zeichen)) fehler.push(`Fundort-Kategorie ${k.id}: Piktogramm ${k.zeichen} fehlt`);
    if (!/^--vc-/.test(k.farbe ?? '')) fehler.push(`Fundort-Kategorie ${k.id}: Farbe muss ein Token sein`);
  }
  const ids = new Set();
  for (const f of fundorte.fundorte) {
    if (!ID.test(f.id)) fehler.push(`Fundort ${f.id}: ID ungültig`);
    if (ids.has(f.id)) fehler.push(`Fundort ${f.id}: ID doppelt`);
    ids.add(f.id);
    const k = kats.get(f.kat);
    if (!k) fehler.push(`Fundort ${f.id}: unbekannte Kategorie ${f.kat}`);
    else if (f.untergruppe && !(k.untergruppen ?? []).some((u) => u.id === f.untergruppe)) fehler.push(`Fundort ${f.id}: unbekannte Untergruppe ${f.untergruppe}`);
    if (!countys.has(f.county)) fehler.push(`Fundort ${f.id}: unbekanntes County ${f.county}`);
    if (!(f.x >= 0 && f.x <= karte.breite && f.y >= 0 && f.y <= karte.hoehe)) fehler.push(`Fundort ${f.id}: liegt außerhalb der Karte`);
    if (!f.name || !f.lage_de || !f.lage_en) fehler.push(`Fundort ${f.id}: Name oder Lage fehlt`);
    if (Boolean(f.hinweis_de) !== Boolean(f.hinweis_en)) fehler.push(`Fundort ${f.id}: Hinweis nur in einer Sprache`);
    if (!GENAUIGKEIT.includes(f.genau)) fehler.push(`Fundort ${f.id}: Genauigkeit ungültig`);
    if (f.ab_kapitel != null && !(Number.isInteger(f.ab_kapitel) && f.ab_kapitel >= 1 && f.ab_kapitel <= 5)) fehler.push(`Fundort ${f.id}: ab_kapitel ungültig`);
  }
  return fehler;
}
