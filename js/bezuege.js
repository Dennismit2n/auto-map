// Bezüge: was zusammengehört. Fahrzeuge, Waffen und Tiere stehen in Listen, ihre Fundorte auf der Karte; hier entsteht
// aus den Namen, welcher Fundort zu welchem Listeneintrag gehört. Rein und ohne DOM, darum testbar (test/bezuege.test.mjs).
import { normal } from './suche.js';

// Fundort-Gruppen, deren Punkte Fahrzeuge sind: nur dort darf auch der Hinweistext und die Modellreihe zuordnen
const FZ_GRUPPEN = new Set(['fahrzeuge', 'luft', 'scoop']);
// Arten anderer Gruppen, deren Punkte nach einem Fahrzeug heißen (Wracks, Wunschlisten). Überall sonst wäre der Name
// Zufall („Dorado Pawn Shop“ ist kein Bravado Dorado).
const FZ_ARTEN = new Set(['wyman', 'moses', 'marthalyle', 'randy']);
// Arten, deren Punkte Tiere sind
const TIER_ARTEN = new Set(['tiere', 'angeln', 'bret']);

const ohneJahr = (n) => String(n ?? '').replace(/^['’]\d{2} /, '');
const hat = (text, wort) => (' ' + text + ' ').includes(' ' + wort + ' ');

// Fahrzeuge zu einem Fundort, sicherste Zuordnung zuerst:
// 1. der Name des Fundorts nennt das Modell („Highwayman Sanchez“, „Bret’s Rebel“ zum ’84 Rebel),
// 2. der Hinweis nennt Hersteller und Modell oder ein Modell aus mehreren Wörtern („auf Basis des Gauntlet Hellfire“),
// 3. das letzte Wort des Namens ist eine Modellreihe mit mehreren Modellen („Acid Bobcat“: Bobcat 500 und Bobcat XL);
//    diese Treffer tragen sicher: false.
// 2 und 3 gelten nur für Fundorte, die selbst Fahrzeuge sind (fahrzeugArt).
export function fahrzeugeZuFund(fund, kerne, fahrzeugArt) {
  const tn = normal(`${fund.name} ${fund.name_en ?? ''}`);
  let m = kerne.filter((v) => hat(tn, v.voll) || (v.kern.length >= (fahrzeugArt ? 3 : 5) && hat(tn, v.kern)));
  if (m.length) {
    // „Journey II“ schlägt „Journey“; neben einer Standout-Variante bleibt das Basismodell stehen
    m = m.filter((v) => !m.some((w) => w !== v && !w.f.standout && w.kern.length > v.kern.length && hat(w.kern, v.kern)));
    return m.sort((a, b) => b.kern.length - a.kern.length).map((v) => ({ id: v.f.id, sicher: true }));
  }
  if (!fahrzeugArt) return [];
  const th = normal(fund.hinweis_de ?? '');
  m = kerne.filter((v) => hat(th, v.voll) || (v.kern.includes(' ') && hat(th, v.kern)));
  if (m.length) return m.map((v) => ({ id: v.f.id, sicher: true }));
  const letzt = normal(fund.name).split(' ').at(-1);
  if (!letzt || letzt.length < 4) return [];
  return kerne.filter((v) => !v.f.standout && v.kern.split(' ').includes(letzt)).map((v) => ({ id: v.f.id, sicher: false }));
}

// Standardwaffe zu einem Fundort der besonderen Waffen: Die Varianten heißen wie das Grundmodell ohne Hersteller
// („Assassin Nipper .38“ zur Scorpio Nipper .38, „Crabshack VF5“ zur Vom Feuer VF5). Verglichen wird das Ende des Namens.
const WAFFEN_KURZ = [[/\bh l\b/g, 'hawk little']];
export function waffenZuFund(fund, waffen) {
  let tn = normal(fund.name.replace(/\(.*?\)/g, ''));
  for (const [von, zu] of WAFFEN_KURZ) tn = tn.replace(von, zu);
  let bester = 0; const treffer = [];
  for (const w of waffen) {
    const worte = w.worte;
    for (let n = worte.length; n >= 1; n--) {
      const ende = worte.slice(-n).join(' ');
      // ein einzelnes Wort zählt erst ab drei Zeichen („.38“ allein sagt nichts)
      if (n === 1 && ende.length < 3) break;
      if (tn === ende || tn.endsWith(' ' + ende)) {
        if (ende.length > bester) { bester = ende.length; treffer.length = 0; }
        if (ende.length === bester) treffer.push(w.e.id);
        break;
      }
    }
  }
  return treffer;
}

// Journal-Einträge zu einem Fundort mit Tieren: der englische Name des Tiers steht im Namen des Fundorts
export function tiereZuFund(fund, tiere) {
  const tn = normal(`${fund.name} ${fund.name_en ?? ''}`);
  const m = tiere.filter((x) => x.name.length >= 4 && hat(tn, x.name));
  return m.filter((x) => !m.some((y) => y !== x && y.name.length > x.name.length && hat(y.name, x.name))).map((x) => x.e.id);
}

// Alle Bezüge auf einmal. fundorte, fahrzeuge und eintraege sind schon das, was der Nutzer sehen darf (Spoilerfrei).
// Liefert Nachschlagetafeln in beide Richtungen:
//   fund      Fundort-ID   -> { fahrzeuge: [{ id, sicher }], eintraege: [Eintrag-ID] }
//   fahrzeug  Fahrzeug-ID  -> { funde: [Fundort-ID], reihe: [Fundort-ID] (nur Modellreihe), varianten: [Fahrzeug-ID] }
//   eintrag   Eintrag-ID   -> [Fundort-ID]
export function bezuegeBauen({ fahrzeuge, fundorte, kategorien, eintraege }) {
  const gruppe = new Map(kategorien.map((x) => [x.id, x.gruppe]));
  const kerne = fahrzeuge.map((f) => ({ f, kern: normal(ohneJahr(f.name)), voll: normal(`${f.hersteller ?? ''} ${ohneJahr(f.name)}`) })).filter((v) => v.kern);
  const waffen = eintraege.filter((e) => e.bereich === 'waffen' && e.id.startsWith('wf-')).map((e) => ({ e, worte: normal(e.name_en ?? e.name).split(' ') }));
  const tiere = eintraege.filter((e) => e.bereich === 'tierjournal').map((e) => ({ e, name: normal(e.name_en ?? e.name) }));
  const fund = new Map(); const fahrzeug = new Map(); const eintrag = new Map();
  const fz = (id) => { if (!fahrzeug.has(id)) fahrzeug.set(id, { funde: [], reihe: [], varianten: [] }); return fahrzeug.get(id); };
  for (const x of fundorte) {
    if (x.zweit) continue;
    const fzArt = FZ_GRUPPEN.has(gruppe.get(x.kat));
    const wagen = fzArt || FZ_ARTEN.has(x.kat) ? fahrzeugeZuFund(x, kerne, fzArt) : [];
    const eintr = x.kat === 'waffen' ? waffenZuFund(x, waffen) : TIER_ARTEN.has(x.kat) ? tiereZuFund(x, tiere) : [];
    if (!wagen.length && !eintr.length) continue;
    fund.set(x.id, { fahrzeuge: wagen, eintraege: eintr });
    for (const w of wagen) fz(w.id)[w.sicher ? 'funde' : 'reihe'].push(x.id);
    for (const id of eintr) eintrag.set(id, [...(eintrag.get(id) ?? []), x.id]);
  }
  // Standout-Variante und Basismodell: der Name der Variante endet auf den des Modells
  for (const v of kerne) {
    if (!v.f.standout) continue;
    for (const b of kerne) {
      if (b === v || b.f.standout || !(v.kern === b.kern || v.kern.endsWith(' ' + b.kern))) continue;
      fz(v.f.id).varianten.push(b.f.id); fz(b.f.id).varianten.push(v.f.id);
    }
  }
  return { fund, fahrzeug, eintrag };
}
