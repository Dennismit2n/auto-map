import { ladeDaten, versteckVon } from './daten.js';
import {
  neuesProfil, umschalten, missionenDavor, setzeHaken, istGefunden, setzeZaehler, zaehlerWert, zeileStand, checklisteStand, istVerborgen, missionsName, kapitelStand, sichtbareHinweise,
  passtZumFilter, zaehlen, zaehlenJeCounty, naechsteOffene, zuletztAbgehakt, seitSicherung, sicherungFaellig, neuerPin, pinGeaendert, exportieren, einlesen, importieren, pinsZusammenfuehren,
  pinsNeuheiten, pinsVerpacken, pinsAuspacken, nachschlagenSicht, nachschlagenStand, RING_FARBEN,
  notizVon, setzeNotiz, NOTIZ_LAENGE, hatStern, sternWechsel, mitStern, rundePlanen, rundeLaenge, RUNDE_HALTE, neuheiten, neuStand, standVerpacken, standAuspacken
} from './fortschritt.js';
import { planquadrat, entfernungText, countyVon, innerhalb } from './geo.js';
import * as speicher from './speicher.js';
import { alleProvider } from './provider.js';
import { t, feld, zahl, sprache, setzeSprache, uebersetzeSeite, sprachen, pinArten, FEHLER_EN } from './i18n.js';
import { karteAnlegen, strassenZeichnen, routenZeichnen, pinsZeichnen, punkteZeichnen, punktOeffnen, positionZeigen, popupZeigen, hinfliegen, ganzeKarte, pinOeffnen, stelleMarkieren, markierungWeg, ausschnittZeigen, rundeZeichnen } from './karte.js';
import { suchen, gruppieren, normal } from './suche.js';
import { FZ_BEREICHE, fahrzeugListe, fahrzeugKlassen, kapitelText, fzZaehlt } from './fahrzeuge.js';
import { ERF_AUSWAHL, erfolgSicht, erfolgListe, erfolgStand, erfolgSuche } from './erfolge.js';
import { UPD_ARTEN, UPD_BEREICHE, UPD_HERKUNFT, updVerborgen, updPasst, updSicht, updZahlen, updSuche } from './updates.js';
import { ARTWORTE, KATWORTE, BEREICHWORTE, VERSTECKWORTE } from './suchworte.js';
import { ARTEN, ART_GRUPPEN, ARTEN_ZU, artenVon, artenAus, artMit, artFarbe, zeichenSvg } from './arten.js';
import { fundWieder, fundZeichen, ZEILE_ZAEHLT, fundorteZurZeile, hakenZaehler, sichtbareFundorte, fundorteAufKarte, fundortStand, fundorteSortiert, fundorteJeCounty } from './fundorte.js';
import { bezuegeBauen, nennungenBauen, ohneJahr } from './bezuege.js';
import { VERGLEICH_MAX, vergleichWechsel, vorn, waffenAngaben } from './vergleich.js';
import * as sehhilfe from './sehhilfe.js';
import { kartenpaketLaden } from './kartenpaket.js';

const $ = (sel) => document.querySelector(sel);
// Wer im System „Bewegung reduzieren“ gewählt hat, bekommt kein weiches Rollen (die Karte springt dann ebenfalls, js/karte.js)
const ROLLEN = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
// Zu einem Eintrag rollen: in die Mitte, wenn er in den sichtbaren Bereich passt, sonst an den Anfang (sonst läge die Überschrift
// oberhalb, vor allem in der festen Seite, wo nur der Bereich unter den Reitern rollt)
const rollHin = (z) => z?.scrollIntoView({ block: z.offsetHeight > (z.closest('.tabfeld')?.clientHeight || innerHeight) * 0.8 ? 'start' : 'center', behavior: ROLLEN });
function el(tag, attrs = {}, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const kind of kinder.flat()) if (kind != null && kind !== false) e.append(kind);
  return e;
}
const knopf = (text, onclick, klasse = 'knopf', extra = {}) => el('button', { type: 'button', class: klasse, text, onclick, ...extra });
// Knöpfe in Karten-Popups: erst nach dem Klick handeln. Verschwindet der Knopf noch während des Klicks aus dem
// Dokument, hält Leaflet den Klick für einen Klick auf die Karte und öffnet das Positionsmenü.
const popupKnopf = (text, onclick, klasse, attr) => knopf(text, () => setTimeout(onclick, 0), klasse, attr);
// „Mein Standort“: setzt deinen Standort auf diesen Punkt; Nächstes Ziel rechnet dann von hier Entfernung und Reihenfolge
const standortKnopf = (o, klasse) => popupKnopf(t('hierBinIch'), () => positionSetzen(o), klasse, { title: t('hierBinIchTitel') });

const zustand = {
  daten: null, profile: [], aktivId: null, pins: [], position: null, spoilerfrei: true, tab: 'karte',
  auswahlen: [], gemerktId: null,   // gemerkte Auswahlen mit Namen ({ id, name, countys, … }) und welche davon gerade gilt
  runde: null, rundeOffen: true,    // Rundenplaner: IDs der Halte in Reihenfolge
  neuGesehen: 0,                    // höchste Nummer aus data/neu.json, die dieses Gerät schon gezeigt hat
  filter: { countys: new Set(), kategorien: new Set(), arten: new Set(), versteck: false, sammeln: new Set(), ohneGefundene: false, leer: false }, offeneKapitel: null, offeneZeile: null,
  offeneAblaeufe: new Set(), binZurueck: null,   // aufgeklappte Abläufe der Missionen; der letzte Sammelhaken von „Ich bin hier“ ({ ids, name })
  sammelOffen: new Set(['sammeln']), fundOffen: new Set(), fundListeOffen: new Set(),   // fundListeOffen: aufgeklappte Namenslisten (Karte und Sammlung)
    // aufgeklappte Gruppen der Sammelobjekte (Karte) und Kategorien der Fundort-Liste (Nachschlagen)
  setzmodus: false, nachBereich: 'herausforderungen', nachOffen: new Set(), nachMarkiert: null,
  artOffen: null,      // aufgeklappte Gruppen der Arten im Filter
  fz: { bereich: 'alle', klasse: '', sortierung: 'name', fehlt: false },   // Bereich Fahrzeuge in Nachschlagen
  erf: { auswahl: 'alle', sortierung: 'stufe' }, erfOffen: new Set(),   // Bereich Erfolge: Auswahl und was aufgeklappt ist
  radioOffen: new Set(),
  vergleich: { fz: [], wf: [] },   // was nebeneinander verglichen wird: IDs von Fahrzeugen und Standardwaffen, je höchstens drei
  bilder: new Set(),               // IDs mit eigenem Bild auf diesem Gerät
  upd: { arten: new Set(), herkunft: 'alle', bereich: '', plattform: '' }, updOffen: null, updMarkiert: null,   // Reiter Updates: Auswahl, aufgeklappte Updates, Treffer der Suche
  zielListeOffen: false, zuletztOffen: false, countyTafel: false, countyOffen: new Set(),   // aufgeklappt: die nächsten Ziele, zuletzt abgehakt, Fundorte je County
  cheatsFehlt: false,   // Cheats-Fenster: nur zeigen, was noch nicht freigeschaltet ist
  verschiebe: null,     // ID des eigenen Pins, der gerade verschoben wird
  gesichert: 0,         // Zeit des letzten Exports auf diesem Gerät
  gesucht: new Set()   // IDs der Orte, die die Suche zuletzt gezeigt hat: bleiben sichtbar, auch wenn ein Filter sie ausblendet
};
let k;
const aktiv = () => zustand.profile.find((p) => p.id === zustand.aktivId);
// Kapitel, in dem der gewählte Durchgang steht; Spoilerfrei verbirgt alles danach
const stand = () => kapitelStand(aktiv(), zustand.daten.missionen);
const kategorie = (id) => zustand.daten.orte.kategorien.find((x) => x.id === id);
const county = (id) => zustand.daten.karte.countys.find((c) => c.id === id);
const pinArt = (id) => pinArten.find((a) => a.id === id) ?? pinArten.at(-1);
// Farbiger Ring um eigene Pins: Kennung am Pin (RING_FARBEN), Farbe aus den Tokens
const RING_TOKEN = { rot: '--vc-signal-rot', orange: '--vc-ort-gellhorn', gelb: '--vc-art-sammeln', gruen: '--vc-signal-gruen', blau: '--vc-art-dienst', magenta: '--vc-verlauf-magenta', weiss: '--vc-text-haupt' };
const ringName = (id) => t(id ? `ring_${id}` : 'ringOhne');
// Zeile zum Wählen der Ringfarbe („Ohne“ zuerst); die Überschrift nennt die gewählte Farbe beim Namen
function ringWahl(aktuell, wahl) {
  const kopf = el('p', { class: 'ring-kopf leise-text' });
  const knoepfe = [null, ...RING_FARBEN].map((id) => el('button', {
    type: 'button', class: `ring-knopf${id ? '' : ' ohne'}`, 'aria-label': ringName(id), title: ringName(id), style: id ? `--ring:var(${RING_TOKEN[id]})` : null,
    onclick: () => { setzen(id); wahl(id); }
  }));
  const setzen = (id) => {
    kopf.textContent = `${t('pinRing')}: ${ringName(id)}`;
    knoepfe.forEach((b, i) => b.setAttribute('aria-pressed', String((i ? RING_FARBEN[i - 1] : null) === id)));
  };
  setzen(RING_FARBEN.includes(aktuell) ? aktuell : null);
  return [kopf, el('div', { class: 'ring-wahl', role: 'group', 'aria-label': t('pinRing') }, knoepfe)];
}
// Fundorte der Sammelobjekte (data/fundorte.json, js/fundorte.js)
const fundKat = (id) => zustand.daten.fundorte.kategorien.find((x) => x.id === id);
const fundSicht = () => sichtbareFundorte(zustand.daten.fundorte, zustand.spoilerfrei, stand());
// jeder Fundort einmal, ohne die Zweitplätze (js/fundorte.js): für Summen und die Suche
const fundEigene = () => zustand.daten.fundorte.fundorte.filter((x) => !x.zweit);
const fundName = (f) => (sprache === 'en' && f.name_en ? f.name_en : f.name);
const fundUnter = (f) => fundKat(f.kat)?.untergruppen?.find((u) => u.id === f.untergruppe);
const slugText = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Liste in Reihenfolge der Arten, innerhalb der Art nach Untergruppe und Nummer (eine Zeile der 100-%-Liste kann mehrere Arten umfassen)
const nachArtSortiert = (liste) => {
  const je = new Map(); for (const x of liste) je.set(x.kat, [...(je.get(x.kat) ?? []), x]);
  const rang = new Map(zustand.daten.fundorte.kategorien.map((x, i) => [x.id, i]));
  return [...je.keys()].sort((a, b) => (rang.get(a) ?? 999) - (rang.get(b) ?? 999)).flatMap((id) => fundorteSortiert(je.get(id), fundKat(id)));
};
// Zähler der 100-%-Liste aus den Haken an Fundorten (Regeln in js/fundorte.js)
// Haken aus Listen ohne Kartenpunkt zählen ebenfalls in ihre Zeile: Fahrzeuge (gescannt) und Nachschlage-Gruppen mit zaehlt (Waffen, Tier-Journal)
const listenHaken = (zid) => {
  const p = aktiv(); const n = zustand.daten.nachschlagen; const gr = new Set(n.gruppen.filter((g) => g.zaehlt && g.zeile === zid).map((g) => g.id));
  return (gr.size ? n.eintraege.filter((e) => gr.has(e.gruppe) && e.abhaken !== false && e.zaehlt !== false && istGefunden(p, e.id)).length : 0)
    + (zid === 'fahrzeuge-gescannt' ? zustand.daten.fahrzeuge.fahrzeuge.filter((f) => fzZaehlt(f) && istGefunden(p, f.id)).length : 0);
};
const ausHaken = (zid) => hakenZaehler(zustand.daten.fundorte, zid, aktiv()) + listenHaken(zid);
// Bereich unter Nachschlagen, dessen Liste in die Zeile zählt
const LISTE_ZU = { standardwaffen: 'waffen', 'tiere-studiert': 'tierjournal', 'fahrzeuge-gescannt': 'fahrzeuge', 'optionale-aufgaben': 'strangers' };
async function listeZeigen(bereich) { zustand.tab = 'nachschlagen'; await speicher.einstellungSchreiben('tab', 'nachschlagen'); await bereichZeigen(bereich); }
// Was Spoilerfrei von einer Liste verbirgt: Zahl und frühestes Kapitel
// Arten, deren Name selbst etwas verrät (jede Gang ist eine Art): unter Spoilerfrei erst zeigen, wenn einer ihrer Fundorte zu sehen ist
const namenVerborgen = (kat, sicht) => Boolean(kat.name_spoiler) && zustand.spoilerfrei && !sicht.some((y) => y.kat === kat.id);
const verborgenVon = (alle) => { const sicht = new Set(fundSicht().map((x) => x.id)); const zu = alle.filter((x) => !sicht.has(x.id)); return zu.length ? { n: zu.length, k: Math.min(...zu.map((x) => x.ab_kapitel ?? 5)) } : null; };
// Einträge der Unterlisten: Eigennamen haben nur name, übersetzbare zusätzlich name_en
const unterName = (u) => (sprache === 'en' && u.name_en ? u.name_en : u.name);
// Piktogramm einer Art als Element (für Knöpfe und Legende) und als fertiges Bild für die Leinwand der Karte
const DUNKEL = 'var(--vc-grund-nacht)';
const zeichenEl = (artId, groesse = 20) => { const s = el('span', { class: 'zeichen', 'aria-hidden': 'true' }); s.innerHTML = zeichenSvg(artId, `var(${artFarbe(artId)})`, DUNKEL, groesse); return s; };
const fundZeichenEl = (kat, groesse = 20) => { const s = el('span', { class: 'zeichen', 'aria-hidden': 'true' }); s.innerHTML = zeichenSvg(kat.zeichen, `var(${kat.farbe})`, DUNKEL, groesse); return s; };
const zeichenBild = new Map();
async function zeichenLaden() {
  const stil = getComputedStyle($('#karte')); const dunkel = stil.getPropertyValue('--vc-grund-nacht').trim();
  await Promise.all(ARTEN.map((a) => {
    const bild = new Image();
    bild.src = `data:image/svg+xml,${encodeURIComponent(zeichenSvg(a.id, stil.getPropertyValue(artFarbe(a.id)).trim(), dunkel, 96))}`;
    zeichenBild.set(a.id, bild);
    return bild.decode().catch(() => {});       // ohne Bild bleibt der Ort ein Punkt
  }));
}

// Alle Pins, die gerade sichtbar sein dürfen: feste Orte (ohne Verborgenes) und eigene Pins.
// Community-Orte (gtadb, Mapheist) ohne das, was der Spoiler-Schalter verbirgt
// Läden ohne eigenen Namen heißen nach ihrer Art, in der Sprache der Oberfläche
function sichtbareCommunity() {
  const st = stand();
  return zustand.daten.community.filter((o) => !istVerborgen(o, kategorie(o.kat), zustand.spoilerfrei, st))
    .map((o) => ({
      ...o, ...(o.namenlos ? { name: artText(o.art.slice(0, 1)) } : {}), versteck: versteckVon(o), artIds: artenVon(o),
      ...(o.kat === 'g-parkhaus' ? { schild: kategorie(o.kat).zeichen, titel: `${o.name}, ${lageText(o)}` } : {})
    }));
}

function sichtbarePins() {
  const { orte } = zustand.daten; const st = stand();
  const fest = orte.orte.filter((o) => !istVerborgen(o, kategorie(o.kat), zustand.spoilerfrei, st))
    .map((o) => ({ ...o, ...(sprache === 'en' && o.name_en ? { name: o.name_en } : {}), versteck: versteckVon(o), artIds: artenVon(o) }));
  const eigene = zustand.pins.filter((p) => !p.geloescht).map((p) => ({ ...p, name: p.name || pinArt(p.art)[sprache], versteck: p.art === 'versteck' ? 'eigen' : null }));
  return [...fest, ...eigene];
}

async function profilSichern(p) {
  zustand.profile = zustand.profile.map((x) => (x.id === p.id ? p : x));
  await speicher.profilSpeichern(p);
}

// ---------- Start ----------
async function start() {
  setzeSprache((await speicher.einstellungLesen('sprache').catch(() => null)) || sprache);
  uebersetzeSeite();
  zustand.daten = await ladeDaten();
  zustand.profile = await speicher.alleProfile();
  const frisch = !zustand.profile.length;   // allererster Start auf diesem Gerät
  if (!zustand.profile.length) {
    const p = neuesProfil(t('erster'));
    await speicher.profilSpeichern(p);
    zustand.profile = [p];
  }
  zustand.aktivId = (await speicher.einstellungLesen('aktivesProfil')) || zustand.profile[0].id;
  if (!aktiv()) zustand.aktivId = zustand.profile[0].id;
  zustand.pins = await speicher.allePins();
  const f = await speicher.einstellungLesen('filter');
  if (f) zustand.filter = filterAus(f);
  // Gemerkte Auswahlen; bis 23.12.2026 gab es genau eine (Einstellung gemerkt), sie zieht als erste um
  const aw = await speicher.einstellungLesen('auswahlen').catch(() => null);
  if (Array.isArray(aw?.liste)) { zustand.auswahlen = aw.liste.filter((x) => x && typeof x.id === 'string').slice(0, AUSWAHLEN); zustand.gemerktId = aw.aktiv ?? null; }
  else {
    const alt = await speicher.einstellungLesen('gemerkt').catch(() => null);
    if (alt) { zustand.auswahlen = [{ ...alt, id: 'a1', name: t('auswahlName', { n: 1 }) }]; await auswahlenSichern(); }
  }
  const runde = await speicher.einstellungLesen('runde').catch(() => null);
  zustand.runde = Array.isArray(runde) && runde.length ? runde.filter((x) => typeof x === 'string') : null;
  // Neu seit dem letzten Besuch: Beim ersten Start gilt alles als gesehen; wer die App schon hatte, sieht die Liste ab dem Anfang
  const gesehen = await speicher.einstellungLesen('neuGesehen').catch(() => null);
  zustand.neuGesehen = Number.isFinite(gesehen) ? gesehen : frisch ? neuStand(zustand.daten.neu.eintraege) : 0;
  if (!Number.isFinite(gesehen)) await speicher.einstellungSchreiben('neuGesehen', zustand.neuGesehen);
  zustand.gesichert = Number(await speicher.einstellungLesen('gesichert').catch(() => 0)) || 0;
  zustand.artOffen = new Set(zustand.filter.arten.size ? [...zustand.filter.arten].map((a) => artMit(a)?.gruppe) : [ART_GRUPPEN[0].id]);
  const pos = await speicher.einstellungLesen('position');
  zustand.position = pos && innerhalb(pos.x, pos.y, zustand.daten.karte) ? pos : null;
  zustand.spoilerfrei = (await speicher.einstellungLesen('spoilerfrei')) !== false;   // Standard: spoilerfrei
  zustand.tab = (await speicher.einstellungLesen('tab')) || 'karte';
  const nb = await speicher.einstellungLesen('nachBereich');
  if (nachBereiche().some((b) => b.id === nb)) zustand.nachBereich = nb;
  const fz = await speicher.einstellungLesen('fz');
  if (fz) zustand.fz = { ...zustand.fz, ...fz };
  const vgl = await speicher.einstellungLesen('vergleich');
  if (vgl) zustand.vergleich = { fz: (vgl.fz || []).slice(0, VERGLEICH_MAX), wf: (vgl.wf || []).slice(0, VERGLEICH_MAX) };
  zustand.bilder = new Set((await speicher.einstellungLesen('bilder')) || []);
  const erf = await speicher.einstellungLesen('erf');
  if (erf) zustand.erf = { ...zustand.erf, ...erf };
  const upd = await speicher.einstellungLesen('upd');
  if (upd) zustand.upd = { arten: new Set((upd.arten || []).filter((a) => UPD_ARTEN.includes(a))), herkunft: UPD_HERKUNFT.includes(upd.herkunft) ? upd.herkunft : 'alle', bereich: UPD_BEREICHE.includes(upd.bereich) ? upd.bereich : '', plattform: ['ps5', 'xbox'].includes(upd.plattform) ? upd.plattform : '' };

  await zeichenLaden();
  k = await karteAnlegen($('#karte'), zustand.daten.karte, { onKlick: kartenKlick });
  strassenZeichnen(k, zustand.daten.strassen.strassen);
  kartenpaketLaden(kartenLadung);      // im Hintergrund: die ganze Karte aufs Gerät, damit beim Schieben nichts nachlädt
  steuerungVerdrahten();
  allesZeichnen();
  speicherHinweis();
  geteiltePinsPruefen(); geteilterStandPruefen();
  addEventListener('hashchange', () => { geteiltePinsPruefen(); geteilterStandPruefen(); });
}

// ---------- Zeichnen ----------
function allesZeichnen() {
  const fokus = document.activeElement?.dataset?.fokus;
  // Unter „Offen“ verschwindet ein abgehakter Erfolg: der Fokus geht dann zum nächsten Kästchen statt verloren
  let ersatz; for (let li = document.activeElement?.closest?.('.erfolg')?.nextElementSibling; li && !ersatz; li = li.nextElementSibling) ersatz = li.querySelector('input[data-fokus]')?.dataset.fokus;
  suchIndex = null; bezugTafel = null; dingTafel = null;
  filterBereinigen();
  const p = aktiv(); const pins = sichtbarePins(); const community = sichtbareCommunity();
  const fs = fundSicht(); const f = zustand.filter;
  const fundAuf = fundorteAufKarte(fs, { kats: f.sammeln, countys: f.countys, ohneGefundene: f.ohneGefundene, profil: p, gesucht: zustand.gesucht });
  // Ist eine Sammel-Art an, ist das nächste Ziel der nächste offene Fundort dieser Arten (sonst wie bisher unter den Orten)
  // Woraus Nächstes Ziel, die Liste der nächsten und das Zufallsziel schöpfen
  zielQuelle = f.sammeln.size ? { pins: fundAuf.filter((x) => f.sammeln.has(x.kat)).map((x) => ({ ...x, name: fundName(x) })), filter: null } : { pins, filter: zustand.filter };
  // Läuft eine Runde, sind ihre Halte die Ziele (Abstand: vom Standort zum ersten, dann von Halt zu Halt); ist sie abgefahren, endet sie
  const runde = rundeHalte(p);
  if (zustand.runde && !runde.length) { zustand.runde = null; speicher.einstellungSchreiben('runde', null); }
  const ziele = runde.length
    ? runde.map((pin, i) => { const von = i ? runde[i - 1] : zustand.position; return { pin, abstand: von ? Math.hypot(pin.x - von.x, pin.y - von.y) : null }; })
    : naechsteOffene(zielQuelle.pins, p, zielQuelle.filter, zustand.position, ZIELE);
  const ziel = ziele[0] ?? null;
  // Was die Suche zuletzt gezeigt hat, bleibt auf der Karte, auch wenn der Filter es sonst ausblendet
  // nach „Alles leeren“ (filter.leer) stehen keine Orte auf der Karte, bis wieder ein County, eine Kategorie oder eine Art an ist
  const zeigen = (x) => zustand.gesucht.has(x.id) || (!zustand.filter.leer && passtZumFilter(x, zustand.filter));
  pinsZeichnen(k, {
    profil: p, zielId: ziel?.pin.id,
    pins: pins.filter(zeigen).map((x) => {
      const art = artMit(x.artIds?.[0]);      // feste Orte mit bekannter Art tragen deren Piktogramm statt des Buchstabens
      return {
        ...x, zeichen: kategorie(x.kat).zeichen, farbe: county(x.county)?.farbe ?? '--vc-akzent-lavendel', popup: (zu) => pinPopup(x, zu),
        ...(x.kat === 'eigen' && RING_TOKEN[x.ring] ? { ringFarbe: RING_TOKEN[x.ring] } : {}),
        ...(art ? { bild: zeichenSvg(art.id, `var(${artFarbe(art.id)})`, DUNKEL, 26), artFarbe: artFarbe(art.id), leuchten: art.leuchten === true } : {})
      };
    }).concat(fundAuf.map((x) => {
      const kat = fundKat(x.kat);
      return { ...x, kat: 'fund', name: fundName(x), farbe: kat.farbe, bild: zeichenSvg(fundZeichen(x, kat), `var(${kat.farbe})`, DUNKEL, 26), artFarbe: kat.farbe, popup: (zu) => fundortPopup(x, zu) };
    }))
  });
  punkteZeichnen(k, {
    orte: community.filter(zeigen).map((o) => ({ ...o, bild: zeichenBild.get(o.artIds[0]) })),
    farbeVon: (o) => county(o.county)?.farbe ?? '--vc-akzent-lavendel', popup: punktPopup, buendelTitel: (n) => t('buendel', { n: zahl(n) })
  });
  // Strecken der Geldtransporter gehören zur Art Vaults: an, wenn sie an ist und der Spoilerschutz sie zeigt
  routenZeichnen(k, zustand.daten.routen.routen.filter((r) => f.sammeln.has(r.kat) && fs.some((x) => x.kat === r.kat)), routePopup);
  positionZeigen(k, zustand.position, t('meinePosition'));
  rundeZeichnen(k, runde.length ? [zustand.position, ...runde].filter(Boolean) : []);
  kopfZeichnen(); tabsZeichnen(); neuZeichnen();
  verschiebeMarker();
  kartenTabZeichnen(pins, ziele, community, fs); listeZeichnen(); nachschlagenZeichnen(); missionenZeichnen(); updatesZeichnen(); datenZeichnen(); legendeZeichnen();
  if (fokus) (document.querySelector(`[data-fokus="${CSS.escape(fokus)}"]`) ?? (ersatz && document.querySelector(`[data-fokus="${CSS.escape(ersatz)}"]`)))?.focus();
}

// Verborgene Kategorien dürfen nicht als Filter hängen bleiben; gilt für die Auswahl auf der Karte und für die gemerkte
function bereinigt(f) {
  // bis 08.12.2026 gab es die Arten gangops und gangs, seitdem ist jede Gang eine eigene Art
  if (f.sammeln.has('gangops') || f.sammeln.has('gangs')) for (const x of zustand.daten.fundorte.kategorien) if (x.gruppe === 'gangs') f.sammeln.add(x.id);
  // bis 12.12.2026 gab es die eine Art sonderfahrzeuge, seitdem ist jede Besonderheit eine eigene Art (Wagen in SCOOP-Containern: scoop-fahrzeuge)
  if (f.sammeln.has('sonderfahrzeuge')) for (const x of zustand.daten.fundorte.kategorien) if (x.gruppe === 'fahrzeuge' || x.id === 'scoop-fahrzeuge') f.sammeln.add(x.id);
  // bis 22.12.2026 gab es die eine Art stunts, seitdem sind Stuntsprünge, Unter den Brücken, Messerflüge und Basejumps eigene Arten
  if (f.sammeln.has('stunts')) for (const x of zustand.daten.fundorte.kategorien) if (x.id.startsWith('stunt-')) f.sammeln.add(x.id);
  for (const id of [...f.kategorien]) {
    const kat = kategorie(id);
    if (!kat || (zustand.spoilerfrei && kat.spoiler)) f.kategorien.delete(id);
  }
  for (const id of [...f.arten]) if (!artMit(id)) f.arten.delete(id);
  for (const id of [...f.sammeln]) if (!fundKat(id)) f.sammeln.delete(id);
  return f;
}
const filterBereinigen = () => bereinigt(zustand.filter);

function kopfZeichnen() {
  $('#profil-wahl').replaceChildren(...zustand.profile.map((p) => new Option(p.name, p.id, false, p.id === zustand.aktivId)));
  const st = stand();
  $('#kapitel-wahl').replaceChildren(...zustand.daten.missionen.kapitel.map((kap) => new Option(t('kapitelKurz', { n: kap.nr }), kap.nr, false, kap.nr === st)));
  const s = $('#spoiler');
  s.classList.toggle('frei', zustand.spoilerfrei);
  s.title = t(zustand.spoilerfrei ? 'spoilerTitelFrei' : 'spoilerTitelAn', { n: st });
  s.replaceChildren(el('span', { class: 'spoiler-zeichen', 'aria-hidden': 'true', text: zustand.spoilerfrei ? '✓' : '!' }), el('span', { text: t(zustand.spoilerfrei ? 'spoilerfrei' : 'spoilerAn') }));
}

function tabsZeichnen() {
  for (const b of document.querySelectorAll('[role="tab"]')) {
    const an = b.dataset.tab === zustand.tab;
    b.setAttribute('aria-selected', String(an)); b.tabIndex = an ? 0 : -1;
    $(`#tab-${b.dataset.tab}`).hidden = !an;
  }
  const faellig = sicherungFaellig(seitSicherung(zustand.profile, zustand.pins, zustand.gesichert), zustand.gesichert);
  const daten = $('#tabknopf-daten'); daten.classList.toggle('faellig', faellig); daten.title = faellig ? t('sicherungTab') : '';
}

function gurt(zahlText, anteil, unterText) {
  return el('div', {},
    el('div', { class: 'gurt' }, el('span', { class: 'zahl', text: zahlText }), el('span', { class: 'balken' }, el('i', { style: `width:${Math.max(0, Math.min(100, anteil * 100))}%` }))),
    unterText ? el('p', { class: 'leise-text', text: unterText }) : null);
}

function missionsStand(p) {
  let gesamt = 0; let fertig = 0;
  // optionale Missionen zählen nicht mit (91 Pflichtmissionen), abhaken lassen sie sich trotzdem
  for (const kap of zustand.daten.missionen.kapitel) for (const m of kap.missionen) { if (m.optional) continue; gesamt++; if (istGefunden(p, m.id)) fertig++; }
  return { gesamt, fertig };
}

function chip({ text, an, farbe, art, fund, anzahl, onKlick, fokus }) {
  const ort = farbe ?? (art ? artFarbe(art) : fund?.farbe);
  return el('button', { type: 'button', class: `chip${farbe ? ' county-chip' : ''}${art || fund ? ' art-chip' : ''}`, 'aria-pressed': String(an), style: ort ? `--ort:var(${ort})` : null, onclick: onKlick, 'data-fokus': fokus },
    farbe ? el('span', { class: 'farbe', 'aria-hidden': 'true' }) : null, art ? zeichenEl(art) : fund ? fundZeichenEl(fund) : null, el('span', { class: 'name', text }), anzahl ? el('span', { class: 'anzahl', text: anzahl }) : null);
}

