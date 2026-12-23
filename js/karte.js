// Leaflet mit CRS.Simple über der Grundkarte (Kacheln der offiziellen Ingame-Karte, dunkel umgefärbt, assets/karte/kacheln).
// Karteneinheiten: x nach rechts 0 bis breite, y nach unten 0 bis hoehe. Leaflet rechnet mit lat nach oben,
// darum überall ll(x, y) = [hoehe - y, x].
/* global L */
import { istGefunden } from './fortschritt.js';

let H = 0;
export const ll = (x, y) => [H - y, x];
const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };

// Fenster der Orte bleiben unter der Knopfreihe oben rechts (Pin setzen, Pins teilen, Ganze Karte)
const POPUP_RAND = { autoPanPaddingTopLeft: [10, 58], autoPanPaddingBottomRight: [10, 10] };
// Maße der Fenster nach der Größe der Karte: auf dem Handy schmaler, und nie höher als die Karte (dann rollt der Inhalt)
const fenster = (k, schmal = 220) => { const g = k.karte.getSize(); return { maxWidth: Math.max(180, Math.min(300, g.x - 70)), minWidth: Math.max(160, Math.min(schmal, g.x - 70)), maxHeight: Math.max(170, g.y - (g.x < 500 ? 70 : 100)), ...POPUP_RAND, ...(g.x < 500 ? { autoPanPaddingTopLeft: [10, 10], autoPanPaddingBottomRight: [10, 34] } : {}) }; };   // Handy: Knopfreihe und Zoom sind bei offenem Fenster weg (css/app.css), das Fenster bleibt über der Quellenzeile
const FLUG = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? { animate: false } : { duration: 0.6 };

// Ab welcher Zoomstufe ein Namenstyp überhaupt in Frage kommt; ob er erscheint, entscheidet dann der Platz
const AB_STUFE = { county: 0, stadt: 0, gewaesser: 1, insel: 1, gebiet: 1, viertel: 2, poi: 2 };

