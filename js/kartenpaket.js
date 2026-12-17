// Lädt die ganze Karte einmal aufs Gerät: wenige Paketdateien (tools/karte/kacheln-packen.mjs) statt rund 28.500 einzelner
// Kacheln, ausgepackt in den Kachelspeicher des Service Workers. Der liefert Kacheln zuerst von dort (sw.js), darum lädt
// beim Schieben und Zoomen nichts mehr nach, auch nicht in Gegenden, die noch nie zu sehen waren.
// Grobe Stufen stehen im ersten Paket. Ein abgebrochener Lauf macht beim nächsten Start beim letzten ganzen Paket weiter.
const MERK = 'kartenpaket';
const ORDNER = './assets/karte/pakete/';

// melden(anteil): 0 bis 1 während des Ladens, 1 wenn alles da ist, null wenn es nichts zu zeigen gibt (schon da, kein Netz, kein Platz)
export async function kartenpaketLaden(melden) {
  try {
    if (!('caches' in window) || location.protocol === 'file:') return melden(null);
    const inhalt = await (await fetch(`${ORDNER}inhalt.json`)).json();
    let merk = {}; try { merk = JSON.parse(localStorage.getItem(MERK)) || {}; } catch { /* unlesbar: von vorn */ }
    // Hat der Browser den Speicher geräumt, gilt der Merkzettel nicht mehr
    let fertig = merk.stand === inhalt.stand && await caches.has(inhalt.stand) ? merk.fertig : 0;
    if (fertig >= inhalt.pakete.length) return melden(null);
    const platz = await navigator.storage?.estimate?.();
    if (platz?.quota && platz.quota - platz.usage < inhalt.bytes * 4) return melden(null);   // der Speicher braucht mehr Platz als die Dateien
    navigator.storage?.persist?.().catch(() => {});      // damit der Browser die Karte bei knappem Platz nicht als Erstes räumt
    const speicher = await caches.open(inhalt.stand);
    const vorher = (n) => inhalt.pakete.slice(0, n).reduce((s, p) => s + p.bytes, 0);
    for (; fertig < inhalt.pakete.length; fertig++) {
      const p = inhalt.pakete[fertig]; const basis = vorher(fertig);
      const stand = (geladen, ausgepackt) => melden((basis + (geladen + ausgepackt) / 2) / inhalt.bytes);
      const antwort = await fetch(ORDNER + p.datei, { cache: 'no-store' });   // nicht auch noch im HTTP-Zwischenspeicher halten
      if (!antwort.ok) throw new Error(`${p.datei}: ${antwort.status}`);
      const daten = new Uint8Array(p.bytes); let da = 0;
      for (const leser = antwort.body.getReader(); ;) {
        const { done, value } = await leser.read(); if (done) break;
        if (da + value.length > p.bytes) throw new Error(`${p.datei}: länger als erwartet`);
        daten.set(value, da); da += value.length; stand(da, 0);
      }
      if (da !== p.bytes) throw new Error(`${p.datei}: unvollständig`);
      const kopfLaenge = new DataView(daten.buffer).getUint32(0, true);
      const kopf = JSON.parse(new TextDecoder().decode(daten.subarray(4, 4 + kopfLaenge)));
      let ab = 4 + kopfLaenge;
      for (let i = 0; i < kopf.length; i += 40) {        // in Schüben, damit die Karte währenddessen bedienbar bleibt
        await Promise.all(kopf.slice(i, i + 40).map(([name, bytes]) => {
          const teil = daten.slice(ab, ab + bytes); ab += bytes;
          return speicher.put(new URL(`./assets/karte/kacheln/${name}.webp`, document.baseURI).href,
            new Response(teil, { headers: { 'Content-Type': 'image/webp', 'Content-Length': String(bytes) } }));
        }));
        stand(p.bytes, ab);
      }
      localStorage.setItem(MERK, JSON.stringify({ stand: inhalt.stand, fertig: fertig + 1 }));
    }
    melden(1);
  } catch (e) {
    console.warn('Kartenpaket:', e);                     // kein Netz oder Speicher voll: die Karte lädt wie bisher Stück für Stück, nächster Start versucht es wieder
    melden(null);
  }
}