// Filter als einfache Listen (zum Speichern und Merken) und zurück als Mengen
const filterRoh = (f) => ({ countys: [...f.countys], kategorien: [...f.kategorien], arten: [...f.arten], versteck: f.versteck, sammeln: [...f.sammeln], ohneGefundene: f.ohneGefundene, leer: f.leer });
const filterAus = (f) => ({ countys: new Set(f.countys || []), kategorien: new Set(f.kategorien || []), arten: new Set(f.arten || []), versteck: f.versteck === true, sammeln: new Set(f.sammeln || []), ohneGefundene: f.ohneGefundene === true, leer: f.leer === true });
async function filterGeaendert() {
  await speicher.einstellungSchreiben('filter', filterRoh(zustand.filter));
  allesZeichnen();
}
// Meine Auswahl: alles, was auf der Karte eingeschaltet ist, lässt sich merken, leeren und später wieder holen.
// „Abgehakte ausblenden“ ist eine Ansicht und gehört nicht dazu; filter.leer (Orte ausgeblendet) gehört dazu.
const wahlZahl = (f) => f.countys.size + f.kategorien.size + f.arten.size + f.sammeln.size + (f.versteck ? 1 : 0);
const wahlGleich = (a, b) => ['countys', 'kategorien', 'arten', 'sammeln'].every((m) => a[m].size === b[m].size && [...a[m]].every((id) => b[m].has(id))) && a.versteck === b.versteck && Boolean(a.leer) === Boolean(b.leer);
// Namen der gemerkten Schalter, damit man sieht, was gemerkt ist; bei mehr als acht die ersten sechs und die Zahl der übrigen
function wahlNamen(f) {
  const namen = [...[...f.countys].map((id) => county(id)?.name), ...[...f.kategorien].map((id) => feld(kategorie(id), 'name')), ...(f.versteck ? [t('versteckChip')] : []),
    ...[...f.arten].map((id) => feld(artMit(id), 'name')), ...[...f.sammeln].map((id) => feld(fundKat(id), 'name'))].filter(Boolean);
  return namen.length > 8 ? t('auswahlUndWeitere', { namen: namen.slice(0, 6).join(', '), n: zahl(namen.length - 6) }) : namen.join(', ');
}
// Bis zu fünf Auswahlen mit Namen. Eine davon gilt (gemerktId): Von ihr spricht der Text, sie ersetzt „Auswahl neu merken“ und holt „Gemerkte Auswahl zeigen“.
const AUSWAHLEN = 5;
const gemerktRoh = () => zustand.auswahlen.find((x) => x.id === zustand.gemerktId) ?? zustand.auswahlen[0] ?? null;
const gemerktSicht = () => (gemerktRoh() ? bereinigt(filterAus(gemerktRoh())) : null);
// Ist die jetzige Auswahl als irgendeine der gemerkten gesichert? Dann geht beim Leeren oder Wechseln nichts verloren.
const istGemerkt = (f) => zustand.auswahlen.some((x) => wahlGleich(f, bereinigt(filterAus(x))));
const auswahlenSichern = () => speicher.einstellungSchreiben('auswahlen', { liste: zustand.auswahlen, aktiv: gemerktRoh()?.id ?? null });
const jetzigeRoh = () => { const roh = filterRoh(zustand.filter); delete roh.ohneGefundene; return roh; };
// Die geltende Auswahl mit der jetzigen überschreiben; gibt es noch keine, entsteht die erste
async function merkeJetzt() {
  const alt = gemerktRoh(); const neu = { ...jetzigeRoh(), id: alt?.id ?? `a${Date.now().toString(36)}`, name: alt?.name ?? t('auswahlName', { n: 1 }) };
  zustand.auswahlen = alt ? zustand.auswahlen.map((x) => (x.id === alt.id ? neu : x)) : [neu]; zustand.gemerktId = neu.id;
  await auswahlenSichern();
}
async function auswahlMerken() {
  if (gemerktRoh() && !confirm(t('auswahlErsetzen'))) return;
  await merkeJetzt(); allesZeichnen();
}
// Die jetzige Auswahl zusätzlich merken, mit eigenem Namen
async function auswahlNeu() {
  if (zustand.auswahlen.length >= AUSWAHLEN) return;
  const name = prompt(t('auswahlNameFrage'), t('auswahlName', { n: zustand.auswahlen.length + 1 }))?.trim().slice(0, 30);
  if (!name) return;
  const neu = { ...jetzigeRoh(), id: `a${Date.now().toString(36)}`, name };
  zustand.auswahlen = [...zustand.auswahlen, neu]; zustand.gemerktId = neu.id;
  await auswahlenSichern(); allesZeichnen();
}
async function auswahlUmbenennen() {
  const alt = gemerktRoh(); const name = alt && prompt(t('auswahlNameFrage'), alt.name)?.trim().slice(0, 30);
  if (!name) return;
  zustand.auswahlen = zustand.auswahlen.map((x) => (x.id === alt.id ? { ...x, name } : x));
  await auswahlenSichern(); allesZeichnen();
}
async function auswahlLoeschen() {
  const alt = gemerktRoh();
  if (!alt || !confirm(t('auswahlLoeschenFrage', { name: alt.name }))) return;
  zustand.auswahlen = zustand.auswahlen.filter((x) => x.id !== alt.id); zustand.gemerktId = zustand.auswahlen[0]?.id ?? null;
  await auswahlenSichern(); allesZeichnen();
}
// Eine der gemerkten Auswahlen wählen (Knopf in der Platte, Liste im Vollbild der Karte): Sie gilt und kommt auf die Karte
async function auswahlWaehlen(id) {
  const vorher = gemerktRoh()?.id ?? null; zustand.gemerktId = id;
  const gem = gemerktSicht();
  if (gem && wahlZahl(gem) && !wahlGleich(zustand.filter, gem) && !(await auswahlZeigen())) zustand.gemerktId = vorher;
  await auswahlenSichern(); allesZeichnen();
}
async function auswahlZeigen() {
  const gem = gemerktSicht(); if (!gem) return false;
  // eine jetzige Auswahl, die nicht gemerkt ist, ginge verloren: vorher fragen
  if (wahlZahl(zustand.filter) && !istGemerkt(zustand.filter) && !confirm(t('auswahlZeigenFrage'))) return false;
  gem.ohneGefundene = zustand.filter.ohneGefundene; zustand.filter = gem;
  for (const id of gem.arten) zustand.artOffen.add(artMit(id).gruppe);
  for (const id of gem.sammeln) zustand.sammelOffen.add(fundKat(id).gruppe);
  // Suchtreffer und Ausschnitt der Einzelsuche weg, damit man die Auswahl auch sieht
  zustand.gesucht.clear(); markierungWeg(k); k.karte.closePopup(); $('#suche').value = '';
  await filterGeaendert(); ganzeKarte(k);
  return true;
}
async function auswahlLeeren() {
  const gem = gemerktSicht(); const an = wahlZahl(zustand.filter);
  // nichts gemerkt: die jetzige Auswahl vor dem Leeren von selbst merken; anderes gemerkt: fragen, weil die jetzige verloren ginge
  if (an && !gemerktRoh()) await merkeJetzt();
  else if (an && gem && !istGemerkt(zustand.filter) && !confirm(t('auswahlLeerenFrage'))) return;
  filterLeeren(); zustand.filter.sammeln.clear(); zustand.filter.leer = true; zustand.gesucht.clear(); markierungWeg(k); k.karte.closePopup(); $('#suche').value = '';
  await filterGeaendert();
}
// Ein Filter der Orte (County, Kategorie, Art) holt die Orte nach „Alles leeren“ zurück, eine Fundort-Art nicht
const wechsel = (menge, id) => { if (menge.has(id)) menge.delete(id); else menge.add(id); if (menge !== zustand.filter.sammeln) zustand.filter.leer = false; filterGeaendert(); };
const filterLeeren = () => { zustand.filter.countys.clear(); zustand.filter.kategorien.clear(); zustand.filter.arten.clear(); zustand.filter.versteck = false; zustand.filter.leer = false; };

function kartenTabZeichnen(pins, ziele, community, fs) {
  const ziel = ziele[0] ?? null; const rundeAn = Boolean(zustand.runde);
  const p = aktiv(); const { karte, orte, checkliste, fundorte } = zustand.daten; const f = zustand.filter;
  const z = zaehlen(pins, p, f); const cl = checklisteStand(checkliste, p, ausHaken); const ms = missionsStand(p);
  const fundAlle = fundEigene(); const fundFertig = fundAlle.filter((x) => istGefunden(p, x.id)).length;
  $('#uebersicht').replaceChildren(
    gurt(`${z.gefunden} / ${z.gesamt}`, z.gesamt ? z.gefunden / z.gesamt : 0, t('orte')),
    gurt(`${zahl(fundFertig)} / ${zahl(fundAlle.length)}`, fundAlle.length ? fundFertig / fundAlle.length : 0, t('fundorte')),
    gurt(`${cl.erfuellt} / ${cl.gesamt}`, cl.prozent / 100, t('zeilen')),
    gurt(`${ms.fertig} / ${ms.gesamt}`, ms.gesamt ? ms.fertig / ms.gesamt : 0, t('missionen')));
  $('#zuletzt').replaceChildren(zuletztTeil());
  $('#county-fund').replaceChildren(countyTafel(fs));
  // Meine Auswahl: merken, leeren, wieder holen
  const gem = gemerktSicht(); const gemZahl = gem ? wahlZahl(gem) : 0; const gleich = Boolean(gem) && wahlGleich(f, gem); const wahl = wahlZahl(f);
  $('#auswahl').replaceChildren(...[
    el('p', { class: 'leise-text', 'data-fokus': 'auswahl-text', text: !gem ? t('auswahlKeine') : !gemZahl ? t('auswahlVerdeckt') : t(gleich ? 'auswahlGemerktAn' : 'auswahlGemerkt', { teile: wahlNamen(gem) }) }),
    f.leer ? el('p', { class: 'leise-text', 'data-fokus': 'auswahl-leer', text: t('auswahlLeer') }) : null,
    el('div', { class: 'chips' },
      knopf(t(gem && !gleich ? 'auswahlNeuMerken' : 'auswahlMerken'), auswahlMerken, 'knopf leise klein', { 'data-fokus': 'auswahl-merken', disabled: !wahl || gleich }),
      knopf(t('auswahlZeigen'), auswahlZeigen, 'knopf klein', { 'data-fokus': 'auswahl-zeigen', disabled: !gemZahl || gleich }),
      knopf(t('auswahlLeeren'), auswahlLeeren, 'knopf leise klein', { 'data-fokus': 'auswahl-leeren', disabled: f.leer && !wahl && !zustand.gesucht.size })),
    // Mehrere Auswahlen: ein Knopf je gemerkter (Tipp holt sie), darunter neu merken, umbenennen, löschen
    gem ? el('div', { class: 'chips auswahlen', role: 'group', 'aria-label': t('auswahlenLabel') }, zustand.auswahlen.map((x) => chip({ text: x.name, an: x.id === gemerktRoh().id, fokus: `auswahl-slot-${x.id}`, onKlick: () => auswahlWaehlen(x.id) }))) : null,
    gem ? el('div', { class: 'chips' },
      knopf(t('auswahlNeu'), auswahlNeu, 'knopf leise klein', { 'data-fokus': 'auswahl-neu', disabled: !wahl || istGemerkt(f) || zustand.auswahlen.length >= AUSWAHLEN, title: zustand.auswahlen.length >= AUSWAHLEN ? t('auswahlVoll', { n: AUSWAHLEN }) : null }),
      knopf(t('auswahlUmbenennen'), auswahlUmbenennen, 'knopf leise klein', { 'data-fokus': 'auswahl-name' }),
      knopf(t('auswahlLoeschen'), auswahlLoeschen, 'knopf leise klein', { 'data-fokus': 'auswahl-weg' })) : null].filter(Boolean));   // replaceChildren schriebe null sonst als Text
  // dieselben Auswahlen als Liste an der Karte (nur im Vollbild zu sehen, dort ist die Seitenleiste verdeckt)
  const liste = $('#auswahl-karte'); liste.hidden = !zustand.auswahlen.length;
  liste.replaceChildren(new Option(t('auswahlKarteWahl'), '', true, true), ...zustand.auswahlen.map((x) => new Option(x.name, x.id)));
  // Sammelobjekte: je Gruppe aufklappbar, jede Art mit Piktogramm und „abgehakt / alle“. Eine Art einschalten zeigt jeden ihrer Fundorte.
  $('#sammeln-chips').replaceChildren(...fundorte.gruppen.map((g) => {
    const alle = fundorte.kategorien.filter((x) => x.gruppe === g.id && fundorte.fundorte.some((y) => y.kat === x.id));
    const kats = alle.filter((x) => !namenVerborgen(x, fs)); const zu = alle.filter((x) => namenVerborgen(x, fs));
    if (!alle.length) return null;
    const an = kats.filter((x) => f.sammeln.has(x.id)).length;
    return el('details', { class: 'art-gruppe', open: zustand.sammelOffen.has(g.id), ontoggle: (ev) => { if (ev.target.open) zustand.sammelOffen.add(g.id); else zustand.sammelOffen.delete(g.id); } },
      el('summary', { 'data-fokus': `sammelgruppe-${g.id}` }, el('span', { class: 'art-gruppen-name', style: `--ort:var(${g.farbe})`, text: feld(g, 'name') }), el('span', { class: 'zahl', text: an ? t('artenAn', { n: zahl(an), m: zahl(kats.length) }) : zahl(kats.length) })),
      el('div', { class: 'chips' }, kats.map((x) => {
        const sicht = fs.filter((y) => y.kat === x.id); const fertig = sicht.filter((y) => istGefunden(p, y.id)).length;
        const spaeter = sicht.length ? null : verborgenVon(fundorte.fundorte.filter((y) => y.kat === x.id));
        return chip({ text: feld(x, 'name'), an: f.sammeln.has(x.id), fund: x, anzahl: spaeter ? t('abKapKurz', { k: spaeter.k }) : `${zahl(fertig)}/${zahl(sicht.length)}`, fokus: `fund-${x.id}`, onKlick: () => wechsel(f.sammeln, x.id) });
      })),
      zu.length ? el('p', { class: 'leise-text', 'data-fokus': `sammelgruppe-${g.id}-zu`, text: t('fundArtenVerborgen', { n: zahl(zu.length), k: Math.min(...zu.map((x) => verborgenVon(fundorte.fundorte.filter((y) => y.kat === x.id))?.k ?? 5)) }) }) : null);
  }).filter(Boolean),
  ...fundorte.kategorien.filter((x) => f.sammeln.has(x.id)).map((x) => fundListe(nachArtSortiert(fs.filter((y) => y.kat === x.id)), `k-${x.id}`, t('fundListeArt', { name: feld(x, 'name') }), verborgenVon(fundorte.fundorte.filter((y) => y.kat === x.id)), feld(x, 'name'))).filter(Boolean),
  el('div', { class: 'chips' },
    chip({ text: t('ohneGefundene'), an: f.ohneGefundene, fokus: 'fund-ohne', onKlick: () => { f.ohneGefundene = !f.ohneGefundene; filterGeaendert(); } }),
    f.sammeln.size ? knopf(t('sammelnAus'), () => { f.sammeln.clear(); filterGeaendert(); }, 'knopf leise klein', { 'data-fokus': 'fund-aus' }) : null));

  const je = zaehlenJeCounty(pins.filter((x) => passtZumFilter(x, { kategorien: f.kategorien, arten: f.arten, versteck: f.versteck })), p);
  $('#county-chips').replaceChildren(...karte.countys.map((c) => chip({
    text: c.name, an: f.countys.has(c.id), farbe: c.farbe, fokus: `county-${c.id}`,
    anzahl: `${je[c.id]?.gefunden ?? 0}/${je[c.id]?.gesamt ?? 0}`, onKlick: () => wechsel(f.countys, c.id)
  })));
  $('#kategorien-chips').replaceChildren(...orte.kategorien.filter((x) => !(zustand.spoilerfrei && x.spoiler)).map((x) => chip({
    text: `${x.zeichen} · ${feld(x, 'name')}`, an: f.kategorien.has(x.id), fokus: `kat-${x.id}`, onKlick: () => wechsel(f.kategorien, x.id)
  })), chip({ text: t('versteckChip'), an: f.versteck, fokus: 'kat-versteck', onKlick: () => { f.versteck = !f.versteck; f.leer = false; filterGeaendert(); } }));
  // Arten: je Gruppe aufklappbar, jede Art mit ihrem Piktogramm und der Zahl ihrer Orte (im gewählten County)
  const jeArt = new Map();
  for (const o of [...pins, ...community]) if (!f.countys.size || f.countys.has(o.county)) for (const a of o.artIds ?? []) jeArt.set(a, (jeArt.get(a) ?? 0) + 1);
  $('#arten-chips').replaceChildren(...ART_GRUPPEN.map((g) => {
    const arten = ARTEN.filter((a) => a.gruppe === g.id && (jeArt.get(a.id) || f.arten.has(a.id)));
    if (!arten.length) return null;
    const an = arten.filter((a) => f.arten.has(a.id)).length;
    return el('details', { class: 'art-gruppe', open: zustand.artOffen.has(g.id), ontoggle: (ev) => { if (ev.target.open) zustand.artOffen.add(g.id); else zustand.artOffen.delete(g.id); } },
      el('summary', { 'data-fokus': `artgruppe-${g.id}` }, el('span', { class: 'art-gruppen-name', style: `--ort:var(${g.farbe})`, text: feld(g, 'name') }), el('span', { class: 'zahl', text: an ? t('artenAn', { n: zahl(an), m: zahl(arten.length) }) : zahl(arten.length) })),
      el('div', { class: 'chips' }, arten.map((a) => chip({ text: feld(a, 'name'), an: f.arten.has(a.id), art: a.id, anzahl: zahl(jeArt.get(a.id) ?? 0), fokus: `art-${a.id}`, onKlick: () => wechsel(f.arten, a.id) }))));
  }).filter(Boolean));
  $('#filter-alle').hidden = !f.leer && !f.countys.size && !f.kategorien.size && !f.arten.size && !f.versteck;

  const box = $('#ziel-inhalt'); box.replaceChildren();
  if (!ziel) { box.append(el('p', { class: 'leise-text', text: t('zielLeer') })); return; }
  const pin = ziel.pin;
  box.append(el('p', { class: 'ziel-name', text: pin.name }),
    el('p', { class: 'leise-text', text: `${county(pin.county)?.name ?? t('ohneCounty')} · ${t('planquadrat')} ${planquadrat(pin.x, pin.y, karte.gitter)}` }),
    ziel.abstand != null
      ? el('p', { class: 'ziel-abstand', text: `${entfernungText(ziel.abstand, karte.meter_je_einheit, sprache)} (${t('luftlinie')})` })
      : el('p', { class: 'leise-text', text: t('zielOhnePosition') }),
    el('div', { class: 'reihe' }, knopf(t('zielZeigen'), () => hinfliegen(k, pin), 'knopf', { 'data-fokus': 'ziel-zeigen' }), knopf(t('abhaken'), () => abhaken(pin.id), 'knopf leise', { 'data-fokus': 'ziel-haken' }),
      knopf(t('zufall'), zufallsziel, 'knopf leise', { 'data-fokus': 'ziel-zufall', title: t('zufallTitel') }),
      knopf(t(rundeAn ? 'rundeNeu' : 'rundePlanen'), rundeStarten, 'knopf leise', { 'data-fokus': 'runde-planen', title: t('rundeTitel', { n: RUNDE_HALTE }) }),
      rundeAn ? knopf(t('rundeEnde'), rundeBeenden, 'knopf leise', { 'data-fokus': 'runde-ende' }) : null),
    rundeAn ? el('p', { class: 'leise-text', 'data-fokus': 'runde-hinweis', text: t('rundeHinweis') }) : null,
    // Die nächsten Ziele oder die Halte der Runde als Liste: abhaken oder antippen, die Karte öffnet den Punkt
    ziele.length > 1 || rundeAn ? el('details', { class: 'unterliste fund-liste', open: rundeAn ? zustand.rundeOffen : zustand.zielListeOffen, ontoggle: (ev) => { if (rundeAn) zustand.rundeOffen = ev.target.open; else zustand.zielListeOffen = ev.target.open; } },
      el('summary', { 'data-fokus': 'ziel-liste', text: rundeAn ? t('rundeListe', { n: zahl(ziele.length), weg: entfernungText(rundeLaenge(ziele.map((x) => x.pin), zustand.position), karte.meter_je_einheit, sprache) }) : t('zielListe', { n: zahl(ziele.length) }) }),
      el('ul', { class: 'missionen eintraege fund-reihen' }, ziele.map(({ pin: x, abstand }) => el('li', { class: 'fund-reihe' },
        el('input', { type: 'checkbox', 'aria-label': x.name, 'data-fokus': `zh-${x.id}`, onchange: () => abhaken(x.id) }),
        el('button', { type: 'button', class: 'fund-name', 'aria-label': t('fundNameKarte', { name: x.name }), 'data-fokus': `zk-${x.id}`, onclick: () => zielOeffnen(x) },
          el('span', { class: 'eintrag-name', text: x.name }),
          el('span', { class: 'leise-text', text: [abstand != null ? `${rundeAn ? '+ ' : ''}${entfernungText(abstand, karte.meter_je_einheit, sprache)}` : null, county(x.county)?.name ?? t('ohneCounty'), planquadrat(x.x, x.y, karte.gitter)].filter(Boolean).join(' · ') })))))) : null);
}

// ---------- Rundenplaner ----------
// Die Halte der laufenden Runde in Reihenfolge: was noch offen und (mit dem jetzigen Filter und Spoilerschutz) zu sehen ist
function rundeHalte(p) {
  if (!zustand.runde) return [];
  const nachId = new Map(zielQuelle.pins.filter((x) => passtZumFilter(x, zielQuelle.filter)).map((x) => [x.id, x]));
  return zustand.runde.map((id) => nachId.get(id)).filter((x) => x && !istGefunden(p, x.id));
}
async function rundeStarten() {
  const halte = rundePlanen(zielQuelle.pins, aktiv(), zielQuelle.filter, zustand.position);
  zustand.runde = halte.length ? halte.map((x) => x.id) : null; zustand.rundeOffen = true;
  await speicher.einstellungSchreiben('runde', zustand.runde); allesZeichnen();
  if (halte.length) { k.karte.closePopup(); karteInsBild(); ausschnittZeigen(k, [zustand.position, ...halte].filter(Boolean)); }
}
async function rundeBeenden() { zustand.runde = null; await speicher.einstellungSchreiben('runde', null); allesZeichnen(); }

// ---------- Neu seit dem letzten Besuch ----------
// Platte ganz oben im Reiter Karte, nur wenn es etwas Neues gibt; „Gelesen“ räumt sie weg, bis der nächste Stand etwas bringt
function neuZeichnen() {
  const neu = neuheiten(zustand.daten.neu.eintraege, zustand.neuGesehen);
  document.querySelector('#neu-platte')?.remove();
  if (!neu.length) return;
  const gelesen = async () => { zustand.neuGesehen = neuStand(zustand.daten.neu.eintraege); await speicher.einstellungSchreiben('neuGesehen', zustand.neuGesehen); allesZeichnen(); };
  const arten = [...new Set(neu.flatMap((e) => e.arten ?? []))].filter((id) => fundSicht().some((x) => x.kat === id));
  const zeigen = async () => {
    for (const id of arten) { zustand.filter.sammeln.add(id); zustand.sammelOffen.add(fundKat(id).gruppe); }
    await filterGeaendert(); k.karte.closePopup(); karteInsBild(); ausschnittZeigen(k, fundSicht().filter((x) => arten.includes(x.kat)));
  };
  $('#tab-karte').prepend(el('section', { class: 'platte neu-platte', id: 'neu-platte' },
    el('h2', { text: t('neuKopf') }),
    el('ul', { class: 'neu-liste' }, neu.map((e) => el('li', {}, el('span', { class: 'leise-text', text: `${datumKurz(e.datum)} ` }), feld(e, 'text')))),
    el('div', { class: 'reihe' },
      arten.length ? knopf(t('neuZeigen'), zeigen, 'knopf', { 'data-fokus': 'neu-zeigen' }) : null,
      knopf(t('neuGelesen'), gelesen, 'knopf leise', { 'data-fokus': 'neu-gelesen' }))));
}

// Nächstes Ziel und seine Nachbarn: höchstens so viele stehen in der Liste
const ZIELE = 10;
let zielQuelle = { pins: [], filter: null };
function zielOeffnen(pin) { karteInsBild(); if (!pinOeffnen(k, pin.id)) hinfliegen(k, pin); }
// Zufallsziel: irgendein offener Punkt aus dem, was gerade eingeschaltet ist
function zufallsziel() {
  const offen = naechsteOffene(zielQuelle.pins, aktiv(), zielQuelle.filter, null, Infinity);
  if (offen.length) zielOeffnen(offen[Math.floor(Math.random() * offen.length)].pin);
}