export async function karteAnlegen(element, karte, { onKlick }) {
  H = karte.hoehe;
  const grenzen = [[0, 0], [karte.hoehe, karte.breite]];
  const k = L.map(element, {
    crs: L.CRS.Simple, minZoom: -2.5, maxZoom: 5, zoomSnap: 0.25, zoomDelta: 0.5,
    maxBounds: [[-300, -300], [karte.hoehe + 300, karte.breite + 300]], attributionControl: false, zoomControl: false,
    fadeAnimation: false      // Kacheln kommen vom Gerät: sofort zeigen statt 0,2 Sekunden einblenden, das sah wie Nachladen aus
  });
  L.control.zoom({ position: 'bottomleft' }).addTo(k);
  L.control.attribution({ prefix: false, position: 'bottomleft' })
    .addAttribution('<a href="https://map.gtadb.org" target="_blank" rel="noopener">gtadb.org</a>, <a href="https://mapheist.com/en/data/" target="_blank" rel="noopener">mapheist.com</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>) · <a href="https://gta.wiki/w/List_of_Street_Names" target="_blank" rel="noopener">gta.wiki</a> (<a href="https://creativecommons.org/licenses/by-nc-sa/3.0/" target="_blank" rel="noopener">CC BY-NC-SA 3.0</a>)').addTo(k);   // ohne Worte, gilt in jeder Sprache; was geändert wurde, steht im Reiter Daten
  k.fitBounds(grenzen, { padding: [8, 8] });

  // Grundkarte: offizielle Ingame-Karte aus den gtadb-Kacheln, auf die Karteneinheiten gelegt und dunkel umgefärbt
  // (tools/karte/kacheln-bauen.py). Eigene Kacheln für Zoom 0 bis 4, darüber und darunter skaliert Leaflet.
  // Bei hoher Pixeldichte (Tablet, Handy) eine Stufe feiner: halb so große Kacheln aus der nächsten Zoomstufe, sonst
  // verdoppelt der Schirm jeden Punkt. Nicht per detectRetina: das hebt minZoom der Ebene auf 0, die Karte zoomt aber bis -2,5.
  const RAND = 300; const fein = window.devicePixelRatio >= 2 ? 1 : 0;
  // Vorrat: so viele Bildpunkte lädt die Ebene schon rund um den sichtbaren Ausschnitt (die halbe längere Kartenseite, höchstens 768: am Handy weniger, damit der Arbeitsspeicher reicht), und sie lädt
  // auch während des Schiebens (updateWhenIdle: false; am Tablet wartet Leaflet sonst, bis der Finger loslässt) und schaut dabei
  // alle 40 statt alle 200 Millisekunden nach neuen Kacheln (updateInterval). Die Kacheln
  // liegen auf dem Gerät (js/kartenpaket.js), der Vorrat kostet darum kein Netz, nur etwas Arbeitsspeicher.
  const VORRAT = 768;
  const grund = L.tileLayer('./assets/karte/kacheln/{z}/{x}/{y}.webp', {
    tileSize: fein ? 128 : 256, zoomOffset: fein, minNativeZoom: 0 - fein, maxNativeZoom: 4 - fein, minZoom: -2.5, maxZoom: 5,
    noWrap: true, keepBuffer: fein ? 6 : 4, updateWhenIdle: false, updateInterval: 40, className: 'grundkarte',
    bounds: [ll(-RAND, karte.hoehe + RAND), ll(karte.breite + RAND, -RAND)]
  }).on('tileerror', ({ tile, coords: c }) => {
    // Ohne Netz fehlt die feine Kachel oft (gespeichert ist nur, was schon angesehen wurde): dann das passende Viertel der gröberen zeigen
    if (!fein || tile.dataset.eltern) return; tile.dataset.eltern = '1';
    tile.style.background = `url(./assets/karte/kacheln/${c.z}/${c.x >> 1}/${c.y >> 1}.webp) ${c.x & 1 ? '100%' : '0'} ${c.y & 1 ? '100%' : '0'} / 200% 200%`;
    tile.src = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  });
  // Leaflet lädt von sich aus nur, was gerade zu sehen ist: den Ausschnitt um den Vorrat erweitern
  grund._getTiledPixelBounds = function (mitte) {
    const b = L.GridLayer.prototype._getTiledPixelBounds.call(this, mitte); const g = this._map.getSize(); const v = Math.min(VORRAT, Math.round(Math.max(g.x, g.y) / 2));
    const rand = L.point(v, v).divideBy(this._map.getZoomScale(this._map.getZoom(), this._tileZoom));   // gestreckte Kacheln zählen in ihrer eigenen Stufe
    return new L.Bounds(b.min.subtract(rand), b.max.add(rand));
  };
  grund.addTo(k);

  // Planquadrate wie auf der offiziellen Karte: Spalten 1 bis 9, Zeilen A bis M
  const gt = karte.gitter; const gitter = L.layerGroup().addTo(k);
  const strich = { weight: 1, interactive: false, className: 'gitterlinie' };
  for (let i = 0; i < gt.spalten - 1; i++) L.polyline([ll(gt.x0 + i * gt.dx, 0), ll(gt.x0 + i * gt.dx, karte.hoehe)], strich).addTo(gitter);
  for (let j = 0; j < gt.zeilen.length - 1; j++) L.polyline([ll(0, gt.y0 + j * gt.dy), ll(karte.breite, gt.y0 + j * gt.dy)], strich).addTo(gitter);
  L.rectangle(grenzen, { ...strich, fill: false, weight: 2 }).addTo(gitter);
  const marke = (x, y, t) => L.marker(ll(x, y), { interactive: false, keyboard: false, icon: L.divIcon({ className: 'gitter-marke', html: t, iconSize: [20, 20], iconAnchor: [10, 10] }) }).addTo(gitter);
  for (let i = 0; i < gt.spalten; i++) marke(Math.max(40, gt.x0 + (i - 0.5) * gt.dx), -22, String(i + 1));
  for (let j = 0; j < gt.zeilen.length; j++) marke(-22, Math.min(karte.hoehe - 40, Math.max(40, gt.y0 + (j - 0.5) * gt.dy)), gt.zeilen[j]);

  // Ortsnamen: die Liste ist nach Rang sortiert (Countys, Orte, Gewässer, ...). Es erscheint, was Platz hat.
  const namen = [];
  const namenEbene = L.layerGroup().addTo(k);
  const ebene = k.createPane('namen');            // über den Pins, damit Schrift lesbar bleibt; Klicks gehen durch
  ebene.style.zIndex = 640; ebene.style.pointerEvents = 'none';
  for (const l of karte.labels) {
    const m = L.marker(ll(l.x, l.y), {
      interactive: false, keyboard: false, pane: 'namen',
      icon: L.divIcon({ className: `ortsname on-${l.typ}`, html: el('span', null, l.text).outerHTML, iconSize: [0, 0] })
    }).addTo(namenEbene);
    namen.push({ m, ab: AB_STUFE[l.typ] ?? 2 });
  }
  const stufe = () => Math.max(0, Math.min(4, Math.floor((k.getZoom() + 1.75) / 0.75)));
  let geplant = 0;
  const platzVerteilen = () => {
    geplant = 0;
    const s = stufe(); element.dataset.stufe = String(s);
    const rahmen = element.getBoundingClientRect();
    const belegt = [...element.querySelectorAll('.buendel, .schild-ort')].map((b) => b.getBoundingClientRect());   // Bündelzahlen und Schilder (P) bleiben frei
    for (const n of namen) {
      const span = n.m.getElement()?.firstElementChild;
      if (!span) continue;
      if (n.ab > s) { span.classList.add('verdeckt'); continue; }
      span.classList.remove('verdeckt');
      const r = span.getBoundingClientRect();
      if (r.right < rahmen.left || r.left > rahmen.right || r.bottom < rahmen.top || r.top > rahmen.bottom) continue;
      const frei = !belegt.some((b) => r.left < b.right + 6 && r.right > b.left - 6 && r.top < b.bottom + 2 && r.bottom > b.top - 2);
      if (frei) belegt.push(r); else span.classList.add('verdeckt');
    }
    k.fire('namenverteilt');                         // danach suchen sich die Straßennamen ihren Platz
  };
  k.on('zoomend moveend resize punkteverteilt', () => { if (!geplant) geplant = requestAnimationFrame(platzVerteilen); });
  k.on('zoomend', () => punkteVerteilen(ergebnis));
  platzVerteilen();

  // Auf niedrigen Bildschirmen reicht der Platz nicht für Fenster und Knopfreihe: solange ein Fenster offen ist, tritt die Reihe zurück (CSS)
  k.on('popupopen popupclose', (e) => element.parentElement.classList.toggle('popup-offen', e.type === 'popupopen'));
  // Per Tastatur geöffnet (Fokus sitzt auf dem Marker): Fokus ins Fenster, sonst sind seine Knöpfe kaum zu erreichen
  k.on('popupopen', (e) => { if (document.activeElement?.classList.contains('leaflet-marker-icon')) e.popup.getElement()?.querySelector('button, a[href], select, input')?.focus(); });
  k.on('click', (e) => onKlick?.({ x: Math.round(e.latlng.lng), y: Math.round(karte.hoehe - e.latlng.lat) }, e.latlng));
  const ergebnis = { karte: k, punkte: L.layerGroup().addTo(k), punktNachId: new Map(), schilder: L.layerGroup().addTo(k), schildNachId: new Map(), leinwand: L.canvas({ padding: 0.3 }), pins: L.layerGroup().addTo(k), nachId: new Map(), ich: null, markierung: null, grenzen };
  return ergebnis;
}

