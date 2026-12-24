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

export const ohneJahr = (n) => String(n ?? '').replace(/^['’]\d{2} /, '');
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

// Nennungen: wer wen beim Namen nennt. dinge: [{ key, namen: [..], zitat }] sind alles, was einen Namen hat (Fahrzeuge,
// Waffen, feste Orte, Missionen, Sender, Erfolge); texte: [{ key, text }] ist alles, was einen Text hat. Wo ein Text den
// Namen eines Dings als ganze Wörter nennt, gehören beide zusammen (in beide Richtungen). Dinge mit zitat: true zählen
// nur in Anführungszeichen (Missionen und Erfolge heißen oft wie gewöhnliche Wörter). Bei Dingen mit lose: true zählt ein
// Name aus nur einem Wort nicht in Texten mit streng: true (Fundorte: dort ist „Dorado“ ein Pfandhaus, kein Auto). Der längste Name an einer Stelle
// gewinnt („Journey II“ schlägt „Journey“). Liefert Map key -> Set von keys.
const ZITAT = /[„“"«]([^„“”"«»]{2,70})[“”"»]/g;
export function nennungenBauen(dinge, texte) {
  const erst = new Map(); const zitate = new Map();
  for (const d of dinge) {
    for (const n of d.namen) {
      const worte = normal(n).split(' ').filter(Boolean);
      if (!worte.length) continue;
      if (d.zitat) { const k = worte.join(' '); zitate.set(k, [...(zitate.get(k) ?? []), d.key]); continue; }
      if (!erst.has(worte[0])) erst.set(worte[0], []);
      erst.get(worte[0]).push({ key: d.key, worte, lose: worte.length === 1 && Boolean(d.lose) });
    }
  }
  const zu = new Map();
  const paar = (a, b) => { if (a === b) return; for (const [x, y] of [[a, b], [b, a]]) { if (!zu.has(x)) zu.set(x, new Set()); zu.get(x).add(y); } };
  const gleich = (wort, soll) => wort === soll || wort === soll + '\'s' || wort === soll + 's';
  for (const tx of texte) {
    if (!tx.text) continue;
    if (zitate.size) for (const m of tx.text.matchAll(ZITAT)) for (const key of zitate.get(normal(m[1])) ?? []) paar(tx.key, key);
    const w = normal(tx.text).split(' ');
    for (let i = 0; i < w.length; i++) {
      // Namen aus einem Wort auch mit Besitz-s oder Mehrzahl-s („Journeys“, „Yasmani's“)
      const stamm = w[i].endsWith('\'s') ? w[i].slice(0, -2) : w[i].endsWith('s') ? w[i].slice(0, -1) : null;
      const kand = [...(erst.get(w[i]) ?? []), ...(stamm ? (erst.get(stamm) ?? []).filter((c) => c.worte.length === 1) : [])];
      if (!kand.length) continue;
      let laenge = 0; let treffer = [];
      for (const c of kand) {
        const n = c.worte.length;
        if (n < laenge || i + n > w.length || (c.lose && tx.streng)) continue;
        let passt = true;
        for (let j = 1; j < n && passt; j++) passt = j === n - 1 ? gleich(w[i + j], c.worte[j]) : w[i + j] === c.worte[j];
        if (!passt) continue;
        if (n > laenge) { laenge = n; treffer = []; }
        treffer.push(c.key);
      }
      for (const key of treffer) paar(tx.key, key);
      if (laenge > 1) i += laenge - 1;
    }
  }
  return zu;
}