// ---------- Zuletzt abgehakt ----------
// Name und Art zu jeder ID, die einen Haken tragen kann und gerade zu sehen ist (Spoilerfrei verbirgt den Rest auch hier)
function hakenVerzeichnis() {
  const d = zustand.daten; const st = stand(); const v = new Map();
  for (const x of fundSicht()) if (!x.zweit) v.set(x.id, { name: fundName(x), art: feld(fundKat(x.kat), 'name') });
  for (const x of sichtbarePins()) v.set(x.id, { name: x.name, art: x.kat === 'eigen' ? t('t_pin') : feld(kategorie(x.kat), 'name') });
  const texte = { mission: t('mission'), geschwaerzt: t('geschwaerzt'), sprache };
  for (const kap of d.missionen.kapitel) for (const m of kap.missionen) v.set(m.id, { name: missionsName(m, kap, zustand.spoilerfrei, texte, st), art: t('mission') });
  for (const b of d.nachschlagen.bereiche) for (const e of nachschlagenSicht(d.nachschlagen, b.id, zustand.spoilerfrei, st).sichtbar) v.set(e.id, { name: unterName(e), art: feld(b, 'name') });
  for (const e of d.erfolge.erfolge) { const sicht = erfolgSicht(e, sprache, zustand.spoilerfrei, st); if (!sicht.zu) v.set(e.id, { name: sicht.name, art: ZUSATZ_BEREICHE.find((b) => b.id === 'erfolge')[`name_${sprache}`] }); }
  for (const g of d.checkliste.gruppen) for (const z of g.zeilen) if (z.art === 'haken') v.set(z.id, { name: feld(z, 'name'), art: t('tabListe') });
  for (const c of d.cheats.cheats) v.set(c.id, { name: c.name, art: 'Cheat' });
  for (const f of sichtbareFahrzeuge()) if (fzZaehlt(f)) v.set(f.id, { name: fzNameKurz(f), art: feld(ZUSATZ_BEREICHE.find((b) => b.id === 'fahrzeuge'), 'name') });
  return v;
}
const zeitText = (ms) => new Date(ms).toLocaleString(sprache === 'de' ? 'de-DE' : 'en-GB', new Date(ms).toDateString() === new Date().toDateString() ? { hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const ZULETZT = 20;
function zuletztTeil() {
  const alle = zuletztAbgehakt(aktiv(), Infinity);
  if (!alle.length) return el('p', { class: 'leise-text', text: t('zuletztLeer') });
  const merken = (ev) => { const auf = ev.target.open; if (auf !== zustand.zuletztOffen) { zustand.zuletztOffen = auf; if (auf) allesZeichnen(); } };
  // Die Zeilen entstehen erst beim Aufklappen: das Verzeichnis der Namen kostet bei jedem Neuzeichnen sonst unnötig Zeit
  if (!zustand.zuletztOffen) return el('details', { class: 'unterliste fund-liste', ontoggle: merken }, el('summary', { 'data-fokus': 'zuletzt', text: t('zuletztKopf') }));
  const v = hakenVerzeichnis(); const liste = alle.filter((x) => v.has(x.id)).slice(0, ZULETZT);
  return el('details', { class: 'unterliste fund-liste', open: true, ontoggle: merken }, el('summary', { 'data-fokus': 'zuletzt', text: t('zuletztKopf') }),
    el('ul', { class: 'missionen eintraege fund-reihen' }, liste.map((x) => el('li', { class: 'fund-reihe' },
      el('span', { class: 'fund-name ruhig' }, el('span', { class: 'eintrag-name', text: v.get(x.id).name }), el('span', { class: 'leise-text', text: `${v.get(x.id).art} · ${zeitText(x.zeit)}` })),
      knopf(t('rueckgaengig'), () => abhaken(x.id, true), 'knopf leise klein', { 'data-fokus': `zr-${x.id}`, 'aria-label': `${t('rueckgaengig')}: ${v.get(x.id).name}` })))));
}

// Kurze Meldung nach einem Haken, mit Rückgängig; verschwindet von selbst. Im Vollbild der Karte sitzt sie in der Karte, sonst unten auf der Seite.
let meldungUhr;
function meldung(text, rueck) {
  const e = $('#meldung'); const rahmen = $('.karte-rahmen');
  (rahmen.classList.contains('voll') ? rahmen : document.body).append(e);
  e.replaceChildren(el('span', { text }), rueck ? knopf(t('rueckgaengig'), () => { e.hidden = true; rueck(); }, 'knopf leise klein') : null);
  e.hidden = false; clearTimeout(meldungUhr); meldungUhr = setTimeout(() => { e.hidden = true; }, 7000);
}

// ---------- Fundorte je County ----------
// Tafel unter den County-Knöpfen: je County abgehakt und gesamt, aufgeklappt nach Art. Ein Tipp auf eine Art zeigt ihre Fundorte in diesem County.
function countyTafel(fs) {
  const { karte, fundorte } = zustand.daten;
  if (!zustand.countyTafel) return el('details', { class: 'unterliste county-tafel', ontoggle: (ev) => { if (ev.target.open) { zustand.countyTafel = true; allesZeichnen(); } } }, el('summary', { 'data-fokus': 'county-tafel', text: t('countyFund') }));
  const je = fundorteJeCounty(fundorte.fundorte, fs, aktiv());
  return el('details', { class: 'unterliste county-tafel', open: true, ontoggle: (ev) => { if (!ev.target.open) zustand.countyTafel = false; } }, el('summary', { 'data-fokus': 'county-tafel', text: t('countyFund') }),
    karte.countys.map((c) => {
      const s = je[c.id] ?? { gesamt: 0, fertig: 0, verborgen: 0, arten: {} };
      return el('details', { class: 'kapitel', open: zustand.countyOffen.has(c.id), ontoggle: (ev) => { if (ev.target.open) zustand.countyOffen.add(c.id); else zustand.countyOffen.delete(c.id); } },
        el('summary', { 'data-fokus': `ct-${c.id}` }, el('span', { class: 'kapitel-name' }, el('span', { class: 'county-farbe', style: `--ort:var(${c.farbe})`, 'aria-hidden': 'true' }), c.name),
          el('span', { class: 'zahl', text: `${zahl(s.fertig)} / ${zahl(s.gesamt)}` })),
        gurt(t('countyOffen', { n: zahl(s.gesamt - s.fertig) }), s.gesamt ? s.fertig / s.gesamt : 0, null),
        el('div', { class: 'chips' }, fundorte.kategorien.filter((x) => s.arten[x.id]).map((x) => chip({
          text: feld(x, 'name'), an: zustand.filter.sammeln.has(x.id) && zustand.filter.countys.has(c.id) && zustand.filter.countys.size === 1, fund: x,
          anzahl: `${zahl(s.arten[x.id].fertig)}/${zahl(s.arten[x.id].gesamt)}`, fokus: `ct-${c.id}-${x.id}`, onKlick: () => countyArtZeigen(c.id, x.id)
        }))),
        s.verborgen ? el('p', { class: 'leise-text', text: t('countyFundVerborgen', { n: zahl(s.verborgen) }) }) : null);
    }));
}
async function countyArtZeigen(countyId, katId) {
  const f = zustand.filter;
  f.countys = new Set([countyId]); f.sammeln.add(katId); zustand.sammelOffen.add(fundKat(katId).gruppe);
  await filterGeaendert();
  k.karte.closePopup(); karteInsBild(); ausschnittZeigen(k, fundSicht().filter((x) => x.kat === katId && x.county === countyId));
}

// ---------- 100-%-Liste ----------
function listeZeichnen() {
  const p = aktiv(); const { checkliste } = zustand.daten; const cl = checklisteStand(checkliste, p, ausHaken);
  const teile = [gurt(`${cl.erfuellt} / ${cl.gesamt}`, cl.prozent / 100, `${t('zeilen')}: ${cl.erfuellt} ${t('erfuellt')}`)];
  for (const g of checkliste.gruppen) {
    teile.push(el('h3', { class: 'unterkopf', text: feld(g, 'name') }));
    for (const z of g.zeilen) teile.push(zeileZeichnen(z, p));
  }
  teile.push(el('p', { class: 'leise-text', text: feld(checkliste, 'hinweis') }));
  teile.splice(1, 0, el('div', { class: 'reihe' }, knopf(t('drucken'), listeDrucken, 'knopf leise klein', { 'data-fokus': 'liste-drucken' })));
  $('#liste-inhalt').replaceChildren(...teile);
}

function zeileZeichnen(z, p) {
  const s = zeileStand(z, p, ausHaken(z.id)); const geld = z.art === 'geld';
  // Zeilen mit Fundorten: Liste mit Namen statt Plus und Minus, der Zähler folgt den Haken
  const fundAlle = fundorteZurZeile(zustand.daten.fundorte, z.id);
  const sicht = sichtbareHinweise(z, zustand.spoilerfrei, stand());
  const hinweis = [...sicht.teile.map((h) => h[sprache] ?? h.de), sicht.spaeter ? t('zeileSpaeter', { n: sicht.spaeter }) : null].filter(Boolean).join(' ');
  const unter = sicht.unterliste.length
    ? el('details', { class: 'unterliste', open: zustand.offeneZeile === z.id, ontoggle: (e) => { if (e.target.open) zustand.offeneZeile = z.id; else if (zustand.offeneZeile === z.id) zustand.offeneZeile = null; } },
      el('summary', { text: t('unterliste', { n: zahl(sicht.unterliste.length) }) }),
      el('ul', {}, sicht.unterliste.map((u) => el('li', {}, el('span', { class: 'treffer-name', text: u.anzahl != null ? `${unterName(u)} (${zahl(u.anzahl)})` : unterName(u) }), feld(u, 'info') ? el('span', { class: 'leise-text', text: ` ${feld(u, 'info')}` }) : null))))
    : null;
  const setzen = async (wert) => { await profilSichern(setzeZaehler(aktiv(), z.id, wert, Date.now(), geld ? 99999999 : (z.vorhanden ?? 9999))); allesZeichnen(); };
  let bedienung;
  if (fundAlle.length) {
    const vonHand = zaehlerWert(p, z.id); const haken = ausHaken(z.id);
    bedienung = el('div', {},
      el('p', { class: 'leise-text', text: t(ZEILE_ZAEHLT[z.id].sets ? 'zaehltSets' : 'zaehltHaken', { n: zahl(haken) }) }),
      fundListe(nachArtSortiert(fundorteZurZeile(zustand.daten.fundorte, z.id, fundSicht())), `z-${z.id}`, null, verborgenVon(fundAlle), feld(z, 'name')),
      vonHand > haken ? el('p', { class: 'leise-text' }, t('vonHand', { n: zahl(vonHand) }), ' ', knopf(t('vonHandLoeschen'), () => setzen(0), 'knopf leise klein', { 'data-fokus': `z-${z.id}-hand` })) : null);
  } else if (z.art === 'haken') {
    bedienung = knopf(s.erfuellt ? `✓ ${t('erledigt')}` : t('abhaken'), () => abhaken(z.id), s.erfuellt ? 'knopf leise' : 'knopf', { 'aria-pressed': String(s.erfuellt), 'data-fokus': `z-${z.id}` });
  } else {
    const schritt = geld ? 5000 : 1;
    bedienung = el('div', { class: 'stepper' },
      knopf('−', () => setzen(s.wert - schritt), 'knopf leise rund', { 'aria-label': `${feld(z, 'name')}: ${t('weniger')}`, 'data-fokus': `z-${z.id}-minus` }),
      el('input', { type: 'number', min: '0', inputmode: 'numeric', value: String(s.wert), 'aria-label': `${feld(z, 'name')}: ${t('stand')}`, 'data-fokus': `z-${z.id}-feld`, onchange: (e) => setzen(e.target.value) }),
      knopf('+', () => setzen(s.wert + schritt), 'knopf rund', { 'aria-label': `${feld(z, 'name')}: ${t('mehr')}`, 'data-fokus': `z-${z.id}-plus` }));
  }
  const ziel = geld ? `${zahl(s.wert)} / ${zahl(z.noetig)} $` : z.art === 'haken' ? (s.erfuellt ? t('erledigt') : t('offen')) : `${zahl(s.wert)} / ${zahl(z.noetig)}`;
  const zusatz = z.vorhanden != null && z.vorhanden !== z.noetig ? ` (${zahl(z.vorhanden)} ${t('imSpiel')})` : '';
  return el('div', { class: `zeile${s.erfuellt ? ' erfuellt' : ''}`, 'data-zeile': z.id },
    el('div', { class: 'zeile-kopf' }, el('span', { class: 'zeile-name', text: `${s.erfuellt ? '✓ ' : ''}${feld(z, 'name')}` }), el('span', { class: 'zeile-zahl', text: ziel + zusatz })),
    hinweis ? el('p', { class: 'leise-text', text: hinweis }) : null, unter, aufKarteKnopf(ARTEN_ZU[z.id]), fundAlle.length ? null : fundKnopf(fundZu(null, z.id)),
    bezugReihe(z.id, { ohne: new Set(fundAlle.map((x) => x.id)) }),
    LISTE_ZU[z.id] ? el('div', { class: 'reihe' }, el('p', { class: 'leise-text', text: t('zaehltHaken', { n: zahl(listenHaken(z.id)) }) }), knopf(t('zurListe'), () => listeZeigen(LISTE_ZU[z.id]), 'knopf leise klein', { 'data-fokus': `z-${z.id}-liste` })) : null,
    bedienung);
}

// ---------- Druckansicht ----------
// Schlichte Fassung für Papier: füllt #druck (nur im Druck sichtbar, css/app.css) und ruft den Druckdialog des Browsers.
function drucken(titel, teile) {
  $('#druck').replaceChildren(el('h1', { text: titel }), ...teile,
    el('p', { class: 'druck-fuss', text: t('druckFuss', { name: aktiv().name, tag: datum(new Date().toISOString().slice(0, 10)) }) }));
  print();
}
function listeDrucken() {
  const p = aktiv(); const st = stand();
  drucken(t('listeKopf'), zustand.daten.checkliste.gruppen.flatMap((g) => [el('h2', { text: feld(g, 'name') }), el('ul', {}, g.zeilen.map((z) => {
    const s = zeileStand(z, p, ausHaken(z.id)); const sicht = sichtbareHinweise(z, zustand.spoilerfrei, st);
    const wert = z.art === 'haken' ? '' : ` · ${zahl(s.wert)} / ${zahl(z.noetig)}${z.art === 'geld' ? ' $' : ''}`;
    return el('li', { class: s.erfuellt ? 'an' : null }, el('strong', { text: `${feld(z, 'name')}${wert}` }), el('span', { text: sicht.teile.map((h) => h[sprache] ?? h.de).join(' ') }));
  }))]));
}
// Die offenen Fundorte einer Art, je Untergruppe, mit Lage und Hinweis; Lösungen (Codes) kommen nicht aufs Papier
function fundDrucken(kat) {
  const p = aktiv(); const offen = fundorteSortiert(fundSicht().filter((x) => x.kat === kat.id && !istGefunden(p, x.id)), kat);
  const teile = []; let liste; let vorige;
  for (const x of offen) {
    if (!liste || x.untergruppe !== vorige) { const ug = fundUnter(x); if ((kat.untergruppen?.length ?? 0) > 1) teile.push(el('h2', { text: ug ? feld(ug, 'name') : t('fundOhneGruppe') })); liste = el('ul', {}); teile.push(liste); vorige = x.untergruppe; }
    liste.append(el('li', {}, el('strong', { text: fundName(x) }), el('span', { text: [feld(x, 'lage'), feld(x, 'hinweis')].filter(Boolean).join(' ') })));
  }
  drucken(t('druckOffeneKopf', { name: feld(kat, 'name'), n: zahl(offen.length) }), teile);
}

// ---------- Nachschlagen ----------
// Bereiche wie im Ingame-Menü Fortschritt (Ausrüstung, Sammlung, Aktivitäten, Herausforderungen), dazu Fluchtwissen.
// Abhaken je Durchgang; Spoilerfrei verbirgt Einträge, die erst nach dem eigenen Kapitel kommen.
// Fahrzeuge und Radio sind eigene Bereiche ohne Haken; ihre Daten stehen in data/fahrzeuge.json und data/radio.json.
// Erfolge (data/erfolge.json) haben Haken je Durchgang wie die Einträge hier.
const ZUSATZ_BEREICHE = [{ id: 'fahrzeuge', name_de: 'Fahrzeuge', name_en: 'Vehicles' }, { id: 'radio', name_de: 'Radio', name_en: 'Radio' }, { id: 'erfolge', name_de: 'Erfolge', name_en: 'Achievements' }, { id: 'merkliste', name_de: '★ Merkliste', name_en: '★ Watchlist' }];
const FUND_BEREICH = { id: 'fundorte', name_de: 'Fundorte', name_en: 'Locations' };
const nachBereiche = () => {
  const b = zustand.daten.nachschlagen.bereiche; const i = b.findIndex((x) => x.id === 'sammlung') + 1;
  return [...b.slice(0, i), FUND_BEREICH, ...b.slice(i), ...ZUSATZ_BEREICHE];
};
// Knopf zur Zeile der 100-%-Liste, zu der ein Eintrag, eine Gruppe oder ein Erfolg gehört
const zeilenKnopf = (zid) => {
  const z = zustand.daten.checkliste.gruppen.flatMap((g) => g.zeilen).find((x) => x.id === zid);
  return z ? knopf(t('nachZeile', { name: feld(z, 'name') }), () => zeileZeigen(zid), 'knopf leise klein') : null;
};
// Fundort-Arten zu einer Gruppe oder einem Eintrag von Nachschlagen (Feld nach der Kategorie) oder zu einer Zeile der 100-%-Liste (Feld zeile)
function fundZu(nachId, zeileId) {
  const ids = zustand.daten.fundorte.kategorien.filter((x) => (x.nach ?? []).includes(nachId) || (zeileId && x.zeile === zeileId)).map((x) => x.id);
  return ids.length ? ids : null;
}
// Fundorte unter einem Eintrag von Nachschlagen: die ganze Art, wenn sie den Eintrag selbst nennt (bei den Playlists nur deren Plakate),
// sonst die Untergruppe oder der Fundort, der wie der Eintrag heißt (Kartenset, Wrack, WAiNK-Typ, legendäres Tier, Tierpark)
const NUR_UNTERGRUPPE = { 's-erkundung-05': 'playlist-' };
const kernName = (s) => slugText(s).replace(/^(snapmatic|unique)-/, '');
function fundorteZuEintrag(e, quelle = fundSicht()) {
  const name = kernName(e.name_en ?? e.name);
  return nachArtSortiert(quelle.filter((f) => {
    const nach = fundKat(f.kat)?.nach ?? [];
    if (nach.includes(e.id)) return !NUR_UNTERGRUPPE[e.id] || Boolean(f.untergruppe?.startsWith(NUR_UNTERGRUPPE[e.id]));
    return nach.includes(e.gruppe) && (f.untergruppe === name || kernName(f.name) === name);
  }));
}
// ---------- Bezüge ----------
// Was zusammengehört (js/bezuege.js): Fahrzeug, Waffe oder Tier in der Liste und ihre Fundorte auf der Karte. Die Tafel
// entsteht aus dem, was gerade sichtbar ist (Spoilerfrei), und verfällt wie der Suchindex mit jedem Neuzeichnen.
let bezugTafel = null;
function bezuege() {
  if (bezugTafel) return bezugTafel;
  const ns = zustand.daten.nachschlagen; const st = stand(); const fs = fundSicht();
  const eintraege = ['waffen', 'tierjournal'].flatMap((b) => nachschlagenSicht(ns, b, zustand.spoilerfrei, st).sichtbar);
  bezugTafel = { ...bezuegeBauen({ fahrzeuge: sichtbareFahrzeuge(), fundorte: fs, kategorien: zustand.daten.fundorte.kategorien, eintraege }), orte: new Map(fs.map((x) => [x.id, x])) };
  return bezugTafel;
}
const bezugOrte = (ids) => (ids ?? []).map((id) => bezuege().orte.get(id)).filter(Boolean);
const zeileName = (zid) => { const z = zustand.daten.checkliste.gruppen.flatMap((g) => g.zeilen).find((x) => x.id === zid); return z ? feld(z, 'name') : null; };
// Mehrere Fundorte auf der Karte zeigen, auch aus verschiedenen Arten; ein einzelner geht gleich auf
// (mehrere tragen danach einen Ring wie Suchtreffer, damit sie zwischen den übrigen Punkten auffallen)
const fundeZeigen = async (funde) => {
  await fundZeigen([...new Set(funde.map((x) => x.kat))], funde.length === 1 ? funde[0].id : null, funde.map((x) => x.id));
  if (funde.length > 1) stelleMarkieren(k, funde);
};
// Knöpfe an einem Fundort: zum Datenblatt des Fahrzeugs, zum Eintrag der Waffe oder des Tiers
function fundBezuege(f, machKnopf = knopf, klasse = 'knopf leise klein', vorher) {
  const b = bezuege().fund.get(f.id) ?? { fahrzeuge: [], eintraege: [] };
  const wagen = b.fahrzeuge.slice(0, 3).map((w) => {
    const v = zustand.daten.fahrzeuge.fahrzeuge.find((x) => x.id === w.id);
    return machKnopf(t(w.sicher ? 'bezugDatenblatt' : 'bezugReihe', { name: fzNameKurz(v) }), () => { vorher?.(); fahrzeugZeigen(v); }, klasse);
  });
  const eintraege = b.eintraege.slice(0, 2).map((id) => {
    const e = zustand.daten.nachschlagen.eintraege.find((x) => x.id === id);
    return machKnopf(t('bezugEintrag', { name: unterName(e) }), () => { vorher?.(); eintragZeigen(id); }, klasse);
  });
  return [...wagen, ...eintraege, ...bezugKnoepfe(f.id, { mach: machKnopf, klasse, vorher, ohne: new Set([...b.fahrzeuge.map((w) => w.id), ...b.eintraege]), max: 4 })];
}
// Im Fenster eines Fahrzeugs: seine Plätze auf der Karte, die Zeile in der Fahrzeugliste, die Zeile der 100-%-Liste, Varianten
function fahrzeugBezuege(f) {
  const b = bezuege().fahrzeug.get(f.id); const p = aktiv(); const zu = () => $('#fenster').close();
  const funde = bezugOrte(b?.funde); const reihe = bezugOrte(b?.reihe);
  const varianten = (b?.varianten ?? []).map((id) => sichtbareFahrzeuge().find((x) => x.id === id)).filter(Boolean);
  const liste = (orte) => el('ul', { class: 'missionen eintraege fund-reihen' }, orte.map((x) => el('li', { class: `fund-reihe${istGefunden(p, x.id) ? ' fertig' : ''}` },
    el('button', { type: 'button', class: 'fund-name', 'aria-label': t('fundNameKarte', { name: fundName(x) }), onclick: () => { zu(); fundZeigen([x.kat], x.id); } },
      el('span', { class: 'eintrag-name', text: fundName(x) }), el('span', { class: 'leise-text', text: `${feld(fundKat(x.kat), 'name')} · ${feld(x, 'lage')}` })))));
  return el('div', { class: 'bezuege' },
    el('h3', { class: 'unterkopf', text: t('bezugKopf') }),
    el('p', { class: 'leise-text', text: funde.length ? t('bezugFunde', { n: zahl(funde.length) }) : t('bezugKeinFund') }),
    funde.length ? liste(funde) : null,
    reihe.length ? el('p', { class: 'leise-text', text: t('bezugReiheKopf') }) : null,
    reihe.length ? liste(reihe) : null,
    el('div', { class: 'reihe' },
      funde.length > 1 ? knopf(t('bezugAlleKarte', { n: zahl(funde.length) }), () => { zu(); fundeZeigen(funde); }, 'knopf leise klein') : null,
      knopf(t('bezugFzListe'), () => { zu(); fahrzeugInListe(f); }, 'knopf leise klein'),
      fzZaehlt(f) ? knopf(t('nachZeile', { name: zeileName('fahrzeuge-gescannt') }), () => { zu(); zeileZeigen('fahrzeuge-gescannt'); }, 'knopf leise klein') : null,
      varianten.map((v) => knopf(t(v.standout ? 'bezugVariante' : 'bezugBasis', { name: fzNameKurz(v) }), () => fahrzeugZeigen(v), 'knopf leise klein')),
      // alles Übrige, das dieses Fahrzeug beim Namen nennt: Missionen, Cheats, Erfolge, Orte, Einträge
      bezugKnoepfe(f.id, { ohne: new Set([...(b?.funde ?? []), ...(b?.reihe ?? []), ...(b?.varianten ?? [])]) }),
      merkKnopf(f.id), vergleichKnopf('fz', f.id)));
}
// Ein Fahrzeug in der Liste unter Nachschlagen aufschlagen: Auswahl der Liste zurück auf alle, damit die Zeile sicher da ist
async function fahrzeugInListe(f) {
  zustand.tab = 'nachschlagen'; zustand.nachBereich = 'fahrzeuge'; zustand.nachMarkiert = f.id;
  Object.assign(zustand.fz, { bereich: 'alle', klasse: '', fehlt: false });
  await speicher.einstellungSchreiben('tab', 'nachschlagen'); await speicher.einstellungSchreiben('nachBereich', 'fahrzeuge'); await speicher.einstellungSchreiben('fz', { ...zustand.fz });
  k.karte.closePopup(); allesZeichnen();
  rollHin(document.querySelector(`[data-eintrag="${CSS.escape(f.id)}"]`));
}
// Verknüpfungen an einem Suchtreffer: [Text, Handlung]. Der Tipp auf den Treffer selbst bleibt, was er war.
const TREFFER_LINKS = 5;
function trefferLinks(e) {
  const eigene = trefferLinksEigene(e);
  // Dinge mit ID tragen dazu alles, was sonst noch dazugehört; was die eigenen Knöpfe schon zeigen, fehlt hier
  const ding = e.id && e.art !== 'strasse' && !(e.art === 'zeile' && e.in) && !(e.art === 'pin' && e.kat === 'eigen') ? e.id : null;
  if (!ding) return eigene;
  const b = bezuege(); const schon = new Set([...(b.fahrzeug.get(ding)?.funde ?? []), ...(b.fund.get(ding)?.fahrzeuge.map((w) => w.id) ?? []), ...(b.fund.get(ding)?.eintraege ?? []), ...(b.eintrag.get(ding) ?? []), ...(e.erfolg?.zeile ? [e.erfolg.zeile] : [])]);
  return [...eigene, ...bezugPaare(ding, schon)].slice(0, TREFFER_LINKS);
}
function trefferLinksEigene(e) {
  const karte = (funde) => (funde.length ? [[t('bezugKarte', { n: zahl(funde.length) }), () => fundeZeigen(funde)]] : []);
  if (e.art === 'fahrzeug') return [...karte(bezugOrte(bezuege().fahrzeug.get(e.id)?.funde)), [t('fundInListe'), () => fahrzeugInListe(e.fahrzeug)]];
  if (e.art === 'fund') {
    const b = bezuege().fund.get(e.id); const w = b?.fahrzeuge.find((x) => x.sicher); const v = w && zustand.daten.fahrzeuge.fahrzeuge.find((x) => x.id === w.id);
    const ein = b?.eintraege[0] && zustand.daten.nachschlagen.eintraege.find((x) => x.id === b.eintraege[0]);
    return [v ? [t('bezugDatenblatt', { name: fzNameKurz(v) }), () => fahrzeugZeigen(v)] : null, ein ? [t('bezugEintrag', { name: unterName(ein) }), () => eintragZeigen(ein.id)] : null,
      [t('fundInListe'), () => fundInListe(e.fund)]].filter(Boolean);
  }
  if (e.art === 'nach') { const eigene = fundorteZuEintrag(e.eintrag); return karte(eigene.length ? eigene : bezugOrte(bezuege().eintrag.get(e.id))); }
  if (e.art === 'zeile' && !e.in) { const kats = fundZu(null, e.id); return kats ? karte(fundSicht().filter((x) => kats.includes(x.kat))).map(([text]) => [text, () => fundZeigen(kats)]) : []; }
  if (e.art === 'erfolg' && e.erfolg.zeile && zeileName(e.erfolg.zeile)) return [[t('nachZeile', { name: zeileName(e.erfolg.zeile) }), () => zeileZeigen(e.erfolg.zeile)]];
  return [];
}

// ---------- Gehört dazu, überall ----------
// Alles, was die App beim Namen kennt, ist ein „Ding“ mit Art, Namen und dem Weg dorthin (dinge). Was zusammengehört, kommt
// aus drei Quellen: den Tafeln oben (Fahrzeug, Waffe, Tier und ihre Fundorte), den Nennungen (ein Text nennt ein anderes
// Ding beim Namen, js/bezuege.js) und festen Feldern (Zeile eines Erfolgs, Sortiment eines Waffenladens). Dinge und Texte
// entstehen aus dem, was Spoilerfrei zeigt; darum verrät keine Verknüpfung etwas aus einem späteren Kapitel.
const BEZUG_ARTEN = ['fund', 'ort', 'laden', 'fahrzeug', 'eintrag', 'mission', 'erfolg', 'cheat', 'radio', 'zeile', 'wissen', 'update'];
// Namen aus einem Wort, die auch gewöhnliche Wörter sind („Knife Flights“ sind Messerflüge, kein Messer)
const BEZUG_STOPP = new Set(['knife', 'taxi', 'bus', 'shuttle', 'dump', 'ambulance', 'neon']);
let dingTafel = null; let nennTafel = null; let nennStand = '';
const fensterZu = () => { if ($('#fenster').open) $('#fenster').close(); };
// Einen festen Ort oder Laden auf der Karte zeigen, auch wenn ein Filter ihn gerade ausblendet (wie ein Suchtreffer)
async function ortZeigen(o, oeffnen) {
  fensterZu(); zustand.gesucht = new Set([o.id]); zustand.tab = 'karte'; await speicher.einstellungSchreiben('tab', 'karte');
  k.karte.closePopup(); allesZeichnen(); karteInsBild(); stelleMarkieren(k, [o]); oeffnen(k, o.id);
}
// Mehrere Punkte verschiedener Art auf einmal (Fundorte, feste Orte, Läden): mit Ring und im Ausschnitt, die Filter bleiben
async function punkteZeigen(orte) {
  fensterZu(); zustand.gesucht = new Set(orte.map((o) => o.id)); zustand.tab = 'karte'; await speicher.einstellungSchreiben('tab', 'karte');
  k.karte.closePopup(); allesZeichnen(); karteInsBild(); stelleMarkieren(k, orte); ausschnittZeigen(k, orte);
}
// Eine Mission im Reiter Missionen aufschlagen
async function missionZeigen(id) {
  const kap = zustand.daten.missionen.kapitel.find((x) => x.missionen.some((m) => m.id === id));
  if (!kap) return;
  fensterZu(); zustand.tab = 'missionen'; (zustand.offeneKapitel ??= new Set()).add(kap.id); zustand.missionMarkiert = id; zustand.offeneAblaeufe.add(id);
  await speicher.einstellungSchreiben('tab', 'missionen'); k.karte.closePopup(); allesZeichnen();
  rollHin(document.querySelector(`[data-mission="${CSS.escape(id)}"]`));
}
const updAnhaenge = () => Object.keys(UPD_ANHANG).flatMap((liste) => (zustand.daten.updates[liste] ?? []).map((e) => [liste, e]));
function dinge() {
  if (dingTafel) return dingTafel;
  const d = new Map(); const st = stand(); const sf = zustand.spoilerfrei; const { nachschlagen: ns, updates: upd } = zustand.daten;
  const neu = (id, art, name, oeffnen, wo) => d.set(id, { id, art, name, oeffnen, wo });
  for (const f of fundSicht()) if (!f.zweit) neu(f.id, 'fund', fundName(f), () => { fensterZu(); fundZeigen([f.kat], f.id); }, f);
  for (const o of sichtbarePins()) if (o.kat !== 'eigen') neu(o.id, 'ort', o.name, () => ortZeigen(o, pinOeffnen), o);
  for (const o of sichtbareCommunity()) if (!o.namenlos) neu(o.id, 'laden', o.name, () => ortZeigen(o, punktOeffnen), o);
  for (const f of sichtbareFahrzeuge()) neu(f.id, 'fahrzeug', fzName(f), () => fahrzeugZeigen(f));
  for (const b of ns.bereiche) for (const e of nachschlagenSicht(ns, b.id, sf, st).sichtbar) neu(e.id, 'eintrag', unterName(e), () => { fensterZu(); eintragZeigen(e.id); });
  for (const kap of zustand.daten.missionen.kapitel) if (!(sf && kap.nr > st)) for (const m of kap.missionen) if (m.name) neu(m.id, 'mission', (sprache === 'de' && m.name_de) || m.name, () => missionZeigen(m.id));
  for (const s of zustand.daten.erfolge.erfolge.map((e) => erfolgSicht(e, sprache, sf, st))) if (!s.zu) neu(s.id, 'erfolg', s.name, () => { fensterZu(); erfolgZeigen(s.id); });
  for (const c of zustand.daten.cheats.cheats) neu(c.id, 'cheat', c.name, () => cheatsZeigen(c.id));
  for (const s of zustand.daten.radio.sender) neu(s.id, 'radio', s.name, () => radioZeigen(s));
  for (const z of zustand.daten.checkliste.gruppen.flatMap((g) => g.zeilen)) neu(z.id, 'zeile', feld(z, 'name'), () => { fensterZu(); zeileZeigen(z.id); });
  for (const w of zustand.daten.orte.ketten ?? []) if (!istVerborgen(w, null, sf, st)) neu(w.id, 'wissen', feld(w, 'name'), () => wissenZeigen(w));
  for (const e of upd.eintraege) if (!updVerborgen(e, sf, st)) neu(e.id, 'update', feld(e, 'text'), () => { fensterZu(); updateZeigen(e.update, e.id); });
  for (const [liste, e] of updAnhaenge()) if (!updVerborgen(e, sf, st)) neu(e.id, 'update', feld(e, 'text'), () => { fensterZu(); updateZeigen(liste, e.id); });
  dingTafel = d;
  return d;
}
// Wer wen beim Namen nennt. Hängt nur an Spoilerfrei und dem Kapitel, nicht an der Sprache (beide Sprachen werden gelesen),
// und bleibt darum über das Neuzeichnen hinweg stehen.
function nennungen() {
  const st = stand(); const sf = zustand.spoilerfrei; const schluessel = `${sf}|${st}`;
  if (nennTafel && nennStand === schluessel) return nennTafel;
  const { nachschlagen: ns, updates: upd, missionen, cheats, erfolge, radio, checkliste, orte } = zustand.daten;
  const beide = (o, f) => [o[`${f}_de`], o[`${f}_en`]];
  const jeKapitel = (o, f) => ['de', 'en'].map((s) => kapitelText(o, f, s, sf, st).text);
  const taugt = (n) => { const w = normal(n).split(' '); return w.length > 1 || (w[0].length >= 5 && !/^\d+$/.test(w[0]) && !BEZUG_STOPP.has(w[0])); };
  const ohneKlammer = (n) => String(n ?? '').replace(/\s*\(.*?\)/g, '').trim();
  const namen = []; const texte = [];
  const text = (key, teile, streng = false) => { const s = teile.flat().filter(Boolean).join(' | '); if (s) texte.push({ key, text: s, streng }); };
  const festeOrte = orte.orte.filter((o) => !istVerborgen(o, kategorie(o.kat), sf, st));
  const sichtbareEintraege = ns.bereiche.flatMap((b) => nachschlagenSicht(ns, b.id, sf, st).sichtbar);
  // Dinge mit Namen
  for (const f of sichtbareFahrzeuge()) namen.push({ key: f.id, lose: true, namen: [f.hersteller ? `${f.hersteller} ${ohneJahr(f.name)}` : null, ohneJahr(f.name)].filter(Boolean).filter(taugt) });
  for (const e of sichtbareEintraege) {
    if (e.id.startsWith('wf-')) namen.push({ key: e.id, lose: true, namen: [e.name_en ?? e.name].filter(taugt) });
    else if (e.bereich === 'strangers') namen.push({ key: e.id, zitat: true, namen: [e.name, e.name_en].filter(Boolean) });
  }
  // feste Orte: ein Name aus einem Wort zählt nur außerhalb der Fundorte, ein Kürzel in Großbuchstaben („VCIA“) überall
  for (const o of festeOrte) {
    const eigene = [...new Set([o.name, o.name_en].filter(Boolean).map(ohneKlammer))]; const kuerzel = eigene.filter((n) => /^[A-Z0-9]{3,}$/.test(n));
    if (kuerzel.length) namen.push({ key: o.id, namen: kuerzel });
    namen.push({ key: o.id, lose: true, namen: eigene.filter((n) => !kuerzel.includes(n) && taugt(n)) });
  }
  // Läden und Orte der Community: nur Namen aus mehreren Wörtern, die es genau einmal gibt („Parking Lot“ heißen viele)
  const fest = new Set(festeOrte.flatMap((o) => [o.name, o.name_en]).filter(Boolean).map(normal)); const oft = new Map();
  // was ein fester Ort schon ist (Feld gtadb), zählt nur dort
  const doppel = new Set(festeOrte.map((o) => o.gtadb).filter(Boolean));
  const laeden = sichtbareCommunity().filter((o) => !o.namenlos && !doppel.has(o.id));
  for (const o of laeden) oft.set(normal(o.name), (oft.get(normal(o.name)) ?? 0) + 1);
  for (const o of laeden) { const n = normal(o.name); if (n.includes(' ') && oft.get(n) === 1 && !fest.has(n)) namen.push({ key: o.id, namen: [o.name] }); }
  for (const kap of missionen.kapitel) if (!(sf && kap.nr > st)) for (const m of kap.missionen) namen.push({ key: m.id, zitat: true, namen: [m.name, m.name_de].filter(Boolean) });
  for (const s of radio.sender) namen.push({ key: s.id, namen: [s.name].filter(taugt) });
  for (const e of erfolge.erfolge) if (!erfolgSicht(e, 'de', sf, st).zu) namen.push({ key: e.id, zitat: true, namen: [e.name, e.name_de].filter(Boolean) });
  for (const c of cheats.cheats) namen.push({ key: c.id, zitat: true, namen: [c.name] });
  // Texte
  for (const o of festeOrte) text(o.id, [beide(o, 'text'), sf ? [] : beide(o, 'geheim')]);
  for (const kap of missionen.kapitel) if (!(sf && kap.nr > st)) for (const m of kap.missionen) text(m.id, [beide(m, 'frei'), beide(m, 'ablauf'), beide(m, 'tipp')]);
  for (const c of cheats.cheats) text(c.id, [beide(c, 'wirkung'), jeKapitel(c, 'freischaltung')]);
  for (const e of erfolge.erfolge) for (const sp of ['de', 'en']) { const s = erfolgSicht(e, sp, sf, st); if (!s.zu) text(e.id, [s.bedingung, s.anleitung, s.schritte, s.voraussetzung, s.ort, s.aufwand, s.fallen, s.spoiler]); }
  for (const e of [...upd.eintraege, ...updAnhaenge().map(([, x]) => x)]) if (!updVerborgen(e, sf, st)) text(e.id, beide(e, 'text'));
  for (const e of sichtbareEintraege) text(e.id, [e.name, e.name_en, beide(e, 'text'), beide(e, 'zusatz'), sf ? [] : beide(e, 'spoiler')]);
  for (const f of sichtbareFahrzeuge()) text(f.id, [jeKapitel(f, 'erhalt'), jeKapitel(f, 'besonderheit')]);
  for (const f of fundSicht()) if (!f.zweit) text(f.id, [f.name, f.name_en, beide(f, 'lage'), beide(f, 'hinweis'), sf ? [] : beide(f, 'loesung')], true);
  for (const z of checkliste.gruppen.flatMap((g) => g.zeilen)) text(z.id, sichtbareHinweise(z, sf, st).teile.flatMap((h) => [h.de, h.en]));
  for (const s of radio.sender) text(s.id, [beide(s, 'beschreibung'), beide(s, 'hinweis')]);
  for (const w of orte.ketten ?? []) if (!istVerborgen(w, null, sf, st)) text(w.id, beide(w, 'text'));
  nennTafel = nennungenBauen(namen, texte); nennStand = schluessel;
  return nennTafel;
}
// Alles, was zu einer ID gehört (IDs; ob es das Ding gerade gibt, entscheidet dinge())
const ladenStufe = (id) => { const s = zustand.daten.nachschlagen.ladenstufen?.[id]; return s ? `wl-${s.toLowerCase()}` : null; };
function verwandte(id) {
  const aus = new Set(nennungen().get(id) ?? []); const b = bezuege();
  for (const w of b.fund.get(id)?.fahrzeuge ?? []) if (w.sicher) aus.add(w.id);
  for (const x of [...(b.fund.get(id)?.eintraege ?? []), ...(b.fahrzeug.get(id)?.funde ?? []), ...(b.fahrzeug.get(id)?.varianten ?? []), ...(b.eintrag.get(id) ?? [])]) aus.add(x);
  // Erfolg und seine Zeile der 100-%-Liste, in beide Richtungen
  for (const e of zustand.daten.erfolge.erfolge) { if (e.id === id && e.zeile) aus.add(e.zeile); if (e.zeile === id) aus.add(e.id); }
  // Waffenladen und die Stufe seines Sortiments, in beide Richtungen
  if (ladenStufe(id)) aus.add(ladenStufe(id));
  if (id.startsWith('wl-')) for (const oid of Object.keys(zustand.daten.nachschlagen.ladenstufen ?? {})) if (ladenStufe(oid) === id) aus.add(oid);
  aus.delete(id);
  return aus;
}
const kurzText = (s, n = 42) => (s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + ' …' : s);
// Verknüpfungen einer ID als [Text, Handlung]: nach Art geordnet; ab drei Punkten auf der Karte ein Knopf für alle zusammen
function bezugPaare(id, ohne) {
  const d = dinge();
  const alle = [...verwandte(id)].filter((x) => !ohne?.has(x)).map((x) => d.get(x)).filter(Boolean)
    .sort((x, y) => BEZUG_ARTEN.indexOf(x.art) - BEZUG_ARTEN.indexOf(y.art) || x.name.localeCompare(y.name, sprache));
  const punkte = alle.filter((x) => x.wo); const sammeln = punkte.length > 2;
  return [...(sammeln ? [[t('bezugKarte', { n: zahl(punkte.length) }), () => punkteZeigen(punkte.map((x) => x.wo))]] : []),
    ...alle.filter((x) => !(sammeln && x.wo)).map((x) => [`${t('bezugArt_' + x.art)}: ${kurzText(x.name)}`, x.oeffnen])];
}
// Dieselben als Knöpfe; was über max hinausgeht, steckt aufklappbar hinter „n weitere“
function bezugKnoepfe(id, { mach = knopf, klasse = 'knopf leise klein', vorher, ohne, max = 5 } = {}) {
  const kn = bezugPaare(id, ohne).map(([text, handlung]) => mach(text, () => { vorher?.(); handlung(); }, klasse));
  if (kn.length <= max) return kn;
  return [...kn.slice(0, max - 1), el('details', { class: 'unterliste bezug-mehr' }, el('summary', { text: t('bezugMehr', { n: zahl(kn.length - max + 1) }) }), el('div', { class: 'bezug-reihe' }, kn.slice(max - 1)))];
}
// Mit Überschrift „Gehört dazu“ (Fenster) oder als eingerückte Knopfreihe (Listen); ohne Verknüpfung entsteht nichts
const gehoertDazu = (id, opt) => { const kn = bezugKnoepfe(id, opt); return kn.length ? el('div', { class: 'bezuege', 'data-bezug': id }, el('h3', { class: 'unterkopf', text: t('bezugKopf') }), el('div', { class: 'bezug-reihe' }, kn)) : null; };
const bezugReihe = (id, opt) => { const kn = bezugKnoepfe(id, opt); return kn.length ? el('div', { class: 'einzug bezug-reihe', 'data-bezug': id }, kn) : null; };

// ---------- Vergleichen ----------
// Zwei oder drei Fahrzeuge oder Standardwaffen nebeneinander (js/vergleich.js). Die Auswahl bleibt als Einstellung auf dem
// Gerät. Vorn liegt, wer in einer Zeile den besten Wert hat: mit Zeichen und Wort, nicht nur mit Farbe.
const VGL_ART = { fz: 'vglFahrzeuge', wf: 'vglWaffen' };
const vglDing = (art, id) => (art === 'fz' ? sichtbareFahrzeuge().find((f) => f.id === id) : nachschlagenSicht(zustand.daten.nachschlagen, 'waffen', zustand.spoilerfrei, stand()).sichtbar.find((e) => e.id === id));
const vglName = (art, x) => (art === 'fz' ? fzName(x) : unterName(x));
const vglListe = (art) => zustand.vergleich[art].map((id) => vglDing(art, id)).filter(Boolean);
async function vergleichSetzen(art, liste) {
  zustand.vergleich = { ...zustand.vergleich, [art]: liste }; await speicher.einstellungSchreiben('vergleich', zustand.vergleich);
  for (const b of document.querySelectorAll('[data-vergleich]')) b.vergleichSetzen?.();
  for (const alt of document.querySelectorAll(`[data-vergleich-leiste="${art}"]`)) alt.replaceWith(vergleichLeiste(art));
}
// Knopf „Vergleichen“ an einem Fahrzeug oder einer Waffe: nimmt es in die Auswahl oder wieder heraus
function vergleichKnopf(art, id) {
  const b = el('button', { type: 'button', class: 'knopf leise klein vgl-knopf', 'data-vergleich': id, 'data-fokus': `vgl-${id}` });
  b.vergleichSetzen = () => { const an = zustand.vergleich[art].includes(id); b.textContent = t(an ? 'vglDrin' : 'vglDazu'); b.setAttribute('aria-pressed', String(an)); };
  b.onclick = () => vergleichSetzen(art, vergleichWechsel(zustand.vergleich[art], id));
  b.vergleichSetzen();
  return b;
}
// Leiste über der Liste: was gewählt ist, „Nebeneinander zeigen“ ab zwei, „Leeren“
function vergleichLeiste(art) {
  const liste = vglListe(art);
  return el('div', { class: `vgl-leiste${liste.length ? ' an' : ''}`, 'data-vergleich-leiste': art },
    el('p', { class: 'leise-text', text: liste.length ? `${t('vglKopf', { n: zahl(liste.length), m: VERGLEICH_MAX })}: ${liste.map((x) => vglName(art, x)).join(', ')}` : t(art === 'fz' ? 'vglLeerFz' : 'vglLeerWf') }),
    liste.length ? el('div', { class: 'reihe' },
      knopf(t('vglZeigen'), () => vergleichZeigen(art), 'knopf klein', { 'data-fokus': `vgl-zeigen-${art}`, disabled: liste.length < 2, title: liste.length < 2 ? t('vglZuWenig') : null }),
      knopf(t('vglLeeren'), () => vergleichSetzen(art, []), 'knopf leise klein', { 'data-fokus': `vgl-leeren-${art}` })) : null);
}
function vergleichZeigen(art) {
  const liste = vglListe(art);
  if (liste.length < 2) return;
  // Zeile: Name, Text je Spalte, Zahl je Spalte (für „vorn“) und ob hoch gewinnt
  const zeilen = [];
  const zeile = (name, texte, zahlen, hoch = true) => { if (texte.some((x) => x != null && x !== '')) zeilen.push({ name, texte, vorn: zahlen ? vorn(zahlen, hoch) : [] }); };
  if (art === 'fz') {
    const st = stand(); const plaetze = liste.map((f) => bezuege().fahrzeug.get(f.id)?.funde.length ?? 0);
    zeile(t('fzBereich'), liste.map((f) => t('fz_' + f.bereich)));
    zeile(t('fzKlasse'), liste.map((f) => klasseName(f.klasse)));
    for (const w of ['tempo', 'beschleunigung', 'handling', 'offroad', 'staerke']) zeile(t('fzWert_' + w), liste.map((f) => (f.werte?.[w] != null ? wert1(f.werte[w]) : '?')), liste.map((f) => f.werte?.[w]));
    zeile(t('vglStrasse'), liste.map((f) => (f.wertung?.strasse != null ? zahl(f.wertung.strasse) : '?')), liste.map((f) => f.wertung?.strasse));
    zeile(t('vglOffroad'), liste.map((f) => (f.wertung?.offroad != null ? zahl(f.wertung.offroad) : '?')), liste.map((f) => f.wertung?.offroad));
    if (liste.some((f) => f.vmax_kmh != null)) zeile(t('fzTempo'), liste.map((f) => (f.vmax_kmh != null ? tempoTeile(f).join(' · ') : t('fzNichtGemessen'))), liste.map((f) => f.vmax_kmh));
    zeile(t('fzSitze'), liste.map((f) => (f.sitze != null ? zahl(f.sitze) : '?')), liste.map((f) => f.sitze));
    zeile(t('fzAntrieb'), liste.map((f) => f.antrieb));
    zeile(t('fzBewaffnet'), liste.map((f) => (f.bewaffnet == null ? null : t(f.bewaffnet ? 'ja' : 'nein'))));
    zeile(t('fzVorbild'), liste.map((f) => fzVorbild(f)));
    zeile(t('fzErhalt'), liste.map((f) => { const e = kapitelText(f, 'erhalt', sprache, zustand.spoilerfrei, st); return e.text ?? (e.ab ? t('fzErhaltSpaeter', { n: e.ab }) : null); }));
    zeile(t('vglPlaetze'), plaetze.map((n) => zahl(n)));
  } else {
    const ns = zustand.daten.nachschlagen; const an = liste.map((e) => waffenAngaben(e, sprache));
    zeile(t('fzKlasse'), liste.map((e) => { const g = ns.gruppen.find((x) => x.id === e.gruppe); return g ? feld(g, 'name') : null; }));
    zeile(t('vglTyp'), an.map((x) => x.typ));
    zeile(t('vglPreis'), an.map((x) => (x.preis != null ? `${zahl(x.preis)} $` : '?')), an.map((x) => x.preis), false);
    zeile(t('vglWoher'), an.map((x) => x.rest));
    zeile(t('vglStuecke'), liste.map((e) => zahl(bezugOrte(bezuege().eintrag.get(e.id)).length)));
    zeile(t('vglAbKapitel'), liste.map((e) => (e.ab_kapitel ? `${t('ab')} ${e.ab_kapitel}` : null)));
  }
  const oeffnen = (x) => (art === 'fz' ? fahrzeugZeigen(x) : (fensterZu(), eintragZeigen(x.id)));
  fensterZeigen(
    el('h2', { id: 'fenster-titel', text: t(VGL_ART[art]) }),
    el('p', { class: 'leise-text', text: t(art === 'fz' ? 'vglHinweisFz' : 'vglHinweisWf') }),
    el('div', { class: 'fz-rahmen vgl-rahmen' }, el('table', { class: 'fz-tabelle vgl-tabelle' },
      el('thead', {}, el('tr', {}, el('td', {}), liste.map((x) => el('th', { scope: 'col' },
        el('button', { type: 'button', class: 'fz-name', 'data-fokus': `vgl-kopf-${x.id}`, onclick: () => oeffnen(x) }, el('span', { class: 'treffer-name', text: vglName(art, x) })),
        knopf(t('vglRaus'), async () => { await vergleichSetzen(art, zustand.vergleich[art].filter((id) => id !== x.id)); if (vglListe(art).length >= 2) vergleichZeigen(art); else fensterZu(); }, 'knopf leise klein', { 'aria-label': `${vglName(art, x)}: ${t('vglRaus')}` }))))),
      el('tbody', {}, zeilen.map((z) => el('tr', {}, el('th', { scope: 'row', text: z.name }),
        z.texte.map((text, i) => el('td', { class: z.vorn.includes(i) ? 'vorn' : null }, text ?? '', z.vorn.includes(i) ? el('span', { class: 'vorn-zeichen', text: ` ▲ ${t('vglVorn')}` }) : null))))))));
}

// ---------- Eigenes Bild ----------
// Zu allem, was eine ID hat, kann ein eigenes Bild liegen: verkleinert, nur in diesem Browser (Einstellungen: „bild:ID“ und
// die Liste „bilder“), nicht in der Sicherung und nicht je Durchgang. Bilder aus dem Spiel liefert die App nicht mit; dafür
// führt „Bild ansehen“ zur Seite oder zur Suche auf gta.wiki.
const BILD_KANTE = 800;
const bildAdressen = new Map();   // ID -> Objekt-URL des gespeicherten Bilds
const wikiSuche = (name) => `https://gta.wiki/w/Special:Search?search=${encodeURIComponent(name)}`;
async function bildAdresse(id) {
  if (!zustand.bilder.has(id)) return null;
  if (!bildAdressen.has(id)) { const blob = await speicher.einstellungLesen(`bild:${id}`); if (!blob) return null; bildAdressen.set(id, URL.createObjectURL(blob)); }
  return bildAdressen.get(id);
}
async function bildSpeichern(id, datei) {
  const bild = await createImageBitmap(datei); const faktor = Math.min(1, BILD_KANTE / Math.max(bild.width, bild.height));
  const c = document.createElement('canvas'); c.width = Math.round(bild.width * faktor); c.height = Math.round(bild.height * faktor);
  c.getContext('2d').drawImage(bild, 0, 0, c.width, c.height);
  const blob = await new Promise((ja) => c.toBlob((b) => (b ? ja(b) : c.toBlob(ja, 'image/jpeg', 0.82)), 'image/webp', 0.82));
  await speicher.einstellungSchreiben(`bild:${id}`, blob);
  zustand.bilder.add(id); await speicher.einstellungSchreiben('bilder', [...zustand.bilder]);
  if (bildAdressen.has(id)) { URL.revokeObjectURL(bildAdressen.get(id)); bildAdressen.delete(id); }
}
async function bildLoeschen(id) {
  await speicher.einstellungSchreiben(`bild:${id}`, null);
  zustand.bilder.delete(id); await speicher.einstellungSchreiben('bilder', [...zustand.bilder]);
  if (bildAdressen.has(id)) { URL.revokeObjectURL(bildAdressen.get(id)); bildAdressen.delete(id); }
}
const bildZeichen = () => { const s = el('span', { 'aria-hidden': 'true' }); s.innerHTML = '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="2.5" y="4" width="15" height="12" rx="1.5"/><circle cx="7" cy="8.2" r="1.4"/><path d="M3 14.5l4.2-3.6 3 2.4 2.8-3 4 4.2"/></svg>'; return s; };
const bildKnoepfeNeu = () => { for (const b of document.querySelectorAll('[data-bild]')) b.bildSetzen?.(); };
// Der Bildplatz: eigenes Bild oder der Knopf zum Hinzufügen, dazu „Bild ansehen“. nachher: läuft nach dem Speichern oder Entfernen.
function bildTeil(id, name, wiki, nachher) {
  const rahmen = el('div', { class: 'bildplatz', 'data-bildplatz': id });
  const zeichnen = async () => {
    const adresse = await bildAdresse(id);
    const wahl = el('input', { type: 'file', accept: 'image/*', class: 'visually-hidden', 'aria-label': t('bildDazu'), onchange: async (ev) => {
      const datei = ev.target.files?.[0]; if (!datei) return;
      try { await bildSpeichern(id, datei); } catch { alert(t('bildFehler')); return; }
      bildKnoepfeNeu(); await zeichnen(); nachher?.();
    } });
    rahmen.replaceChildren(
      adresse ? el('figure', { class: 'foto eigen' }, el('img', { src: adresse, alt: t('bildEigenAlt', { name }), loading: 'lazy', decoding: 'async' }), el('figcaption', { class: 'leise-text quelle', text: t('bildEigenUnter') })) : null,
      el('div', { class: 'reihe' }, wahl,
        knopf(t(adresse ? 'bildErsetzen' : 'bildDazu'), () => wahl.click(), 'knopf leise klein', { 'data-fokus': `bild-dazu-${id}` }),
        adresse ? knopf(t('bildWeg'), async () => { await bildLoeschen(id); bildKnoepfeNeu(); await zeichnen(); nachher?.(); }, 'knopf leise klein', { 'data-fokus': `bild-weg-${id}` }) : null,
        quellenLink(t('bildAnsehen'), wiki ?? wikiSuche(name))),
      el('p', { class: 'leise-text', text: t(wiki ? 'bildHinweisSeite' : 'bildHinweisSuche') }));
  };
  zeichnen();
  return rahmen;
}
// Fenster „Bild“ zu einem Eintrag, Fundort oder Ort
function bildZeigen(id, name) {
  fensterZeigen(el('h2', { id: 'fenster-titel', text: name }), bildTeil(id, name, zustand.daten.fotos.wiki[id]));
}
// In Listen: kleines Zeichen neben dem Stern, gefüllt, wenn ein eigenes Bild da ist
function bildKnopf(id, name) {
  const b = el('button', { type: 'button', class: 'stern bildknopf', 'data-bild': id, 'data-fokus': `bild-${id}`, onclick: (ev) => { ev.preventDefault(); ev.stopPropagation(); bildZeigen(id, name); } }, bildZeichen());
  b.bildSetzen = () => { const an = zustand.bilder.has(id); b.classList.toggle('an', an); b.setAttribute('aria-label', `${t(an ? 'bildEigen' : 'bild')}: ${name}`); b.title = t(an ? 'bildEigen' : 'bild'); };
  b.bildSetzen();
  return b;
}
// In Fenstern der Karte: Knopf mit Wort; das eigene Bild steht, wenn es eines gibt, oben im Fenster (eigenesBild)
const bildWortKnopf = (id, name, schliessen) => popupKnopf(t('bild'), () => { schliessen?.(); bildZeigen(id, name); }, 'knopf leise', { 'data-fokus': `bildwort-${id}` });
function eigenesBild(id, name) {
  if (!zustand.bilder.has(id)) return null;
  const f = el('figure', { class: 'foto eigen' });
  bildAdresse(id).then((adresse) => { if (adresse) f.append(el('img', { src: adresse, alt: t('bildEigenAlt', { name }), decoding: 'async' })); else f.remove(); });
  return f;
}

// ---------- Merkliste ----------
// Stern je Durchgang (Profilfeld merk, js/fortschritt.js): als Zeichen in Listen, als Knopf mit Wort in Fenstern. Ein Tipp
// schaltet um, ohne die Seite neu zu zeichnen (ein offenes Fenster der Karte bliebe sonst nicht offen); alle Sterne
// derselben ID auf der Seite ziehen mit, ebenso die Zahl am Bereich Merkliste.
function sternBauen(id, klasse, text) {
  const b = el('button', { type: 'button', class: klasse, 'data-stern': id, 'data-fokus': `stern-${id}` });
  b.sternSetzen = () => {
    const an = hatStern(aktiv(), id);
    b.textContent = text(an); b.setAttribute('aria-pressed', String(an)); b.setAttribute('aria-label', t(an ? 'merkWeg' : 'merken')); b.title = t(an ? 'merkWeg' : 'merken');
  };
  b.onclick = async (ev) => {
    ev.preventDefault(); ev.stopPropagation();
    await profilSichern(sternWechsel(aktiv(), id));
    for (const x of document.querySelectorAll('[data-stern]')) x.sternSetzen?.();
    if (zustand.nachBereich === 'merkliste') { nachschlagenZeichnen(); return; }
    const chipEl = document.querySelector('[data-fokus="nach-merkliste"]'); const n = mitStern(aktiv()).length;
    if (chipEl) { chipEl.querySelector('.anzahl')?.remove(); if (n) chipEl.append(el('span', { class: 'anzahl', text: zahl(n) })); }
  };
  b.sternSetzen();
  return b;
}
const sternKnopf = (id) => sternBauen(id, 'stern', (an) => (an ? '★' : '☆'));
const merkKnopf = (id, klasse = 'knopf leise klein') => sternBauen(id, `${klasse} merk-knopf`, (an) => (an ? `★ ${t('gemerkt')}` : `☆ ${t('merken')}`));
// Bereich Merkliste unter Nachschlagen: alles mit Stern, nach Art; ein Tipp auf den Namen führt hin
function merklisteTeile() {
  const p = aktiv(); const d = dinge(); const ids = mitStern(p); const da = ids.map((id) => d.get(id)).filter(Boolean);
  const punkte = da.filter((x) => x.wo); const lage = (x) => (x.art === 'laden' ? lageText(x.wo) : feld(x.wo, 'lage')) || '';
  const teile = [el('p', { class: 'leise-text', text: t(ids.length ? 'merkEinleitung' : 'merkLeer') })];
  if (punkte.length > 1) teile.push(el('div', { class: 'reihe' }, knopf(t('bezugAlleKarte', { n: zahl(punkte.length) }), () => punkteZeigen(punkte.map((x) => x.wo)), 'knopf leise klein', { 'data-fokus': 'merk-karte' })));
  for (const art of BEZUG_ARTEN) {
    const liste = da.filter((x) => x.art === art);
    if (!liste.length) continue;
    teile.push(el('h3', { class: 'unterkopf', text: `${t('bezugArten_' + art)} (${zahl(liste.length)})` }),
      el('ul', { class: 'missionen eintraege fund-reihen merkliste' }, liste.map((x) => el('li', { class: `fund-reihe${istGefunden(p, x.id) ? ' fertig' : ''}`, 'data-merk': x.id },
        el('button', { type: 'button', class: 'fund-name', 'data-fokus': `merk-${x.id}`, onclick: x.oeffnen },
          el('span', { class: 'eintrag-name', text: kurzText(x.name, 90) }), x.wo ? el('span', { class: 'leise-text', text: lage(x) }) : null),
        sternKnopf(x.id)))));
  }
  if (ids.length > da.length) teile.push(el('p', { class: 'leise-text', text: t('merkVerborgen', { n: zahl(ids.length - da.length) }) }));
  return teile;
}

function nachschlagenZeichnen() {
  const n = zustand.daten.nachschlagen; const p = aktiv(); const st = stand();
  const bereich = nachBereiche().find((b) => b.id === zustand.nachBereich) ?? n.bereiche[0];
  const zusatzZahl = { fahrzeuge: sichtbareFahrzeuge().length, radio: zustand.daten.radio.sender.length, merkliste: mitStern(p).length };
  const erfolge = erfolgStand(zustand.daten.erfolge.erfolge, (id) => istGefunden(p, id));
  $('#nach-bereiche').replaceChildren(...nachBereiche().map((b) => {
    const s = b.id === 'erfolge' ? erfolge : b.id === 'fundorte' ? { gesamt: fundEigene().length, fertig: fundEigene().filter((x) => istGefunden(p, x.id)).length } : nachschlagenStand(n, b.id, p);
    const anzahl = s.gesamt ? `${zahl(s.fertig)}/${zahl(s.gesamt)}` : zusatzZahl[b.id] ? zahl(zusatzZahl[b.id]) : null;
    return chip({ text: feld(b, 'name'), an: b.id === bereich.id, anzahl, fokus: `nach-${b.id}`, onKlick: () => bereichZeigen(b.id) });
  }));
  if (bereich.id === 'fahrzeuge') { $('#nach-inhalt').replaceChildren(...fahrzeugeTeile()); return; }
  if (bereich.id === 'radio') { $('#nach-inhalt').replaceChildren(...radioTeile()); return; }
  if (bereich.id === 'erfolge') { $('#nach-inhalt').replaceChildren(...erfolgeTeile()); return; }
  if (bereich.id === 'fundorte') { $('#nach-inhalt').replaceChildren(...fundorteTeile()); return; }
  if (bereich.id === 'merkliste') { $('#nach-inhalt').replaceChildren(...merklisteTeile()); return; }
  const s = nachschlagenStand(n, bereich.id, p); const sicht = nachschlagenSicht(n, bereich.id, zustand.spoilerfrei, st);
  const ohneHaken = new Set(n.gruppen.filter((g) => g.abhaken === false).map((g) => g.id));
  const abhakbar = (e) => bereich.abhaken !== false && e.abhaken !== false && !ohneHaken.has(e.gruppe);
  const zusatzKopf = bereich.id === 'ausruestung' ? t('nachBekommen') : bereich.id === 'herausforderungen' ? t('nachTipp') : null;
  const eintrag = (e) => {
    const an = istGefunden(p, e.id); const name = unterName(e);
    const kopf = abhakbar(e)
      ? el('label', { class: an ? 'fertig' : null },
        el('input', { type: 'checkbox', checked: an, 'data-fokus': `n-${e.id}`, onchange: () => abhaken(e.id) }),
        el('span', { class: 'eintrag-name', text: e.anzahl != null ? `${name} (${zahl(e.anzahl)})` : name }),
        e.schwer ? el('span', { class: 'schildchen', text: t('nachSchwer') }) : null)
      : el('p', { class: 'eintrag-name', text: name });
    const zusatz = feld(e, 'zusatz');
    // Fundorte des Eintrags mit Namen; was Spoilerfrei noch verbirgt, steht nur als Zahl da
    const liste = fundorteZuEintrag(e); const verborgen = verborgenVon(fundorteZuEintrag(e, zustand.daten.fundorte.fundorte));
    const eigeneFunde = liste.length ? liste : bezugOrte(bezuege().eintrag.get(e.id));
    return el('li', { class: `eintrag${abhakbar(e) ? '' : ' ohne-haken'}${zustand.nachMarkiert === e.id ? ' gefunden' : ''}`, 'data-eintrag': e.id },
      sternKnopf(e.id), bildKnopf(e.id, name), kopf,
      el('p', { class: 'leise-text einzug', text: feld(e, 'text') }),
      zusatz ? el('p', { class: 'leise-text einzug' }, zusatzKopf ? el('strong', { text: `${zusatzKopf}: ` }) : null, zusatz) : null,
      !zustand.spoilerfrei && feld(e, 'spoiler') ? el('p', { class: 'leise-text einzug', text: feld(e, 'spoiler') }) : null,
      // Quellen tragen nur Einträge ab dem 23.12.2026 (Feld quellen); gezeigt wird der Name der Seite
      e.quellen?.length ? el('p', { class: 'leise-text einzug quelle' }, `${t('eintragQuellen')}: `, e.quellen.flatMap((u, i) => [i ? ', ' : null, quellenLink(seitenName(u), u)])) : null,
      e.zeile && !n.gruppen.find((g) => g.id === e.gruppe)?.zeile ? el('div', { class: 'einzug' }, zeilenKnopf(e.zeile)) : null,
      ARTEN_ZU[e.id] ? el('div', { class: 'einzug' }, aufKarteKnopf(ARTEN_ZU[e.id])) : null,
      fundListe(liste, `e-${e.id}`, null, verborgen, name) ?? (fundZu(e.id) ? el('div', { class: 'einzug' }, fundKnopf(fundZu(e.id))) : null),
      // Waffen und Tiere: die besonderen Stücke und Fangstellen, die nach diesem Eintrag heißen (js/bezuege.js)
      liste.length ? null : fundListe(nachArtSortiert(bezugOrte(bezuege().eintrag.get(e.id))), `b-${e.id}`, t('bezugFundListe', { n: zahl(bezugOrte(bezuege().eintrag.get(e.id)).length) })),
      // was den Eintrag sonst beim Namen nennt oder von ihm genannt wird (die Fundorte darüber stehen schon da)
      bezugReihe(e.id, { ohne: new Set(eigeneFunde.map((x) => x.id)) }),
      e.id.startsWith('wf-') ? el('div', { class: 'einzug bezug-reihe' }, vergleichKnopf('wf', e.id)) : null);
  };
  const teile = [];
  if (s.gesamt) teile.push(gurt(`${s.fertig} / ${s.gesamt}`, s.fertig / s.gesamt, bereich.noetig ? t('nachNoetig', { n: zahl(bereich.noetig) }) : null));
  teile.push(el('p', { class: 'leise-text', text: feld(bereich, 'text') }));
  if (bereich.id === 'waffen') teile.push(vergleichLeiste('wf'));
  const gruppen = n.gruppen.filter((g) => g.bereich === bereich.id);
  for (const g of gruppen) {
    const eigene = sicht.sichtbar.filter((e) => e.gruppe === g.id);
    const zaehlbar = eigene.filter(abhakbar); const fertig = zaehlbar.filter((e) => istGefunden(p, e.id)).length;
    if (!eigene.length && !feld(g, 'text')) continue;
    teile.push(el('details', { class: 'kapitel', open: zustand.nachOffen.has(g.id), ontoggle: (ev) => { if (ev.target.open) zustand.nachOffen.add(g.id); else zustand.nachOffen.delete(g.id); } },
      el('summary', {}, el('span', { class: 'kapitel-name', text: feld(g, 'name') }), el('span', { class: 'zahl', text: zaehlbar.length ? `${fertig} / ${zaehlbar.length}` : zahl(eigene.length) })),
      feld(g, 'text') ? el('p', { class: 'leise-text', text: feld(g, 'text') }) : null,
      g.zeile ? zeilenKnopf(g.zeile) : null,
      fundZu(g.id) ? fundKnopf(fundZu(g.id)) : null,
      el('ul', { class: 'missionen eintraege' }, eigene.map(eintrag))));
  }
  const lose = sicht.sichtbar.filter((e) => e.gruppe == null);
  if (lose.length) teile.push(el('ul', { class: 'missionen eintraege' }, lose.map(eintrag)));
  if (sicht.verborgen) teile.push(el('p', { class: 'leise-text', text: t('nachSpaeter', { n: zahl(sicht.verborgen), k: sicht.spaeter ?? '?' }) }));
  teile.push(el('p', { class: 'leise-text', text: t('nachStand', { stand: datum(n.stand) }) }));
  $('#nach-inhalt').replaceChildren(...teile);
}

async function bereichZeigen(id) {
  zustand.nachBereich = id; zustand.nachMarkiert = null;
  await speicher.einstellungSchreiben('nachBereich', id); allesZeichnen();
}

// ---------- Fahrzeuge ----------
// Klassen heißen im Spiel englisch; die deutsche Fassung des Spiels nennt sie so (fehlt eine, bleibt der englische Name)
const KLASSE_DE = {
  Super: 'Supersportwagen', Sports: 'Sportwagen', 'Sports Classics': 'Sportklassiker', Muscle: 'Muscle-Cars', Coupes: 'Coupés', Sedans: 'Limousinen',
  SUVs: 'SUVs', Compacts: 'Kompaktwagen', 'Off-Road': 'Geländewagen', Motorcycles: 'Motorräder', Cycles: 'Fahrräder', Vans: 'Transporter',
  Utility: 'Nutzfahrzeuge', Industrial: 'Industriefahrzeuge', Commercial: 'Gewerbliche Fahrzeuge', Service: 'Dienstfahrzeuge', Emergency: 'Einsatzfahrzeuge',
  Military: 'Militär', Boats: 'Boote', Planes: 'Flugzeuge', Helicopters: 'Hubschrauber', Trains: 'Züge', Lowriders: 'Lowrider'
};
const klasseName = (k) => (sprache === 'de' ? KLASSE_DE[k] ?? k : k) || '?';
const fzNameKurz = (f) => (sprache === 'en' && f.name_en ? f.name_en : f.name);
const fzName = (f) => (f.hersteller ? `${f.hersteller} ${fzNameKurz(f)}` : fzNameKurz(f));
// Das Vorbild ist deutsch formuliert („2. Generation (2006 bis 2010)“); vorbild_en gibt es nur, wo es anders lautet
const fzVorbild = (f) => (sprache === 'en' && f.vorbild_en ? f.vorbild_en : f.vorbild);
const sichtbareFahrzeuge = () => zustand.daten.fahrzeuge.fahrzeuge.filter((f) => !(zustand.spoilerfrei && f.geheim));
// Tempo in beiden Einheiten, die gewohnte zuerst
function tempoTeile(f) {
  if (f.vmax_kmh == null && f.vmax_mph == null) return ['?', null];
  const kmh = `${zahl(f.vmax_kmh)} km/h`; const mph = `${zahl(f.vmax_mph)} mph`;
  return sprache === 'en' ? [mph, kmh] : [kmh, mph];
}
const hoeheTeile = (f) => (f.hoehe_max_m == null ? ['?', null] : [`${zahl(f.hoehe_max_m)} m`, `${zahl(Math.round(f.hoehe_max_m * 3.28084))} ft`]);
// Spielwerte immer mit einer Nachkommastelle wie im Spiel (6,0 statt 6)
const wert1 = (v) => Number(v).toLocaleString(sprache === 'de' ? 'de-DE' : 'en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const zahlZelle = ([haupt, neben]) => el('td', { class: 'zahlspalte' }, el('span', { text: haupt }), neben ? el('span', { class: 'treffer-zusatz', text: neben }) : null);

function fahrzeugeTeile() {
  const d = { ...zustand.daten.fahrzeuge, fahrzeuge: sichtbareFahrzeuge() }; const fz = zustand.fz;
  const setze = async (neu) => {
    const fokus = document.activeElement?.dataset?.fokus;
    Object.assign(zustand.fz, neu); await speicher.einstellungSchreiben('fz', { ...zustand.fz }); nachschlagenZeichnen();
    if (fokus) document.querySelector(`[data-fokus="${CSS.escape(fokus)}"]`)?.focus();
  };
  const klassen = fahrzeugKlassen(d.fahrzeuge, fz.bereich);
  if (fz.klasse && !klassen.some((x) => x.klasse === fz.klasse)) fz.klasse = '';
  // Spalten und Sortierungen nur, wo es Werte gibt: Spielwerte haben bisher nur Landfahrzeuge, km/h und Flughöhe noch keines
  const imBereich = d.fahrzeuge.filter((f) => fz.bereich === 'alle' || f.bereich === fz.bereich);
  const mitWerten = imBereich.some((f) => f.werte?.tempo != null);
  const mitVmax = imBereich.some((f) => f.vmax_kmh != null);
  const mitHoehe = imBereich.some((f) => f.hoehe_max_m != null);
  const sortierungen = ['name', 'hersteller', ...(mitWerten ? ['tempo', 'beschleunigung', 'handling', 'offroad'] : []), ...(mitVmax ? ['vmax'] : []), ...(mitHoehe ? ['hoehe'] : [])];
  if (!sortierungen.includes(fz.sortierung)) fz.sortierung = 'name';
  const p = aktiv(); const hat = (f) => istGefunden(p, f.id);
  const plaetze = (f) => bezuege().fahrzeug.get(f.id)?.funde.length ?? 0;
  const gescannt =zustand.daten.fahrzeuge.fahrzeuge.filter((f) => fzZaehlt(f) && hat(f)).length;
  const zeile = zustand.daten.checkliste.gruppen.flatMap((g) => g.zeilen).find((z) => z.id === 'fahrzeuge-gescannt');
  const liste = fahrzeugListe(d.fahrzeuge, fz).filter((f) => !fz.fehlt || (fzZaehlt(f) && !hat(f)));
  const wertZelle = (v) => el('td', { class: 'zahlspalte' }, v == null ? '?' : el('span', { class: 'fz-wert', style: `--anteil:${v * 10}%`, text: wert1(v) }));
  const option = (text, wert, an) => { const o = new Option(text, wert); o.selected = an; return o; };
  const bereiche = el('div', { class: 'chips', role: 'group', 'aria-label': t('fzBereich') },
    chip({ text: t('fzAlle'), an: fz.bereich === 'alle', anzahl: zahl(d.fahrzeuge.length), fokus: 'fz-alle', onKlick: () => setze({ bereich: 'alle', klasse: '' }) }),
    ...FZ_BEREICHE.map((b) => chip({ text: t('fz_' + b), an: fz.bereich === b, anzahl: zahl(d.fahrzeuge.filter((f) => f.bereich === b).length), fokus: `fz-${b}`, onKlick: () => setze({ bereich: b, klasse: '' }) })));
  const wahl = el('div', { class: 'reihe fz-wahl' },
    el('label', {}, el('span', { class: 'unterkopf', text: t('fzKlasse') }),
      el('select', { 'data-fokus': 'fz-klasse', onchange: (e) => setze({ klasse: e.target.value }) },
        option(t('fzAlleKlassen'), '', !fz.klasse), ...klassen.map((x) => option(`${klasseName(x.klasse)} (${zahl(x.anzahl)})`, x.klasse, x.klasse === fz.klasse)))),
    el('label', {}, el('span', { class: 'unterkopf', text: t('fzSortierung') }),
      el('select', { 'data-fokus': 'fz-sort', onchange: (e) => setze({ sortierung: e.target.value }) }, ...sortierungen.map((s) => option(t('fzSort_' + s), s, s === fz.sortierung)))),
    chip({ text: t('fzFehlt'), an: fz.fehlt, fokus: 'fz-fehlt', onKlick: () => setze({ fehlt: !fz.fehlt }) }));
  const kopfZelle = (text, klasse) => el('th', { scope: 'col', class: klasse, text });
  const tabelle = el('div', { class: 'fz-rahmen' }, el('table', { class: 'fz-tabelle' },
    el('thead', {}, el('tr', {}, el('th', { scope: 'col', class: 'fz-hakenspalte' }, el('span', { class: 'visually-hidden', text: t('fzGescannt') })), kopfZelle(t('fzName')), kopfZelle(t('fzKlasse'), 'fz-klasse'),
      mitWerten ? kopfZelle(t('fzWert_tempo'), 'zahlspalte') : null, mitWerten ? kopfZelle(t('fzWertKurz_beschleunigung'), 'zahlspalte fz-neben') : null,
      mitVmax ? kopfZelle(t('fzTempo'), 'zahlspalte') : null, mitHoehe ? kopfZelle(t('fzHoehe'), 'zahlspalte') : null, kopfZelle(t('fzSitze'), 'zahlspalte fz-sitze'))),
    el('tbody', {}, liste.map((f) => el('tr', { class: [hat(f) ? 'fertig' : null, zustand.nachMarkiert === f.id ? 'gefunden' : null].filter(Boolean).join(' ') || null, 'data-eintrag': f.id },
      el('td', { class: 'fz-hakenspalte' }, fzZaehlt(f) ? el('label', { class: 'fz-haken' }, el('input', { type: 'checkbox', checked: hat(f), 'aria-label': t('fzGescanntName', { name: fzNameKurz(f) }), 'data-fokus': `fzh-${f.id}`, onchange: () => abhaken(f.id) })) : null),
      el('td', {}, el('button', { type: 'button', class: 'fz-name', 'data-fokus': `fz-${f.id}`, onclick: () => fahrzeugZeigen(f) },
        el('span', { class: 'treffer-name', text: fzNameKurz(f) }), el('span', { class: 'treffer-zusatz', text: [f.hersteller, f.standout ? t('fzStandout') : null, plaetze(f) ? t('bezugOrte', { n: zahl(plaetze(f)) }) : null].filter(Boolean).join(' · ') || ' ' }))),
      el('td', { class: 'fz-klasse', text: klasseName(f.klasse) }),
      mitWerten ? wertZelle(f.werte?.tempo) : null,
      mitWerten ? el('td', { class: 'zahlspalte fz-neben', text: f.werte?.beschleunigung != null ? wert1(f.werte.beschleunigung) : '?' }) : null,
      mitVmax ? zahlZelle(tempoTeile(f)) : null,
      mitHoehe ? zahlZelle(hoeheTeile(f)) : null,
      el('td', { class: 'zahlspalte fz-sitze', text: f.sitze ?? '?' }))))));
  return [
    el('p', { class: 'leise-text', text: t('fzEinleitung', { n: zahl(d.fahrzeuge.length) }) }),
    el('p', { class: 'leise-text', text: t('fzOhneKmh') }),
    el('div', { class: 'reihe' }, el('p', { class: 'leise-text', text: t('fzStand', { a: zahl(gescannt), n: zahl(zeile.vorhanden), k: zahl(zeile.noetig) }) }), zeilenKnopf('fahrzeuge-gescannt')),
    bereiche, wahl,
    vergleichLeiste('fz'),
    el('p', { class: 'leise-text', text: t('fzZahl', { n: zahl(liste.length) }) }),
    tabelle,
    feld(d, 'hinweise') ? el('p', { class: 'leise-text', text: feld(d, 'hinweise') }) : null,
    el('p', { class: 'leise-text', text: t('fzFotos') }),
    el('p', { class: 'leise-text quelle' }, t('fzQuellen', { stand: datum(d.stand) }) + ' ',
      quellenLink(t('fzWikiAutoren'), 'https://gta.wiki/w/Vehicles_in_GTA_VI'), ' (', quellenLink('CC BY-NC-SA 3.0', 'https://creativecommons.org/licenses/by-nc-sa/3.0/'), '). ' + t('fzLizenz'))
  ].filter(Boolean);
}

function fahrzeugZeigen(f) {
  const d = zustand.daten.fahrzeuge;
  const erhalt = kapitelText(f, 'erhalt', sprache, zustand.spoilerfrei, stand());
  const besonderheit = kapitelText(f, 'besonderheit', sprache, zustand.spoilerfrei, stand()).text;
  const zeile = (name, wert) => (wert == null || wert === '' ? null : el('div', { class: 'fz-zeile' }, el('dt', { text: name }), el('dd', { text: wert })));
  const [tHaupt, tNeben] = tempoTeile(f); const [hHaupt, hNeben] = hoeheTeile(f);
  const werte = Object.entries(f.werte ?? {}).filter(([, v]) => v != null);
  const quellen = (f.quellen ?? []).map((id) => d.quellen.find((q) => q.id === id)).filter(Boolean);
  // Das Foto zeigt das reale Vorbild. Bilder aus dem Spiel zeigt die App nicht, dafür der Link zur Seite auf gta.wiki.
  const { fotos } = zustand.daten; const wiki = fotos.wiki[f.id];
  fensterZeigen(
    el('h2', { id: 'fenster-titel', text: fzName(f) }),
    el('p', { class: 'leise-text', text: [t('fz_' + f.bereich), klasseName(f.klasse), f.standout ? t('fzStandout') : null].filter(Boolean).join(' · ') }),
    fotoTeil(fotos.fahrzeuge[f.id], fzVorbild(f), t('fotoVorbildFz')),
    bildTeil(f.id, fzName(f), wiki),
    el('dl', { class: 'fz-daten' },
      zeile(t('fzTempo'), f.vmax_kmh == null && f.vmax_mph == null ? t('fzNichtGemessen') : `${tHaupt} (${tNeben})${f.vmax_art ? ` · ${t('fzArt_' + f.vmax_art)}` : ''}`),
      f.bereich === 'luft' ? zeile(t('fzHoehe'), f.hoehe_max_m == null ? t('fzHoeheUnbekannt') : `${hHaupt} (${hNeben})`) : null,
      zeile(t('fzVorbild'), fzVorbild(f)),
      zeile(t('fzSitze'), f.sitze != null ? zahl(f.sitze) : null),
      zeile(t('fzAntrieb'), f.antrieb),
      zeile(t('fzBewaffnet'), f.bewaffnet == null ? null : t(f.bewaffnet ? 'ja' : 'nein')),
      zeile(t('fzErhalt'), erhalt.text ?? (erhalt.ab ? t('fzErhaltSpaeter', { n: erhalt.ab }) : null)),
      zeile(t('fzSicherheit'), f.sicherheit ? t('sicher_' + f.sicherheit) : null)),
    werte.length ? el('div', { class: 'fz-werte' }, el('h3', { class: 'unterkopf', text: t('fzWerte') }), ...werte.map(([k, v]) => gurt(`${t('fzWert_' + k)} ${wert1(v)}`, v / 10)),
      f.wertung ? el('p', { class: 'leise-text', text: t('fzWertung', { s: f.wertung.strasse ?? '?', o: f.wertung.offroad ?? '?' }) }) : null) : null,
    besonderheit ? el('p', { text: besonderheit }) : null,
    fahrzeugBezuege(f),
    quellen.length ? el('p', { class: 'leise-text quelle' }, t('quellenKurz') + ': ', ...quellen.flatMap((q, i) => [i ? ', ' : '', quellenLink(q.titel, q.url)])) : null);
}

// ---------- Radio ----------
function radioTeile() {
  const { radio } = zustand.daten;
  const titelZahl = radio.sender.reduce((n, s) => n + s.titel.length, 0);
  return [
    el('p', { class: 'leise-text' }, t('radioHinweis', { n: zahl(radio.sender.length), m: zahl(titelZahl) }) + ' ',
      quellenLink('Rockstar Games', radio.link), ', ' + t('radioAbgleich', { stand: datum(radio.stand) })),
    feld(radio, 'hinweise') ? el('details', { class: 'unterliste' }, el('summary', { text: t('radioMehr') }), el('p', { class: 'leise-text', text: feld(radio, 'hinweise') })) : null,
    ...radio.sender.map((s) => el('details', { class: 'kapitel radio-sender', open: zustand.radioOffen.has(s.id), ontoggle: (ev) => { if (ev.target.open) zustand.radioOffen.add(s.id); else zustand.radioOffen.delete(s.id); } },
      el('summary', {}, el('span', { class: 'kapitel-name' }, el('span', { class: 'treffer-name', text: s.name }), el('span', { class: 'treffer-zusatz', text: ` · ${feld(s, 'genre')}` })),
        el('span', { class: 'zahl', text: s.titel.length ? zahl(s.titel.length) : 'Talk' })),
      feld(s, 'beschreibung') ? el('p', { text: feld(s, 'beschreibung') }) : null,
      el('p', { class: 'leise-text', text: `${t('radioHosts')}: ${feld(s, 'hosts')}` }),
      feld(s, 'hinweis') ? el('p', { class: 'leise-text', text: feld(s, 'hinweis') }) : null,
      el('div', { class: 'bezug-reihe', 'data-bezug': s.id }, merkKnopf(s.id), bezugKnoepfe(s.id)),
      s.titel.length
        ? el('ol', { class: 'radio-titel' }, s.titel.map((ti) => el('li', {}, el('span', { class: 'treffer-name', text: ti[1] }), el('span', { class: 'treffer-zusatz', text: ti[0] }))))
        : el('p', { class: 'leise-text', text: t('radioOhneTitel') })))
  ];
}

// ---------- Erfolge ----------
// Die 55 Trophäen zum Nachschlagen und Abhaken je Durchgang (Haken wie alle anderen in punkte). Was Spoilerfrei von einer
// versteckten Trophäe zeigt, entscheidet erfolgSicht in js/erfolge.js. Die 100-%-Liste hakt hier nichts ab, beides bleibt getrennt.
// Der deutsche Name steht nur in der deutschen Oberfläche neben dem englischen, und nur, wenn er anders lautet
const erfolgNameDe = (s) => (sprache === 'de' && s.name_de !== s.name ? s.name_de : null);
function erfolgeTeile() {
  const d = zustand.daten.erfolge; const p = aktiv(); const st = stand(); const erf = zustand.erf; const g = d.gesamt;
  const an = (id) => istGefunden(p, id); const es = erfolgStand(d.erfolge, an);
  const setze = async (neu) => {
    const fokus = document.activeElement?.dataset?.fokus;
    Object.assign(zustand.erf, neu); zustand.nachMarkiert = null; await speicher.einstellungSchreiben('erf', { ...zustand.erf }); nachschlagenZeichnen();
    if (fokus) document.querySelector(`[data-fokus="${CSS.escape(fokus)}"]`)?.focus();
  };
  const merken = (id) => (ev) => { if (ev.target.open) zustand.erfOffen.add(id); else zustand.erfOffen.delete(id); };
  const sichten = d.erfolge.map((e) => erfolgSicht(e, sprache, zustand.spoilerfrei, st));
  const zu = sichten.filter((s) => s.zu).length;
  const schild = (text, klasse = 'ruhig') => el('span', { class: `schildchen ${klasse}`, text });
  const absatz = (kopf, text) => (text ? el('p', {}, el('strong', { text: `${t(kopf)}: ` }), text) : null);
  const zeile = (s) => {
    const fertig = an(s.id); const de = erfolgNameDe(s);
    const schilder = el('span', { class: 'erf-schilder' },
      schild(t('erfStufe_' + s.stufe), `stufe stufe-${s.stufe}`),
      s.zu ? null : schild(`${zahl(s.gamerscore)} G`),
      s.versteckt ? schild(t('erfVersteckt')) : null,
      s.verpassbar ? schild(t('erfVerpassbar'), '') : null,          // ohne „ruhig“: fällt in der Farbe der Schildchen auf
      s.ab_kapitel ? schild(`${t('ab')} ${s.ab_kapitel}`) : null);
    // zu: weder Name noch Inhalt, und kein Haken, solange Spoilerfrei die Trophäe verbirgt
    if (s.zu) {
      return el('li', { class: `eintrag erfolg zu${fertig ? ' abgehakt' : ''}` },
        el('label', {}, el('input', { type: 'checkbox', checked: fertig, disabled: true }), el('span', { class: 'eintrag-name', text: t('erfZu') }), schilder));
    }
    return el('li', { class: `eintrag erfolg${fertig ? ' abgehakt' : ''}${zustand.nachMarkiert === s.id ? ' gefunden' : ''}`, 'data-erfolg': s.id },
      sternKnopf(s.id),
      el('label', {},
        el('input', { type: 'checkbox', checked: fertig, 'data-fokus': `erf-${s.id}`, onchange: () => abhaken(s.id) }),
        el('span', { class: 'eintrag-name' }, s.name, de ? ' ' : null, de ? el('span', { class: 'erf-de', text: de }) : null),
        schilder),
      el('p', { class: 'leise-text einzug', text: s.bedingung }),
      el('details', { class: 'unterliste erf-anleitung', open: zustand.erfOffen.has(s.id), ontoggle: merken(s.id) },
        el('summary', { text: t('erfAnleitung') }),
        el('p', { text: s.anleitung }),
        s.schritte.length ? el('ol', {}, s.schritte.map((x) => el('li', { text: x }))) : null,
        absatz('erfVoraussetzung', s.voraussetzung), absatz('erfOrt', s.ort), absatz('erfAufwand', s.aufwand), absatz('erfFallen', s.fallen),
        absatz('erfSpoiler', s.spoiler ?? (s.spoilerZu ? t('erfSpoilerZu') : null)),
        s.zeile ? zeilenKnopf(s.zeile) : null,
        bezugReihe(s.id, { ohne: new Set(s.zeile ? [s.zeile] : []) })));
  };
  const auswahlText = { alle: 'fzAlle', offen: 'offen', verpassbar: 'erfVerpassbar' };
  return [
    gurt(`${es.fertig} / ${es.gesamt}`, es.fertig / es.gesamt, t('erfG', { n: zahl(es.g), m: zahl(es.gGesamt) })),
    el('p', { class: 'leise-text', text: t('erfEinleitung', { n: zahl(g.anzahl), p: g.platin, g: g.gold, s: g.silber, b: g.bronze, v: g.versteckt }) }),
    el('details', { class: 'unterliste', open: zustand.erfOffen.has('hinweise'), ontoggle: merken('hinweise') },
      el('summary', { text: t('erfMehr') }), el('p', { class: 'leise-text', text: feld(d, 'hinweise') }), el('p', { class: 'leise-text', text: feld(g, 'hinweis') })),
    el('div', { class: 'chips', role: 'group', 'aria-label': t('erfAuswahl') }, ERF_AUSWAHL.map((a) => chip({
      text: t(auswahlText[a]), an: erf.auswahl === a, anzahl: zahl(erfolgListe(sichten, { auswahl: a }, an).length), fokus: `erf-${a}`, onKlick: () => setze({ auswahl: a })
    }))),
    el('div', { class: 'reihe fz-wahl' }, el('label', {}, el('span', { class: 'unterkopf', text: t('fzSortierung') }),
      el('select', { 'data-fokus': 'erf-sort', onchange: (e) => setze({ sortierung: e.target.value }) },
        new Option(t('erfStufe'), 'stufe', false, erf.sortierung !== 'kapitel'), new Option(t('kapitel'), 'kapitel', false, erf.sortierung === 'kapitel')))),
    zu ? el('p', { class: 'leise-text', text: t('erfZuHinweis', { n: zahl(zu) }) }) : null,
    el('ul', { class: 'missionen eintraege erfolge' }, erfolgListe(sichten, erf, an, zustand.nachMarkiert).map(zeile)),
    el('p', { class: 'leise-text quelle' }, t('erfStand', { stand: datum(d.stand) }) + ' ' + t('quellenKurz') + ': ',
      ...d.quellen.flatMap((q, i) => [i ? ', ' : '', quellenLink(q.titel, q.url), q.lizenz ? ` (${q.lizenz})` : '']))
  ].filter(Boolean);
}

// Einen Erfolg aufschlagen (aus der Suche): Reiter und Bereich öffnen, Anleitung aufklappen, hinrollen, markieren.
// Eine Auswahl, die ihn ausblendet, bleibt, wie sie ist; der Treffer steht trotzdem in der Liste (erfolgListe, immer).
async function erfolgZeigen(id) {
  zustand.tab = 'nachschlagen'; zustand.nachBereich = 'erfolge'; zustand.nachMarkiert = id; zustand.erfOffen.add(id);
  await speicher.einstellungSchreiben('tab', 'nachschlagen'); await speicher.einstellungSchreiben('nachBereich', 'erfolge');
  k.karte.closePopup(); allesZeichnen();
  document.querySelector(`[data-erfolg="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'start', behavior: ROLLEN });
}

// ---------- Cheats ----------
// Fenster mit allen Cheats, nach Gruppen. Freischaltungen, die eine spätere Mission nennen, bleiben spoilerfrei verborgen.
function cheatsZeigen(markiert) {
  const c = zustand.daten.cheats; const st = stand();
  const mitCode = c.cheats.filter((x) => x.code).length;
  const hat = (x) => istGefunden(aktiv(), x.id); const standText = () => t('cheatsHat', { n: zahl(c.cheats.filter(hat).length), m: zahl(c.cheats.length) });
  const zaehler = el('p', { class: 'leise-text', text: standText() });
  // Haken „freigeschaltet“ je Cheat und Durchgang; „Fehlt noch“ zeigt nur, was offen ist
  const umschaltenCheat = async (x, li) => { await profilSichern(umschalten(aktiv(), x.id)); li.classList.toggle('hat', hat(x)); zaehler.textContent = standText(); allesZeichnen(); if (zustand.cheatsFehlt && hat(x)) li.hidden = true; };
  fensterZeigen(
    el('h2', { id: 'fenster-titel', text: 'Cheats' }),
    el('p', { class: 'leise-text', text: t('cheatsZahl', { n: zahl(c.cheats.length), m: zahl(mitCode) }) }),
    feld(c, 'eingabe') ? el('p', { text: feld(c, 'eingabe') }) : null,
    feld(c, 'regeln') ? el('p', { class: 'leise-text', text: feld(c, 'regeln') }) : null,
    zaehler,
    el('div', { class: 'chips' }, chip({ text: t('cheatsFehlt'), an: zustand.cheatsFehlt, anzahl: zahl(c.cheats.filter((x) => !hat(x)).length), fokus: 'cheats-fehlt', onKlick: () => { zustand.cheatsFehlt = !zustand.cheatsFehlt; cheatsZeigen(); } })),
    ...c.gruppen.map((g) => {
      const liste = c.cheats.filter((x) => x.gruppe === g.id && (!zustand.cheatsFehlt || !hat(x) || x.id === markiert));
      if (!liste.length) return null;
      return el('section', { class: 'cheat-gruppe' },
        el('h3', { class: 'unterkopf', text: `${feld(g, 'name')} (${zahl(liste.length)})` }),
        el('ul', { class: 'cheat-liste' }, liste.map((x) => {
          const frei = kapitelText(x, 'freischaltung', sprache, zustand.spoilerfrei, st);
          const li = el('li', { class: [x.id === markiert ? 'gefunden' : null, hat(x) ? 'hat' : null].filter(Boolean).join(' ') || null, 'data-cheat': x.id },
            el('div', { class: 'cheat-kopf' }, el('label', { class: 'cheat-haken' }, el('input', { type: 'checkbox', checked: hat(x), 'aria-label': `${x.name}: ${t('cheatHat')}`, 'data-fokus': `cheat-${x.id}`, onchange: () => umschaltenCheat(x, li) }), el('span', { class: 'treffer-name', text: x.name })),
              x.code ? el('code', { class: 'cheat-code', text: x.code }) : el('span', { class: 'leise-text', text: t('cheatOhneCode') })),
            feld(x, 'wirkung') ? el('p', { text: feld(x, 'wirkung') }) : null,
            frei.text || frei.ab ? el('p', { class: 'leise-text', text: frei.text ? `${t('cheatFrei')}: ${frei.text}` : t('cheatFreiSpaeter', { n: frei.ab }) }) : null,
            el('div', { class: 'bezug-reihe', 'data-bezug': x.id }, merkKnopf(x.id), bezugKnoepfe(x.id)));
          return li;
        })));
    }),
    el('p', { class: 'leise-text quelle' }, t('cheatsStand', { stand: datum(c.stand) }) + ' ' + t('quellenKurz') + ': ',
      ...(c.quellen ?? []).flatMap((q, i) => [i ? ', ' : '', quellenLink(q.titel, q.url)])));
  if (markiert) document.querySelector(`[data-cheat="${CSS.escape(markiert)}"]`)?.scrollIntoView({ block: 'center' });
}

// Einen Eintrag aufschlagen (aus der Suche oder aus einem Karten-Fenster): Reiter, Bereich und Gruppe öffnen, hinrollen, markieren
async function eintragZeigen(id) {
  const e = zustand.daten.nachschlagen.eintraege.find((x) => x.id === id);
  if (!e) return;
  zustand.tab = 'nachschlagen'; zustand.nachBereich = e.bereich; zustand.nachMarkiert = id;
  if (e.gruppe) zustand.nachOffen.add(e.gruppe);
  await speicher.einstellungSchreiben('tab', 'nachschlagen'); await speicher.einstellungSchreiben('nachBereich', e.bereich);
  k.karte.closePopup(); allesZeichnen();
  rollHin(document.querySelector(`[data-eintrag="${CSS.escape(id)}"]`));
}

// Orte bestimmter Arten auf der Karte zeigen (aus der 100-%-Liste, dem Reiter Nachschlagen oder dem Ladenwissen):
// der Filter steht danach genau auf diesen Arten, die Karte zeigt den Ausschnitt mit allen Treffern.
const orteDerArten = (ids) => [...sichtbarePins(), ...sichtbareCommunity()].filter((o) => o.artIds?.some((a) => ids.includes(a)));
function aufKarteKnopf(ids, nachher) {
  const n = ids?.length ? orteDerArten(ids).length : 0;
  return n ? knopf(t('aufKarte', { n: zahl(n) }), () => { nachher?.(); artenZeigen(ids); }, 'knopf leise klein') : null;
}
async function artenZeigen(ids) {
  filterLeeren(); zustand.gesucht.clear(); markierungWeg(k);
  for (const id of ids) { zustand.filter.arten.add(id); zustand.artOffen.add(artMit(id).gruppe); }
  zustand.tab = 'karte'; await speicher.einstellungSchreiben('tab', 'karte');
  await filterGeaendert();
  k.karte.closePopup(); karteInsBild(); ausschnittZeigen(k, orteDerArten(ids));
}

// Fundorte von Sammel-Arten auf der Karte zeigen: die Arten werden eingeschaltet (andere bleiben, wie sie sind), die Karte zeigt den Ausschnitt
function fundKnopf(katIds) {
  const kats = (katIds ?? []).map(fundKat).filter(Boolean); const p = aktiv();
  if (!kats.length) return null;
  const sicht = fundSicht().filter((x) => kats.some((k2) => k2.id === x.kat));
  if (!sicht.length) return null;
  const fertig = sicht.filter((x) => istGefunden(p, x.id)).length;
  return knopf(t('fundAufKarte', { n: zahl(sicht.length), m: zahl(fertig) }), () => fundZeigen(kats.map((k2) => k2.id)), 'knopf leise klein');
}
async function fundZeigen(katIds, id, nur) {
  // Umfasst die Liste nur einen Teil ihrer Arten (Zeile Gang Operations: ohne die Reviere), stehen genau diese Punkte auf der Karte,
  // so wie Suchtreffer; sonst werden die Arten eingeschaltet
  const teil = Boolean(nur) && fundSicht().some((x) => katIds.includes(x.kat) && !nur.includes(x.id));
  if (teil) { zustand.gesucht.clear(); for (const x of nur) zustand.gesucht.add(x); }
  else for (const x of katIds) { zustand.filter.sammeln.add(x); zustand.sammelOffen.add(fundKat(x).gruppe); }
  zustand.tab = 'karte'; await speicher.einstellungSchreiben('tab', 'karte');
  await filterGeaendert();
  k.karte.closePopup(); karteInsBild();
  if (id) { pinOeffnen(k, id); return; }
  ausschnittZeigen(k, fundSicht().filter((x) => (nur ? nur.includes(x.id) : katIds.includes(x.kat))));
}

// Aufklappbare Namensliste von Fundorten (eine Art, schon sortiert): Haken setzen, Namen antippen fliegt zum Punkt auf der Karte.
// Die Zeilen entstehen erst beim Aufklappen, damit 480 Sammelkarten den Reiter nicht bremsen, solange die Liste zu ist.
function fundListe(liste, schluessel, titel, verborgen, name) {
  const hinweis = verborgen ? el('p', { class: 'leise-text fund-verborgen', text: t(liste.length ? 'fundVerborgen' : 'fundAlleVerborgen', { n: zahl(verborgen.n), k: verborgen.k, stand: stand(), name: name ?? '' }) }) : null;
  if (!liste.length) return hinweis;
  const rahmen = (...teile) => (hinweis ? el('div', { class: 'fund-liste-rahmen' }, ...teile, hinweis) : teile[0]);
  const p = aktiv(); const fertig = liste.filter((x) => istGefunden(p, x.id)).length;
  const kopf = el('summary', { 'data-fokus': `fl-${schluessel}` }, el('span', { text: titel ?? t('fundListe', { n: zahl(liste.length) }) }), el('span', { class: 'zahl', text: `${zahl(fertig)} / ${zahl(liste.length)}` }));
  if (!zustand.fundListeOffen.has(schluessel)) {
    return rahmen(el('details', { class: 'unterliste fund-liste', ontoggle: (ev) => { if (ev.target.open) { zustand.fundListeOffen.add(schluessel); allesZeichnen(); } } }, kopf));
  }
  // Zwischenzeilen: je Untergruppe; umfasst die Liste mehrere Arten und trägt eine Art nur eine Untergruppe bei, heißt die Zwischenzeile wie die Art (die Gang)
  const katIds = [...new Set(liste.map((x) => x.kat))]; const ugJeKat = new Map(); for (const x of liste) ugJeKat.set(x.kat, (ugJeKat.get(x.kat) ?? new Set()).add(x.untergruppe));
  const mehrere = katIds.length > 1 || new Set(liste.map((x) => x.untergruppe)).size > 1;
  const reihen = []; let vorige;
  for (const x of liste) {
    const gruppe = `${x.kat}|${x.untergruppe}`;
    if (mehrere && gruppe !== vorige) { const ug = fundUnter(x); const nurArt = katIds.length > 1 && ugJeKat.get(x.kat).size === 1; reihen.push(el('li', { class: 'untergruppe', text: nurArt ? feld(fundKat(x.kat), 'name') : ug ? feld(ug, 'name') : t('fundOhneGruppe') })); vorige = gruppe; }
    const an = istGefunden(p, x.id);
    reihen.push(el('li', { class: `fund-reihe${an ? ' fertig' : ''}` },
      el('input', { type: 'checkbox', checked: an, 'aria-label': fundName(x), 'data-fokus': `fh-${schluessel}-${x.id}`, onchange: () => abhaken(x.id) }),
      el('button', { type: 'button', class: 'fund-name', 'aria-label': t('fundNameKarte', { name: fundName(x) }), 'data-fokus': `fk-${schluessel}-${x.id}`, onclick: () => fundZeigen([x.kat], x.id) },
        el('span', { class: 'eintrag-name', text: fundName(x) }), el('span', { class: 'leise-text', text: feld(x, 'lage') })),
      x.wieder ? el('span', { class: 'schildchen', text: t('fundWiederKurz_' + fundWieder(zustand.daten.fundorte, x).stufe) }) : null,
      x.genau !== 'genau' ? el('span', { class: 'schildchen', text: t('fundGenauKurz_' + x.genau) }) : null));
  }
  return rahmen(el('details', { class: 'unterliste fund-liste', open: true, ontoggle: (ev) => { if (!ev.target.open) zustand.fundListeOffen.delete(schluessel); } }, kopf,
    knopf(t('fundListeAlle', { n: zahl(liste.length) }), () => fundZeigen(katIds, null, liste.map((x) => x.id)), 'knopf leise klein', { 'data-fokus': `fa-${schluessel}` }),
    el('ul', { class: 'missionen eintraege fund-reihen' }, reihen)));
}

// Fenster eines Fundorts: was es ist, wo genau, wie man hinkommt, wie sicher die Lage ist; Abhaken wie bei jedem Ort
function routePopup(r) {
  return el('div', { class: 'popup' },
    el('strong', { class: 'schild popup-titel', text: feld(r, 'name') }),
    el('p', { class: 'leise-text', text: feld(fundKat(r.kat), 'name') }),
    el('p', { text: feld(r, 'text') }), el('p', { text: feld(r, 'tipp') }),
    el('p', { class: 'leise-text', text: feld(zustand.daten.routen, 'hinweis') }));
}

// Notiz zu einem Fundort oder festen Ort, je Durchgang: aufklappbar, damit das Fenster klein bleibt; mit Notiz steht sie offen da
function notizTeil(id) {
  const text = notizVon(aktiv(), id);
  const eingabe = el('textarea', { class: 'notiz-feld', rows: '2', maxlength: String(NOTIZ_LAENGE), 'aria-label': t('notiz') }); eingabe.value = text;
  return el('details', { class: 'unterliste notiz', open: Boolean(text) },
    el('summary', { text: t(text ? 'notizDeine' : 'notizNeu') }), eingabe,
    el('div', { class: 'reihe' }, popupKnopf(t('notizSpeichern'), async () => { await profilSichern(setzeNotiz(aktiv(), id, eingabe.value)); allesZeichnen(); pinOeffnen(k, id); }, 'knopf leise klein')),
    el('p', { class: 'leise-text', text: t('notizHinweis') }));
}

function fundortPopup(f, schliessen) {
  const { karte } = zustand.daten; const kat = fundKat(f.kat); const ug = fundUnter(f);
  const an = istGefunden(aktiv(), f.id); const wieder = fundWieder(zustand.daten.fundorte, f);
  return el('div', { class: 'popup' },
    el('strong', { class: 'schild popup-titel', text: fundName(f) }),
    el('p', { class: 'leise-text', text: [feld(kat, 'name'), ug ? feld(ug, 'name') : null, county(f.county)?.name ?? t('ohneCounty'), `${t('planquadrat')} ${planquadrat(f.x, f.y, karte.gitter)}`].filter(Boolean).join(' · ') }),
    eigenesBild(f.id, fundName(f)),
    el('p', { text: feld(f, 'lage') }),
    feld(f, 'hinweis') ? el('p', {}, el('strong', { text: `${t('fundHinweis')}: ` }), feld(f, 'hinweis')) : null,
    // Fahrzeuge: kommt es nach dem Mitnehmen wieder oder ist es einmalig
    wieder ? el('p', { class: 'fund-wieder' }, el('strong', { text: `${t('fundWieder_' + wieder.stufe)}: ` }), feld(wieder, 'text')) : null,
    // Lösungen (Codes, Passwörter) wie bei den Geheimnissen nur, wenn Spoilerfrei aus ist; sonst ein Satz, dass es eine gibt
    feld(f, 'loesung') ? el('p', {}, el('strong', { text: `${t('fundLoesung')}: ` }), zustand.spoilerfrei ? t('fundLoesungVerborgen') : feld(f, 'loesung')) : null,
    el('p', { class: 'leise-text', text: [f.ab_kapitel ? `${t('ab')} ${f.ab_kapitel}` : null, t('fundGenau_' + f.genau)].filter(Boolean).join(' · ') }),
    notizTeil(f.id),
    el('div', { class: 'reihe' },
      popupKnopf(an ? t('zuruecknehmen') : t('abhaken'), () => { schliessen(); abhaken(f.id); }),
      standortKnopf(f, 'knopf leise'),
      popupKnopf(t('fundInListe'), () => { schliessen(); fundInListe(f); }, 'knopf leise'),
      merkKnopf(f.id, 'knopf leise'), bildWortKnopf(f.id, fundName(f), schliessen),
      // Verknüpfungen: Datenblatt des Fahrzeugs, Eintrag der Waffe oder des Tiers, alles Übrige, Zeile der 100-%-Liste
      fundBezuege(f, popupKnopf, 'knopf leise'),
      kat.zeile && zeileName(kat.zeile) ? popupKnopf(t('nachZeile', { name: zeileName(kat.zeile) }), () => { schliessen(); zeileZeigen(kat.zeile); }, 'knopf leise') : null));
}

// Fundort in der Liste unter Nachschlagen aufschlagen
async function fundInListe(f) {
  zustand.tab = 'nachschlagen'; zustand.nachBereich = 'fundorte'; zustand.nachMarkiert = f.id; zustand.fundOffen.add(f.kat);
  await speicher.einstellungSchreiben('tab', 'nachschlagen'); await speicher.einstellungSchreiben('nachBereich', 'fundorte');
  k.karte.closePopup(); allesZeichnen();
  rollHin(document.querySelector(`[data-eintrag="${CSS.escape(f.id)}"]`));
}

// Bereich Fundorte unter Nachschlagen: jede Art mit allen Fundorten, je Untergruppe, jeder einzeln abhakbar
function fundorteTeile() {
  const fk = zustand.daten.fundorte; const p = aktiv(); const fs = fundSicht();
  const gesamt = fundEigene().length; const fertig = fundEigene().filter((x) => istGefunden(p, x.id)).length;
  const teile = [gurt(`${zahl(fertig)} / ${zahl(gesamt)}`, gesamt ? fertig / gesamt : 0, null), el('p', { class: 'leise-text', text: feld(fk, 'hinweis') })];
  for (const g of fk.gruppen) {
    const kats = fk.kategorien.filter((x) => x.gruppe === g.id && fk.fundorte.some((y) => y.kat === x.id) && !namenVerborgen(x, fs));
    if (!kats.length) continue;
    teile.push(el('h3', { class: 'unterkopf', text: feld(g, 'name') }));
    for (const kat of kats) {
      const s = fundortStand(fk, kat.id, p, fs); const eigene = fundorteSortiert(fs.filter((x) => x.kat === kat.id), kat);
      const zeile = (x) => {
        const an = istGefunden(p, x.id);
        return el('li', { class: `eintrag${zustand.nachMarkiert === x.id ? ' gefunden' : ''}`, 'data-eintrag': x.id },
          sternKnopf(x.id), bildKnopf(x.id, fundName(x)),
          el('label', { class: an ? 'fertig' : null },
            el('input', { type: 'checkbox', checked: an, 'data-fokus': `n-${x.id}`, onchange: () => abhaken(x.id) }),
            el('span', { class: 'eintrag-name', text: fundName(x) }),
            x.genau !== 'genau' ? el('span', { class: 'schildchen', text: t('fundGenauKurz_' + x.genau) }) : null),
          el('p', { class: 'leise-text einzug', text: feld(x, 'lage') }),
          feld(x, 'hinweis') ? el('p', { class: 'leise-text einzug', text: feld(x, 'hinweis') }) : null,
          x.wieder ? el('p', { class: 'leise-text einzug', text: `${t('fundWieder_' + fundWieder(zustand.daten.fundorte, x).stufe)}: ${feld(fundWieder(zustand.daten.fundorte, x), 'text')}` }) : null,
          el('div', { class: 'einzug bezug-reihe' }, knopf(t('fundKarte'), () => fundZeigen([x.kat], x.id), 'knopf leise klein', { 'data-fokus': `nk-${x.id}` }), fundBezuege(x)));
      };
      // Untergruppen (Sets, Wracks, Typen) als Zwischenzeilen, wenn es mehr als eine gibt
      const reihen = []; let vorige;
      for (const x of eigene) {
        if ((kat.untergruppen?.length ?? 0) > 1 && x.untergruppe !== vorige) { const ug = fundUnter(x); reihen.push(el('li', { class: 'untergruppe', text: ug ? feld(ug, 'name') : t('fundOhneGruppe') })); vorige = x.untergruppe; }
        reihen.push(zeile(x));
      }
      const verborgen = s.gesamt - s.sichtbar;
      teile.push(el('details', { class: 'kapitel', open: zustand.fundOffen.has(kat.id), ontoggle: (ev) => { if (ev.target.open) zustand.fundOffen.add(kat.id); else zustand.fundOffen.delete(kat.id); } },
        el('summary', {}, el('span', { class: 'kapitel-name' }, fundZeichenEl(kat, 18), ` ${feld(kat, 'name')}`), el('span', { class: 'zahl', text: `${zahl(s.fertig)} / ${zahl(s.gesamt)}` })),
        feld(kat, 'text') && !(zustand.spoilerfrei && (kat.text_ab ?? 1) > stand()) ? el('p', { class: 'leise-text', text: feld(kat, 'text') }) : null,
        el('div', { class: 'reihe' }, fundKnopf([kat.id]), kat.zeile ? zeilenKnopf(kat.zeile) : null,
          s.sichtbar ? knopf(t('druckOffene'), () => fundDrucken(kat), 'knopf leise klein', { 'data-fokus': `druck-${kat.id}` }) : null),
        el('ul', { class: 'missionen eintraege' }, reihen),
        verborgen ? el('p', { class: 'leise-text', text: t('fundSpaeter', { n: zahl(verborgen) }) }) : null));
    }
  }
  teile.push(el('p', { class: 'leise-text quelle', text: t('nachStand', { stand: datum(fk.stand) }) + ' ' + feld(fk, 'quelle') }));
  return teile;
}

// Zeichen der Karte in der Legende: was U, G, P und der Stern bedeuten
function legendeZeichnen() {
  const zeile = (zeichen, text, klasse = 'lz') => el('li', {}, el('b', { class: klasse, 'aria-hidden': 'true', text: zeichen }), el('span', { text }));
  const kat = (id) => kategorie(id);
  $('#legende-zeichen').replaceChildren(
    ...['safehouse', 'garage', 'ort'].map((id) => zeile(kat(id).zeichen, feld(kat(id), 'name'))),
    zeile(kat('g-parkhaus').zeichen, t('lz_parkhaus'), 'lz schild-ort'),
    zeile(kat('eigen').zeichen, t('lz_eigen'), 'lz rund'),
    el('li', {}, zeichenEl('kleidung', 18), el('span', { text: t('lz_zeichen') })),
    el('li', {}, fundZeichenEl({ zeichen: 'flamingo', farbe: '--vc-art-sammeln' }, 18), el('span', { text: t('lz_fund') })),
    zeile('', t('lz_route'), 'lz strecke'),
    zeile('', t('lz_punkt'), 'lz punkt'),
    zeile('', t('lz_ich'), 'lz ichpunkt'));
}

// ---------- Missionen ----------
function missionenZeichnen() {
  const p = aktiv(); const { missionen } = zustand.daten; const ms = missionsStand(p);
  if (!zustand.offeneKapitel) {
    const erstes = missionen.kapitel.find((kap) => kap.missionen.some((m) => !m.optional && !istGefunden(p, m.id)));   // optionale halten kein Kapitel offen
    zustand.offeneKapitel = new Set(erstes ? [erstes.id] : []);
  }
  const texte = { mission: t('mission'), geschwaerzt: t('geschwaerzt'), sprache }; const st = stand();
  // Deutsche Fassung: der Titel aus dem deutschen Spiel vorn, der englische klein dahinter (so heißen die Missionen in Guides)
  const kern = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const original = (x, zu) => (sprache === 'de' && !zu && x.name_de && x.name && kern(x.name_de) !== kern(x.name) && !x.name_de.includes('**') ? el('span', { class: 'name-original', lang: 'en', text: x.name }) : null);
  const teile = [gurt(`${ms.fertig} / ${ms.gesamt}`, ms.gesamt ? ms.fertig / ms.gesamt : 0, t('missionen'))];
  // Der letzte Sammelhaken von „Ich bin hier“ bleibt zurücknehmbar, solange noch einer seiner Haken sitzt
  const zurueck = zustand.binZurueck?.ids.filter((id) => istGefunden(p, id)) ?? [];
  if (zurueck.length) teile.push(el('p', { class: 'leise-text bin-zurueck' }, t('binHierZurueck', { n: zahl(zustand.binZurueck.ids.length), name: zustand.binZurueck.name }), ' ',
    knopf(t('rueckgaengig'), () => binZuruecknehmen(), 'knopf leise klein', { 'data-fokus': 'bin-zurueck' })));
  for (const kap of missionen.kapitel) {
    const verborgen = zustand.spoilerfrei && kap.nr > st;
    const fertig = kap.missionen.filter((m) => istGefunden(p, m.id)).length;
    const liste = el('ul', { class: 'missionen' }, kap.missionen.map((m) => {
      const an = istGefunden(p, m.id); const frei = verborgen ? null : feld(m, 'frei');
      const ablauf = verborgen ? null : feld(m, 'ablauf'); const tipp = verborgen ? null : feld(m, 'tipp');
      const davor = verborgen || an ? 0 : missionenDavor(p, missionen, m.id).length;   // sichere Vorgänger ohne Haken
      const name = missionsName(m, kap, zustand.spoilerfrei, texte, st);
      return el('li', { class: zustand.missionMarkiert === m.id ? 'gefunden' : null, 'data-mission': m.id },
        verborgen ? null : sternKnopf(m.id),
        davor ? knopf(t('binHier'), () => binBei(m.id, name), 'knopf leise klein bin-hier', { 'data-bin': m.id, 'data-fokus': `bin-${m.id}`, title: t('binHierBei', { name }), 'aria-label': t('binHierBei', { name }) }) : null,
        el('label', { class: an ? 'fertig' : null },
          el('input', { type: 'checkbox', checked: an, 'data-fokus': `m-${m.id}`, onchange: () => abhaken(m.id) }),
          el('span', {}, missionsName(m, kap, zustand.spoilerfrei, texte, st), original(m, verborgen)),
          m.optional && !verborgen ? el('span', { class: 'schildchen', text: t('optional') }) : null),
        frei ? el('p', { class: 'leise-text einzug', text: `${t('schaltetFrei')}: ${frei}` }) : null,
        ablauf || tipp ? el('details', { class: 'unterliste einzug ablauf', 'data-ablauf': m.id, open: zustand.offeneAblaeufe.has(m.id), ontoggle: (e) => { if (e.target.open) zustand.offeneAblaeufe.add(m.id); else zustand.offeneAblaeufe.delete(m.id); } },
          el('summary', { text: t(ablauf && tipp ? 'ablaufTipp' : ablauf ? 'ablauf' : 'tipp') }),
          ablauf ? el('p', { class: 'ablauf-text', text: ablauf }) : null,
          tipp ? el('p', { class: 'ablauf-tipp' }, el('strong', { text: `${t('tipp')}: ` }), tipp) : null) : null,
        verborgen ? null : bezugReihe(m.id));
    }));
    const kopf = el('summary', {}, el('span', { class: 'schild', text: `${t('kapitel')} ${kap.nr}` }),
      el('span', { class: 'kapitel-name' }, verborgen ? t('nameVerborgen') : (sprache === 'de' && kap.name_de) || kap.name, original(kap, verborgen)), el('span', { class: 'zahl', text: `${fertig} / ${kap.missionen.length}` }));
    const d = el('details', { class: 'kapitel', open: zustand.offeneKapitel.has(kap.id), ontoggle: (e) => { if (e.target.open) zustand.offeneKapitel.add(kap.id); else zustand.offeneKapitel.delete(kap.id); } },
      kopf, verborgen ? null : el('p', { class: 'leise-text', text: [feld(kap, 'rahmen'), feld(kap, 'notiz')].filter(Boolean).join(' ') }), liste);
    teile.push(d);
  }
  teile.push(el('p', { class: 'leise-text', text: feld(missionen, 'hinweis') }));
  $('#missionen-inhalt').replaceChildren(...teile);
}

// ---------- Updates ----------
// Reiter Updates: jedes Update des Spiels mit allen Punkten aus Rockstars Patchnotes und den Beobachtungen danach.
// Die Art (neu, behoben, besser, geändert, schlechter) trägt Zeichen und Wort, nicht nur die Farbe. Was Spoilerfrei
// verbirgt und was die Auswahl ausblendet, entscheidet js/updates.js.
const UPD_ZEICHEN = { neu: '+', behoben: '✓', besser: '▲', geaendert: '↔', schlechter: '▼' };
// Anhänge unter den Updates (Liste in data/updates.json) und ihre Überschrift, in dieser Reihenfolge
const UPD_ANHANG = { bekannt_offen: 'updOffen', unveraendert: 'updUnveraendert', ohne_fund: 'updOhneFund', angekuendigt: 'updAngekuendigt' };
const updArtSchild = (art) => el('span', { class: `schildchen updart updart-${art}` }, el('span', { 'aria-hidden': 'true', text: `${UPD_ZEICHEN[art]} ` }), t('updArt_' + art));
// Quellenlinks eines Eintrags; zwei Seiten derselben Quelle heißen „Name“ und „Name (2)“
const updQuellen = (ids) => {
  const jeTitel = new Map();
  return ids.map((id) => zustand.daten.updates.quellen.find((q) => q.id === id)).filter(Boolean).flatMap((q, i) => {
    const n = (jeTitel.get(q.titel) ?? 0) + 1; jeTitel.set(q.titel, n);
    return [i ? ', ' : '', quellenLink(n > 1 ? `${q.titel} (${n})` : q.titel, q.url)];
  });
};
function updatesZeichnen() {
  const d = zustand.daten.updates; const st = stand(); const f = zustand.upd;
  if (!zustand.updOffen) zustand.updOffen = new Set(d.updates.slice(0, 1).map((u) => u.id));
  const merken = (id) => (ev) => { if (ev.target.open) zustand.updOffen.add(id); else zustand.updOffen.delete(id); };
  const offen = d.eintraege.filter((e) => !updVerborgen(e, zustand.spoilerfrei, st));
  const setze = async (neu) => {
    const fokus = document.activeElement?.dataset?.fokus;
    Object.assign(zustand.upd, neu); zustand.updMarkiert = null;
    await speicher.einstellungSchreiben('upd', { ...zustand.upd, arten: [...zustand.upd.arten] }); updatesZeichnen();
    // Nach „Auswahl zurücksetzen“ gibt es den Knopf nicht mehr: der Fokus geht dann zum ersten Knopf der Auswahl statt verloren
    if (fokus) (document.querySelector(`[data-fokus="${CSS.escape(fokus)}"]`) ?? document.querySelector(`[data-fokus="updart-${UPD_ARTEN[0]}"]`))?.focus();
  };
  const artWechsel = (a) => { const arten = new Set(f.arten); if (arten.has(a)) arten.delete(a); else arten.add(a); setze({ arten }); };
  // Die Zahl an jedem Knopf sagt, wie viele Einträge er bei der übrigen Auswahl zeigt
  const zahlBei = (anders) => zahl(offen.filter((e) => updPasst(e, { ...f, ...anders })).length);
  const gewaehlt = Boolean(f.arten.size || f.herkunft !== 'alle' || f.bereich || f.plattform);
  const eintrag = (e) => el('li', { class: `eintrag upd${zustand.updMarkiert === e.id ? ' gefunden' : ''}`, 'data-upd': e.id },
    // Schildchen und Satz in einer Zeile, wie in einem Änderungsprotokoll
    el('p', {}, el('span', { class: 'upd-schilder' }, updArtSchild(e.art),
      e.plattform !== 'alle' ? el('span', { class: 'schildchen ruhig', text: t('updPs_' + e.plattform.replace('-', '')) }) : null,
      e.offiziell ? null : el('span', { class: 'schildchen ruhig', text: t('updBeobachtet') }),
      e.sicher !== 'belegt' ? el('span', { class: 'schildchen', text: t('updSicher_' + e.sicher) }) : null), ' ', feld(e, 'text')),
    e.offiziell ? null : el('p', { class: 'leise-text quelle' }, `${t('quellenKurz')}: `, ...updQuellen(e.quellen)),
    bezugReihe(e.id));
  const update = (u) => {
    const s = updSicht(d.eintraege, u.id, { spoilerfrei: zustand.spoilerfrei, stand: st, filter: f, immer: zustand.updMarkiert });
    const zahlen = updZahlen(offen.filter((e) => e.update === u.id));
    const jeKonsole = (o) => [o?.ps5 ? `PS5 ${o.ps5}` : null, o?.xbox ? `Xbox ${o.xbox}` : null].filter(Boolean).join(', ');
    const fassung = jeKonsole(u.fassungen); const groesse = jeKonsole(feld(u, 'groesse'));
    const bereiche = UPD_BEREICHE.map((b) => [b, s.sichtbar.filter((e) => e.bereich === b)]).filter(([, liste]) => liste.length);
    // Updates vor dem Release haben keine Patchnotes und darum keine Einträge: nur Kurztext, Fassung und Quellen
    return el('details', { class: 'kapitel update', 'data-update': u.id, open: zustand.updOffen.has(u.id), ontoggle: merken(u.id) },
      el('summary', { 'data-fokus': `upd-${u.id}` }, el('span', { class: 'schild', text: datumKurz(u.datum) }), el('span', { class: 'kapitel-name', text: unterName(u) }),
        s.gesamt ? el('span', { class: 'zahl', text: gewaehlt ? `${zahl(s.sichtbar.length)} / ${zahl(s.gesamt - s.verborgen)}` : zahl(s.gesamt - s.verborgen) }) : null),
      el('p', { text: feld(u, 'kurz') }),
      el('p', { class: 'leise-text quelle' }, [datum(u.datum), fassung ? `${t('updFassung')} ${fassung}` : null, groesse ? `${t('updGroesse')} ${groesse}` : null].filter(Boolean).join(' · '),
        u.url ? ' · ' : null, u.url ? quellenLink(t('updNotes'), u.url) : null),
      el('p', { class: 'leise-text quelle' }, `${t('updAngaben')}: `, ...updQuellen(u.quellen)),
      s.gesamt ? el('p', { class: 'leise-text', text: UPD_ARTEN.filter((a) => zahlen[a]).map((a) => `${zahl(zahlen[a])} ${t('updArt_' + a)}`).join(' · ') }) : null,
      ...bereiche.flatMap(([b, liste]) => [
        el('h3', { class: 'unterkopf', text: `${t('updB_' + b)} (${zahl(liste.length)})` }),
        el('ul', { class: 'missionen eintraege updates' }, liste.map(eintrag))]),
      s.gefiltert ? el('p', { class: 'leise-text', text: t('updGefiltert', { n: zahl(s.gefiltert) }) }) : null,
      s.verborgen ? el('p', { class: 'leise-text', text: t('nachSpaeter', { n: zahl(s.verborgen), k: s.spaeter }) }) : null);
  };
  // Anhänge unter den Updates. Einträge mit Quelle tragen Plattform, Herkunft und Sicherheit wie die Einträge oben;
  // „Gesucht, nichts gefunden“ hat nur den Satz.
  const anhang = (liste, kopf, schluessel) => {
    const zu = liste.filter((e) => updVerborgen(e, zustand.spoilerfrei, st)); const offene = liste.filter((e) => !zu.includes(e));
    // die Wahl der Plattform gilt auch hier: ein Problem nur der PlayStation fällt bei „Xbox“ weg
    const sichtbar = offene.filter((e) => e.id === zustand.updMarkiert || !e.plattform || updPasst(e, { plattform: f.plattform }));
    if (!liste.length) return null;
    const schilder = (e) => [
      e.plattform && e.plattform !== 'alle' ? el('span', { class: 'schildchen ruhig', text: t('updPs_' + e.plattform.replace('-', '')) }) : null,
      e.offiziell === false ? el('span', { class: 'schildchen ruhig', text: t('updBeobachtet') }) : null,
      e.sicher && e.sicher !== 'belegt' ? el('span', { class: 'schildchen', text: t('updSicher_' + e.sicher) }) : null].filter(Boolean);
    return el('details', { class: 'kapitel update', open: zustand.updOffen.has(schluessel), ontoggle: merken(schluessel) },
      el('summary', { 'data-fokus': `upd-${schluessel}` }, el('span', { class: 'kapitel-name', text: t(kopf) }), el('span', { class: 'zahl', text: zahl(sichtbar.length) })),
      el('ul', { class: 'missionen eintraege updates' }, sichtbar.map((e) => el('li', { class: `eintrag upd${zustand.updMarkiert === e.id ? ' gefunden' : ''}`, 'data-upd': e.id },
        el('p', {}, schilder(e).length ? el('span', { class: 'upd-schilder' }, schilder(e)) : null, schilder(e).length ? ' ' : null, feld(e, 'text')),
        e.quellen ? el('p', { class: 'leise-text quelle' }, `${t('quellenKurz')}: `, ...updQuellen(e.quellen)) : null,
        bezugReihe(e.id)))),
      offene.length > sichtbar.length ? el('p', { class: 'leise-text', text: t('updGefiltert', { n: zahl(offene.length - sichtbar.length) }) }) : null,
      zu.length ? el('p', { class: 'leise-text', text: t('nachSpaeter', { n: zahl(zu.length), k: Math.min(...zu.map((e) => e.ab_kapitel)) }) }) : null);
  };
  $('#updates-inhalt').replaceChildren(...[
    el('p', { class: 'leise-text', text: t('updEinleitung', { n: zahl(d.updates.filter((u) => !u.vor_release).length), m: zahl(offen.length), tag: datum(d.release) }) }),
    el('h3', { class: 'unterkopf', text: t('updArten') }),
    el('div', { class: 'chips', role: 'group', 'aria-label': t('updArten') }, UPD_ARTEN.map((a) => {
      const c = chip({ text: t('updArt_' + a), an: f.arten.has(a), anzahl: zahlBei({ arten: new Set([a]) }), fokus: `updart-${a}`, onKlick: () => artWechsel(a) });
      // das Zeichen ist Schmuck wie im Schildchen des Eintrags: nicht vorlesen
      c.querySelector('.name').prepend(el('span', { 'aria-hidden': 'true', text: `${UPD_ZEICHEN[a]} ` }));
      c.classList.add('updart', `updart-${a}`); return c;
    })),
    el('h3', { class: 'unterkopf', text: t('updHerkunft') }),
    el('div', { class: 'chips', role: 'group', 'aria-label': t('updHerkunft') }, UPD_HERKUNFT.map((h) => chip({
      text: t('updHerkunft_' + h), an: f.herkunft === h, anzahl: zahlBei({ herkunft: h }), fokus: `updher-${h}`, onKlick: () => setze({ herkunft: h })
    }))),
    el('div', { class: 'reihe fz-wahl' },
      el('label', {}, el('span', { class: 'unterkopf', text: t('updBereich') }),
        el('select', { 'data-fokus': 'upd-bereich', onchange: (e) => setze({ bereich: e.target.value }) },
          new Option(t('updBereichAlle'), '', false, !f.bereich),
          ...UPD_BEREICHE.filter((b) => b === f.bereich || offen.some((e) => e.bereich === b)).map((b) => new Option(`${t('updB_' + b)} (${zahlBei({ bereich: b })})`, b, false, f.bereich === b)))),
      el('label', {}, el('span', { class: 'unterkopf', text: t('updPlattform') }),
        el('select', { 'data-fokus': 'upd-plattform', onchange: (e) => setze({ plattform: e.target.value }) },
          new Option(t('updP_alle'), '', false, !f.plattform), new Option(t('updP_ps5'), 'ps5', false, f.plattform === 'ps5'), new Option(t('updP_xbox'), 'xbox', false, f.plattform === 'xbox'))),
      gewaehlt ? knopf(t('updFilterWeg'), () => setze({ arten: new Set(), herkunft: 'alle', bereich: '', plattform: '' }), 'knopf leise', { 'data-fokus': 'upd-weg' }) : null),
    ...d.updates.map(update),
    ...Object.entries(UPD_ANHANG).map(([liste, kopf]) => anhang(d[liste] ?? [], kopf, liste)),
    el('p', { class: 'leise-text quelle', text: t('updStand', { stand: datum(d.stand) }) })
  ].filter(Boolean));
}

// Ein Update, einen seiner Einträge oder einen Eintrag eines Anhangs aufschlagen (aus der Suche): Reiter öffnen, aufklappen
// (auf: ID des Updates oder Name des Anhangs), hinrollen, markieren.
// Die Auswahl bleibt, wie sie ist; der Treffer steht trotzdem in der Liste (updSicht, immer).
async function updateZeigen(auf, eintragId) {
  zustand.tab = 'updates'; zustand.updMarkiert = eintragId; (zustand.updOffen ??= new Set(zustand.daten.updates.updates.slice(0, 1).map((u) => u.id))).add(auf);
  await speicher.einstellungSchreiben('tab', 'updates');
  k.karte.closePopup(); allesZeichnen();
  const ziel = document.querySelector(eintragId ? `[data-upd="${CSS.escape(eintragId)}"]` : `[data-update="${CSS.escape(auf)}"]`);
  ziel?.scrollIntoView({ block: eintragId ? 'center' : 'start', behavior: ROLLEN });
}

// ---------- Daten ----------
function datenZeichnen() {
  const neu = seitSicherung(zustand.profile, zustand.pins, zustand.gesichert); const faellig = sicherungFaellig(neu, zustand.gesichert);
  const sich = $('#sicherung-hinweis'); sich.classList.toggle('faellig', faellig);
  sich.textContent = [zustand.gesichert ? t('sicherungStand', { tag: new Date(zustand.gesichert).toLocaleDateString(sprache === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), n: zahl(neu) }) : neu ? t('sicherungNie', { n: zahl(neu) }) : '',
    faellig ? t('sicherungFaellig') : ''].filter(Boolean).join(' ');
  $('#provider-liste').replaceChildren(...alleProvider.map((pr) => el('li', {},
    el('span', { class: pr.aktiv ? 'an' : 'aus', 'aria-hidden': 'true', text: pr.aktiv ? '✓ ' : '○ ' }), el('strong', { text: t(pr.name) }), el('br'), el('span', { class: 'leise-text', text: t(pr.text) }))));
  const g = zustand.daten.gtadb;
  $('#hinweise').replaceChildren(el('p', { class: 'leise-text', text: t('kartenHinweis') }), el('p', { class: 'leise-text', text: feld(zustand.daten.orte, 'hinweis') }),
    el('p', { class: 'leise-text' }, t('gtadbHinweis', { n: zahl(g.orte.length), stand: g.stand }) + ' ',
      el('a', { href: 'https://map.gtadb.org', target: '_blank', rel: 'noopener', text: 'gtadb.org and contributors' }), ', ',
      el('a', { href: 'https://creativecommons.org/licenses/by/4.0/', target: '_blank', rel: 'noopener', text: 'CC BY 4.0' }), '. ' + t('gtadbAenderung') + ' ' + t('ladenHinweis')),
    el('p', { class: 'leise-text' }, t('radioHinweis', { n: zahl(zustand.daten.radio.sender.length), m: zahl(zustand.daten.radio.sender.reduce((n, s) => n + s.titel.length, 0)) }) + ' ',
      quellenLink('Rockstar Games', zustand.daten.radio.link), ', ' + t('radioAbgleich', { stand: datum(zustand.daten.radio.stand) })),
    el('p', { class: 'leise-text' }, t('kartenbildHinweis') + ' ', quellenLink('gtadb.org', 'https://map.gtadb.org'), ', ', quellenLink('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'), '. ' + t('kartenbildAenderung')),
    el('p', { class: 'leise-text' }, t('mapheistHinweis', { n: zahl(zustand.daten.mapheist.orte.length) }) + ' ', quellenLink('mapheist.com', 'https://mapheist.com/en/data/'), ', ', quellenLink('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'), '. ' + t('mapheistAenderung')),
    el('p', { class: 'leise-text' }, t('strassenHinweis', { n: zahl(zustand.daten.strassen.strassen.length), m: zahl(zustand.daten.strassen.strassen.filter((s) => !s.ungefaehr).length) }) + ' ', quellenLink('gta.wiki', 'https://gta.wiki/w/List_of_Street_Names'), ', ', quellenLink('CC BY-NC-SA 3.0', 'https://creativecommons.org/licenses/by-nc-sa/3.0/'), '. ' + t('strassenAenderung')),
    el('p', { class: 'leise-text', text: feld(zustand.daten.fotos, 'hinweis') }));
}

async function speicherHinweis() {
  const dauerhaft = await speicher.dauerhaftAnfragen();
  $('#speicher-hinweis').textContent = t(dauerhaft ? 'speicherDauerhaft' : 'speicherFluechtig');
}

// ---------- Aktionen ----------
// Abhaken. Eine abgehakte Mission aus einem späteren Kapitel hebt das Kapitel des Durchgangs an (kapitelStand),
// solange der Haken sitzt; gespeichert wird nur die eigene Auswahl.
// Danach eine kurze Meldung mit Rückgängig (still: ohne, etwa beim Rückgängig selbst).
async function abhaken(id, still = false) {
  await profilSichern(umschalten(aktiv(), id)); allesZeichnen();
  if (still) $('#meldung').hidden = true;
  if (still || $('#fenster').open) return;
  const name = hakenVerzeichnis().get(id)?.name; if (!name) return;
  meldung(t(istGefunden(aktiv(), id) ? 'meldungAn' : 'meldungAus', { name }), () => abhaken(id, true));
}

// „Ich bin hier“ an einer Mission: hakt nach Rückfrage ab, was dafür sicher schon gespielt ist (missionenDavor in js/fortschritt.js).
// Zurück geht es über die Meldung und, solange die Seite offen ist, über die Zeile oben im Reiter Missionen.
async function binBei(id, name) {
  const ids = missionenDavor(aktiv(), zustand.daten.missionen, id);
  if (!ids.length || !confirm(t(ids.length === 1 ? 'binHierFrage1' : 'binHierFrage', { name, n: zahl(ids.length) }))) return;
  await profilSichern(setzeHaken(aktiv(), ids, true));
  zustand.binZurueck = { ids, name }; zustand.missionMarkiert = id; allesZeichnen();
  meldung(t(ids.length === 1 ? 'binHierMeldung1' : 'binHierMeldung', { n: zahl(ids.length) }), binZuruecknehmen);
}
async function binZuruecknehmen() {
  const ids = (zustand.binZurueck?.ids ?? []).filter((id) => istGefunden(aktiv(), id)); zustand.binZurueck = null;
  if (ids.length) await profilSichern(setzeHaken(aktiv(), ids, false));
  $('#meldung').hidden = true; allesZeichnen();
}

function pinPopup(pin, schliessen) {
  const { karte } = zustand.daten; const eigen = pin.kat === 'eigen';
  const teile = [
    el('strong', { class: 'schild popup-titel', text: pin.name }),
    el('p', { class: 'leise-text', text: `${eigen ? pinArt(pin.art)[sprache] : feld(kategorie(pin.kat), 'name')} · ${county(pin.county)?.name ?? t('ohneCounty')} · ${t('planquadrat')} ${planquadrat(pin.x, pin.y, karte.gitter)}` }),
    fotoTeil(zustand.daten.fotos.orte[pin.id], t('fotoAlt', { name: pin.name }), t('fotoVorbildOrt')),
    eigen ? null : eigenesBild(pin.id, pin.name)
  ].filter(Boolean);
  if (eigen) {
    if (pin.notiz) teile.push(el('p', { text: pin.notiz }));
    // Ringfarbe ändern: sofort speichern, neu zeichnen und das Fenster des Pins wieder öffnen
    teile.push(...ringWahl(pin.ring, (ring) => setTimeout(async () => {
      const { ring: _alt, ...rest } = zustand.pins.find((x) => x.id === pin.id);
      const neu = { ...rest, ...(ring ? { ring } : {}), zeit: Date.now() };
      zustand.pins = zustand.pins.map((x) => (x.id === neu.id ? neu : x)); await speicher.pinSpeichern(neu);
      allesZeichnen(); k.nachId.get(neu.id)?.openPopup();
    }, 0)));
  } else {
    const plaetze = pin.kat === 'garage' ? /\d+ (Stellpl[a-zä]+|spaces?)/.exec(feld(pin, 'text')) : null;
    if (plaetze) teile.push(el('p', {}, el('strong', { text: `${t('eigeneGarage')} · ${plaetze[0]}` })));
    teile.push(el('p', { text: feld(pin, 'text') }));
    // Easter Eggs an gewöhnlichen Orten: wie die Kategorie Geheimnisse nur, wenn Spoilerfrei aus ist
    if (!zustand.spoilerfrei && feld(pin, 'geheim')) teile.push(el('p', { text: feld(pin, 'geheim') }));
    teile.push(el('p', { class: 'leise-text', text: [feld(pin, 'lage'), pin.ab_kapitel ? `${t('ab')} ${pin.ab_kapitel}` : null, t(pin.genau ? 'genau' : 'ungefaehr')].filter(Boolean).join(' · ') }));
    teile.push(versteckZeile(pin, schliessen));
    teile.push(notizTeil(pin.id));
    teile.push(gehoertDazu(pin.id, { mach: popupKnopf, klasse: 'knopf leise klein', vorher: schliessen }));
  }
  const reihe = el('div', { class: 'reihe' }, popupKnopf(istGefunden(aktiv(), pin.id) ? t('zuruecknehmen') : t('abhaken'), () => { schliessen(); abhaken(pin.id); }),
    standortKnopf(pin, 'knopf leise'), eigen ? null : merkKnopf(pin.id, 'knopf leise'), eigen ? null : bildWortKnopf(pin.id, pin.name, schliessen));
  if (eigen) reihe.append(popupKnopf(t('pinBearbeiten'), () => pinBearbeiten(pin.id), 'knopf leise'), popupKnopf(t('pinVerschieben'), () => verschieben(pin.id), 'knopf leise'));
  if (eigen) reihe.append(popupKnopf(t('pinLoeschen'), async () => {
    if (!confirm(t('pinLoeschenFrage'))) return;
    const weg = { ...zustand.pins.find((x) => x.id === pin.id), geloescht: true, zeit: Date.now() };
    zustand.pins = zustand.pins.map((x) => (x.id === weg.id ? weg : x)); await speicher.pinSpeichern(weg); schliessen(); allesZeichnen();
  }, 'knopf leise'));
  teile.push(reihe);
  return el('div', { class: 'popup' }, teile);
}

// Arten der gtadb-Orte (englische Stichworte) in der Sprache der Oberfläche
function lageText(o) { return (sprache === 'en' && o.lage_en) ? o.lage_en : (o.lage || ''); }
// Die Daten tragen Kalendertage (2026-11-30). Als Zeitpunkt wären sie Mitternacht UTC und stünden westlich davon einen Tag zu früh, darum timeZone UTC.
const datum = (iso) => new Date(iso).toLocaleDateString(sprache === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const datumKurz = (iso) => new Date(iso).toLocaleDateString(sprache === 'de' ? 'de-DE' : 'en-GB', { day: '2-digit', month: '2-digit', timeZone: 'UTC' });
const quellenLink = (text, href) => el('a', { href, target: '_blank', rel: 'noopener', text });
const seitenName = (adresse) => { try { return new URL(adresse).hostname.replace(/^www\./, ''); } catch { return adresse; } };

// Freies Foto von Wikimedia Commons (data/fotos.json): immer das reale Vorbild, nie ein Bild aus dem Spiel. Urheber und
// Lizenz stehen am Bild. Lädt es nicht (ohne Netz und noch nie angesehen), verschwindet die ganze Abbildung.
function fotoTeil(foto, alt, vorbildText) {
  if (!foto) return null;
  const frei = /^(public domain|cc0)/i.test(foto.lizenz);
  const bild = el('figure', { class: 'foto' },
    el('img', { src: `assets/fotos/${foto.datei}`, width: foto.b, height: foto.h, loading: 'lazy', decoding: 'async', alt, onerror: () => bild.remove() }),
    el('figcaption', { class: 'leise-text quelle' }, `${vorbildText} ${t('foto')}: ${foto.urheber}, `,
      frei ? t('fotoFrei') : quellenLink(foto.lizenz, foto.lizenz_url), ', ', quellenLink('Wikimedia Commons', foto.seite), '.'));
  return bild;
}

function strasseZeigen(s) {
  const { karte } = zustand.daten;
  const quelle = s.quelle === 'gtawiki'
    ? [quellenLink('gta.wiki', 'https://gta.wiki/w/List_of_Street_Names'), ', ', quellenLink('CC BY-NC-SA 3.0', 'https://creativecommons.org/licenses/by-nc-sa/3.0/')]
    : [quellenLink('gtadb.org', 'https://map.gtadb.org'), ', ', quellenLink('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/')];
  const inhalt = el('div', { class: 'popup' },
    el('strong', { class: 'schild popup-titel', text: s.name }),
    el('p', { class: 'leise-text', text: `${t(s.fern ? 't_fern' : 't_strasse')} · ${s.gebiet ?? county(s.county)?.name ?? t('ohneCounty')}${s.ungefaehr ? '' : ` · ${t('planquadrat')} ${planquadrat(s.x, s.y, karte.gitter)}`}` }),
    el('p', { class: 'leise-text', text: s.ungefaehr ? t(s.x == null ? 'strasseOhneLage' : 'strasseUngefaehr') : t('strasseLage', { n: s.gebaeude }) }),
    el('p', { class: 'leise-text quelle' }, t('quelleGtadb') + ' ', ...quelle));
  if (s.x == null) { k.karte.once('moveend', () => popupZeigen(k, k.karte.getCenter(), inhalt)); ganzeKarte(k); return; }
  stelleMarkieren(k, [s], s.ungefaehr ? 0 : 1, (latlng) => popupZeigen(k, latlng, inhalt));
}

function artText(arten) { return (arten || []).map((a) => { const s = t('art_' + a.replace(/[^a-z]/g, '')); return s.startsWith('art_') ? a : s; }).join(', '); }

function punktPopup(o, schliessen) {
  const { karte } = zustand.daten;
  const quelle = el('p', { class: 'leise-text quelle' }, t('quelleGtadb') + ' ',
    o.quelle === 'mapheist' ? quellenLink('mapheist.com', o.link || 'https://mapheist.com/en/data/') : quellenLink('gtadb.org', 'https://map.gtadb.org'), ', ',
    quellenLink('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'));
  return el('div', { class: 'popup' },
    el('strong', { class: 'schild popup-titel', text: o.name }),
    el('p', { class: 'leise-text', text: `${feld(kategorie(o.kat), 'name')} · ${county(o.county)?.name ?? t('ohneCounty')} · ${t('planquadrat')} ${planquadrat(o.x, o.y, karte.gitter)}` }),
    fotoTeil(zustand.daten.fotos.orte[o.id], t('fotoAlt', { name: o.name }), t('fotoVorbildOrt')),
    o.namenlos ? null : eigenesBild(o.id, o.name),
    lageText(o) ? el('p', { text: lageText(o) }) : null,
    o.art?.length ? el('p', { class: 'leise-text', text: artText(o.art) + (o.sicherheit ? ` · ${t('sicher_' + o.sicherheit)}` : '') }) : null,
    o.unsicher ? el('p', { class: 'leise-text', text: t('unsicher') }) : null,
    o.kat === 'g-parkhaus' ? el('p', { class: 'leise-text', text: t('parkhausText') }) : null,
    zustand.daten.nachschlagen.ladenstufen?.[o.id] ? el('p', { class: 'leise-text', text: t('ladenStufe', { s: zustand.daten.nachschlagen.ladenstufen[o.id] }) + ' ' + t('ladenStufe_' + zustand.daten.nachschlagen.ladenstufen[o.id]) }) : null,
    versteckZeile(o, schliessen),
    o.namenlos ? null : gehoertDazu(o.id, { mach: popupKnopf, klasse: 'knopf leise klein', vorher: schliessen }),
    quelle,
    el('div', { class: 'reihe' }, standortKnopf(o), o.namenlos ? null : merkKnopf(o.id, 'knopf leise'), o.namenlos ? null : bildWortKnopf(o.id, o.name, schliessen)));
}

// Zeile „Versteck auf der Flucht“ im Fenster eines Ortes: wogegen der Ort hilft, mit Sprung zum Fluchtwissen
function versteckZeile(ort, schliessen) {
  if (!ort.versteck || ort.versteck === 'eigen') return null;
  const e = zustand.daten.nachschlagen.eintraege.find((x) => x.versteck === ort.versteck);
  if (!e) return null;
  return el('div', { class: 'versteck-zeile' },
    el('p', {}, el('strong', { text: `${t('versteck')}: ` }), feld(e, 'text')),
    popupKnopf(t('versteckMehr'), () => { schliessen(); eintragZeigen(e.id); }, 'knopf leise klein'));
}

// ---------- Kartenklick und Setzmodus ----------
// Ein Klick ins Leere tut nichts. Erst der Knopf „Pin setzen“ schaltet den Setzmodus ein; der nächste Klick auf die Karte
// öffnet dann das Formular für einen eigenen Pin, danach ist der Modus wieder aus.
function setzmodus(an) {
  zustand.setzmodus = an;
  $('#pin-modus').setAttribute('aria-pressed', String(an));
  if (an && zustand.verschiebe) verschiebenEnde(null);
  verschiebeMarker();
  if (an) { k.karte.closePopup(); karteInsBild(); }
}

// Formular eines eigenen Pins: beim Setzen leer, beim Bearbeiten mit den Werten des Pins. speichern bekommt Art, Name, Notiz und Ring.
function pinFormular(pos, latlng, pin, knopfText, speichern, zweiter) {
  const { karte } = zustand.daten;
  const art = el('select', { id: 'pin-art' }, pinArten.map((a) => new Option(a[sprache], a.id, false, a.id === pin?.art)));
  const name = el('input', { id: 'pin-name', type: 'text', maxlength: '60', autocomplete: 'off', value: pin?.name ?? '' });
  const notiz = el('textarea', { id: 'pin-notiz', rows: '2', maxlength: '240' }); notiz.value = pin?.notiz ?? '';
  let ring = pin?.ring ?? null;
  popupZeigen(k, latlng, el('div', { class: 'popup' },
    el('p', { class: 'leise-text', text: `${t('planquadrat')} ${planquadrat(pos.x, pos.y, karte.gitter)}` }),
    el('label', { for: 'pin-art', text: t('pinArt') }), art,
    el('label', { for: 'pin-name', text: t('pinName') }), name,
    el('label', { for: 'pin-notiz', text: t('pinNotiz') }), notiz,
    ringWahl(ring, (id) => { ring = id; }),
    el('div', { class: 'reihe' }, popupKnopf(knopfText, () => speichern({ art: art.value, name: name.value, notiz: notiz.value, ring })), zweiter)));
  art.focus();
}
async function pinSichern(neu) { zustand.pins = zustand.pins.map((x) => (x.id === neu.id ? neu : x)); await speicher.pinSpeichern(neu); }
const eigenerPin = (id) => zustand.pins.find((x) => x.id === id && !x.geloescht);

function kartenKlick(pos, latlng) {
  const { karte } = zustand.daten;
  if (zustand.verschiebe) { if (innerhalb(pos.x, pos.y, karte)) verschiebenEnde(pos); return; }
  if (!zustand.setzmodus || !innerhalb(pos.x, pos.y, karte)) return;
  setzmodus(false);
  pinFormular(pos, latlng, null, t('pinSpeichern'), async (werte) => {
    const pin = neuerPin({ ...pos, ...werte, county: countyVon(pos.x, pos.y, karte.labels) });
    zustand.pins.push(pin); await speicher.pinSpeichern(pin); k.karte.closePopup(); allesZeichnen();
  }, popupKnopf(t('pinPosition'), () => positionSetzen(pos), 'knopf leise'));
}

// Eigenen Pin bearbeiten: Art, Name, Notiz und Ring im selben Formular wie beim Setzen; danach öffnet sich sein Fenster wieder
function pinBearbeiten(id) {
  const pin = eigenerPin(id); const marker = k.nachId.get(id);
  if (!pin || !marker) return;
  pinFormular(pin, marker.getLatLng(), pin, t('pinAendern'), async (werte) => {
    await pinSichern(pinGeaendert(eigenerPin(id), werte)); allesZeichnen(); k.nachId.get(id)?.openPopup();
  }, popupKnopf(t('abbrechen'), () => k.nachId.get(id)?.openPopup(), 'knopf leise'));
}

// Eigenen Pin verschieben: Der nächste Tipp auf die Karte setzt ihn um, am Rechner lässt er sich auch ziehen. Esc bricht ab.
function verschieben(id) {
  if (!eigenerPin(id)) return;
  setzmodus(false); zustand.verschiebe = id; k.karte.closePopup(); karteInsBild(); verschiebeMarker();
}
// Hinweis, Fadenkreuz und der ziehbare Marker folgen dem Zustand (nach jedem Neuzeichnen sind die Marker neu)
function verschiebeMarker() {
  const id = zustand.verschiebe; const an = Boolean(id);
  $('#karte').classList.toggle('setzmodus', an || zustand.setzmodus);
  const hinweis = $('#setz-hinweis'); hinweis.hidden = !an && !zustand.setzmodus; hinweis.textContent = t(an ? 'verschiebeHinweis' : 'setzHinweis');
  const marker = an ? k.nachId.get(id) : null;
  if (!marker) return;
  marker.dragging?.enable(); marker.getElement()?.classList.add('wird-verschoben');
  marker.once('dragend', () => { const ll = marker.getLatLng(); verschiebenEnde({ x: Math.round(ll.lng), y: Math.round(zustand.daten.karte.hoehe - ll.lat) }); });
}
async function verschiebenEnde(pos) {
  const { karte } = zustand.daten; const id = zustand.verschiebe; const pin = eigenerPin(id);
  zustand.verschiebe = null;
  // außerhalb der Karte losgelassen oder abgebrochen: der Pin bleibt, wo er war
  if (pos && pin && innerhalb(pos.x, pos.y, karte)) await pinSichern(pinGeaendert(pin, { x: pos.x, y: pos.y, county: countyVon(pos.x, pos.y, karte.labels) }));
  allesZeichnen();
  if (pos) k.nachId.get(id)?.openPopup();
}

async function positionSetzen(pos) {
  zustand.position = { x: Math.round(pos.x), y: Math.round(pos.y) };
  await speicher.einstellungSchreiben('position', zustand.position); k.karte.closePopup(); allesZeichnen();
}

// Suchtreffer auf einen Ortsnamen: kleines Fenster mit Name und Planquadrat, ohne Pin-Formular
function ortsnameZeigen(e, latlng) {
  popupZeigen(k, latlng, el('div', { class: 'popup' },
    el('strong', { class: 'schild popup-titel', text: e.name }),
    el('p', { class: 'leise-text', text: `${t('t_' + e.typ)} · ${t('planquadrat')} ${planquadrat(e.x, e.y, zustand.daten.karte.gitter)}` }),
    el('div', { class: 'reihe' }, standortKnopf(e))));
}

// ---------- Pins teilen per Link ----------
// Die eigenen Pins stecken im Anker des Links (#pins=…). Den Anker sieht kein Server; wer den Link öffnet, wird gefragt.
async function pinsTeilen() {
  const n = zustand.pins.filter((p) => !p.geloescht).length;
  if (!n) { fensterZeigen(el('h2', { id: 'fenster-titel', text: t('teilenKopf') }), el('p', { text: t('teilenLeer') })); return; }
  const link = `${location.origin}${location.pathname}#pins=${await pinsVerpacken(zustand.pins)}`;
  const feldLink = el('textarea', { class: 'teilen-link', rows: '4', readonly: true, 'aria-label': t('teilenLink') }); feldLink.value = link;
  const kopieren = knopf(t('teilenKopieren'), async () => {
    try { await navigator.clipboard.writeText(link); } catch { feldLink.select(); document.execCommand('copy'); }
    kopieren.textContent = `✓ ${t('teilenKopiert')}`;
  });
  const senden = navigator.share ? knopf(t('teilenSenden'), () => navigator.share({ title: document.title, url: link }).catch(() => {}), 'knopf leise') : null;
  fensterZeigen(el('h2', { id: 'fenster-titel', text: t('teilenKopf') }), el('p', { text: t('teilenText', { n: zahl(n) }) }), feldLink, el('div', { class: 'reihe' }, kopieren, senden));
  feldLink.addEventListener('focus', () => feldLink.select());
}

// Der Anker bleibt in der Adresse, bis entschieden ist. Lädt eine neue App-Fassung die Seite genau jetzt neu
// (Service Worker), kommt die Frage danach wieder, statt dass der Link verpufft.
let geteiltOffen = false;
async function geteiltePinsPruefen() {
  const m = /^#pins=(.+)$/.exec(location.hash);
  if (!m || geteiltOffen) return;
  geteiltOffen = true;
  const ankerWeg = () => { if (location.hash.startsWith('#pins=')) history.replaceState(null, '', location.pathname + location.search); };
  const zeigen = (...inhalt) => fensterZeigen(el('h2', { id: 'fenster-titel', text: t('geteiltKopf') }), ...inhalt)
    .addEventListener('close', () => { geteiltOffen = false; ankerWeg(); }, { once: true });
  let pins;
  try { pins = await pinsAuspacken(decodeURIComponent(m[1])); } catch { zeigen(el('p', { text: t('geteiltFehler') })); return; }
  const neu = pinsNeuheiten(zustand.pins, pins); const im = pins.filter((p) => !p.geloescht).length;
  if (!neu.length) { zeigen(el('p', { text: t('geteiltNichts', { m: zahl(im) }) })); return; }
  const text = el('p', { text: t('geteiltText', { n: zahl(neu.length), m: zahl(im) }) });
  const nehmen = knopf(t('geteiltNehmen'), async () => {
    nehmen.disabled = true;
    zustand.pins = pinsZusammenfuehren(zustand.pins, pins);
    for (const p of neu) await speicher.pinSpeichern(p);
    ankerWeg(); text.textContent = t('geteiltFertig', { n: zahl(neu.length) }); nehmen.remove(); allesZeichnen();
  });
  zeigen(text, el('div', { class: 'reihe' }, nehmen));
}

// ---------- Fortschritt teilen per Link ----------
// Der gewählte Durchgang (Haken, Zähler, Kapitel) steckt im Anker des Links (#stand=…), wie bei den Pins sieht ihn kein Server.
async function standTeilen() {
  const p = aktiv(); const n = Object.values(p.punkte ?? {}).filter((e) => e.an).length;
  if (!n) { fensterZeigen(el('h2', { id: 'fenster-titel', text: t('standTeilenKopf') }), el('p', { text: t('standTeilenLeer') })); return; }
  const link = `${location.origin}${location.pathname}#stand=${await standVerpacken(p)}`;
  const feldLink = el('textarea', { class: 'teilen-link', rows: '4', readonly: true, 'aria-label': t('standLink') }); feldLink.value = link;
  const kopieren = knopf(t('teilenKopieren'), async () => {
    try { await navigator.clipboard.writeText(link); } catch { feldLink.select(); document.execCommand('copy'); }
    kopieren.textContent = `✓ ${t('teilenKopiert')}`;
  });
  const senden = navigator.share ? knopf(t('teilenSenden'), () => navigator.share({ title: document.title, url: link }).catch(() => {}), 'knopf leise') : null;
  fensterZeigen(el('h2', { id: 'fenster-titel', text: t('standTeilenKopf') }), el('p', { text: t('standTeilenText', { name: p.name, n: zahl(n) }) }),
    link.length > 4000 ? el('p', { class: 'leise-text', text: t('standLang', { n: zahl(link.length) }) }) : null, feldLink, el('div', { class: 'reihe' }, kopieren, senden));
  feldLink.addEventListener('focus', () => feldLink.select());
}

// Ein geöffneter Link mit Durchgang: fragen, dann als Durchgang übernehmen (gibt es ihn hier schon, zusammenführen) und auf Wunsch gleich zeigen
let standOffen = false;
async function geteilterStandPruefen() {
  const m = /^#stand=(.+)$/.exec(location.hash);
  if (!m || standOffen) return;
  standOffen = true;
  const ankerWeg = () => { if (location.hash.startsWith('#stand=')) history.replaceState(null, '', location.pathname + location.search); };
  const zeigen = (...inhalt) => fensterZeigen(el('h2', { id: 'fenster-titel', text: t('geteiltStandKopf') }), ...inhalt)
    .addEventListener('close', () => { standOffen = false; ankerWeg(); }, { once: true });
  let p;
  try { p = await standAuspacken(decodeURIComponent(m[1])); } catch { zeigen(el('p', { text: t('geteiltStandFehler') })); return; }
  const da = zustand.profile.find((x) => x.id === p.id); const n = Object.keys(p.punkte).length;
  const neu = da ? Object.keys(p.punkte).filter((id) => !istGefunden(da, id) && !(da.punkte[id]?.zeit > p.punkte[id].zeit)).length : n;
  const text = el('p', { text: da ? t('geteiltStandDa', { name: da.name, n: zahl(n), m: zahl(neu) }) : t('geteiltStandNeu', { name: p.name, n: zahl(n) }) });
  const nehmen = async (ansehen) => {
    zustand.profile = importieren(zustand.profile, [p]);
    await speicher.profilSpeichern(zustand.profile.find((x) => x.id === p.id));
    if (ansehen) { zustand.aktivId = p.id; zustand.offeneKapitel = null; await speicher.einstellungSchreiben('aktivesProfil', p.id); }
    ankerWeg(); text.textContent = t('geteiltStandFertig', { name: zustand.profile.find((x) => x.id === p.id).name }); reihe.remove(); allesZeichnen();
  };
  const reihe = el('div', { class: 'reihe' }, knopf(t('geteiltStandAnsehen'), () => nehmen(true), 'knopf', { 'data-fokus': 'stand-ansehen' }), knopf(t('geteiltStandNehmen'), () => nehmen(false), 'knopf leise', { 'data-fokus': 'stand-nehmen' }));
  zeigen(text, reihe);
}

// ---------- Suche ----------
// Eine Suche für alles: Orte auf der Karte, Zeilen und Unterlisten der 100-%-Liste, Radiosender und Titel.
// Der Index entsteht beim ersten Tippen und verfällt mit jedem Neuzeichnen (Sprache, Spoiler, Kapitel, Pins).
const GEWICHT = { county: 4, stadt: 3, gewaesser: 1, insel: 1, viertel: 1, gebiet: 1, poi: 0 };
let suchIndex = null;
const artWorte = (arten) => (arten || []).map((a) => `${a} ${ARTWORTE[a.replace(/[^a-z]/g, '')] ?? ''}`).join(' ');
const artNamen = (ids) => (ids || []).map((a) => `${artMit(a).name_de} ${artMit(a).name_en}`).join(' ');
function suchEintraege() {
  if (suchIndex) return suchIndex;
  const { karte, strassen, checkliste, radio } = zustand.daten; const p = aktiv(); const st = stand();
  const namen = karte.labels.map((l) => ({
    gruppe: 'karte', art: 'name', name: l.text, typ: l.typ, x: l.x, y: l.y, county: l.county, gewicht: GEWICHT[l.typ] ?? 0,
    zusatz: `${t('t_' + l.typ)} ${county(l.county)?.name ?? ''}`
  }));
  const pins = sichtbarePins().map((x) => ({
    gruppe: 'karte', art: 'pin', id: x.id, kat: x.kat, name: x.name, x: x.x, y: x.y, county: x.county, gewicht: 2,
    zusatz: `${x.kat === 'eigen' ? `${pinArt(x.art)[sprache]} ${x.notiz || ''} ${RING_TOKEN[x.ring] ? ringName(x.ring) : ''}` : `${feld(kategorie(x.kat), 'name')} ${feld(x, 'lage') ?? ''} ${feld(x, 'text') ?? ''} ${zustand.spoilerfrei ? '' : (feld(x, 'geheim') ?? '')} ${artWorte(x.arten)} ${artNamen(x.artIds)} ${notizVon(p, x.id)}`} ${KATWORTE[x.kat] ?? ''} ${x.versteck ? VERSTECKWORTE : ''} ${county(x.county)?.name ?? ''}`
  }));
  const gtadb = sichtbareCommunity().map((o) => ({
    gruppe: 'karte', art: 'gtadb', id: o.id, kat: o.kat, name: o.name, suchname: o.namenlos ? '' : undefined, x: o.x, y: o.y, county: o.county, gewicht: o.namenlos ? 0 : 1,
    namenlos: o.namenlos, lage: lageText(o), artText: artText((o.art || []).filter((a) => !/^(enterable|closed|retail|public)$/.test(a)).slice(0, 2)),
    zusatz: `${lageText(o)} ${artText(o.art)} ${artWorte(o.art)} ${artNamen(o.artIds)} ${feld(kategorie(o.kat), 'name')} ${KATWORTE[o.kat] ?? ''} ${o.versteck ? VERSTECKWORTE : ''} ${county(o.county)?.name ?? ''}`
  }));
  const wege = strassen.strassen.map((s) => ({
    gruppe: 'karte', art: 'strasse', id: s.id, name: s.name, x: s.x, y: s.y, county: s.county, gewicht: s.ungefaehr ? 0 : 2, strasse: s,
    zusatz: `${t(s.fern ? 't_fern' : 't_strasse')} ${s.gebiet ?? ''} ${county(s.county)?.name ?? ''}`
  }));
  const zeilen = checkliste.gruppen.flatMap((g) => g.zeilen.flatMap((z) => {
    // ohne Gewicht: Trifft nur der Hinweistext einer Zeile, steht sie hinter Orten, deren Art das Suchwort ist
    const sicht = sichtbareHinweise(z, zustand.spoilerfrei, st);
    const text = sicht.teile.map((h) => h[sprache] ?? h.de).join(' ');
    const kopf = { gruppe: 'liste', art: 'zeile', id: z.id, name: feld(z, 'name'), gewicht: 0, wert: zeileStand(z, p, ausHaken(z.id)), zeile: z, zusatz: `${z.name_de} ${z.name_en} ${text} ${feld(g, 'name')}${g.id === 'erkundung' ? ' sammelobjekt sammelobjekte collectible collectibles' : ''}` };
    const unter = sicht.unterliste.map((u) => ({ gruppe: 'liste', art: 'zeile', id: z.id, name: unterName(u), gewicht: 0, in: feld(z, 'name'), zusatz: `${u.name} ${u.name_en ?? ''} ${feld(u, 'info') ?? ''} ${feld(z, 'name')}` }));
    return [kopf, ...unter];
  }));
  const funk = radio.sender.flatMap((s) => [
    { gruppe: 'radio', art: 'sender', name: s.name, gewicht: 3, sender: s, zusatz: `${feld(s, 'genre')} ${feld(s, 'hosts')} radio radiosender sender station` },
    ...s.titel.map((ti, nr) => ({ gruppe: 'radio', art: 'titel', name: `${ti[0]}: ${ti[1]}`, sender: s, nr, zusatz: s.name }))
  ]);
  // Wissen zu Ladenketten je Art: was es im Spiel gibt, auch wenn die Karte die Läden nicht alle kennt
  const wissen = (zustand.daten.orte.ketten ?? []).filter((w) => !istVerborgen(w, null, zustand.spoilerfrei, st)).map((w) => ({
    gruppe: 'wissen', art: 'wissen', name: feld(w, 'name'), gewicht: 5, wissen: w, zusatz: `${w.name_de} ${w.name_en} ${artWorte(w.arten)} ${feld(w, 'text')}`
  }));
  // Reiter Nachschlagen: Ausrüstung, Sammlung, Aktivitäten, Herausforderungen und Fluchtwissen, ohne was Spoilerfrei verbirgt
  const ns = zustand.daten.nachschlagen;
  const nach = ns.bereiche.flatMap((b) => nachschlagenSicht(ns, b.id, zustand.spoilerfrei, st).sichtbar.map((e) => {
    const g = ns.gruppen.find((x) => x.id === e.gruppe);
    return {
      gruppe: 'nach', art: 'nach', id: e.id, name: unterName(e), gewicht: 0, eintrag: e, bereich: feld(b, 'name'), in: g ? feld(g, 'name') : null,
      zusatz: `${e.name} ${e.name_en ?? ''} ${e.stichworte ?? ''} ${feld(e, 'text')} ${feld(e, 'zusatz') ?? ''} ${b.name_de} ${b.name_en} ${g ? `${g.name_de} ${g.name_en}` : ''} ${BEREICHWORTE[b.id] ?? ''}`
    };
  }));
  // Fahrzeuge (Name, Hersteller, Klasse, Vorbild) und Cheats (Name, Wirkung); beide öffnen ein Fenster
  const fahrzeuge = sichtbareFahrzeuge().map((f) => ({
    gruppe: 'fahrzeug', art: 'fahrzeug', id: f.id, name: fzName(f), gewicht: 0, fahrzeug: f,
    zusatz: `${f.name} ${f.name_en ?? ''} ${f.klasse} ${KLASSE_DE[f.klasse] ?? ''} ${fzVorbild(f) ?? ''} ${t('fz_' + f.bereich)} fahrzeug fahrzeuge vehicle vehicles`
  }));
  const cheats = zustand.daten.cheats.cheats.map((x) => ({ gruppe: 'cheat', art: 'cheat', id: x.id, name: x.name, gewicht: 1, cheat: x, zusatz: `${x.wirkung_de ?? ''} ${x.wirkung_en ?? ''} cheat cheats code` }));
  // Erfolge: Name englisch und deutsch, Bedingung; ohne versteckte Trophäen, die Spoilerfrei noch verbirgt (js/erfolge.js)
  const erfolge = erfolgSuche(zustand.daten.erfolge.erfolge, sprache, zustand.spoilerfrei, st);
  // Updates des Spiels: die Updates selbst und jeder Eintrag, den Spoilerfrei nicht verbirgt (js/updates.js)
  const updates = updSuche(zustand.daten.updates, sprache, zustand.spoilerfrei, st);
  // Fundorte: Name, Art, Untergruppe, Lage und Hinweis, ohne was Spoilerfrei verbirgt
  const fund = fundSicht().filter((x) => !x.zweit).map((x) => {
    const auch = x.auch ? fundKat(x.auch) : null;
    const kat = fundKat(x.kat); const ug = fundUnter(x);
    return {
      gruppe: 'fund', art: 'fund', id: x.id, name: fundName(x), x: x.x, y: x.y, county: x.county, gewicht: 1, fund: x,
      zusatz: `${x.name} ${x.name_en ?? ''} ${kat.name_de} ${kat.name_en} ${ug ? `${ug.name_de} ${ug.name_en}` : ''} ${feld(x, 'lage')} ${feld(x, 'hinweis') ?? ''} ${kat.stichworte ?? ''} ${auch ? `${auch.name_de} ${auch.name_en} ${auch.stichworte ?? ''}` : ''} fundort fundorte sammelobjekt collectible ${county(x.county)?.name ?? ''} ${notizVon(p, x.id)}`
    };
  });
  suchIndex = [...pins, ...fund, ...namen, ...wege, ...gtadb, ...zeilen, ...funk, ...wissen, ...nach, ...fahrzeuge, ...cheats, ...erfolge, ...updates];
  return suchIndex;
}

// Die zwei Zeilen eines Treffers: Name und was es ist
function trefferText(e) {
  const { gitter } = zustand.daten.karte; const wo = () => `${county(e.county)?.name ?? t('ohneCounty')} · ${planquadrat(e.x, e.y, gitter)}`;
  if (e.art === 'strasse') return [e.name, `${t(e.strasse.fern ? 't_fern' : 't_strasse')} · ${county(e.county)?.name ?? t('ohneCounty')} · ${e.strasse.ungefaehr ? t('lageUnbekannt') : planquadrat(e.x, e.y, gitter)}`];
  if (e.art === 'name') return [e.name, `${t('t_' + e.typ)} · ${wo()}`];
  if (e.art === 'zeile') {
    const z = e.zeile; const w = e.wert;
    return [e.name, e.in ? `${t('tabListe')} · ${e.in}` : `${t('tabListe')} · ${z.art === 'haken' ? t(w.erfuellt ? 'erledigt' : 'offen') : `${zahl(w.wert)} / ${zahl(z.noetig)}${z.art === 'geld' ? ' $' : ''}`}`];
  }
  if (e.art === 'wissen') return [e.name, feld(e.wissen, 'text').slice(0, 90).replace(/\s+\S*$/, '') + ' …'];
  if (e.art === 'fund') { const ug = fundUnter(e.fund); return [e.name, [feld(fundKat(e.fund.kat), 'name'), ug ? feld(ug, 'name') : null, wo()].filter(Boolean).join(' · ')]; }
  if (e.art === 'nach') return [e.name, [e.bereich, e.in, feld(e.eintrag, 'text').slice(0, 70).replace(/\s+\S*$/, '') + ' …'].filter(Boolean).join(' · ')];
  if (e.art === 'sender') return [e.name, `${t('radioSender')} · ${feld(e.sender, 'genre')}`];
  if (e.art === 'fahrzeug') {
    const f = e.fahrzeug; const tempo = f.vmax_kmh != null ? tempoTeile(f)[0] : f.werte?.tempo != null ? `${t('fzWert_tempo')} ${wert1(f.werte.tempo)}` : null;
    return [e.name, [t('fz_' + f.bereich), klasseName(f.klasse), tempo].filter(Boolean).join(' · ')];
  }
  if (e.art === 'cheat') return [e.name, `Cheat · ${e.cheat.code ?? t('cheatOhneCode')}`];
  if (e.art === 'erfolg') {
    const s = e.erfolg; const bedingung = s.bedingung.length > 70 ? s.bedingung.slice(0, 70).replace(/\s+\S*$/, '') + ' …' : s.bedingung;
    return [e.name, [`${t('erfStufe_' + s.stufe)}, ${zahl(s.gamerscore)} G`, erfolgNameDe(s), bedingung].filter(Boolean).join(' · ')];
  }
  if (e.art === 'update') return [e.name, `${t('updUpdate')} · ${datum(e.update.datum)}`];   // der Name steht schon in der Sprache der Oberfläche (updSuche)
  if (e.art === 'updeintrag' || e.art === 'updanhang') {
    const x = e.eintrag; const u = zustand.daten.updates.updates.find((y) => y.id === x.update);
    const wo = e.art === 'updanhang' ? [t(UPD_ANHANG[e.liste])] : [u ? unterName(u) : null, t('updArt_' + x.art), t('updB_' + x.bereich)];
    return [e.name.length > 80 ? e.name.slice(0, 80).replace(/\s+\S*$/, '') + ' …' : e.name, wo.filter(Boolean).join(' · ')];
  }
  if (e.art === 'titel') return [e.sender.titel[e.nr][1], `${e.sender.titel[e.nr][0]} · ${e.sender.name}`];
  if (e.art === 'gtadb') return [e.name, `${e.namenlos ? feld(kategorie(e.kat), 'name') : (e.artText || feld(kategorie(e.kat), 'name'))} · ${e.lage || county(e.county)?.name || t('ohneCounty')} · ${planquadrat(e.x, e.y, gitter)}`];
  return [e.name, `${e.kat === 'eigen' ? t('t_pin') : feld(kategorie(e.kat), 'name')} · ${wo()}`];
}

// Auf dem Handy liegt die Karte unter der Suche: zu ihr rollen, wenn sie nicht ganz im Bild ist
function karteInsBild() {
  const r = $('.karte-rahmen').getBoundingClientRect();
  if (r.top < 0 || r.top > innerHeight * 0.5 || r.bottom > innerHeight + 8) $('.karte-rahmen').scrollIntoView({ block: 'start', behavior: ROLLEN });
}

async function zeileZeigen(id) {
  zustand.tab = 'liste'; zustand.offeneZeile = id; await speicher.einstellungSchreiben('tab', 'liste'); allesZeichnen();
  const ziel = document.querySelector(`[data-zeile="${CSS.escape(id)}"]`);
  if (!ziel) return;
  ziel.classList.add('gefunden'); rollHin(ziel);
}

function fensterZeigen(...inhalt) {
  $('#fenster-inhalt').replaceChildren(...inhalt.filter(Boolean));
  const fenster = $('#fenster');
  if (!fenster.open) fenster.showModal();
  $('#fenster-inhalt').scrollTop = 0;
  return fenster;
}

function wissenZeigen(w) {
  const n = zustand.daten.gtadb.orte.filter((o) => o.art.some((a) => w.arten.includes(a))).length;
  fensterZeigen(
    el('h2', { id: 'fenster-titel', text: feld(w, 'name') }),
    el('p', { text: feld(w, 'text') }),
    el('p', { class: 'leise-text', text: t('wissenKarte', { n: zahl(n) }) }),
    aufKarteKnopf(artenAus(w.arten), () => $('#fenster').close()),
    gehoertDazu(w.id),
    el('p', { class: 'leise-text', text: t('wissenStand', { stand: datum(zustand.daten.orte.stand) }) }));
}

function radioZeigen(s, nr) {
  const { radio } = zustand.daten;
  const liste = s.titel.length ? el('ol', { class: 'radio-titel' }, s.titel.map((ti, i) => el('li', { class: i === nr ? 'gefunden' : null },
    el('span', { class: 'treffer-name', text: ti[1] }), el('span', { class: 'treffer-zusatz', text: ti[0] })))) : null;
  const fenster = fensterZeigen(
    el('h2', { id: 'fenster-titel', text: s.name }),
    el('p', { text: feld(s, 'genre') }),
    el('p', { class: 'leise-text', text: `${t('radioHosts')}: ${feld(s, 'hosts')}` }),
    feld(s, 'hinweis') ? el('p', { class: 'leise-text', text: feld(s, 'hinweis') }) : null,
    el('div', { class: 'bezug-reihe', 'data-bezug': s.id }, merkKnopf(s.id), bezugKnoepfe(s.id)),
    el('h3', { class: 'unterkopf', text: s.titel.length ? t('radioTitel', { n: zahl(s.titel.length) }) : t('radioOhneTitel') }),
    liste,
    el('p', { class: 'leise-text quelle' }, t('quelleGtadb') + ' ', quellenLink('rockstargames.com/VI/credits', radio.link), ', ' + t('radioAbgleich', { stand: datum(radio.stand) })));
  liste?.querySelector('.gefunden')?.scrollIntoView({ block: 'nearest' });
}

// Orte, die zu einem Treffer aus der 100-%-Liste oder aus Nachschlagen gehören: bei einem Eintrag einer Unterliste der
// gleichnamige Ort, sonst alle Orte der Arten, die zur Zeile oder zum Eintrag gehören (ARTEN_ZU)
function orteZuTreffer(e) {
  const gleich = e.art === 'zeile' && e.in ? sichtbarePins().filter((p) => p.kat !== 'eigen' && p.name === e.name) : [];
  return gleich.length ? gleich : ARTEN_ZU[e.id] ? orteDerArten(ARTEN_ZU[e.id]) : [];
}

// Jeder Treffer mit einem Ort bleibt auf der Karte mit einem Ring markiert, bis das Suchfeld geleert wird. Blendet ein
// Filter den Ort aus, zeigt die Karte ihn trotzdem (zustand.gesucht); die Filter bleiben, wie sie sind.
function sucheLoesen() { markierungWeg(k); if (zustand.gesucht.size) { zustand.gesucht.clear(); allesZeichnen(); } }
function trefferAnfliegen(e) {
  const vorher = zustand.gesucht.size > 0;
  if (e.art === 'zeile' || e.art === 'nach') {
    const orte = orteZuTreffer(e);
    zustand.gesucht = new Set(orte.map((o) => o.id)); markierungWeg(k);
    (e.art === 'zeile' ? zeileZeigen(e.id) : eintragZeigen(e.id)).then(() => { if (orte.length) { stelleMarkieren(k, orte); ausschnittZeigen(k, orte); } });
    return;
  }
  if (e.art === 'sender' || e.art === 'titel') { sucheLoesen(); radioZeigen(e.sender, e.nr); return; }
  if (e.art === 'wissen') { sucheLoesen(); wissenZeigen(e.wissen); return; }
  if (e.art === 'fahrzeug') { sucheLoesen(); fahrzeugZeigen(e.fahrzeug); return; }
  if (e.art === 'cheat') { sucheLoesen(); cheatsZeigen(e.id); return; }
  if (e.art === 'erfolg') { sucheLoesen(); erfolgZeigen(e.id); return; }
  if (e.art === 'update') { sucheLoesen(); updateZeigen(e.id, null); return; }
  if (e.art === 'updeintrag' || e.art === 'updanhang') { sucheLoesen(); updateZeigen(e.art === 'updanhang' ? e.liste : e.eintrag.update, e.id); return; }
  karteInsBild();
  if (e.art === 'gtadb' || e.art === 'pin' || e.art === 'fund') {
    const oeffnen = e.art === 'gtadb' ? punktOeffnen : pinOeffnen;
    zustand.gesucht = new Set([e.id]);
    if (vorher) allesZeichnen();                         // die vorigen Treffer fallen wieder unter den Filter
    stelleMarkieren(k, [e]);
    if (!oeffnen(k, e.id)) { allesZeichnen(); oeffnen(k, e.id); }
    return;
  }
  sucheLoesen();
  if (e.art === 'strasse') { strasseZeigen(e.strasse); return; }
  const zoom = { county: -1, stadt: 0, gewaesser: 0, insel: 0.5, gebiet: 0.5, viertel: 1, poi: 1 }[e.typ] ?? 0.5;
  stelleMarkieren(k, [e], zoom, (latlng) => ortsnameZeigen(e, latlng));
}

function sucheVerdrahten() {
  const eingabe = $('#suche'); const liste = $('#suche-liste'); const status = $('#suche-status');
  let treffer = []; let aktivIdx = -1;
  const schliessen = () => { liste.hidden = true; eingabe.setAttribute('aria-expanded', 'false'); eingabe.removeAttribute('aria-activedescendant'); aktivIdx = -1; };
  const markieren = (i) => {
    if (!treffer.length) return;
    aktivIdx = i;
    for (const li of liste.querySelectorAll('[role="option"]')) li.setAttribute('aria-selected', String(li.id === `treffer-${i}`));
    const li = liste.querySelector(`#treffer-${i}`);
    if (li) { eingabe.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); }
  };
  const waehlen = (i) => {
    const e = treffer[i];
    if (!e) return;
    schliessen(); eingabe.value = trefferText(e)[0]; eingabe.blur(); trefferAnfliegen(e);
  };
  const links = (e) => {
    const l = trefferLinks(e);
    return l.length ? el('span', { class: 'treffer-links' }, l.map(([text, handlung]) => el('button', { type: 'button', class: 'knopf leise klein', tabindex: '-1', text,
      onmousedown: (ev) => { ev.preventDefault(); ev.stopPropagation(); schliessen(); eingabe.blur(); sucheLoesen(); handlung(); } }))) : null;
  };
  const zeigen = () => {
    const anfrage = eingabe.value.trim();
    const alle = anfrage ? suchen(anfrage, suchEintraege(), 2000) : [];
    // Gruppen in der Reihenfolge ihres besten Treffers
    const gruppen = gruppieren(alle, [...new Set(alle.map((e) => e.gruppe))], 100);
    treffer = gruppen.flatMap((g) => g.treffer);
    let i = 0;
    liste.replaceChildren(...gruppen.flatMap((g) => [
      el('li', { class: 'gruppe', role: 'presentation' }, el('span', { text: t('sg_' + g.gruppe) }), el('span', { class: 'zahl', text: zahl(g.treffer.length + g.weitere) })),
      ...g.treffer.map((e) => {
        const nr = i++; const [name, zusatz] = trefferText(e);
        return el('li', { id: `treffer-${nr}`, role: 'option', 'aria-selected': 'false', onmousedown: (ev) => { ev.preventDefault(); waehlen(nr); } },
          el('span', { class: 'treffer-name', text: name }), el('span', { class: 'treffer-zusatz', text: zusatz }),
          // Verknüpfungen des Treffers: eigene Knöpfe, der Tipp daneben wählt weiter den Treffer
          links(e));
      }),
      g.weitere ? el('li', { class: 'leer', role: 'presentation', text: t('weitere', { n: zahl(g.weitere) }) }) : null
    ]).filter(Boolean));
    if (anfrage && !treffer.length) liste.replaceChildren(el('li', { class: 'leer', role: 'option', 'aria-disabled': 'true', text: t('keineTreffer') }));
    liste.hidden = !anfrage; liste.scrollTop = 0;
    // Suchfeld geleert: Ring und Ausnahme vom Filter enden
    if (!anfrage) sucheLoesen();
    eingabe.setAttribute('aria-expanded', String(Boolean(anfrage)));
    status.textContent = anfrage ? (alle.length ? t('treffer', { n: alle.length }) : t('keineTreffer')) : '';
    aktivIdx = -1; eingabe.removeAttribute('aria-activedescendant');
  };
  eingabe.addEventListener('input', zeigen);
  eingabe.addEventListener('focus', () => { if (eingabe.value.trim()) zeigen(); });
  eingabe.addEventListener('blur', () => setTimeout(schliessen, 150));
  eingabe.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowDown') { ev.preventDefault(); if (liste.hidden) zeigen(); markieren(Math.min(treffer.length - 1, aktivIdx + 1)); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); if (liste.hidden) zeigen(); markieren(Math.max(0, aktivIdx - 1)); }
    else if (ev.key === 'Enter') { ev.preventDefault(); waehlen(aktivIdx >= 0 ? aktivIdx : 0); }
    else if (ev.key === 'Escape') { if (!liste.hidden) { ev.preventDefault(); schliessen(); } else { eingabe.value = ''; zeigen(); } }
  });
}

// Vollbild der Karte: .voll legt die Karte über den ganzen Schirm (geht überall, auch auf dem iPhone),
// das echte Vollbild des Browsers blendet zusätzlich Leisten aus, wo es das gibt. Esc oder der Knopf beenden beides.
function vollbildVerdrahten() {
  const rahmen = $('.karte-rahmen'); const knopf = $('#vollbild');
  const nativ = () => document.fullscreenElement ?? document.webkitFullscreenElement ?? null;
  const setzen = (an) => {
    rahmen.classList.toggle('voll', an); document.documentElement.classList.toggle('karte-voll', an);
    knopf.setAttribute('aria-pressed', String(an));            // fester Name „Karte im Vollbild“, Zustand über aria-pressed
    knopf.dataset.tTitel = an ? 'vollbildAus' : 'vollbild'; knopf.title = t(knopf.dataset.tTitel);
    // Der Rest der Seite liegt unter der Karte: für Tastatur und Vorlesen stumm schalten
    for (const e of document.querySelectorAll('.seite-kopf, .seitenleiste, .seite-fuss')) e.inert = an;
    requestAnimationFrame(() => k.karte.invalidateSize());
  };
  knopf.addEventListener('click', async () => {
    if (rahmen.classList.contains('voll')) {
      if (nativ()) { try { await (document.exitFullscreen ?? document.webkitExitFullscreen).call(document); } catch { /* schon beendet */ } }
      setzen(false);
      return;
    }
    setzen(true);
    const anfordern = rahmen.requestFullscreen ?? rahmen.webkitRequestFullscreen;
    if (anfordern) { try { await anfordern.call(rahmen, { navigationUI: 'hide' }); } catch { /* bleibt bei .voll */ } }
  });
  // Beendet der Browser das Vollbild selbst (Esc, Wischgeste), geht auch .voll weg
  const wechsel = () => { if (!nativ() && rahmen.classList.contains('voll')) setzen(false); };
  document.addEventListener('fullscreenchange', wechsel); document.addEventListener('webkitfullscreenchange', wechsel);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !nativ() && rahmen.classList.contains('voll') && !zustand.setzmodus && !zustand.verschiebe && !$('#fenster').open) setzen(false); });
  // Höhe des Kopfes für das Tablet-Layout (Karte bis zum unteren Rand)
  const kopf = $('.seite-kopf');
  new ResizeObserver(() => {
    document.documentElement.style.setProperty('--kopf-h', `${Math.ceil(kopf.getBoundingClientRect().height)}px`);
    requestAnimationFrame(() => k.karte.invalidateSize());   // die Karte wächst mit, Leaflet muss es wissen
  }).observe(kopf);
  // Feste Seite: Breite des Rollbalkens im Bereich unter den Reitern, damit die Platten bündig unter der Reiterleiste stehen
  const leiste = $('.seitenleiste');
  const rollbalken = () => {
    const feld = leiste.querySelector('.tabfeld:not([hidden])');
    if (feld) document.documentElement.style.setProperty('--rb', `${Math.min(14, Math.max(0, feld.offsetWidth - feld.clientWidth))}px`);
  };
  new ResizeObserver(rollbalken).observe(leiste);
}