// pins: [{id, x, y, county, kat, name, zeichen, farbe, popup()}]
export function pinsZeichnen(k, { pins, profil, zielId }) {
  k.pins.clearLayers(); k.nachId.clear();
  for (const p of pins) {
    const gefunden = istGefunden(profil, p.id);
    const icon = L.divIcon({
      className: '',
      html: `<div class="pin${gefunden ? ' gefunden' : ''}${p.id === zielId ? ' ziel' : ''}${p.kat === 'eigen' ? ' eigen' : ''}${p.ringFarbe ? ' ring' : ''}" style="--ort:var(${p.farbe})${p.ringFarbe ? `;--ring:var(${p.ringFarbe})` : ''}"><b>${gefunden ? '✓' : p.zeichen}</b></div>`,
      iconSize: [22, 22], iconAnchor: [11, 22], popupAnchor: [0, -22],
      // Orte mit bekannter Art: ihr Piktogramm statt der Nadel, auf Wunsch mit Leuchten (Schießstände)
      ...(p.bild ? {
        html: `<div class="zeichen-pin${gefunden ? ' gefunden' : ''}${p.id === zielId ? ' ziel' : ''}${p.leuchten ? ' leuchten' : ''}" style="--art:var(${p.artFarbe})">${p.bild}${gefunden ? '<i>✓</i>' : ''}</div>`,
        iconSize: [26, 26], iconAnchor: [13, 13], popupAnchor: [0, -13]
      } : {})
    });
    const marker = L.marker(ll(p.x, p.y), { icon, title: p.name, alt: p.name, keyboard: true, zIndexOffset: p.id === zielId ? 800 : p.kat === 'fund' ? 700 : 0 });   // Fundorte über den Bündeln der Community-Orte (600)
    marker.bindPopup(() => p.popup(() => k.karte.closePopup()), fenster(k));
    marker.addTo(k.pins); k.nachId.set(p.id, marker);
  }
}

