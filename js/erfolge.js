// Erfolge (Trophäen): reine Logik ohne DOM (getestet in test/erfolge.test.mjs).

export const ERF_STUFEN = ['platin', 'gold', 'silber', 'bronze'];
export const ERF_AUSWAHL = ['alle', 'offen', 'verpassbar'];

// Was die App von einem Erfolg zeigen darf. Spoilerfrei bleibt eine VERSTECKTE Trophäe zu, solange ihr Kapitel über dem des
// Durchgangs liegt: dann gibt es weder Namen noch Texte, nur Stufe und Kapitel. Offene Trophäen sind immer sichtbar
// (ab_kapitel heißt dort „frühestens erreichbar“). Das Spoilerfeld gibt es nur, wenn Spoilerfrei aus ist.
export function erfolgSicht(e, sprache, spoilerfrei, stand) {
  if (spoilerfrei && e.versteckt && (e.ab_kapitel ?? 1) > stand) return { id: e.id, zu: true, stufe: e.stufe, ab_kapitel: e.ab_kapitel };
  const f = (name) => e[`${name}_${sprache}`] ?? e[`${name}_de`] ?? null;
  return {
    id: e.id, zu: false, stufe: e.stufe, ab_kapitel: e.ab_kapitel, name: e.name, name_de: e.name_de, gamerscore: e.gamerscore,
    versteckt: e.versteckt, verpassbar: e.verpassbar, zeile: e.zeile,
    bedingung: f('bedingung'), anleitung: f('anleitung'), schritte: f('schritte') ?? [],
    voraussetzung: f('voraussetzung'), ort: f('ort'), aufwand: f('aufwand'), fallen: f('fallen'),
    spoiler: spoilerfrei ? null : f('spoiler'), spoilerZu: spoilerfrei && Boolean(f('spoiler'))
  };
}

// Auswahl (alle, offen, verpassbar) und Reihenfolge: nach Stufe (Platin zuerst) oder nach Kapitel (ohne Kapitel zuerst),
// innerhalb davon wie in der Datei. immer: ID, die trotz Auswahl in der Liste bleibt (Treffer der Suche).
export function erfolgListe(sichten, { auswahl = 'alle', sortierung = 'stufe' } = {}, abgehakt = () => false, immer = null) {
  const liste = sichten.filter((s) => s.id === immer || (auswahl === 'offen' ? !abgehakt(s.id) : auswahl === 'verpassbar' ? s.verpassbar === true : true));
  const stufe = (s) => ERF_STUFEN.indexOf(s.stufe); const kapitel = (s) => s.ab_kapitel ?? 0;
  return liste.sort(sortierung === 'kapitel' ? (a, b) => kapitel(a) - kapitel(b) || stufe(a) - stufe(b) : (a, b) => stufe(a) - stufe(b));
}

// Fortschritt: abgehakte von allen und die erreichten G (Gamerscore der Xbox; die Platin zählt dort 0)
export function erfolgStand(erfolge, abgehakt) {
  const fertig = erfolge.filter((e) => abgehakt(e.id));
  const g = (liste) => liste.reduce((summe, e) => summe + e.gamerscore, 0);
  return { gesamt: erfolge.length, fertig: fertig.length, g: g(fertig), gGesamt: g(erfolge) };
}

// Einträge für die Suche: Name englisch und deutsch, Bedingung. Was zu ist, fehlt ganz.
export function erfolgSuche(erfolge, sprache, spoilerfrei, stand) {
  return erfolge.map((e) => erfolgSicht(e, sprache, spoilerfrei, stand)).filter((s) => !s.zu).map((s) => ({
    gruppe: 'erfolg', art: 'erfolg', id: s.id, name: s.name, gewicht: 1, erfolg: s,
    zusatz: `${s.name_de} ${s.bedingung} erfolg erfolge trophäe trophäen achievement achievements trophy trophies`
  }));
}