function steuerungVerdrahten() {
  sucheVerdrahten();
  $('#profil-wahl').addEventListener('change', async (e) => {
    zustand.aktivId = e.target.value; zustand.offeneKapitel = null; markierungWeg(k); zustand.gesucht.clear(); await speicher.einstellungSchreiben('aktivesProfil', zustand.aktivId); k.karte.closePopup(); allesZeichnen();
  });
  // Kapitel des Durchgangs: Spoilerfrei verbirgt alles danach. Abgehakte Missionen späterer Kapitel halten es oben.
  $('#kapitel-wahl').addEventListener('change', async (e) => {
    await profilSichern({ ...aktiv(), kapitel: Number(e.target.value) }); zustand.offeneKapitel = null; markierungWeg(k); zustand.gesucht.clear(); k.karte.closePopup(); allesZeichnen();
  });
  $('#spoiler').addEventListener('click', async () => {
    if (zustand.spoilerfrei && !confirm(t('spoilerFrage', { n: stand() }))) return;
    markierungWeg(k); zustand.gesucht.clear();          // ein Ring dürfte sonst zeigen, wo ein jetzt verborgener Ort liegt
    zustand.spoilerfrei = !zustand.spoilerfrei; await speicher.einstellungSchreiben('spoilerfrei', zustand.spoilerfrei); k.karte.closePopup(); allesZeichnen();
  });
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const zeigeTab = async (name, fokus) => { zustand.tab = name; await speicher.einstellungSchreiben('tab', name); allesZeichnen(); if (fokus) tabs.find((b) => b.dataset.tab === name)?.focus(); };
  for (const b of tabs) {
    b.addEventListener('click', () => zeigeTab(b.dataset.tab));
    b.addEventListener('keydown', (e) => {
      const i = tabs.indexOf(b);
      if (e.key === 'ArrowRight') zeigeTab(tabs[(i + 1) % tabs.length].dataset.tab, true);
      if (e.key === 'ArrowLeft') zeigeTab(tabs[(i + tabs.length - 1) % tabs.length].dataset.tab, true);
    });
  }
  $('#filter-alle').addEventListener('click', () => { filterLeeren(); filterGeaendert(); });
  $('#ganze-karte').addEventListener('click', () => ganzeKarte(k));
  vollbildVerdrahten();
  $('#cheats-knopf').addEventListener('click', () => cheatsZeigen());
  $('#aktualisieren').addEventListener('click', aktualisieren);
  wachVerdrahten();
  $('#pin-modus').addEventListener('click', () => setzmodus(!zustand.setzmodus));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && zustand.setzmodus) setzmodus(false); else if (e.key === 'Escape' && zustand.verschiebe) verschiebenEnde(null); });
  // Tastaturkürzel am Rechner: / Suche, 1 bis 6 Reiter, N nächstes Ziel, F Vollbild. Nicht in Textfeldern, nicht mit Strg, Alt oder Cmd, nicht bei offenem Fenster.
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || $('#fenster').open || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    const voll = $('.karte-rahmen').classList.contains('voll'); const tab = tabs[Number(e.key) - 1]; const taste = e.key.toLowerCase();
    if (e.key === '/' && !voll) { e.preventDefault(); $('#suche').focus(); }
    else if (tab && !voll) zeigeTab(tab.dataset.tab, true);
    else if (taste === 'n') { const ziel = rundeHalte(aktiv())[0] ?? naechsteOffene(zielQuelle.pins, aktiv(), zielQuelle.filter, zustand.position, 1)[0]?.pin; if (ziel) zielOeffnen(ziel); }
    else if (taste === 'f') $('#vollbild').click();
  });
  $('#pins-teilen').addEventListener('click', pinsTeilen);
  $('#pins-teilen-karte').addEventListener('click', pinsTeilen);
  $('#stand-teilen').addEventListener('click', standTeilen);
  $('#auswahl-karte').addEventListener('change', (e) => { if (e.target.value) auswahlWaehlen(e.target.value); });
  $('#profil-neu').addEventListener('click', async () => {
    const name = prompt(t('profilName'), `${t('profil')} ${zustand.profile.length + 1}`);
    if (!name) return;
    const p = neuesProfil(name); await speicher.profilSpeichern(p);
    zustand.profile.push(p); zustand.aktivId = p.id; zustand.offeneKapitel = null; await speicher.einstellungSchreiben('aktivesProfil', p.id); allesZeichnen();
  });
  $('#profil-umbenennen').addEventListener('click', async () => {
    const p = aktiv(); const name = prompt(t('profilName'), p.name);
    if (!name) return;
    await profilSichern({ ...p, name: name.slice(0, 40) }); allesZeichnen();
  });
  $('#profil-loeschen').addEventListener('click', async () => {
    const p = aktiv();
    if (!confirm(t('loeschenFrage', { name: p.name }))) return;
    await speicher.profilLoeschen(p.id);
    zustand.profile = zustand.profile.filter((x) => x.id !== p.id);
    if (!zustand.profile.length) { const n = neuesProfil(t('erster')); await speicher.profilSpeichern(n); zustand.profile = [n]; }
    zustand.aktivId = zustand.profile[0].id; zustand.offeneKapitel = null; await speicher.einstellungSchreiben('aktivesProfil', zustand.aktivId); allesZeichnen();
  });
  $('#export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(exportieren(zustand.profile, zustand.pins), null, 1)], { type: 'application/json' });
    const a = el('a', { href: URL.createObjectURL(blob), download: `auto-map-fortschritt-${new Date().toISOString().slice(0, 10)}.json` });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    zustand.gesichert = Date.now(); speicher.einstellungSchreiben('gesichert', zustand.gesichert).then(allesZeichnen);
  });
  $('#import').addEventListener('click', () => $('#import-datei').click());
  $('#import-datei').addEventListener('change', async (e) => {
    const datei = e.target.files?.[0]; e.target.value = '';
    if (!datei) return;
    try {
      const neu = einlesen(await datei.text());
      zustand.profile = importieren(zustand.profile, neu.profile);
      zustand.pins = pinsZusammenfuehren(zustand.pins, neu.pins);
      for (const p of zustand.profile) await speicher.profilSpeichern(p);
      for (const p of zustand.pins) await speicher.pinSpeichern(p);
      alert(t('importOk', { n: neu.profile.length, p: neu.pins.filter((x) => !x.geloescht).length })); allesZeichnen();
    } catch (fehler) { alert(t('importFehler', { fehler: sprache === 'en' ? (FEHLER_EN[fehler.message] ?? fehler.message) : fehler.message })); }
  });
  const spr = $('#sprache');
  spr.replaceChildren(...sprachen.map((s) => new Option(s.toUpperCase(), s, false, s === sprache)));
  spr.addEventListener('change', async (e) => {
    setzeSprache(e.target.value); await speicher.einstellungSchreiben('sprache', e.target.value); uebersetzeSeite(); k.karte.closePopup(); allesZeichnen(); speicherHinweis();
  });
  // Sehhilfen: Die Leinwand der Karte und die Bilder der Piktogramme lesen ihre Farben einmal aus, darum nach jedem Wechsel neu
  const seh = $('#darstellung');
  const neuFaerben = async () => { seh.value = sehhilfe.eintragVon(sehhilfe.gespeichert()); await zeichenLaden(); allesZeichnen(); };
  seh.value = sehhilfe.eintragVon(sehhilfe.gespeichert());
  seh.addEventListener('change', () => { sehhilfe.waehlen(seh.value); neuFaerben(); });
  sehhilfe.beobachten(neuFaerben);

  // Installieren-Knopf (Muster der Werkstatt): nur sichtbar, wenn der Browser es anbietet
  let angebot = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); angebot = e; $('#installieren').hidden = false; });
  $('#installieren').addEventListener('click', async () => {
    if (!angebot) return; angebot.prompt(); await angebot.userChoice; angebot = null; $('#installieren').hidden = true;
  });
  window.addEventListener('appinstalled', () => { $('#installieren').hidden = true; speicherHinweis(); });
}