// Community-Orte als kleine Punkte auf einer Leinwand (schnell auch bei fast tausend Orten). Unterhalb von BUENDEL_BIS
// fasst die Karte nahe Punkte (Umkreis 40 Bildpunkte) zu Bündeln mit Anzahl zusammen; ein Klick zoomt hinein.
const PUNKT = [2, 2.5, 3.5, 5, 6];
const ZEICHEN_RADIUS = [7, 8.5, 10, 11, 12];      // Orte mit Piktogramm: halbe Kantenlänge je Zoomstufe
// Ein Ort mit Piktogramm ist auf der Leinwand ein Kreis-Marker, der statt des Kreises sein Bild malt (Treffer, Fenster,
// Namen beim Darüberfahren und Bündel laufen dadurch wie bei den Punkten).
const ZeichenPunkt = L.CircleMarker.extend({
  _updatePath() {
    const bild = this.options.bild; const leinwand = this._renderer;
    if (!bild.complete || !bild.naturalWidth) { L.CircleMarker.prototype._updatePath.call(this); return; }
    if (!leinwand._drawing || this._empty()) return;
    const g = this._radius * 2;
    leinwand._ctx.drawImage(bild, this._point.x - g / 2, this._point.y - g / 2, g, g);
  }
});
const BUENDEL_BIS = 1.25;
const stufeVon = (zoom) => Math.max(0, Math.min(4, Math.floor((zoom + 1.75) / 0.75)));
function punkteVerteilen(k) {
  const zoom = k.karte.getZoom(); const s = stufeVon(zoom);
  const alle = [...k.punktNachId.values()];
  const offen = alle.find((m) => m.isPopupOpen());   // ein offenes Fenster bleibt nach dem Neuverteilen offen
  k.punkte.clearLayers();
  const einzeln = (m) => { m.setRadius((m.options.bild ? ZEICHEN_RADIUS : PUNKT)[s]); m.addTo(k.punkte); };
  const fertig = () => { if (offen && k.punkte.hasLayer(offen)) offen.openPopup(); k.karte.fire('punkteverteilt'); };
  if (zoom >= BUENDEL_BIS) { alle.forEach(einzeln); fertig(); return; }
  const lose = [];
  const lage = alle.map((m) => k.karte.project(m.getLatLng(), zoom)); const frei = alle.map(() => true);
  for (let i = 0; i < alle.length; i++) {
    if (!frei[i]) continue;
    const gruppe = [];
    for (let j = i; j < alle.length; j++) if (frei[j] && lage[i].distanceTo(lage[j]) < 40) { gruppe.push(j); frei[j] = false; }
    if (gruppe.length < 3) { lose.push(...gruppe); continue; }
    const marker = gruppe.map((j) => alle[j]); const n = marker.length;
    const zaehl = new Map(); for (const m of marker) zaehl.set(m.farbe, (zaehl.get(m.farbe) ?? 0) + 1);
    const farbe = [...zaehl].sort((a, b) => b[1] - a[1])[0][0];
    const mitte = L.latLng(marker.reduce((s, m) => s + m.getLatLng().lat, 0) / n, marker.reduce((s, m) => s + m.getLatLng().lng, 0) / n);
    const g = n < 10 ? 24 : n < 50 ? 28 : 32;
    L.marker(mitte, {
      icon: L.divIcon({ className: '', html: `<div class="buendel" style="--ort:var(${farbe})">${n}</div>`, iconSize: [g, g], iconAnchor: [g / 2, g / 2] }),
      title: k.buendelTitel?.(n) ?? String(n), alt: k.buendelTitel?.(n) ?? String(n), riseOnHover: true, zIndexOffset: 600
    }).on('click', () => k.karte.fitBounds(L.latLngBounds(marker.map((m) => m.getLatLng())), { padding: [60, 60], maxZoom: BUENDEL_BIS })).addTo(k.punkte);
  }
  lose.sort((a, b) => a - b).forEach((j) => einzeln(alle[j]));   // in der Reihenfolge der Liste: Piktogramme über den Punkten
  fertig();
}
// Orte mit schild (etwa „P“ für Parkhäuser) stehen als eigenes Zeichen auf der Karte: nie im Bündel, Namen weichen ihnen aus.
export function punkteZeichnen(k, { orte, farbeVon, popup, buendelTitel }) {
  k.punktNachId.clear(); k.buendelTitel = buendelTitel;
  k.schilder.clearLayers(); k.schildNachId.clear();
  const stil = getComputedStyle(k.karte.getContainer());   // an der Karte, nicht am Dokument: im hellen Kontrast bleibt die Karte dunkel
  const rand = stil.getPropertyValue('--vc-grund-nacht').trim();
  for (const o of [...orte].sort((a, b) => Boolean(a.bild) - Boolean(b.bild))) {   // Piktogramme zuletzt, also über den Punkten
    if (o.schild) {
      const s = L.marker(ll(o.x, o.y), {
        icon: L.divIcon({ className: '', html: `<div class="schild-ort">${o.schild}</div>`, iconSize: [18, 18], iconAnchor: [9, 9], popupAnchor: [0, -9] }),
        title: o.titel ?? o.name, alt: o.titel ?? o.name, keyboard: true, zIndexOffset: 200
      });
      s.bindPopup(() => popup(o, () => k.karte.closePopup()), fenster(k));
      s.addTo(k.schilder); k.schildNachId.set(o.id, s);
      continue;
    }
    const m = new (o.bild ? ZeichenPunkt : L.CircleMarker)(ll(o.x, o.y), {
      renderer: k.leinwand, radius: 3, weight: 1, color: rand, fillColor: stil.getPropertyValue(farbeVon(o)).trim(), fillOpacity: 0.95, bild: o.bild
    });
    m.farbe = farbeVon(o);
    m.bindPopup(() => popup(o, () => k.karte.closePopup()), fenster(k));
    m.bindTooltip(o.name, { direction: 'top', offset: [0, o.bild ? -9 : -4], className: 'punkt-name' });
    k.punktNachId.set(o.id, m);
  }
  punkteVerteilen(k);
}
export function punktOeffnen(k, id) {
  const m = k.punktNachId.get(id) ?? k.schildNachId.get(id);
  if (!m) return false;
  k.karte.once('moveend', () => m.openPopup());
  k.karte.flyTo(m.getLatLng(), Math.max(k.karte.getZoom(), BUENDEL_BIS), FLUG);   // dort sind alle Punkte einzeln
  return true;
}

