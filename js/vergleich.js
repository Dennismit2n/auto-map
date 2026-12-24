// Vergleichen: zwei oder drei Fahrzeuge oder Waffen nebeneinander. Rein und ohne DOM, darum testbar (test/vergleich.test.mjs).

export const VERGLEICH_MAX = 3;

// Eintrag in die Vergleichsliste nehmen oder herausnehmen; ist sie voll, fällt der älteste heraus
export function vergleichWechsel(liste, id, max = VERGLEICH_MAX) {
  if (liste.includes(id)) return liste.filter((x) => x !== id);
  return [...liste, id].slice(-max);
}

// Welche Spalten in einer Zeile vorn liegen: Indizes des besten Werts (hoch oder niedrig gewinnt). Fehlt ein Wert, zählt die
// Spalte nicht mit; sind alle gleich oder gibt es nur einen Wert, liegt niemand vorn.
export function vorn(werte, hochGewinnt = true) {
  const da = werte.map((w, i) => [w, i]).filter(([w]) => Number.isFinite(w));
  if (da.length < 2) return [];
  const ziel = hochGewinnt ? Math.max(...da.map(([w]) => w)) : Math.min(...da.map(([w]) => w));
  const beste = da.filter(([w]) => w === ziel).map(([, i]) => i);
  return beste.length === da.length ? [] : beste;
}

// Was der Text einer Standardwaffe hergibt: Typ (erster Satz), Listenpreis in Dollar und der Rest (wo es sie gibt).
// Die Waffenliste führt keine Spielwerte wie Schaden oder Feuerrate, darum vergleicht die App nur das.
export function waffenAngaben(eintrag, sprache = 'de') {
  const text = String(eintrag[`text_${sprache}`] ?? eintrag.text_de ?? '');
  const m = /^(.*?)\.\s+(?:Listenpreis\s+([\d.]+)\s*\$|List price\s+\$([\d,]+))\.\s*(.*)$/s.exec(text);
  if (!m) return { typ: null, preis: null, rest: text };
  const preis = Number((m[2] ?? m[3]).replace(/[.,]/g, ''));
  return { typ: m[1], preis: Number.isFinite(preis) ? preis : null, rest: m[4] };
}