// Knopf „Bildschirm an lassen“: hält den Schirm wach, solange die App zu sehen ist (Screen Wake Lock). Der Browser gibt die Sperre
// frei, sobald die App in den Hintergrund geht; kommt sie zurück, holt die App sie wieder. Die Wahl bleibt über Neustarts gemerkt.
let wachSperre = null;
async function wachSetzen(an) {
  const knopf = $('#wach');
  if (an && !wachSperre && document.visibilityState === 'visible') {
    try { wachSperre = await navigator.wakeLock.request('screen'); wachSperre.addEventListener('release', () => { wachSperre = null; }); }
    catch { an = false; }                                   // Stromsparmodus oder vom System verweigert: Knopf zeigt ehrlich aus
  }
  if (!an && wachSperre) { await wachSperre.release().catch(() => {}); wachSperre = null; }
  knopf.setAttribute('aria-pressed', String(an));
  return an;
}
async function wachVerdrahten() {
  const knopf = $('#wach');
  if (!('wakeLock' in navigator)) return;                   // Knopf bleibt verborgen
  knopf.hidden = false; knopf.closest('.seite-kopf').classList.add('mit-wach');
  knopf.addEventListener('click', async () => { speicher.einstellungSchreiben('wach', await wachSetzen(knopf.getAttribute('aria-pressed') !== 'true')); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && knopf.getAttribute('aria-pressed') === 'true') wachSetzen(true); });
  if (await speicher.einstellungLesen('wach').catch(() => false)) wachSetzen(true);
}