// Straßennamen entlang der Straße (Lage aus den gtadb-Adressen, Verlauf aus dem Straßennetz); per CSS erst ab mittlerem Zoom
// sichtbar. Mit Verlauf läuft die Schrift auf der Kurve (SVG textPath), sonst gerade und gedreht.
export function strassenZeichnen(k, strassen) {
  const ebene = L.layerGroup().addTo(k.karte);
  const ns = 'http://www.w3.org/2000/svg'; const [, [hoehe, breite]] = k.grenzen;
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${breite} ${hoehe}`); svg.setAttribute('class', 'strassenpfade'); svg.setAttribute('aria-hidden', 'true');
  const texte = [];
  for (const s of strassen) {
    if (s.ungefaehr) continue;
    for (const st of [s, ...(s.weitere || [])]) {
      if (st.pfad) {
        const pfad = document.createElementNS(ns, 'path'); pfad.id = `sp-${texte.length}`;
        pfad.setAttribute('d', `M${st.pfad.map((p) => p.join(',')).join('L')}`); pfad.setAttribute('fill', 'none');
        const text = document.createElementNS(ns, 'text'); const tp = document.createElementNS(ns, 'textPath');
        tp.setAttribute('href', `#${pfad.id}`); tp.setAttribute('startOffset', '50%'); tp.setAttribute('text-anchor', 'middle'); tp.textContent = s.name;
        text.append(tp); svg.append(pfad, text); texte.push({ pfad, text, rang: st.gebaeude ?? 0 });
        continue;
      }
      const span = el('span', null, s.name); span.style.setProperty('--winkel', `${st.winkel}deg`);
      L.marker(ll(st.x, st.y), { interactive: false, keyboard: false, pane: 'namen', icon: L.divIcon({ className: 'strassenname', html: span.outerHTML, iconSize: [0, 0] }) }).addTo(ebene);
    }
  }
  L.svgOverlay(svg, k.grenzen, { interactive: false, pane: 'namen' }).addTo(ebene);
  // Schriftgröße in Karteneinheiten so setzen, dass sie auf dem Schirm gleich bleibt; zu kurze Stücke ausblenden.
  // Platz: Ortsnamen und Bündel gehen vor, unter den Straßen die mit mehr Adressen. Gemessen wird je Buchstabe,
  // weil das Rechteck um einen schrägen oder gebogenen Namen viel zu groß wäre.
  texte.sort((a, b) => b.rang - a.rang);
  const ueber = (r, b) => r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top;
  const buchstaben = (text) => {
    const m = text.getScreenCTM(); const out = [];
    for (let i = 0; i < text.getNumberOfChars(); i++) {
      const e = text.getExtentOfChar(i);
      const p = new DOMPoint(e.x, e.y).matrixTransform(m); const q = new DOMPoint(e.x + e.width, e.y + e.height).matrixTransform(m);
      out.push({ left: Math.min(p.x, q.x), right: Math.max(p.x, q.x), top: Math.min(p.y, q.y), bottom: Math.max(p.y, q.y) });
    }
    return out;
  };
  const anpassen = () => {
    const z = k.karte.getZoom(); const wurzel = k.karte.getContainer();
    svg.style.fontSize = `${(z >= 1 ? 13 : 11) / 2 ** z}px`;
    const belegt = [...wurzel.querySelectorAll('.ortsname span:not(.verdeckt), .buendel, .schild-ort')].map((x) => x.getBoundingClientRect());
    for (const t of texte) {
      t.text.classList.remove('verdeckt');
      if (t.text.classList.toggle('zu-lang', t.text.getComputedTextLength() > t.pfad.getTotalLength() * 0.96)) continue;
      const rs = buchstaben(t.text);
      if (rs.some((r) => belegt.some((b) => ueber(r, b)))) t.text.classList.add('verdeckt'); else belegt.push(...rs);
    }
    for (const span of wurzel.querySelectorAll('.strassenname span')) {   // gerade Straßennamen ohne Verlauf
      span.classList.remove('verdeckt');
      const r = span.getBoundingClientRect();
      if (belegt.some((b) => ueber(r, b))) span.classList.add('verdeckt'); else belegt.push(r);
    }
  };
  k.karte.on('namenverteilt', anpassen); anpassen();
}