// Anzeige unten in der Karte, solange die Kartenpakete laden; null räumt sie weg, 1 meldet kurz, dass alles da ist
function kartenLadung(anteil) {
  const e = $('#karten-ladung');
  if (anteil == null) { e.hidden = true; return; }
  e.hidden = false; e.style.setProperty('--anteil', anteil);
  e.textContent = anteil >= 1 ? t('kartePaketFertig') : t('kartePaketLaedt', { n: Math.floor(anteil * 100) });
  if (anteil >= 1) setTimeout(() => { e.hidden = true; }, 5000);
}

// Knopf „Aktualisieren“: In der installierten App gibt es keinen Knopf zum Neuladen. Sucht eine neue Fassung; ist eine da, lädt die Seite neu,
// sobald sie übernommen hat (controllerchange unten), sonst gleich. Ohne Netz kommt die Seite aus dem Speicher. Haken liegen in IndexedDB und bleiben.
async function aktualisieren(ev) {
  const knopf = ev.currentTarget; knopf.disabled = true; knopf.setAttribute('aria-busy', 'true');
  let wartet = false;
  try {
    const r = await navigator.serviceWorker?.getRegistration();
    await r?.update();
    wartet = Boolean(navigator.serviceWorker?.controller && (r?.installing || r?.waiting));
  } catch { /* kein Netz oder kein Service Worker: einfach neu laden */ }
  // kommt die neue Fassung nicht binnen acht Sekunden an, trotzdem neu laden
  setTimeout(() => location.reload(), wartet ? 8000 : 0);
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  // Kommt eine neue Fassung an, einmal neu laden, damit nicht die alte Karte stehen bleibt
  const hatteSteuerung = Boolean(navigator.serviceWorker.controller);
  let neuGeladen = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hatteSteuerung && !neuGeladen) { neuGeladen = true; location.reload(); } });
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch((e) => console.warn('Service Worker:', e));
}
// Schreiben in den Gerätespeicher gescheitert (voll oder vom Browser gesperrt): sagen, statt den Haken still zu verlieren
addEventListener('unhandledrejection', (e) => {
  if (!(e.reason instanceof DOMException)) return;
  console.warn('Speicher:', e.reason);
  $('#startfehler').hidden = false; $('#startfehler').textContent = t('speicherFehler');
});
start().catch((e) => {
  console.error(e);
  $('#startfehler').hidden = false; $('#startfehler').textContent = t('ladefehler', { fehler: e.message });
});