// Strecken (Geldtransporter): je Route ein breiter Schein und darauf die Linie.
// Ein Klick auf die Linie öffnet das Fenster der Route.
export function routenZeichnen(k, routen, popup) {
  if (k.routen) k.karte.removeLayer(k.routen);
  k.routen = null;
  if (!routen.length) return;
  k.routen = L.layerGroup().addTo(k.karte);
  for (const r of routen) {
    const wege = r.linien.map((l) => l.map(([x, y]) => ll(x, y)));
    const schein = L.polyline(wege, { className: 'route-schein', interactive: false, smoothFactor: 1.5, weight: 11 }).addTo(k.routen);
    const linie = L.polyline(wege, { className: 'route-linie', smoothFactor: 1.5, weight: 3, bubblingMouseEvents: false }).addTo(k.routen);
    for (const e of [schein, linie]) e.getElement()?.style.setProperty('--route', `var(${r.farbe})`);
    linie.on('click', (e) => popupZeigen(k, e.latlng, popup(r)));
  }
}

// Linie der geplanten Runde: vom Standort über die Halte in Reihenfolge, nur zum Ansehen
export function rundeZeichnen(k, punkte) {
  if (k.runde) k.karte.removeLayer(k.runde);
  k.runde = null;
  if (punkte.length < 2) return;
  k.runde = L.polyline(punkte.map((p) => ll(p.x, p.y)), { className: 'runde-linie', interactive: false, weight: 3 }).addTo(k.karte);
}

export function positionZeigen(k, position, titel) {
  if (k.ich) k.karte.removeLayer(k.ich);
  k.ich = null;
  if (!Number.isFinite(position?.x) || !Number.isFinite(position?.y)) return;
  k.ich = L.marker(ll(position.x, position.y), {
    icon: L.divIcon({ className: '', html: '<div class="ich"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }),
    title: titel, interactive: false, keyboard: false, zIndexOffset: 400
  }).addTo(k.karte);
}

export function popupZeigen(k, latlng, inhalt) { return L.popup(fenster(k, 230)).setLatLng(latlng).setContent(inhalt).openOn(k.karte); }
export function hinfliegen(k, p, zoom = 0.5) { k.karte.flyTo(ll(p.x, p.y), Math.max(k.karte.getZoom(), zoom), FLUG); }
export function ganzeKarte(k) { k.karte.fitBounds(k.grenzen, { padding: [8, 8] }); }

// Suchtreffer anfliegen: Pins öffnen ihr Fenster, Ortsnamen bekommen kurz einen leuchtenden Ring
export function pinOeffnen(k, id) {
  const m = k.nachId.get(id);
  if (!m) return false;
  k.karte.once('moveend', () => m.openPopup());
  k.karte.flyTo(m.getLatLng(), Math.max(k.karte.getZoom(), 0.5), FLUG);
  return true;
}
// Der Ring bleibt stehen, bis markierungWeg ihn nimmt (Suchfeld geleert, anderer Treffer). Mit zoom fliegt die Karte hin.
export function markierungWeg(k) { if (k.markierung) { k.karte.removeLayer(k.markierung); k.markierung = null; } }
export function stelleMarkieren(k, orte, zoom, danach) {
  markierungWeg(k);
  const ring = L.divIcon({ className: '', html: '<div class="such-ring"></div>', iconSize: [44, 44], iconAnchor: [22, 22] });
  k.markierung = L.layerGroup(orte.map((p) => L.marker(ll(p.x, p.y), { interactive: false, keyboard: false, zIndexOffset: 300, icon: ring }))).addTo(k.karte);
  const ziel = ll(orte[0].x, orte[0].y);
  if (zoom != null) { if (danach) k.karte.once('moveend', () => danach(ziel)); k.karte.flyTo(ziel, zoom, FLUG); }
  return ziel;
}
// Ausschnitt, in dem alle genannten Orte liegen
export function ausschnittZeigen(k, orte) {
  if (orte.length) k.karte.flyToBounds(L.latLngBounds(orte.map((o) => ll(o.x, o.y))), { padding: [60, 60], maxZoom: BUENDEL_BIS, ...FLUG });
}
