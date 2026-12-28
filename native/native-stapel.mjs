/* „Stapel prüfen“ in Workflow PDF Pro (Leitsitzung M im Auftrag der Hauptsitzung, 09.12.2026; Vorbild: Familienakte,
 * Bausitzung L, Werkzeug „Stapel prüfen“). Ein gescannter Stapel (ein PDF, mehrere Briefe) wird in Briefe geteilt.
 *
 * Reihenfolge (Klaus, verbindlich): PDF herein → Seiten putzen → Texterkennung (PaddleOCR „Genau“, sonst Tesseract „Schnell“;
 * beides über den Lesekern native/lesekern/, hier nur benutzt) → Stapel trennen → Vorschläge (Ordner, Titel, Datum, Absender,
 * Termine). Bis hierhin AUTOMATISCH im Hintergrund, Seite für Seite, Fortschritt sichtbar, die App bleibt bedienbar; am Ende
 * „n Briefe bereit zum Prüfen“. ERST DANN bestätigt der Mensch → ablegen (Ordner der Bibliothek). Nichts wird ohne Bestätigung
 * abgelegt. Start per Tipp, nach „Übernehmen“ aus dem Eingang-WorkflowPDF und nach dem Pro-Scanner – keine Aufsicht über Ordner.
 *
 * Kern (Regeln des Trennens, Trennblatt-QR „FA-TRENNBLATT-1“, Weglassen, unsichere Wörter, lesbare Kopie) kommt byte-genau
 * übersetzt aus der Familienakte: native/stapel-kern/*.mjs, Pin native/stapel-kern/HERKUNFT.json – hier nie ändern.
 * Der Kern von Workflow PDF (upstream/) bleibt byte-gleich; angeschlossen wird nur über window.__wfpdf und WFP.*.
 */
import { trennblattImBild, leerSeite, dunkelAnteil, seitenAbdruck, istTrennblattText, schnitteVorschlagen, wegVorschlagen, teileAusSchnitten, wortKorrigieren, unsichereZahl } from './stapel-kern/erkennung.mjs';
import { lesbarName, nameSaeubern, eindeutigerName, lesbareKopie } from './stapel-kern/lesbar.mjs';

const FASSUNG = 1;
const QR_BREITE = 1000, OCR_BREITE = 1800, BILD_BREITE = 150;
const ORIGINALE = 'Stapel – Originale';
const W = () => window.__wfpdf;
const DB = () => window.WFP && window.WFP.DB;
const spr = () => String(document.documentElement.lang || 'de').slice(0, 2).toLowerCase();
// RU/AR aus dem gemeinsamen Wörterbuch (native-texte.js); fehlt dort ein Satz, steht Englisch
const L = (de, en) => window.WPPTexte ? window.WPPTexte.L(de, en) : spr() === 'de' ? de : en;
const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r2 = z => Math.round(z * 100) / 100;
const tagText = iso => iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(8, 10) + '.' + iso.slice(5, 7) + '.' + iso.slice(0, 4) : '';
const neueId = () => 'st-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);

/* ---------- Zwischenspeicher (IndexedDB „WPPStapel1“): Aufträge, Bytes, jede gelesene Seite (Fortsetzen) ---------- */
let _db = null;
function speicher() {
  if (_db) return _db;
  _db = new Promise((ok, nein) => {
    const r = indexedDB.open('WPPStapel1', 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('auftraege', { keyPath: 'id' }); d.createObjectStore('dateien', { keyPath: 'id' }); d.createObjectStore('seiten', { keyPath: 'k' }); };
    r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error);
  });
  return _db;
}
async function tx(store, art, tun) {
  const d = await speicher();
  return new Promise((ok, nein) => { const t = d.transaction(store, art); const st = t.objectStore(store); let erg; const r = tun(st); if (r) r.onsuccess = () => { erg = r.result; }; t.oncomplete = () => ok(erg); t.onerror = () => nein(t.error); t.onabort = () => nein(t.error || new Error('abgebrochen')); });
}
/* Mehrere Fächer in EINEM Zug: entweder steht danach alles oder nichts (kein Auftrag ohne Datei, keine Datei ohne Auftrag). */
async function txAlle(tun) {
  const d = await speicher();
  return new Promise((ok, nein) => { const t = d.transaction(['auftraege', 'dateien', 'seiten'], 'readwrite'), f = n => t.objectStore(n), erg = { wert: undefined }; tun(f('auftraege'), f('dateien'), f('seiten'), erg);
    t.oncomplete = () => ok(erg.wert); t.onerror = () => nein(t.error); t.onabort = () => nein(t.error || new Error('abgebrochen')); });
}
const bereichVon = id => IDBKeyRange.bound(id + ':', id + ':\uffff');
/* Die versiegelte Datei liegt in Stücken in einer eigenen Datenbank: so steht nie eine zweite ganze PDF im Arbeitsspeicher (100 Seiten sind schnell 45 MB). Eigen,
   weil eine ältere Fassung beim Start alles aus „WPPStapel1“ wirft, was sie nicht kennt. Im Fach „dateien“ steht nur der Kopf { id, wurf, geheim: { teile, groesse } }.
   wurf = ein Schreiben: erst alle Stücke, dann zeigt der Kopf darauf. Was auf keinen Kopf mehr zeigt, räumt stueckeAufraeumen weg. */
const STUECK = 4 * 1048576, STUECKE = 'WPPStapelStuecke1', AM_WERK = new Set();
let _stuecke;
const stueckeTx = async (art, tun) => { const d = await (_stuecke ||= new Promise((ok, nein) => { const r = indexedDB.open(STUECKE, 1); r.onupgradeneeded = () => r.result.createObjectStore('stuecke', { keyPath: 'k' }); r.onsuccess = () => ok(r.result); r.onerror = () => { _stuecke = null; nein(r.error); }; }));
  return new Promise((ok, nein) => { const t = d.transaction('stuecke', art), r = tun(t.objectStore('stuecke')); t.oncomplete = () => ok(r && r.result); t.onerror = () => nein(t.error); t.onabort = () => nein(t.error || new Error('abgebrochen')); }); };
const stueckKey = (id, wurf, i) => id + ':' + wurf + ':' + String(i).padStart(5, '0'), wurfVon = (id, wurf) => IDBKeyRange.bound(id + ':' + wurf + ':', id + ':' + wurf + ':\uffff');
/* bytes versiegelt ablegen; zu = versiegeln aus g.zug. nachlesen: jedes Stück wieder öffnen und vergleichen. → Kopf */
async function stueckeSchreiben(g, zu, id, wurf, bytes, nachlesen) {
  const teile = Math.ceil(bytes.length / STUECK);
  for (let i = 0; i < teile; i++) { const s = bytes.slice(i * STUECK, (i + 1) * STUECK), w = 'd|' + stueckKey(id, wurf, i), geheim = await zu({ s }, w);
    await stueckeTx('readwrite', st => st.put({ k: stueckKey(id, wurf, i), geheim }));
    if (nachlesen) { const r = await stueckeTx('readonly', st => st.get(stueckKey(id, wurf, i))), d = (await g.auf(r.geheim, w)).s; if (d.length !== s.length || d.some((x, k) => x !== s[k])) throw new Error('Versiegeln: Probe stimmt nicht'); } }
  return { id, wurf, geheim: await zu({ teile, groesse: bytes.length }, 'd|' + id + ':' + wurf) };
}
/* Alles in einem Zug (der Schlüssel bleibt so lange): bytes in Stücken ablegen, dann tun(zu, kopf), das den Kopf ins Fach „dateien“ schreibt; danach Altes weg */
const mitStuecken = (g, id, bytes, nachlesen, tun) => g.zug(async zu => {
  const wurf = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); AM_WERK.add(wurf);
  try { return await tun(zu, bytes ? await stueckeSchreiben(g, zu, id, wurf, u8(bytes), nachlesen) : null); } finally { AM_WERK.delete(wurf); }
}).finally(() => { void stueckeWeg(); });
const u8 = b => (b instanceof Uint8Array ? b : new Uint8Array(b));
async function stueckeLesen(g, kopf) {
  const { teile, groesse } = await g.auf(kopf.geheim, 'd|' + kopf.id + ':' + kopf.wurf), aus = new Uint8Array(groesse); let n = 0;
  for (let i = 0; i < teile; i++) { const k = stueckKey(kopf.id, kopf.wurf, i), r = await stueckeTx('readonly', st => st.get(k)); if (!r) throw new Error('VAULT_RECORD_DAMAGED'); const { s } = await g.auf(r.geheim, 'd|' + k); aus.set(s, n); n += s.length; }
  if (n !== groesse) throw new Error('VAULT_RECORD_DAMAGED'); return aus;
}
/* Erst nach dem Zug, der den Kopf geschrieben oder gelöscht hat */
async function stueckeAufraeumen() {
  if (!(await indexedDB.databases?.().catch(() => []) || [{ name: STUECKE }]).some(d => String(d.name).endsWith(STUECKE))) return;   // ohne Tresor gibt es sie nicht
  const keys = await stueckeTx('readonly', st => st.getAllKeys()), koepfe = new Set(), weg = new Set();
  for (const id of new Set(keys.map(k => k.split(':')[0]))) { const d = await tx('dateien', 'readonly', st => st.get(id)); if (d && d.wurf) koepfe.add(id + ':' + d.wurf); }
  for (const k of keys) { const kopf = k.slice(0, k.lastIndexOf(':')); if (!koepfe.has(kopf) && !AM_WERK.has(kopf.slice(kopf.lastIndexOf(':') + 1))) weg.add(kopf); }
  if (weg.size) await stueckeTx('readwrite', st => { for (const kopf of weg) { const i = kopf.lastIndexOf(':'); st.delete(wurfVon(kopf.slice(0, i), kopf.slice(i + 1))); } });
}
const stueckeWeg = () => stueckeAufraeumen().catch(e => console.warn('Stapel: Stücke', e));   // der nächste Start versucht es wieder
/* Mit Tresor liegt hier nichts Lesbares (1.0.37, docs/STAPEL-PRUEFEN.md): Datei, Seiten und alles, was gelesen oder entschieden wurde, sind versiegelt –
   mit dem Schlüssel des Zwischenplatzes, den es nur bei offener Ablage gibt (native-vault.js, stapelSiegel). Offen bleiben Kennungen, Zustand, Zeiten und
   Seitenzahlen (OFFEN). Ist die Ablage zu, scheitert Lesen und Schreiben mit VAULT_LOCKED; nie wird dann lesbar abgelegt. Ohne Tresor wie bisher.
   Der Schlüssel kann verloren gehen (Schlüsselspeicher des Geräts geleert). Darum ist die versiegelte Kopie nie die einzige: entweder steht genau diese
   Datei bestätigt im Tresor (quelle = ihr Prüfwert dort), oder sie liegt dort als „stapel~‹id›“ (tresorKopie), bis abgelegt oder verworfen ist. */
const siegel = () => { const v = window.WFPNativeVault; return v && v.stapelSiegel ? v.stapelSiegel() : null; };
const zuFehler = () => Object.assign(new Error('VAULT_LOCKED'), { zu: true });
const istZu = () => { const g = siegel(); return !!g && !!g.zu; };
const offenesSiegel = () => { const g = siegel(); if (g && g.zu) throw zuFehler(); return g; };
/* Schlüssel verloren oder Eintrag beschädigt: ein einzelner solcher Stapel hält die anderen nicht auf. Alles andere (Ablage zu, nicht erreichbar) ist kein Verlust. */
const verlorenerSchluessel = e => ['OperationError', 'TypeError'].includes(e?.name) || /VAULT_ZWISCHEN_VERLOREN|VAULT_RECORD_DAMAGED/.test(String(e?.code || e?.message || e));
/* Der Schlüsselspeicher antwortet gerade nicht: kein Verlust, nichts wird verworfen. Die Leiste sagt es, und die App versucht es von selbst wieder. */
const spaeterWieder = e => String(e?.code || e?.message || e).includes('VAULT_ZWISCHEN_SPAETER');
let _spaeter = false, _spaeterUhr = null;
function spaeterMerken() { _spaeter = true; if (!_spaeterUhr) _spaeterUhr = setTimeout(() => { _spaeterUhr = null; if (_spaeter) void nachOeffnen().catch(() => {}).then(leiste); }, window.__stapelSpaeterMs || 10000); }
/* Stapel, die sich nicht umstellen ließen (Tresor voll, Karte weg): Datei oder Seiten liegen noch lesbar da. Bis es gelingt, steht das in der Leiste und im ⓘ. */
const LESBAR = new Set();
window.WPPStapelLesbar = () => LESBAR.size;
/* Was fertig ist, braucht keine Kopie mehr; vom Auftrag bleibt nur, was „Zuletzt aufgeteilt“ und „Zurückholen“ brauchen – kein Text, keine Titel, mit
   Tresor auch kein Dateiname. 'weg' = verworfen, nur die Kopie im Tresor muss noch gehen. */
const FERTIG = new Set(['abgelegt', 'einzeln', 'zurueckgeholt', 'weg']), VERWERFBAR = new Set(['bereit', 'angehalten', 'fehler', 'verloren']);
const BLEIBT = ['id', 'name', 'docId', 'stand', 'automatisch', 'angelegt', 'charge', 'nr', 'dateien', 'n0', 'n', 'teileIds', 'alterOrdner', 'abgelegtAm', 'zurueckAm', 'ablage', 'tresorKopie'];
const OFFEN = new Set([...BLEIBT.filter(k => k !== 'name'), 'seitenGesamt', 'seitenVorher', 'beiSeite', 'quelle', 'neuLesen']);
const schlank = (a, versiegelt) => Object.fromEntries(BLEIBT.filter(k => a[k] !== undefined && !(versiegelt && k === 'name')).map(k => [k, a[k]]));
const geteilt = a => { const offen = {}, geheim = {}; for (const [k, v] of Object.entries(a)) (OFFEN.has(k) ? offen : geheim)[k] = v; return [offen, geheim]; };
const seitenKey = (id, i) => id + ':' + String(i).padStart(5, '0');
/* Auftrag lesbar machen; geht es nicht mehr, kommt er mit unlesbar: true und ohne Inhalt (unlesbareRetten) */
async function aufmachen(a) {
  if (!a || !a.geheim) return a;
  const { geheim, ...rest } = a, g = offenesSiegel(); if (!g) throw zuFehler();
  try { return { ...rest, ...await g.auf(geheim, 'a|' + a.id) }; } catch (e) { if (!verlorenerSchluessel(e)) throw e; return { ...rest, unlesbar: true, name: '', briefe: [] }; }
}
/* Nur Aufträge dieser Ablage (oder ohne Vermerk: aus einer Fassung vor 1.0.37 oder ohne Tresor angelegt) */
const eigene = l => { const g = siegel(), hier = g && !g.zu ? g.ablage : ''; return (l || []).filter(a => a.stand !== 'weg' && (!a.ablage || a.ablage === hier)); };
/* Ein Auftrag und Stücke dazu [Fach, Schlüsselfelder, Wert, wofür] in EINEM Zug; tun(fächer, satz, stücke, erg) legt ab */
async function mitSiegel(a, stuecke, tun) {
  const g = offenesSiegel();
  if (!g) return txAlle((au, da, se, erg) => tun({ auftraege: au, dateien: da, seiten: se }, a, stuecke.map(([fach, k, wert]) => [fach, { ...k, ...wert }]), erg));
  const [offen, geheim] = a ? geteilt(a) : [null, null];
  return g.versiegeln([...(a ? [[geheim, 'a|' + a.id]] : []), ...stuecke.map(([, , wert, w]) => [wert, w])], l => {
    const satz = a ? { ...offen, ablage: g.ablage, geheim: l.shift() } : null, fertig = stuecke.map(([fach, k], i) => [fach, { ...k, geheim: l[i] }]);
    return txAlle((au, da, se, erg) => tun({ auftraege: au, dateien: da, seiten: se }, satz, fertig, erg));
  });
}
/* Zu versiegelten offenen Aufträgen: Dokument → Kennungen, deren Datei nur dort im Tresor steht. Ändert oder löscht jemand das Dokument, kommt vorher die Kopie. */
const HAENGT = new Map();
const haengen = a => { if (a.docId && !a.tresorKopie) HAENGT.set(a.docId, new Set([...(HAENGT.get(a.docId) || []), a.id])); };
const S1 = {
  roh: () => tx('auftraege', 'readonly', st => st.getAll()),
  async alle() { offenesSiegel(); const l = eigene(await this.roh()); return (await Promise.all(l.map(aufmachen))).sort((a, b) => a.angelegt.localeCompare(b.angelegt)); },
  get: id => tx('auftraege', 'readonly', st => st.get(id)).then(aufmachen),
  /** Neuer Auftrag samt Datei in einem Zug. */
  async neu(a, bytes) {
    const g = offenesSiegel(); if (!g) return txAlle((au, da) => { au.put(a); da.put({ id: a.id, bytes }); });
    const [offen, geheim] = geteilt(a);
    return mitStuecken(g, a.id, bytes, false, async (zu, kopf) => { const satz = { ...offen, ablage: g.ablage, geheim: await zu(geheim, 'a|' + a.id) }; await txAlle((au, da, se) => { au.put(satz); da.put(kopf); se.delete(bereichVon(a.id)); }); });
  },
  /** Ändern, aber nur, was es noch gibt und nicht fertig ist: ein verworfener oder abgelegter Stapel kommt so nicht wieder. true = geschrieben.
      quelle und tresorKopie führt nur absichern(): das Objekt im Speicher kann dort älter sein. */
  put: a => mitSiegel(a, [], (f, satz, _s, erg) => { f.auftraege.get(a.id).onsuccess = e => { const da = e.target.result; erg.wert = !!da && !FERTIG.has(da.stand); if (!erg.wert) return;
    for (const k of ['quelle', 'tresorKopie']) if (da[k] === undefined) delete satz[k]; else satz[k] = da[k]; f.auftraege.put(satz); }; }),
  /** Nur offene Felder (Zustand, Seite, Vermerke): geht ohne Schlüssel, also auch bei gesperrter Ablage */
  vermerk: (id, felder) => txAlle((au, _d, _s, erg) => { au.get(id).onsuccess = e => { const da = e.target.result; erg.wert = !!da && !FERTIG.has(da.stand); if (!erg.wert) return; for (const [k, v] of Object.entries(felder)) if (OFFEN.has(k)) { if (v === undefined) delete da[k]; else da[k] = v; } au.put(da); }; }),
  async datei(id) { const r = await tx('dateien', 'readonly', st => st.get(id)); if (!r) return null; if (!r.geheim) return r.bytes; const g = offenesSiegel(); if (!g) throw zuFehler(); return stueckeLesen(g, r); },
  async seiten(id) { const l = await tx('seiten', 'readonly', st => st.getAll(bereichVon(id))), a = []; for (const r of l || []) { if (!r.geheim) { a[r.i] = r.seite; continue; } const g = offenesSiegel(); if (!g) throw zuFehler(); a[r.i] = (await g.auf(r.geheim, 's|' + seitenKey(id, r.i))).seite; } return a; },
  seitePut: (id, i, seite) => mitSiegel(null, [['seiten', { k: seitenKey(id, i), id, i }, { seite }, 's|' + seitenKey(id, i)]], (f, _a, st, erg) => { f.auftraege.get(id).onsuccess = e => { const da = e.target.result; erg.wert = !!da && !FERTIG.has(da.stand); if (erg.wert) f.seiten.put(st[0][1]); }; }),
  /** Fertig (abgelegt, still verworfen, zurückgeholt): PDF und Seitentexte weg, der Auftrag ohne Text – in einem Zug. Danach die Kopie im Tresor. */
  abschliessen: a => txAlle((au, da, se) => { const g = siegel(); au.get(a.id).onsuccess = e => { const alt = e.target.result || {}; au.put(schlank({ ...a, ablage: alt.ablage || (g && g.ablage), tresorKopie: alt.tresorKopie }, !!g)); }; da.delete(a.id); se.delete(bereichVon(a.id)); }).then(() => { void stueckeWeg(); void kopieWeg(a.id); }),
  /** Verwerfen: der ganze Auftrag weg. Nur, was noch verwerfbar ist (ein abgelegter Stapel behält sein „Zurückholen“). → Kennungen */
  verwerfen: ids => txAlle((au, da, se, erg) => { erg.wert = []; for (const id of ids) au.get(id).onsuccess = e => { const a = e.target.result; if (!a || !VERWERFBAR.has(a.stand)) return;
    if (a.tresorKopie) au.put({ id, stand: 'weg', angelegt: a.angelegt, ablage: a.ablage, tresorKopie: true }); else au.delete(id); da.delete(id); se.delete(bereichVon(id)); erg.wert.push(id); }; }).then(l => { void stueckeWeg(); for (const id of l) void kopieWeg(id); return l; }),
  /** Beim Start: Reste ohne offenen Auftrag (Absturz, Fassungen bis 1.0.32) weg; fertige Aufträge verlieren ihren Text. */
  aufraeumen: () => txAlle((au, da, se) => { au.getAll().onsuccess = e => {
    const offen = new Set(); for (const a of e.target.result) { if (!FERTIG.has(a.stand)) offen.add(a.id); else if (Object.keys(a).some(k => !BLEIBT.includes(k))) au.put(schlank(a)); }
    da.getAllKeys().onsuccess = x => { for (const id of x.target.result) if (!offen.has(id)) da.delete(id); };
    se.getAllKeys().onsuccess = x => { for (const k of x.target.result) if (!offen.has(String(k).slice(0, String(k).lastIndexOf(':')))) se.delete(k); };
  }; }).then(stueckeWeg),
};
/* Offene Stapel dieser Ablage (Umzug, native-vault.js) und die Zahl der versiegelten: solange darf der Schlüssel nicht weg */
export const offene = async () => eigene(await S1.roh()).filter(a => !FERTIG.has(a.stand)).length;
window.WPPStapelOffen = async () => (await S1.roh()).filter(a => a.geheim).length;

/* ---------- Nie die einzige Kopie: das Original im Tresor ---------- */
const IM_BAU = new Set();   // Aufträge, die gerade angelegt werden: ihr Vermerk 'weg' ist noch kein Rest
async function kopieWeg(id) {
  const a = await tx('auftraege', 'readonly', st => st.get(id)); if (!a || !a.tresorKopie || !FERTIG.has(a.stand)) return;
  if (IM_BAU.has(id)) return;
  const g = siegel(); if (!g || g.zu || a.ablage !== g.ablage) return;
  try { await g.kopie.weg(id); } catch (e) { console.warn('Stapel: Kopie im Tresor', e); return; }   // der nächste Start versucht es wieder
  await txAlle(au => { au.get(id).onsuccess = e => { const x = e.target.result; if (!x) return; if (x.stand === 'weg') au.delete(id); else { delete x.tresorKopie; au.put(x); } }; });
}
/* Steht das Original schon woanders bestätigt im Tresor? Sonst eine Kopie dorthin. bytes nur, wenn der Stapel noch nicht versiegelt ist. */
async function absichern(id, { bytes = null, name = '', zwingend = false } = {}) {
  const g = offenesSiegel(), a = await tx('auftraege', 'readonly', st => st.get(id)); if (!g || !a || FERTIG.has(a.stand) || a.stand === 'verloren') return;
  if (a.tresorKopie && await g.kopie.da(id)) return;
  if (!zwingend && !a.tresorKopie && a.docId && a.quelle && await g.imTresor(a.docId) === a.quelle) return;
  if (!bytes) { bytes = await S1.datei(id); name = (await aufmachen(a)).name; } if (!bytes) return;
  await S1.vermerk(id, { tresorKopie: true }); await g.kopie.ablegen(id, name, bytes);   // erst der Vermerk: nach einem Abbruch dazwischen räumt der nächste Start auf
}
/* Vor jedem Löschen oder Ersetzen einer Datei, an der noch ein Stapel hängt: erst die Kopie, dann das Ändern. Ohne Stapel ohne Umweg (die Reihenfolge der Aufrufe zählt). */
const _sichert = new Map();
function davor(docId) {
  if (!HAENGT.has(docId)) return null;
  if (!_sichert.has(docId)) _sichert.set(docId, (async () => { for (const id of HAENGT.get(docId)) await absichern(id, { zwingend: true }); HAENGT.delete(docId); })().finally(() => _sichert.delete(docId)));
  return _sichert.get(docId);
}
function aenderungenAnbinden() {
  const db = DB(); if (!db || db.__stapel || !siegel()) return; db.__stapel = true;
  for (const [name, wen] of [['del', (fach, id) => (fach === 'files' || fach === 'docs' ? id : null)], ['put', (fach, r) => (fach === 'files' && r ? r.id : null)], ['putFile', id => id], ['dateiMitText', id => id]]) {
    const alt = db[name]; if (typeof alt !== 'function') continue;
    db[name] = Object.assign(function (...x) { const id = wen(...x), p = id && davor(id); return p ? p.then(() => alt.apply(this, x)) : alt.apply(this, x); }, alt);
  }
}

/* ---------- Nach dem Öffnen der Ablage: umstellen, retten, aufräumen ---------- */
/* Lesbare Aufträge (vor 1.0.37 oder ohne Tresor angelegt) versiegeln: Original absichern, alles versiegeln, zur Probe wieder öffnen und erst dann in EINEM Zug
   ersetzen. Bricht es irgendwo ab, steht der alte Stand unverändert da und der nächste Start versucht es noch einmal. */
/* Liegt von diesem Auftrag noch etwas lesbar da? Entscheidend sind Datei und Seiten, nicht der Auftrag: „Fortsetzen“ versiegelt den schon beim nächsten Schreiben. */
async function nochLesbar(id) {
  const d = await tx('dateien', 'readonly', st => st.get(id)); if (d && !d.geheim) return true;
  return (await tx('seiten', 'readonly', st => st.getAll(bereichVon(id)))).some(s => !s.geheim);
}
async function umstellenWennNoetig(a) {
  if (a.stand === 'weg') return;
  if (FERTIG.has(a.stand)) { if (!a.geheim && (a.name || !a.ablage)) await umstellen(a); LESBAR.delete(a.id); return; }
  if (a.geheim && !await nochLesbar(a.id)) { LESBAR.delete(a.id); return; }
  try { await umstellen(a); LESBAR.delete(a.id); } catch (e) { if (!e.zu) LESBAR.add(a.id); throw e; }
}
async function umstellen(roh) {
  const g = offenesSiegel(), id = roh.id; if (!g) return;
  if (FERTIG.has(roh.stand)) return void await txAlle(au => { au.get(id).onsuccess = e => { const a = e.target.result; if (a && FERTIG.has(a.stand)) au.put(schlank({ ...a, ablage: a.ablage || g.ablage }, true)); }; });
  const datei = await tx('dateien', 'readonly', st => st.get(id)), seiten = await tx('seiten', 'readonly', st => st.getAll(bereichVon(id)));
  if (datei && !datei.geheim) {
    if (roh.docId && !roh.quelle) { roh.quelle = await g.abdruck({ id: roh.docId, bytes: datei.bytes }); await S1.vermerk(id, { quelle: roh.quelle }); }
    await absichern(id, { bytes: datei.bytes, name: roh.geheim ? (await aufmachen(roh)).name : roh.name });
  }
  const l = [], wo = [], auftrag = roh.geheim ? null : geteilt(roh)[1];   // ist der Auftrag schon versiegelt, bleibt er, wie er ist
  for (const s of seiten) if (!s.geheim) { l.push([{ seite: s.seite }, 's|' + s.k]); wo.push([{ k: s.k, id, i: s.i }, s.k]); }
  await mitStuecken(g, id, datei && !datei.geheim ? datei.bytes : null, true, async (zu, kopf) => {
    const v = [], versiegeln = async (wert, w) => { const x = await zu(wert, w); if (await g.abdruck(await g.auf(x, w)) !== await g.abdruck(wert)) throw new Error('Versiegeln: Probe stimmt nicht'); return x; };
    const geheim = auftrag && await versiegeln(auftrag, 'a|' + id); for (const [wert, w] of l) v.push(await versiegeln(wert, w));
    if (window.__stapelUmstellen) await window.__stapelUmstellen(id);   // nur Proben: Abbruch genau hier
    await txAlle((au, da, se) => {
      au.get(id).onsuccess = e => { const a = e.target.result; if (!a || FERTIG.has(a.stand)) return; if (!a.geheim && geheim) au.put({ ...geteilt(a)[0], ablage: g.ablage, geheim });
        if (kopf) da.put(kopf); wo.forEach(([k, key], i) => { se.get(key).onsuccess = x => { if (x.target.result && !x.target.result.geheim) se.put({ ...k, geheim: v[i] }); }; }); }; });
  });
}
/* Der Schlüssel ist weg: das Original holen und den Stapel neu lesen lassen. Einteilung und Korrekturen sind verloren, die Seiten nicht. Gibt es kein
   Original mehr, bleibt der Auftrag stehen, bis ihn jemand verwirft – nichts verschwindet von selbst. */
async function original(a) {
  const g = offenesSiegel(); if (!g) return null;
  if (a.docId && a.quelle && await g.imTresor(a.docId) === a.quelle) { const f = await DB().get('files', a.docId); if (f && f.bytes) return { bytes: f.bytes, name: ((await DB().get('docs', a.docId))?.name || 'Stapel') + '.pdf' }; }
  if (await g.kopie.da(a.id)) { const f = await g.kopie.holen(a.id); if (f && f.bytes) return f; }
  return null;
}
/* Nur die versiegelte Datei ist beschädigt oder fehlt (ein Stück verloren), Auftrag und Seiten sind da: das Original aus dem Tresor wieder hinlegen, Seiten und
   Einteilung bleiben. false = es gibt keines mehr, der Auftrag steht dann auf „verloren“. */
async function dateiHeilen(a) {
  const g = offenesSiegel(), f = g && await original(a);
  if (!f) { await S1.vermerk(a.id, { stand: 'verloren' }); return false; }
  await mitStuecken(g, a.id, f.bytes, true, (zu, kopf) => txAlle((au, da) => { au.get(a.id).onsuccess = e => { const x = e.target.result; if (x && !FERTIG.has(x.stand)) da.put(kopf); }; }));
  return true;
}
/* Datei eines Stapels; fehlt ihr etwas, kommt sie einmal aus dem Original im Tresor. null = nicht mehr da */
async function dateiVon(a) {
  try { const b = await S1.datei(a.id); if (b) return b; } catch (e) { if (e.zu || !verlorenerSchluessel(e)) throw e; }
  return await dateiHeilen(a) ? S1.datei(a.id) : null;
}
async function retten(a) {
  const f = await original(a);
  if (!f) { await S1.vermerk(a.id, { stand: 'verloren' }); return; }
  const neu = { ...geteilt(a)[0], stand: 'angehalten', neuLesen: true, name: f.name || 'Stapel.pdf' }; delete neu.beiSeite; delete neu.unlesbar;
  await S1.neu(neu, f.bytes);
}
let _nach = null;
function nachOeffnen() {
  if (istZu()) return Promise.resolve();
  return _nach || (_nach = (async () => {
    _spaeter = false; aenderungenAnbinden();
    if (siegel()) {
      const roh = await S1.roh(), hier = siegel().ablage;
      for (const a of roh) { if (a.ablage && a.ablage !== hier) continue;
        try { await umstellenWennNoetig(a); if (a.tresorKopie && FERTIG.has(a.stand)) await kopieWeg(a.id); } catch (e) { if (e.zu) return; if (spaeterWieder(e)) spaeterMerken(); console.warn('Stapel umstellen', a.id, e); } }
      HAENGT.clear();
      let alle; try { alle = await S1.alle(); } catch (e) { if (spaeterWieder(e)) { spaeterMerken(); return; } throw e; }
      for (const a of alle) { if (FERTIG.has(a.stand)) continue; try { if (a.unlesbar && a.stand !== 'verloren') await retten(a); else { await absichern(a.id); haengen(a); } } catch (e) { if (e.zu) return; console.warn('Stapel absichern', a.id, e); } }
    }
    // Was beim Lesen war, ist angehalten (Fortsetzen macht an derselben Seite weiter)
    if (!LAUF.aktiv) for (const a of await S1.alle().catch(() => [])) if (a.stand === 'liest' || a.stand === 'wartet') await S1.vermerk(a.id, { stand: 'angehalten' });
  })().finally(() => { _nach = null; }));
}
/** Vor dem Sperren (native-vault.js): Werkzeug zu, das Lesen hält an, solange der Schlüssel noch da ist. */
export async function anhalten() {
  document.getElementById('wppStapel')?.zu?.(); const l = LAUF.aktiv; if (!l) return; abbrechen(); await Promise.race([l, new Promise(r => setTimeout(r, 15000))]);
}

/* ---------- Texterkennung: dieselbe Arbeitskraft wie der Kern (vendor/tesseract), vom Lesekern geputzt und ggf. PaddleOCR ---------- */
let _tess = null;
const abs = p => new URL(p, location.href).href;
async function arbeitskraft() {
  if (_tess) return _tess;
  _tess = (async () => {
    if (!window.Tesseract) await new Promise((ok, nein) => { const s = document.createElement('script'); s.src = 'vendor/tesseract/tesseract.min.js'; s.onload = ok; s.onerror = () => nein(new Error('Texterkennung lädt nicht')); document.head.appendChild(s); });
    return window.Tesseract.createWorker('deu', 1, { workerPath: abs('vendor/tesseract/worker.min.js'), corePath: abs('vendor/tesseract/'), langPath: abs('vendor/tesseract/lang'), gzip: false, cacheMethod: 'none' });
  })();
  _tess.catch(() => { _tess = null; });
  return _tess;
}
async function arbeitskraftFrei() { const t = _tess; _tess = null; if (t) { try { (await t).terminate(); } catch (_) {} } }
/** Zeilen der Erkennung mit Lage in % und unsicheren Wörtern (Wortebene des Lesekerns: sicher < Schwelle des Lesers). */
/** Lage eines unsicheren Worts in der Zeile; auf schiefen Seiten folgt es der Schrift (Ecken z.e aus dem Lesekern). */
function wortLage(z, u, t, s) {
  const M = window.WFPMarkieren, e = z.e && M && M.lageCss ? [0, 2, 4, 6].map(k => [z.e[k], z.e[k + 1]]) : null;
  if (e) return M.lageCss({ e: M.teilEcken(e, u.s / t, (u.s + u.l) / t) }, s && s.b ? s.hh / s.b : 1.414);
  return `left:${r2((z.x ?? 6) + (z.w ?? 88) * u.s / t)}%;top:${r2(z.y)}%;width:${r2(Math.max(1.5, (z.w ?? 88) * u.l / t))}%;height:${r2(Math.max(1.2, z.h ?? 2))}%`;
}
export function zeilenAus(data, B, H) {
  const schwelle = typeof data.unsicherSchwelle === 'number' ? data.unsicherSchwelle : 0.63, aus = [];
  for (const b of data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) {
    const woerter = (l.words || []).filter(w => String(w.text || '').trim());
    if (!woerter.length || !l.bbox) continue;
    let text = ''; const unsicher = [];
    woerter.forEach((w, i) => { if (i) text += ' '; const s = text.length, t = String(w.text).trim(); text += t; if ((w.confidence || 0) / 100 < schwelle && /[\p{L}\p{N}]/u.test(t)) unsicher.push({ s, l: t.length }); });
    const z = { text, y: r2(l.bbox.y0 / H * 100), x: r2(l.bbox.x0 / B * 100), w: r2((l.bbox.x1 - l.bbox.x0) / B * 100), h: r2((l.bbox.y1 - l.bbox.y0) / H * 100) };
    if (l.schrift && Math.abs(l.schrift.winkel) >= 0.05) z.e = l.schrift.ecken.flatMap(e => [r2(e[0] / B * 100), r2(e[1] / H * 100)]);   // schiefe Zeile: Ecken der Schrift
    if (unsicher.length) z.unsicher = unsicher;
    aus.push(z);
  }
  return aus.sort((a, b) => a.y - b.y);
}
async function ocr(c) {
  if (typeof window.__wppStapelOcr === 'function') return window.__wppStapelOcr(c); // nur Proben: gestellte Erkennung (Masse-Mechanik)
  const w = await arbeitskraft();
  const r = await w.recognize(c, {}, { blocks: true, text: false });
  return zeilenAus(r.data, c.width, c.height);
}

/* ---------- Lesen: EINMAL Seite für Seite (Vorlage: stapelAnalysieren der Familienakte, lib/stapel-kern/index.ts) ---------- */
export class Abgebrochen extends Error { constructor(seite) { super('Lesen angehalten'); this.name = 'Abgebrochen'; this.seite = seite; } }
async function zeichnen(seite, breite) {
  const v1 = seite.getViewport({ scale: 1 }), vp = seite.getViewport({ scale: breite / v1.width });
  const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
  const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  await seite.render({ canvasContext: x, viewport: vp }).promise;
  return c;
}
function grau(c) {
  const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data, g = new Uint8Array(c.width * c.height);
  for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
  return g;
}
function bildchen(c) {
  const k = document.createElement('canvas'); k.width = BILD_BREITE; k.height = Math.round(c.height * BILD_BREITE / c.width);
  k.getContext('2d').drawImage(c, 0, 0, k.width, k.height); const url = k.toDataURL('image/jpeg', 0.7); k.width = k.height = 0; return url;
}
async function textZeilen(seite) {
  const t = await seite.getTextContent(), v = seite.getViewport({ scale: 1 }), hoch = v.height, breit = v.width, reihen = new Map();
  for (const it of t.items) {
    const s = String(it.str || '').trim(); if (!s || !it.transform) continue;
    const gr = Math.abs(it.transform[3]) || 10, y = Math.round((1 - (it.transform[5] + gr * 0.8) / hoch) * 200) / 2;
    const x0 = it.transform[4], x1 = x0 + (it.width ?? s.length * gr * 0.5), r = reihen.get(y);
    if (r) { r.teile.push(s); r.x0 = Math.min(r.x0, x0); r.x1 = Math.max(r.x1, x1); r.gr = Math.max(r.gr, gr); } else reihen.set(y, { teile: [s], x0, x1, gr });
  }
  return [...reihen.entries()].sort((a, b) => a[0] - b[0]).map(([y, r]) => ({ text: r.teile.join(' '), y, x: r2(r.x0 / breit * 100), w: r2((r.x1 - r.x0) / breit * 100), h: r2(r.gr * 1.15 / hoch * 100) }));
}
/** w: { abbrechen(), vorher[], seiteFertig(i, seite), fortschritt(i, n, briefe) } */
export async function lesen(bytes, w = {}) {
  const pdf = await window.pdfjsLib.getDocument({ data: bytes.slice() }).promise;
  try {
    const n = pdf.numPages, seiten = [];
    for (let i = 1; i <= n; i++) {
      if (w.abbrechen && w.abbrechen()) throw new Abgebrochen(i);
      const alt = w.vorher && w.vorher[i - 1];
      if (alt) { seiten.push(alt); continue; }
      const bisher = seiten.length ? schnitteVorschlagen(seiten) : null;
      if (w.fortschritt) w.fortschritt(i, n, bisher ? teileAusSchnitten(seiten.length, bisher.schnitte.keys(), bisher.weg).length : 0);
      const s = await pdf.getPage(i), c = await zeichnen(s, QR_BREITE), g = grau(c), qr = trennblattImBild(g, c.width, c.height);
      const seite = { bild: bildchen(c), trennblatt: qr.gefunden, leer: leerSeite(g, c.width, c.height), zeilen: null, qr: qr.treffer, dunkel: dunkelAnteil(g, c.width, c.height), abdruck: seitenAbdruck(g, c.width, c.height), b: c.width, hh: c.height };
      c.width = c.height = 0;
      const text = await textZeilen(s).catch(() => []);
      if (text.map(z => z.text).join(' ').length > 40) seite.zeilen = text;
      else if (!seite.leer && !seite.trennblatt) {
        if (w.abbrechen && w.abbrechen()) throw new Abgebrochen(i);
        const gross = await zeichnen(s, OCR_BREITE);
        const h = window.WFPLesekern?.abgebrochen?.();
        try { seite.zeilen = await ocr(gross); seite.ocr = true; } catch (_) { seite.zeilen = text.length ? text : null; }
        gross.width = gross.height = 0;
        if (h !== window.WFPLesekern?.abgebrochen?.() && w.abbrechen && w.abbrechen()) throw new Abgebrochen(i);   // „Abbrechen“ hat „Genau“ mitten in der Seite angehalten: beim Fortsetzen neu lesen
        if (seite.zeilen && istTrennblattText(seite.zeilen.map(z => z.text).join(' '))) seite.trennblatt = true;
      } else if (text.length) seite.zeilen = text;
      try { s.cleanup(); } catch (_) {}
      seiten.push(seite);
      if (w.seiteFertig) await w.seiteFertig(i - 1, seite);
    }
    return seiten;
  } finally { try { await pdf.destroy(); } catch (_) {} }
}
/** Vorschlag aus den gelesenen Seiten (Kern der Familienakte). */
export function auswerten(seiten) {
  const v = schnitteVorschlagen(seiten), wv = wegVorschlagen(seiten, v);
  return { schnitte: Object.fromEntries([...v.schnitte.entries()].map(([i, art]) => [i, { art, grund: v.gruende.get(i) || [] }])), weg: Object.fromEntries(wv.weg), beilage: wv.beilage, mitTrennblatt: v.mitTrennblatt };
}
export const teileVon = (n, wahl) => teileAusSchnitten(n, Object.keys(wahl.schnitte).map(Number), Object.keys(wahl.weg).map(Number));

/* ---------- Vorschläge je Brief: Briefkopf des Kerns (WFP.Briefkopf), Ordner der Bibliothek, Termine ---------- */
const TERMIN_WORT = /\b(bis\s+(zum|spätestens)|spätestens|frist|fällig|termin|zahlbar|zahlung|einreichen|widerspruch|vorlegen|erscheinen|vorstellen|sprechstunde|gültig bis|läuft .* ab|ablauf)/i;
export function termineFinden(text, briefDatum) {
  const BK = window.WFP && WFP.Briefkopf; if (!BK) return [];
  const aus = [], gesehen = new Set();
  for (const zeile of String(text || '').split(/\n/)) {
    if (!TERMIN_WORT.test(zeile)) continue;
    for (const d of BK.datenIn(zeile)) {
      if (d.wert === briefDatum || gesehen.has(d.wert)) continue; gesehen.add(d.wert);
      aus.push({ datum: d.wert, titel: zeile.trim().replace(/\s+/g, ' ').slice(0, 90), zitat: zeile.trim().slice(0, 160), an: true });
    }
  }
  return aus.slice(0, 8);
}
function ordnerVorschlag(k) {
  const S = W() && W().S; const ordner = (S && S.ordner || []).filter(o => o.bereich !== 'uebersetzung' && o.name !== ORIGINALE);
  const falte = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const thema = k.thema && k.thema.wert, abs = k.absender && k.absender.wert;
  for (const wert of [abs, thema]) { if (!wert) continue; const o = ordner.find(x => falte(x.name) === falte(wert) || falte(wert).includes(falte(x.name)) && falte(x.name).length >= 4); if (o) return o.name; }
  return thema || '';
}
export function briefVorschlag(seiten, idx, k) {
  const text = idx.map(i => (seiten[i] && seiten[i].zeilen || []).map(z => z.text).join('\n')).filter(Boolean).join('\n\n');
  const BK = window.WFP && WFP.Briefkopf; let kopf = {};
  if (BK && text.trim()) { try { const z = idx.length > 2 ? [idx[0], idx[idx.length - 1]] : idx; kopf = BK.lesen(z.flatMap(i => (seiten[i] && seiten[i].zeilen || []).map(x => x.text))); } catch (_) { kopf = {}; } }
  const datum = kopf.datum ? kopf.datum.wert : '', absender = kopf.absender ? kopf.absender.wert : '';
  const titel = (kopf.betreff && kopf.betreff.wert) || (absender ? L('Brief von ', 'Letter from ') + absender : L('Brief ', 'Letter ') + k);
  return { seiten: idx, titel: titel.slice(0, 120), ordner: ordnerVorschlag(kopf), datum, absender, termine: termineFinden(text, datum), kopf, bestaetigt: false };
}

/* ---------- Hintergrund: ein Lauf zur Zeit, Datei für Datei, Seite für Seite ---------- */
const LAUF = { aktiv: null, stopp: false, stand: null, hg: null, sichert: 0 };
const ereignis = (name, detail) => document.dispatchEvent(new CustomEvent('wpp:stapel-' + name, { detail }));
/** dateien: [{ name, bytes, docId? }]; automatisch = aus Eingang/Scanner (ein einzelner Brief ohne Weglassen wird dann still verworfen). */
export async function einreihen(dateien, { automatisch = false } = {}) {
  const neu = [], charge = neueId(), jetzt = new Date().toISOString();
  LAUF.sichert++; void leiste();   // die Kopie im Tresor kann bei großen Dateien dauern
  try { for (const f of dateien) {
    const id = neueId(), bytes = f.bytes instanceof Uint8Array ? f.bytes : new Uint8Array(f.bytes);
    let n0 = 0; try { const pdf = await window.pdfjsLib.getDocument({ data: bytes.slice() }).promise; n0 = pdf.numPages; await pdf.destroy(); } catch (_) { n0 = 0; }
    const a = { id, name: String(f.name || 'Stapel.pdf'), docId: f.docId || null, stand: 'wartet', automatisch, angelegt: jetzt + '·' + String(neu.length).padStart(5, '0'), charge, nr: neu.length + 1, n0 };
    await anlegen(a, bytes); neu.push(a);
  } } catch (e) { W()?.dlg?.toast?.(L('Der Stapel ließ sich nicht sichern und wurde nicht angelegt. Die Datei ist unverändert.', 'The stack could not be secured and was not created. The file is unchanged.')); if (!neu.length) throw e; console.warn('Stapel anlegen', e);
  } finally { LAUF.sichert--; void leiste(); }
  for (const a of neu) { a.dateien = neu.length; a.seitenGesamt = neu.reduce((s, x) => s + x.n0, 0); a.seitenVorher = neu.filter(x => x.nr < a.nr).reduce((s, x) => s + x.n0, 0); await S1.put(a); }
  leiste(); void lauf();
  return neu.map(a => a.id);
}
/* Mit Tresor: erst muss das Original bestätigt dort stehen (Bibliothek oder eigene Kopie), dann kommt der versiegelte Auftrag */
async function anlegen(a, bytes) { try { await anlegenNun(a, bytes); } catch (e) { IM_BAU.delete(a.id); void kopieWeg(a.id).catch(() => {}); throw e; } IM_BAU.delete(a.id); }
async function anlegenNun(a, bytes) {
  const g = offenesSiegel();
  if (g) {
    if (a.docId) a.quelle = await g.abdruck({ id: a.docId, bytes });
    if (!a.docId || await g.imTresor(a.docId) !== a.quelle) { a.tresorKopie = true; IM_BAU.add(a.id); await txAlle(au => { au.put({ id: a.id, stand: 'weg', angelegt: a.angelegt, ablage: g.ablage, tresorKopie: true }); }); await g.kopie.ablegen(a.id, a.name, bytes); }
    haengen(a);
  }
  await S1.neu(a, bytes);
}
export function abbrechen() { if (LAUF.aktiv) { LAUF.stopp = true; window.WFPLesekern?.abbrechen?.(); leiste(); } }
export async function fortsetzen() {
  for (const a of await S1.alle()) if (a.stand === 'angehalten') { a.stand = 'wartet'; await S1.put(a); }
  return lauf();
}
export function lauf() {
  if (LAUF.aktiv) return LAUF.aktiv;
  LAUF.stopp = false;
  LAUF.aktiv = (async () => {
    await _nach;
    let hg = null;
    try { hg = window.ProHintergrund && typeof ProHintergrund.beginnen === 'function' ? await ProHintergrund.beginnen({ art: 'stapel', titel: L('Stapel prüfen läuft', 'Checking stacks') }) : null; } catch (_) { hg = null; }
    LAUF.hg = hg;
    if (hg && hg.signal) hg.signal.addEventListener('abort', () => { LAUF.stopp = true; leiste(); }, { once: true });
    try {
      for (;;) {
        const alle = await S1.alle(), offen = alle.filter(a => a.stand === 'wartet' || a.stand === 'liest');
        if (!offen.length || LAUF.stopp) break;
        const a = offen[0];
        a.stand = 'liest'; if (!await S1.put(a)) continue;
        try {
          if (LESBAR.has(a.id)) try { await umstellenWennNoetig((await S1.roh()).find(x => x.id === a.id) || a); } catch (e) { if (e.zu) throw e; console.warn('Stapel umstellen', a.id, e); }   // vielleicht geht es jetzt; sonst liest er trotzdem
          const bytes = await dateiVon(a); if (!bytes) { void leiste(); continue; }   // steht als „verloren“ in der Leiste, die anderen laufen weiter
          const vorher = await S1.seiten(a.id);
          const seiten = await lesen(bytes, {
            vorher, abbrechen: () => LAUF.stopp,
            seiteFertig: async (i, s) => { if (!await S1.seitePut(a.id, i, s)) throw new Error(L('Stapel wurde verworfen', 'Stack was discarded')); },
            fortschritt: (i, n, briefe) => {
              // „Seite 37 von 120, Datei 4 von 31“: Seiten über alle Dateien eines Auftrags gezählt, auch nach dem Fortsetzen
              const gesamt = Math.max(a.seitenGesamt || 0, (a.seitenVorher || 0) + n), seite = (a.seitenVorher || 0) + i;
              LAUF.stand = { seite, n: gesamt, datei: a.nr || 1, dateien: a.dateien || 1, name: a.name, briefe, seiteDatei: i, nDatei: n };
              const t = L(`Seite ${seite} von ${gesamt}, Datei ${a.nr || 1} von ${a.dateien || 1}`, `Page ${seite} of ${gesamt}, file ${a.nr || 1} of ${a.dateien || 1}`);
              if (hg) hg.stand(t, seite, gesamt); if (Date.now() - _leisteZeit > 150 || i === 1) void leiste(); ereignis('stand', LAUF.stand);
            },
          });
          delete a.neuLesen; a.n = seiten.length; a.analyse = auswerten(seiten);
          a.wahl = { schnitte: Object.fromEntries(Object.entries(a.analyse.schnitte).map(([i, s]) => [i, s.art])), weg: { ...a.analyse.weg } };
          const teile = teileVon(a.n, a.wahl);
          a.briefe = teile.map((idx, k) => briefVorschlag(seiten, idx, k + 1));
          a.ocr = seiten.some(s => s.ocr);
          if (a.automatisch && teile.length < 2 && !Object.keys(a.wahl.weg).length) { a.stand = 'einzeln'; await S1.abschliessen(a); }
          else { a.stand = 'bereit'; await S1.put(a); }
        } catch (e) {
          if (e.zu || istZu()) { await S1.vermerk(a.id, { stand: 'angehalten', beiSeite: LAUF.stand?.seiteDatei }); break; }   // Ablage inzwischen gesperrt: die gelesenen Seiten liegen versiegelt da
          if (e instanceof Abgebrochen) { await S1.vermerk(a.id, { stand: 'angehalten', beiSeite: e.seite }); for (const b of eigene(await S1.roh())) if (b.stand === 'wartet') await S1.vermerk(b.id, { stand: 'angehalten' }); break; }
          if (spaeterWieder(e)) { await S1.vermerk(a.id, { stand: 'angehalten' }); spaeterMerken(); break; }
          a.stand = 'fehler'; a.fehler = String(e && e.message || e); await S1.put(a);
        }
      }
    } catch (e) { if (!e.zu) throw e;   // Ablage zu, bevor die Datei gelesen war: nach dem Öffnen steht sie auf „angehalten“
    } finally {
      if (hg) { try { hg.ende(); } catch (_) {} }
      LAUF.hg = null; LAUF.stand = null; LAUF.aktiv = null;
      await arbeitskraftFrei();
      await leiste();
      const bereit = (await S1.alle().catch(() => [])).filter(a => a.stand === 'bereit');
      ereignis('fertig', { briefe: bereit.reduce((n, a) => n + a.briefe.length, 0), auftraege: bereit.length });
    }
  })();
  return LAUF.aktiv;
}

/* ---------- Leiste über den Karten: Fortschritt, Abbrechen/Fortsetzen, „n Briefe bereit zum Prüfen“ ---------- */
let _leisteZeit = 0;
export async function leiste() {
  const vorne = document.querySelector('#sc-bib .import-leiste'); if (!vorne) return;
  // Viele rufen zugleich: gesucht (und angelegt) wird die Leiste erst NACH dem Lesen – vorher legten zwei Aufrufe sie zweimal an, die zweite
  // blieb mit „wird vorbereitet …“ für immer stehen.
  const alle = await S1.alle().catch(e => { if (spaeterWieder(e)) spaeterMerken(); return []; });
  let el = document.getElementById('wppStapelLeiste');
  const lesbar = alle.filter(a => LESBAR.has(a.id));
  const bereit = alle.filter(a => a.stand === 'bereit'), halt = alle.filter(a => a.stand === 'angehalten'), fehler = alle.filter(a => a.stand === 'fehler'), verloren = alle.filter(a => a.stand === 'verloren');
  if (!LAUF.aktiv && !LAUF.sichert && !bereit.length && !halt.length && !fehler.length && !verloren.length && !_spaeter && !lesbar.length) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'wppStapelLeiste'; el.className = 'wpp-stapel-leiste'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); el.dataset.keinUe = ''; vorne.after(el); }
  // Je Zustand EINE Zeile: Text (darf umbrechen), rechts die Knöpfe in einer Reihe
  const st = LAUF.stand, teile = [], zeile = (text, knoepfe, unten = '') => teile.push({ text, knoepfe, unten });
  if (LAUF.sichert && !LAUF.aktiv) zeile(`<span class="wpp-st-text" data-stapel-sichert>${h(L('Stapel prüfen: wird vorbereitet …', 'Checking stacks: preparing …'))}</span>`, '');
  if (LAUF.aktiv) {
    const t = st ? L(`Stapel prüfen: Seite ${st.seite} von ${st.n}, Datei ${st.datei} von ${st.dateien}`, `Checking stacks: page ${st.seite} of ${st.n}, file ${st.datei} of ${st.dateien}`) : L('Stapel prüfen: wird vorbereitet …', 'Checking stacks: preparing …');
    zeile(`<span class="wpp-st-text" data-stapel-stand>${h(LAUF.stopp ? L('Hält an …', 'Stopping …') : t)}</span>`, LAUF.stopp ? '' : `<button type="button" class="knopf" data-stapel-abbrechen>${L('Abbrechen', 'Cancel')}</button>`, st ? `<progress max="${st.n}" value="${st.seite}" aria-hidden="true"></progress>` : '');
  } else if (halt.length) {
    const a = halt[0];
    const neu = halt.filter(x => x.neuLesen);
    if (neu.length) zeile(`<span class="wpp-st-text" data-stapel-neu-lesen>${h(L(`Stapel vom ${tagText(neu[0].angelegt)}: Der Zwischenspeicher lässt sich nicht mehr öffnen. Das Original ist da und wird neu gelesen, deine Einteilung ist weg.`, `Stack of ${tagText(neu[0].angelegt)}: the working copy can no longer be opened. The original is there and will be read again; your split is gone.`))}</span>`, '');
    const bei = a.beiSeite ? (a.seitenVorher || 0) + a.beiSeite : 0;
    zeile(`<span class="wpp-st-text" data-stapel-angehalten>${h(bei ? L(`Angehalten bei Seite ${bei} von ${a.seitenGesamt || a.n0}, Datei ${a.nr || 1} von ${a.dateien || 1}`, `Stopped at page ${bei} of ${a.seitenGesamt || a.n0}, file ${a.nr || 1} of ${a.dateien || 1}`) : L('Angehalten', 'Stopped'))}${halt.length > 1 ? ' · ' + h(L(`${halt.length} Dateien offen`, `${halt.length} files open`)) : ''}</span>`,
      `<button type="button" class="knopf rot" data-stapel-fortsetzen>${L('Fortsetzen', 'Continue')}</button>` + wegKnopf(halt.map(a => a.id)));
  }
  if (bereit.length) {
    const n = bereit.reduce((s, a) => s + a.briefe.length, 0);
    zeile(`<span class="wpp-st-text" data-stapel-bereit="${n}">${h(L(`${n} ${n === 1 ? 'Brief' : 'Briefe'} bereit zum Prüfen`, `${n} ${n === 1 ? 'letter' : 'letters'} ready to check`))}</span>`, `<button type="button" class="knopf rot" data-stapel-pruefen-oeffnen>${L('Prüfen', 'Check')}</button>`);
  }
  if (fehler.length) zeile(`<span class="wpp-st-text wpp-stapel-fehler" data-stapel-fehler>${h(fehler.length === 1 ? L('1 Datei nicht lesbar', '1 file unreadable') : L(`${fehler.length} Dateien nicht lesbar`, `${fehler.length} files unreadable`))}</span>`, wegKnopf(fehler.map(a => a.id)));
  if (verloren.length) zeile(`<span class="wpp-st-text wpp-stapel-fehler" data-stapel-verloren>${h(L(`Stapel vom ${tagText(verloren[0].angelegt)} lässt sich nicht mehr öffnen. Bitte die Datei neu einlesen.`, `Stack of ${tagText(verloren[0].angelegt)} can no longer be opened. Please read in the file again.`))}</span>`, wegKnopf(verloren.map(a => a.id)));
  const nochmal = `<button type="button" class="knopf" data-stapel-nochmal>${L('Noch einmal versuchen', 'Try again')}</button>`;
  if (_spaeter) zeile(`<span class="wpp-st-text" data-stapel-spaeter>${h(L('Offene Stapel lassen sich gerade nicht öffnen, das Gerät gibt den Schlüssel nicht heraus. Verloren ist nichts, die App versucht es wieder.', 'Open stacks cannot be opened right now, the device is not handing out the key. Nothing is lost, the app will try again.'))}</span>`, nochmal);
  if (lesbar.length && !LAUF.aktiv) zeile(`<span class="wpp-st-text wpp-stapel-fehler" data-stapel-lesbar="${lesbar.length}">${h(L(`Stapel vom ${tagText(lesbar[0].angelegt)} liegt noch unverschlüsselt im Speicher der App, weil der Tresor nicht schreiben konnte.`, `Stack of ${tagText(lesbar[0].angelegt)} is still unencrypted in the app’s storage because the vault could not write.`))}</span>`, _spaeter ? '' : nochmal);
  // Sind es dieselben Zeilen und Knöpfe, ändern sich nur Text und Balken: beim Lesen kommt alle 0,15 s ein neuer Stand, und ein neu gebauter Knopf
  // verschwände unter dem Finger
  const gleich = JSON.stringify([teile.map(z => z.knoepfe), bereit.map(a => a.id), fehler.map(a => a.name)]);
  if (el._gleich === gleich && el.children.length === teile.length) {
    teile.forEach((z, i) => { const reihe = el.children[i], knoepfe = reihe.querySelector('.wpp-st-knoepfe'), alt = el._teile[i];
      if (alt.text !== z.text) { reihe.firstElementChild.remove(); reihe.insertAdjacentHTML('afterbegin', z.text); }
      if (alt.unten !== z.unten) { while (knoepfe.nextSibling) knoepfe.nextSibling.remove(); reihe.insertAdjacentHTML('beforeend', z.unten); } });
    el._teile = teile; _leisteZeit = Date.now(); return;
  }
  el._gleich = gleich; el._teile = teile;
  el.innerHTML = teile.map(z => `<div class="wpp-st-zeile">${z.text}<span class="wpp-st-knoepfe">${z.knoepfe}</span>${z.unten}</div>`).join('');
  const q = s => el.querySelector(s);
  if (q('[data-stapel-nochmal]')) q('[data-stapel-nochmal]').onclick = e => { const b = e.currentTarget; b.disabled = true; void nachOeffnen().catch(x => console.warn('Stapel', x)).then(leiste).finally(() => { b.disabled = false; }); };
  if (q('[data-stapel-abbrechen]')) q('[data-stapel-abbrechen]').onclick = abbrechen;
  if (q('[data-stapel-fortsetzen]')) q('[data-stapel-fortsetzen]').onclick = () => void fortsetzen();
  if (q('[data-stapel-pruefen-oeffnen]')) q('[data-stapel-pruefen-oeffnen]').onclick = () => void pruefen(bereit[0].id);
  if (q('[data-stapel-fehler]')) q('[data-stapel-fehler]').title = fehler.map(a => a.name).join('\n');
  wegBinden(el, () => {});
  _leisteZeit = Date.now();
}

/* ---------- Verwerfen: der liegen gebliebene Stapel (ganze PDF und gelesener Text im App-Speicher) ist weg, sonst nichts ---------- */
const wegKnopf = (ids, wort) => `<button type="button" class="${wort ? 'knopf' : 'wpp-st-rund'}" data-stapel-verwerfen="${h(ids.join(' '))}" aria-label="${L('Stapel verwerfen', 'Discard stack')}" title="${L('Stapel verwerfen', 'Discard stack')}">${ICO.muell}${wort ? `<span class="wpp-st-lang">${L('Stapel verwerfen', 'Discard stack')}</span>` : ''}</button>`;
function wegBinden(wo, danach) { wo.querySelectorAll('[data-stapel-verwerfen]').forEach(b => b.onclick = async () => { if ((await verwerfen(b.dataset.stapelVerwerfen.split(' '))).length) await danach(); }); }
/** Verwerfen mit einer Rückfrage. Bibliothek und gewählte Dateien bleiben; → die wirklich verworfenen Kennungen. */
export async function verwerfen(ids, { fragen = true } = {}) {
  const l = (await S1.alle()).filter(a => ids.includes(a.id) && VERWERFBAR.has(a.stand)); if (!l.length) { void leiste(); return []; }
  if (fragen) {
    // Steht das Dokument nicht mehr in der Bibliothek, ist die Zwischenkopie die letzte: das sagt die Rückfrage
    let letzte = 0; for (const a of l) if (a.docId) try { if (!await DB().get('docs', a.docId)) letzte++; } catch (_) { /* Ablage gerade zu: nichts behaupten */ }
    const n = l.length, frage = n === 1 ? L('Stapel verwerfen?', 'Discard stack?') + '\n' + l[0].name : L(`${n} Stapel verwerfen?`, `Discard ${n} stacks?`);
    const was = L('Gelöscht wird die Zwischenkopie: die Seiten, der gelesene Text und deine Einteilung.', 'The working copy is deleted: the pages, the recognised text and your split.');
    const bleibt = letzte ? (n === 1 ? L('Das Dokument steht nicht mehr in der Bibliothek – das ist die letzte Kopie in der App.', 'The document is no longer in the library – this is the last copy in the app.')
      : L(`Bei ${letzte} davon steht das Dokument nicht mehr in der Bibliothek – das ist die letzte Kopie in der App.`, `For ${letzte} of them the document is no longer in the library – this is the last copy in the app.`))
      : L('Dokumente in der Bibliothek und deine gewählten Dateien bleiben.', 'Documents in the library and the files you chose stay.');
    if (!window.confirm(frage + '\n\n' + was + ' ' + bleibt)) return [];
  }
  const weg = await S1.verwerfen(l.map(a => a.id));
  await leiste(); ereignis('verworfen', { auftraege: weg });
  return weg;
}

/* ---------- Trennblatt zum Ausdrucken (QR „FA-TRENNBLATT-1“, gilt für Familienakte und Workflow PDF Pro) ---------- */
async function trennblattDrucken() {
  const r = await fetch(new URL('./trennblatt.pdf', import.meta.url)); const b = await r.blob();
  window.open(URL.createObjectURL(new Blob([b], { type: 'application/pdf' })), '_blank');
}

/* ---------- Oberfläche (Maße wie die Einstellungen: Knopf 28, Hauptknopf 32, rundes Zeichen 28; Erklärungen nur hinter ⓘ) ---------- */
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;
// Gründe kommen deutsch aus dem gepinnten Kern (native/stapel-kern/): nur die Anzeige wird übersetzt
const GRUND = { 'Trennblatt': 'separator sheet', 'leer': 'blank', 'fast leer': 'almost blank', 'doppelt eingezogen': 'fed twice', 'von Hand': 'by hand',
  'Vorseite war die letzte Seite': 'previous page was the last page', 'Anrede': 'salutation', 'Anschriftfeld': 'address field', 'Datum oben': 'date at the top', 'anderer Briefkopf': 'different letterhead',
  'Vorseite: es folgen weitere Seiten': 'previous page: more pages follow', 'Betreff/Zeichen': 'subject/reference', 'Gruß auf der Vorseite': 'closing on the previous page', 'Seite 1 von n': 'page 1 of n' };
const grundWort = g => { const [, zahl, w] = /^([+-]?\d+ )?([^]*)$/.exec(g); return (zahl || '') + L(w, GRUND[w] || w.replace(/^Seite (\d+)/, 'page $1').replace(' von ', ' of ')); };
const briefeText = n => n === 1 ? L('1 Brief', '1 letter') : L(`${n} Briefe`, `${n} letters`), seitenText = n => n === 1 ? L('1 Seite', '1 page') : L(`${n} Seiten`, `${n} pages`);
const ICO = { zu: svg('M6 6l12 12M18 6 6 18'), info: svg('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 7.8v.2'), muell: svg('M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5'), weiter: svg('m9 5 7 7-7 7') };
// Am Handy das kurze Wort, der volle Name bleibt für Vorleser und als Hinweis
const wort = (lang, kurz) => `<span class="wpp-st-lang">${lang}</span><span class="wpp-st-kurz">${kurz}</span>`;
const kopfZeile = (titel, mehr = '') => `<header class="wpp-stapel-kopf"><h2 title="${h(titel)}">${h(titel)}</h2>${info(HILFE())}<button type="button" class="wpp-st-rund" data-stapel-zu aria-label="${L('Schließen', 'Close')}" title="${L('Schließen', 'Close')}">${ICO.zu}</button></header>${mehr}`;
function panel(titel) {
  document.getElementById('wppStapel')?.remove();
  const p = document.createElement('section'); p.id = 'wppStapel'; p.className = 'wpp-stapel'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); p.setAttribute('aria-label', titel); p.dataset.keinUe = '';
  document.body.append(p);
  const zu = () => { p._zu?.(); p.remove(); void leiste(); };
  p.zu = zu;
  const zurueck = e => { if (e.key === 'Escape' && document.body.contains(p) && !p.querySelector('.wpp-stapel-wort')) zu(); };
  document.addEventListener('keydown', zurueck); const alt = p.remove.bind(p); p.remove = () => { document.removeEventListener('keydown', zurueck); alt(); };
  return p;
}
const HILFE = () => L('Ein Stapel ist ein gescanntes PDF mit mehreren Briefen. Die App liest es im Hintergrund Seite für Seite (Seiten putzen, Texterkennung), schlägt die Trennung und je Brief Ordner, Titel, Datum, Absender und Termine vor. Abgelegt wird erst, wenn du jeden Brief bestätigt hast. Mit dem Trennblatt (QR-Code) zwischen den Briefen ist die Trennung sicher, ohne ist sie ein Vorschlag. Das Original bleibt unverändert.',
  'A stack is a scanned PDF with several letters. The app reads it in the background page by page, proposes where to split and, per letter, folder, title, date, sender and dates. Nothing is filed before you confirm each letter. With the separator sheet (QR code) the split is certain, without it is a proposal. The original stays unchanged.');
function info(text) { return `<button type="button" class="wpp-st-rund wpp-stapel-i" aria-label="${L('Erklärung', 'Explanation')}" aria-expanded="false" title="${L('Erklärung', 'Explanation')}" data-stapel-info="${h(text)}">${ICO.info}</button>`; }
// Die Erklärung steht unter ihrer Zeile (Kopf, Fuß, Absatz) in voller Breite, nicht zwischen den Knöpfen
function infoBinden(p) { p.querySelectorAll('[data-stapel-info]').forEach(b => b.onclick = () => { const auf = b.getAttribute('aria-expanded') === 'true'; b.setAttribute('aria-expanded', String(!auf)); if (auf) { b._erkl?.remove(); return; }
  const e = b._erkl = document.createElement('p'); e.className = 'wpp-stapel-erkl'; e.textContent = b.dataset.stapelInfo; const fuss = b.closest('.wpp-stapel-fuss'); if (fuss) fuss.prepend(e); else (b.closest('.wpp-stapel-kopf') || b.parentElement).after(e); }); }

/* Mit Tresor behält ein fertiger Auftrag keinen Namen: er kommt aus der Bibliothek, sonst steht das Datum da */
const fertigName = a => a.name || (W().S.docs || []).find(d => d.id === a.docId)?.name || (W().S.docs || []).find(d => a.teileIds?.includes(d.id))?.stapel?.quelle || L(`Stapel vom ${tagText(a.abgelegtAm)}`, `Stack of ${tagText(a.abgelegtAm)}`);
/** Start: Dateien wählen (PDF, Ordner, Bibliothek), Trennblatt, Stand der Aufträge, Zuletzt aufgeteilt mit „Zurückholen“. */
export async function oeffnen() {
  const p = panel(L('Stapel prüfen', 'Check stacks'));
  const malen = async () => {
    const alle = await S1.alle(), bereit = alle.filter(a => a.stand === 'bereit'), halt = alle.filter(a => a.stand === 'angehalten' || a.stand === 'wartet'), fehler = alle.filter(a => a.stand === 'fehler'), fertig = alle.filter(a => a.stand === 'abgelegt').slice(-10).reverse();
    const S = W().S, mehr = (S.docs || []).filter(d => (d.pages || []).length >= 2 && !d.stapelAufgeteilt && !d.stapel).slice(0, 30);
    const reihe = (text, knoepfe) => `<li><span class="wpp-st-text">${text}</span><span class="wpp-st-knoepfe">${knoepfe}</span></li>`;
    p.innerHTML = kopfZeile(L('Stapel prüfen', 'Check stacks')) + `<div class="wpp-stapel-rumpf">
        <div class="wpp-stapel-wahl">
          <label class="knopf rot" title="${L('PDF wählen …', 'Choose PDF …')}"><input type="file" accept="application/pdf,.pdf" multiple hidden data-stapel-dateien>${wort(L('PDF wählen …', 'Choose PDF …'), 'PDF …')}</label>
          <label class="knopf" title="${L('Ordner wählen …', 'Choose folder …')}"><input type="file" webkitdirectory multiple hidden data-stapel-ordner>${wort(L('Ordner wählen …', 'Choose folder …'), L('Ordner …', 'Folder …'))}</label>
          <button type="button" class="knopf" data-stapel-trennblatt title="${L('Trennblatt drucken', 'Print separator sheet')}" aria-label="${L('Trennblatt drucken', 'Print separator sheet')}">${wort(L('Trennblatt drucken', 'Print separator sheet'), L('Trennblatt …', 'Sheet …'))}</button>
        </div>
        ${LAUF.aktiv ? `<p class="wpp-st-leise" data-stapel-im-hintergrund>${L('Läuft im Hintergrund – du kannst weiterarbeiten.', 'Running in the background – you can keep working.')}</p>` : ''}
        ${bereit.length ? `<h3>${L('Bereit zum Prüfen', 'Ready to check')}</h3><ul class="wpp-stapel-liste">${bereit.map(a => reihe(`${h(a.name)} · ${h(briefeText(a.briefe.length))}, ${h(seitenText(a.n))}`, `<button type="button" class="knopf rot" data-stapel-pruefen="${a.id}">${L('Prüfen', 'Check')}</button>${wegKnopf([a.id])}`)).join('')}</ul>` : ''}
        ${halt.length && !LAUF.aktiv ? `<ul class="wpp-stapel-liste">${reihe(h(halt.length === 1 ? L('1 Datei angehalten', '1 file stopped') : L(`${halt.length} Dateien angehalten`, `${halt.length} files stopped`)), `<button type="button" class="knopf rot" data-stapel-fortsetzen>${L('Fortsetzen', 'Continue')}</button>${wegKnopf(halt.map(a => a.id))}`)}</ul>` : ''}
        ${fehler.length ? `<h3>${L('Nicht lesbar', 'Unreadable')}</h3><ul class="wpp-stapel-liste" data-stapel-fehlerliste>${fehler.map(a => reihe(h(a.name), wegKnopf([a.id]))).join('')}</ul>` : ''}
        ${mehr.length ? `<h3>${L('Mehrseitige Dokumente in der Bibliothek', 'Multi-page documents in the library')}</h3><ul class="wpp-stapel-liste">${mehr.map(d => reihe(`${h(d.name)} · ${h(seitenText(d.pages.length))}`, `<button type="button" class="knopf" data-stapel-dok="${h(d.id)}">${L('Trennen', 'Split')}</button>`)).join('')}</ul>` : ''}
        ${fertig.length ? `<h3>${L('Zuletzt aufgeteilt', 'Recently split')}</h3><ul class="wpp-stapel-liste">${fertig.map(a => reihe(`${h(fertigName(a))} · ${h(briefeText(a.teileIds.length))}`, `<button type="button" class="knopf" data-stapel-zusammen="${a.id}" title="${L('In den Container', 'To merge box')}">${wort(L('In den Container', 'To merge box'), L('Container', 'Merge box'))}</button><button type="button" class="knopf" data-stapel-zurueck="${a.id}">${L('Zurückholen', 'Undo split')}</button>`)).join('')}</ul>` : ''}
      </div>`;
    infoBinden(p);
    const q = s => p.querySelector(s);
    q('[data-stapel-zu]').onclick = p.zu;
    const nehmen = async liste => {
      const pdfs = [...liste].filter(f => /\.pdf$/i.test(f.name) || f.type === 'application/pdf').sort((a, b) => (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name, 'de', { numeric: true }));
      if (!pdfs.length) return;
      await einreihen(await Promise.all(pdfs.map(async f => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) }))));
      p.zu(); // weiter im Hintergrund; die Leiste zeigt den Stand
    };
    q('[data-stapel-dateien]').onchange = e => void nehmen(e.target.files);
    q('[data-stapel-ordner]').onchange = e => void nehmen(e.target.files);
    q('[data-stapel-trennblatt]').onclick = () => void trennblattDrucken();
    p.querySelectorAll('[data-stapel-pruefen]').forEach(b => b.onclick = () => void pruefen(b.dataset.stapelPruefen));
    p.querySelectorAll('[data-stapel-dok]').forEach(b => b.onclick = async () => { await dokEinreihen([b.dataset.stapelDok], false); p.zu(); });
    p.querySelectorAll('[data-stapel-zurueck]').forEach(b => b.onclick = async () => { if (await zurueckholen(b.dataset.stapelZurueck)) malen(); });
    // Zusammenführen-Container der Dokumentansicht (native-dokument.js): die Briefe ganz hineinlegen, den ersten öffnen
    p.querySelectorAll('[data-stapel-zusammen]').forEach(b => b.onclick = () => { const f = fertig.find(x => x.id === b.dataset.stapelZusammen); if (!f || !window.WPPDokument) return; p.zu(); void window.WPPDokument.zusammenMit(f.teileIds); });
    if (q('[data-stapel-fortsetzen]')) q('[data-stapel-fortsetzen]').onclick = () => { void fortsetzen(); p.zu(); };
    wegBinden(p, async () => { await malen(); p.querySelector('[data-stapel-zu]').focus(); });
  };
  await malen();
  return p;
}
async function dokEinreihen(ids, automatisch) {
  const dateien = [];
  for (const id of ids) {
    const d = (W().S.docs || []).find(x => x.id === id) || await DB().get('docs', id); const bytes = d && await DB().getFile(id);
    if (d && bytes) dateien.push({ name: d.name + '.pdf', bytes: new Uint8Array(bytes), docId: id });
  }
  return dateien.length ? einreihen(dateien, { automatisch }) : [];
}

/* Prüfen: Schritt 1 Trennen (Scrollband), 2 Einordnen (je Brief), 3 Ablegen. */
export async function pruefen(id) {
  const a = await S1.get(id); if (!a || a.stand !== 'bereit') return oeffnen();
  const bytes = await dateiVon(a); if (!bytes) return void leiste();
  const seiten = await S1.seiten(a.id);
  const p = panel(L('Stapel prüfen', 'Check stacks'));
  const Z = { schritt: 1, pdf: null, bilder: new Map(), beob: null, kopie: false, uhrzeit: false, ordner: null, nurUnsicher: false, namen: [] };
  p._zu = () => { Z.beob?.disconnect(); for (const u of Z.bilder.values()) URL.revokeObjectURL(u); Z.pdf?.destroy?.(); };
  try { Z.pdf = await window.pdfjsLib.getDocument({ data: bytes.slice() }).promise; } catch (_) { Z.pdf = null; }
  const merken = () => S1.put(a);
  const neuTeilen = () => {
    const teile = teileVon(a.n, a.wahl), alt = a.briefe || [];
    a.briefe = teile.map((idx, k) => { const g = alt.find(b => b.seiten.join() === idx.join()); return g || briefVorschlag(seiten, idx, k + 1); });
  };
  // Die Schritte als Chips; „1 Trennen“ führt beim Einordnen zurück
  const kopf = () => kopfZeile(a.name, `<ol class="wpp-stapel-schritte">${[L('Trennen', 'Split'), spr() === 'de' ? 'Einordnen' : L('Briefe einordnen', 'Sort'), L('Ablegen', 'File')].map((t, i) => { const w = `${i + 1} ${t}`; return `<li${Z.schritt === i + 1 ? ' aria-current="step"' : ''}>${i === 0 && Z.schritt === 2 ? `<button type="button" data-zurueck-trennen title="${L('Zurück zum Trennen', 'Back to splitting')}" aria-label="${L('Zurück zum Trennen', 'Back to splitting')}">${w}</button>` : w}</li>`; }).join('')}</ol>`);

  // ---- Schritt 1: Scrollband mit Trennlinien
  function unsicherListe() { const l = []; seiten.forEach((s, i) => (s && s.zeilen || []).forEach((z, zi) => (z.unsicher || []).forEach(u => l.push({ i, zi, s: u.s, l: u.l })))); return l; }
  function trennen() {
    const teile = teileVon(a.n, a.wahl), vorschlaege = Object.entries(a.wahl.schnitte).filter(([, art]) => art === 'vorschlag').length, weg = Object.keys(a.wahl.weg).length, uw = unsichereZahl(seiten);
    const band = seiten.map((s, i) => {
      const art = a.wahl.schnitte[i], grund = a.analyse.schnitte[i] ? a.analyse.schnitte[i].grund.map(grundWort).join(', ') : '';
      const spalt = i === 0 ? '' : `<button type="button" class="wpp-spalt${art ? ' ' + (art === 'vorschlag' ? 'vorschlag' : 'sicher') : ''}" data-spalt="${i}" aria-pressed="${art ? 'true' : 'false'}" title="${h(art ? (art === 'vorschlag' ? L('Vorgeschlagener Schnitt', 'Proposed split') + (grund ? ': ' + grund : '') : L('Schnitt', 'Split') + (grund ? ': ' + grund : '')) : L('Hier trennen', 'Split here'))}"><span class="wpp-spalt-linie"></span><span class="wpp-spalt-text">${art ? (art === 'vorschlag' ? L('Schnitt (Vorschlag)', 'Split (proposal)') : L('Schnitt', 'Split')) : ''}</span></button>`;
      const wg = a.wahl.weg[i];
      const woerter = (s && s.zeilen || []).flatMap((z, zi) => (z.unsicher || []).map(u => { const t = z.text.length || 1; return `<button type="button" class="wpp-wort" data-wort="${i}:${zi}:${u.s}:${u.l}" style="${wortLage(z, u, t, s)}" title="${h(z.text.slice(u.s, u.s + u.l))}"></button>`; })).join('');
      return `${spalt}<figure class="wpp-seite${wg ? ' weg' : ''}" data-seite="${i}" id="wppSeite${i}"><div class="wpp-seite-bild" style="aspect-ratio:${s && s.b ? s.b + '/' + s.hh : '1/1.414'}"><img alt="${L('Seite', 'Page')} ${i + 1}" src="${s ? s.bild : ''}" data-seite-bild="${i}">${wg ? '' : woerter}</div>
        <figcaption><span>${L('Seite', 'Page')} ${i + 1}${s && s.trennblatt ? ' · ' + L('Trennblatt', 'separator sheet') : ''}${a.analyse.beilage.includes(i) ? ' · ' + L('sieht nach Beilage/Werbung aus', 'looks like an insert/advert') : ''}</span>
        ${wg ? `<span class="wpp-weg-grund" data-weg-grund="${i}">${h(L('weggelassen', 'left out'))}: ${h(grundWort(wg))}</span><button type="button" class="knopf" data-weg="${i}">${L('Rückgängig', 'Undo')}</button>` : `<button type="button" class="wpp-st-rund" data-weg="${i}" aria-label="${L('Seite weglassen', 'Leave page out')}" title="${L('Seite weglassen (das Original bleibt)', 'Leave page out (the original stays)')}">${ICO.muell}</button>`}</figcaption></figure>`;
    }).join('');
    p.innerHTML = kopf() + `<div class="wpp-stapel-zeile" data-stapel-kopfzeile>
      <div class="wpp-st-gruppe"><span class="wpp-st-text"><span data-stapel-briefe="${teile.length}">${h(briefeText(teile.length))}</span> · <span data-stapel-unsicher="${vorschlaege}">${h(vorschlaege === 1 ? L('1 Schnitt unsicher', '1 split uncertain') : L(`${vorschlaege} Schnitte unsicher`, `${vorschlaege} splits uncertain`))}</span>${weg ? ` · <span data-stapel-weg="${weg}">${h(weg === 1 ? L('1 Seite weggelassen', '1 page left out') : L(`${weg} Seiten weggelassen`, `${weg} pages left out`))}</span>` : ''}</span>
      ${vorschlaege ? `<button type="button" class="wpp-st-rund" data-naechste-unsichere aria-label="${L('Nächster unsicherer Schnitt', 'Next uncertain split')}" title="${L('Nächster unsicherer Schnitt', 'Next uncertain split')}">${ICO.weiter}</button>` : ''}</div>
      ${uw ? `<div class="wpp-st-gruppe"><span class="wpp-st-text" data-woerter-zahl="${uw}">${h(uw === 1 ? L('1 Wort unsicher', '1 word uncertain') : L(`${uw} Wörter unsicher`, `${uw} words uncertain`))}</span><span class="wpp-st-knoepfe"><button type="button" class="wpp-st-rund" data-wort-naechstes aria-label="${L('Nächstes unsicheres Wort', 'Next uncertain word')}" title="${L('Nächstes unsicheres Wort', 'Next uncertain word')}">${ICO.weiter}</button><button type="button" class="knopf" data-woerter-alle>${L('Alle stimmen', 'All correct')}</button></span></div>` : ''}</div>
      <div class="wpp-band" data-band>${band}</div>
      <footer class="wpp-stapel-fuss">${wegKnopf([a.id], true)}<button type="button" class="knopf rot" data-trennung-stimmt title="${L('Trennung stimmt – weiter zum Einordnen', 'Split is right – continue to sorting')}">${wort(L('Trennung stimmt – weiter zum Einordnen', 'Split is right – continue to sorting'), L('Trennung stimmt', 'Split is right'))}</button></footer>`;
    infoBinden(p); wegBinden(p, p.zu);
    p.querySelectorAll('[data-spalt]').forEach(b => b.onclick = () => { const i = b.dataset.spalt; if (a.wahl.schnitte[i]) delete a.wahl.schnitte[i]; else a.wahl.schnitte[i] = 'hand'; neuTeilen(); void merken(); halteLage(trennen); });
    p.querySelectorAll('[data-weg]').forEach(b => b.onclick = () => { const i = b.dataset.weg; if (a.wahl.weg[i]) delete a.wahl.weg[i]; else a.wahl.weg[i] = 'von Hand'; neuTeilen(); void merken(); halteLage(trennen); });
    const nu = p.querySelector('[data-naechste-unsichere]');
    if (nu) nu.onclick = () => { const band = p.querySelector('[data-band]'), oben = band.scrollTop + 10; const l = [...p.querySelectorAll('.wpp-spalt.vorschlag')]; const z = l.find(e => e.offsetTop > oben) || l[0]; if (z) { band.scrollTop = z.offsetTop - 60; z.focus(); } };
    p.querySelectorAll('[data-wort]').forEach(b => b.onclick = () => wortFeld(b));
    const wn = p.querySelector('[data-wort-naechstes]');
    if (wn) wn.onclick = () => { const band = p.querySelector('[data-band]'); const l = [...p.querySelectorAll('[data-wort]')]; const z = l.find(e => e.closest('figure').offsetTop + e.offsetTop > band.scrollTop + 20) || l[0]; if (z) { band.scrollTop = z.closest('figure').offsetTop + z.offsetTop - 80; wortFeld(z); } };
    const wa = p.querySelector('[data-woerter-alle]');
    if (wa) wa.onclick = async () => { for (let i = 0; i < seiten.length; i++) { const s = seiten[i]; if (!s || !s.zeilen || !s.zeilen.some(z => z.unsicher)) continue; s.zeilen = s.zeilen.map(z => z.unsicher ? { ...z, unsicher: undefined } : z); await S1.seitePut(a.id, i, s); } halteLage(trennen); };
    p.querySelector('[data-trennung-stimmt]').onclick = () => { neuTeilen(); void merken(); Z.schritt = 2; einordnen(); };
    beobachten();
  }
  function halteLage(neu) { const band = p.querySelector('[data-band]'), oben = band ? band.scrollTop : 0; neu(); const b2 = p.querySelector('[data-band]'); if (b2) b2.scrollTop = oben; }
  function wortFeld(b) {
    p.querySelector('.wpp-stapel-wort')?.remove();
    const [i, zi, s, l] = b.dataset.wort.split(':').map(Number), z = seiten[i].zeilen[zi], alt = z.text.slice(s, s + l);
    const f = document.createElement('div'); f.className = 'wpp-stapel-wort'; f.setAttribute('role', 'dialog'); f.setAttribute('aria-label', L('Unsicheres Wort', 'Uncertain word'));
    f.innerHTML = `<p>${h(z.text)}</p><input type="text" value="${h(alt)}" data-wort-eingabe aria-label="${L('Wort', 'Word')}"><div class="wpp-st-knoepfe"><button type="button" class="knopf rot" data-wort-aendern>${L('Ändern', 'Change')}</button><button type="button" class="knopf" data-wort-stimmt>${L('Stimmt', 'Correct')}</button><button type="button" class="wpp-st-rund" data-wort-weg aria-label="${L('Schließen', 'Close')}" title="${L('Schließen', 'Close')}">${ICO.zu}</button></div>`;
    p.append(f);
    // Korrektur geht in den gelesenen Text (Zwischenspeicher → beim Ablegen in den Seitentext des Dokuments und die lesbare Kopie)
    const setzen = async neu => {
      seiten[i].zeilen[zi] = wortKorrigieren(z, s, l, neu); await S1.seitePut(a.id, i, seiten[i]);
      if (a.briefe) a.briefe = a.briefe.map((br, k) => { if (br.bestaetigt || !br.seiten.includes(i)) return br; const nv = briefVorschlag(seiten, br.seiten, k + 1); return { ...br, datum: br.datum || nv.datum, absender: br.absender || nv.absender, termine: nv.termine.length ? nv.termine : br.termine, kopf: nv.kopf }; });
      await merken(); f.remove(); halteLage(trennen);
    };
    f.querySelector('[data-wort-aendern]').onclick = () => void setzen(f.querySelector('[data-wort-eingabe]').value);
    f.querySelector('[data-wort-stimmt]').onclick = () => void setzen(null);
    f.querySelector('[data-wort-weg]').onclick = () => f.remove();
    f.querySelector('[data-wort-eingabe]').onkeydown = e => { if (e.key === 'Enter') void setzen(e.target.value); if (e.key === 'Escape') f.remove(); };
    f.querySelector('[data-wort-eingabe]').focus();
  }
  // Seiten in voller Breite nur nahe der Sicht zeichnen; weit weg wieder das Bildchen (Speicher begrenzt)
  function beobachten() {
    Z.beob?.disconnect(); if (!Z.pdf || typeof IntersectionObserver !== 'function') return;
    Z.beob = new IntersectionObserver(eintraege => {
      for (const e of eintraege) {
        const i = +e.target.dataset.seite, img = e.target.querySelector('[data-seite-bild]');
        if (e.isIntersecting) {
          if (Z.bilder.has(i)) { img.src = Z.bilder.get(i); continue; }
          void (async () => { try { const s = await Z.pdf.getPage(i + 1), c = await zeichnen(s, Math.min(1400, Math.round(e.target.clientWidth * (devicePixelRatio || 1)) || 900)); const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82)); c.width = c.height = 0; if (!b) return; const u = URL.createObjectURL(b); Z.bilder.set(i, u); if (img.isConnected) img.src = u; } catch (_) {} })();
        } else if (Z.bilder.has(i)) { URL.revokeObjectURL(Z.bilder.get(i)); Z.bilder.delete(i); if (img) img.src = seiten[i] ? seiten[i].bild : ''; }
      }
    }, { root: p.querySelector('[data-band]'), rootMargin: '1200px 0px' });
    p.querySelectorAll('figure[data-seite]').forEach(f => Z.beob.observe(f));
  }

  // ---- Schritt 2: Einordnen je Brief (nichts wird ohne „Stimmt“ abgelegt)
  // unsicher: Schnitt davor/danach nur vorgeschlagen (ohne Trennblatt), Datum/Absender/Ordner fehlt, Termine zu prüfen
  const schnittVor = k => { if (k <= 0 || k >= a.briefe.length) return null; const von = a.briefe[k - 1].seiten.slice(-1)[0], bis = a.briefe[k].seiten[0]; for (let i = von + 1; i <= bis; i++) if (a.wahl.schnitte[i]) return a.wahl.schnitte[i]; return null; };
  const unsicherBrief = (b, k) => schnittVor(k) === 'vorschlag' || schnittVor(k + 1) === 'vorschlag' || !b.datum || !b.absender || !b.ordner || b.termine.length > 0;
  function einordnen() {
    Z.beob?.disconnect();
    const ordner = (W().S.ordner || []).filter(o => o.bereich !== 'uebersetzung' && o.name !== ORIGINALE).map(o => o.name);
    const n = a.briefe.length, ok = a.briefe.filter(b => b.bestaetigt).length;
    const karten = a.briefe.map((b, k) => {
      if (Z.nurUnsicher && !unsicherBrief(b, k)) return '';
      const opts = [...new Set([...ordner, b.ordner].filter(Boolean))].sort((x, y) => x.localeCompare(y, 'de'));
      const neu = b.ordner && !ordner.includes(b.ordner);
      return `<article class="wpp-brief${b.bestaetigt ? ' ok' : ''}" data-brief="${k}">
        <img alt="" src="${seiten[b.seiten[0]] ? seiten[b.seiten[0]].bild : ''}">
        <div class="wpp-brief-felder">
          <div class="wpp-brief-kopf"><p class="wpp-brief-nr">${h(L(`Brief ${k + 1} von ${n}`, `Letter ${k + 1} of ${n}`))} · ${h(b.seiten.length === 1 ? L('Seite', 'Page') : L('Seiten', 'pages'))} ${b.seiten.map(i => i + 1).join(', ')}</p>
          <button type="button" class="knopf${b.bestaetigt ? ' ja' : ''}" data-stimmt="${k}" aria-pressed="${b.bestaetigt}">${b.bestaetigt ? '✓ ' + L('Bestätigt', 'Confirmed') : L('Stimmt', 'Correct')}</button></div>
          <label class="breit">${L('Titel', 'Title')} <input type="text" data-feld="titel" value="${h(b.titel)}"></label>
          <label class="breit">${L('Ordner', 'Folder')} <select data-feld="ordner"><option value="">${L('ohne Ordner', 'no folder')}</option>${opts.map(o => `<option value="${h(o)}"${o === b.ordner ? ' selected' : ''}>${h(o)}${neu && o === b.ordner ? ' (' + L('neu', 'new') + ')' : ''}</option>`).join('')}</select></label>
          <label>${L('Datum', 'Date')} <input type="date" data-feld="datum" value="${h(b.datum)}"></label>
          <label>${L('Absender', 'Sender')} <input type="text" data-feld="absender" value="${h(b.absender)}"></label>
          ${b.termine.length ? `<fieldset class="wpp-termine breit"><legend>${L('Termine', 'Dates')}</legend>${b.termine.map((t, j) => `<label class="wpp-termin"><input type="checkbox" data-termin="${j}"${t.an ? ' checked' : ''}> <b>${h(tagText(t.datum))}</b> <span>${h(t.titel)}</span></label>`).join('')}</fieldset>` : ''}
          ${Z.kopie ? `<label class="breit">${L('Dateiname (lesbare Kopie)', 'File name (readable copy)')} <input type="text" data-feld="dateiname" value="${h(Z.namen[k] || '')}"></label>` : ''}
        </div></article>`;
    }).join('');
    p.innerHTML = kopf() + `<div class="wpp-stapel-zeile"><span class="wpp-st-text" data-bestaetigt="${ok}">${h(L(`${ok} von ${n} bestätigt`, `${ok} of ${n} confirmed`))}</span>
      <span class="wpp-st-knoepfe"><label class="wpp-st-haken"><input type="checkbox" data-nur-unsichere${Z.nurUnsicher ? ' checked' : ''}> ${L('nur unsichere', 'uncertain only')}</label>
      <button type="button" class="knopf" data-alle-bestaetigen>${L('Alle bestätigen', 'Confirm all')}</button></span></div>
      <div class="wpp-briefe">${karten}</div>
      <footer class="wpp-stapel-fuss">
        <div class="wpp-st-kopie"><label class="wpp-st-haken wpp-kopie"><input type="checkbox" data-stapel-kopie${Z.kopie ? ' checked' : ''}> ${L('Auch als lesbare Kopie', 'Also as readable copy')}</label>${info(L('Je Brief eine normale PDF-Datei in einem Ordner deiner Wahl, damit du sie auch ohne die App findest: Name JJJJ-MM-TT_Absender_Titel.pdf, mit Titel, Absender und durchsuchbarem Text. Achtung: diese Kopie ist nicht verschlüsselt.', 'One normal PDF per letter in a folder of your choice: name YYYY-MM-DD_Sender_Title.pdf, with title, sender and searchable text. Note: this copy is not encrypted.'))}
        ${Z.kopie ? `<label class="wpp-st-haken"><input type="checkbox" data-stapel-uhrzeit${Z.uhrzeit ? ' checked' : ''}> ${L('mit Uhrzeit', 'with time')}</label>` : ''}</div>
        <button type="button" class="knopf rot" data-ablegen${ok === n ? '' : ' disabled'}>${ok === n ? h(n === 1 ? L('1 Brief ablegen', 'File 1 letter') : L(`${n} Briefe ablegen`, `File ${n} letters`)) : h(L(`Erst alle bestätigen (${ok} von ${n})`, `Confirm all first (${ok} of ${n})`))}</button></footer>`;
    infoBinden(p);
    const lesen = (art, k) => { const b = a.briefe[k]; const el = art.querySelector.bind(art); b.titel = el('[data-feld="titel"]').value.trim(); b.ordner = el('[data-feld="ordner"]').value; b.datum = el('[data-feld="datum"]').value; b.absender = el('[data-feld="absender"]').value.trim(); art.querySelectorAll('[data-termin]').forEach(c => { b.termine[+c.dataset.termin].an = c.checked; }); const dn = el('[data-feld="dateiname"]'); if (dn) Z.namen[k] = dn.value; };
    p.querySelectorAll('article[data-brief]').forEach(art => { const k = +art.dataset.brief; art.querySelectorAll('input,select').forEach(e => e.onchange = () => { lesen(art, k); if (a.briefe[k].bestaetigt && e.dataset.feld !== 'dateiname') { a.briefe[k].bestaetigt = false; } void merken(); if (Z.kopie && e.dataset.feld && e.dataset.feld !== 'dateiname') Z.namen[k] = ''; }); });
    p.querySelectorAll('[data-stimmt]').forEach(b => b.onclick = () => { const k = +b.dataset.stimmt; lesen(b.closest('article'), k); a.briefe[k].bestaetigt = !a.briefe[k].bestaetigt; void merken(); namenVorschlagen(); halteLageBriefe(); });
    p.querySelector('[data-alle-bestaetigen]').onclick = () => { p.querySelectorAll('article[data-brief]').forEach(art => lesen(art, +art.dataset.brief)); a.briefe.forEach(b => { b.bestaetigt = true; }); void merken(); namenVorschlagen(); halteLageBriefe(); };
    p.querySelector('[data-nur-unsichere]').onchange = e => { Z.nurUnsicher = e.target.checked; einordnen(); };
    p.querySelector('[data-zurueck-trennen]').onclick = () => { Z.schritt = 1; trennen(); };
    p.querySelector('[data-stapel-kopie]').onchange = async e => {
      Z.kopie = e.target.checked;
      if (Z.kopie && !Z.ordner && typeof window.showDirectoryPicker === 'function') { try { Z.ordner = await window.showDirectoryPicker({ id: 'wpp-lesbare-kopie', mode: 'readwrite' }); } catch (_) { Z.ordner = null; } }
      namenVorschlagen(true); einordnen();
    };
    const uz = p.querySelector('[data-stapel-uhrzeit]'); if (uz) uz.onchange = e => { Z.uhrzeit = e.target.checked; namenVorschlagen(true); einordnen(); };
    p.querySelector('[data-ablegen]').onclick = () => void ablegenKnopf();
    p.querySelector('[data-stapel-zu]').onclick = p.zu;
  }
  function halteLageBriefe() { const r = p.querySelector('.wpp-briefe'), o = r ? r.scrollTop : 0; einordnen(); const r2_ = p.querySelector('.wpp-briefe'); if (r2_) r2_.scrollTop = o; }
  function namenVorschlagen(alle) {
    if (!Z.kopie) return;
    const belegt = [];
    a.briefe.forEach((b, k) => { if (alle || !Z.namen[k]) Z.namen[k] = eindeutigerName(lesbarName({ datum: b.datum, absender: b.absender, titel: b.titel, scan: a.angelegt.slice(0, 24), uhrzeit: Z.uhrzeit }), belegt); belegt.push(Z.namen[k]); });
  }

  // ---- Schritt 3: Ablegen (erst nach Bestätigung aller Briefe)
  async function ablegenKnopf() {
    if (!a.briefe.every(b => b.bestaetigt)) return;
    Z.schritt = 3;
    p.innerHTML = kopf() + `<div class="wpp-stapel-rumpf"><p data-ablage-stand role="status">${L('Wird abgelegt …', 'Filing …')}</p></div>`;
    try {
      const erg = await ablegen(a, seiten, bytes, { kopie: Z.kopie, ordner: Z.ordner, namen: Z.namen }, t => { const e = p.querySelector('[data-ablage-stand]'); if (e) e.textContent = t; });
      const termine = a.briefe.reduce((n, b) => n + b.termine.filter(t => t.an).length, 0);
      p.innerHTML = kopf() + `<div class="wpp-stapel-rumpf"><div class="wpp-st-gruppe"><p class="wpp-st-text" data-ablage-fertig="${erg.ids.length}" role="status">${h(erg.ids.length === 1 ? L('1 Brief abgelegt', '1 letter filed') : L(`${erg.ids.length} Briefe abgelegt`, `${erg.ids.length} letters filed`))}${termine ? ' · ' + h(termine === 1 ? L('1 Termin erkannt', '1 date found') : L(`${termine} Termine erkannt`, `${termine} dates found`)) : ''}</p>${termine ? info(L('Termine stehen am Dokument (Workflow PDF Pro hat keinen eigenen Kalender).', 'Dates are stored with the document (Workflow PDF Pro has no calendar of its own).')) : ''}</div>
        ${erg.kopieText ? `<p class="wpp-st-leise" data-kopien="${erg.kopien}">${h(erg.kopieText)}</p>` : ''}
        <ul class="wpp-stapel-liste">${a.briefe.map((b, k) => `<li><span class="wpp-st-text">${h(b.titel)}<small>${[b.ordner, ...b.termine.filter(t => t.an).map(t => L('Termin', 'Date') + ' ' + tagText(t.datum))].filter(Boolean).map(h).join(' · ')}</small></span><span class="wpp-st-knoepfe"><button type="button" class="knopf" data-oeffnen="${h(erg.ids[k])}">${L('Öffnen', 'Open')}</button></span></li>`).join('')}</ul></div>
        <footer class="wpp-stapel-fuss"><button type="button" class="knopf" data-stapel-zurueck="${a.id}">${L('Zurückholen', 'Undo split')}</button><button type="button" class="knopf" data-stapel-zusammen title="${L('In den Container', 'To merge box')}">${wort(L('In den Container', 'To merge box'), L('Container', 'Merge box'))}</button><button type="button" class="knopf rot" data-stapel-weiter>${L('Fertig', 'Done')}</button></footer>`;
      infoBinden(p);
      p.querySelectorAll('[data-oeffnen]').forEach(b => b.onclick = () => { p.zu(); W().oeffneDok(b.dataset.oeffnen); });
      p.querySelector('[data-stapel-zurueck]').onclick = async () => { if (await zurueckholen(a.id)) p.zu(); };
      p.querySelector('[data-stapel-zusammen]').onclick = () => { if (!window.WPPDokument) return; p.zu(); void window.WPPDokument.zusammenMit(erg.ids); };
      p.querySelector('[data-stapel-weiter]').onclick = async () => { const n = (await S1.alle()).find(x => x.stand === 'bereit'); if (n) void pruefen(n.id); else p.zu(); };
      p.querySelector('[data-stapel-zu]').onclick = p.zu;
    } catch (e) {
      p.innerHTML = kopf() + `<div class="wpp-stapel-rumpf"><p class="wpp-stapel-fehler" role="alert">${h(L('Ablegen fehlgeschlagen: ', 'Filing failed: ') + (e && e.message || e))}</p><button type="button" class="knopf" data-zurueck>${L('Zurück', 'Back')}</button></div>`;
      p.querySelector('[data-zurueck]').onclick = () => { Z.schritt = 2; einordnen(); };
      p.querySelector('[data-stapel-zu]').onclick = p.zu;
    }
  }
  if (!a.briefe || !a.briefe.length) neuTeilen();
  trennen();
  return p;
}

/* ---------- Ablegen: je Brief ein PDF aus den Originalseiten (Original unverändert), in die Bibliothek mit dem gelesenen Text ---------- */
async function zerlegen(bytes, teile) {
  const P = window.PDFLib.PDFDocument, quelle = await P.load(bytes, { ignoreEncryption: true }), aus = [];
  for (const idx of teile) {
    const ziel = await P.create(); ziel.setProducer('Workflow PDF Pro'); ziel.setCreator('Workflow PDF Pro · Stapel getrennt');
    for (const s of await ziel.copyPages(quelle, idx)) ziel.addPage(s);
    aus.push(await ziel.save());
  }
  return aus;
}
// pdf-lib für die lesbare Kopie: der Kern der Akte trägt „Familienakte“ als Hersteller ein – hier „Workflow PDF Pro“
const libKopie = () => ({ StandardFonts: window.PDFLib.StandardFonts, PDFDocument: { load: async (b, o) => { const d = await window.PDFLib.PDFDocument.load(b, o); const sp = d.setProducer.bind(d), sc = d.setCreator.bind(d); d.setProducer = t => sp(String(t).replace('Familienakte', 'Workflow PDF Pro')); d.setCreator = t => sc(String(t).replace('Familienakte', 'Workflow PDF Pro')); return d; } } });
// Die Liste lädt der Kern selbst: er legt beschädigte Dokumente beiseite (S.kaputt). Eine eigene Fassung davon nähme sie wieder in S.docs auf.
const neuLaden = () => W().ladeBibliothek();
let _legt = 0;   // solange Briefe abgelegt werden, ruht das stille Einordnen (native-hintergrund.js)
export async function ablegen(...x) { _legt++; try { return await ablegenJetzt(...x); } finally { _legt--; } }
async function ablegenJetzt(a, seiten, bytes, opt = {}, melde = () => {}) {
  const briefe = a.briefe; if (!briefe.every(b => b.bestaetigt)) throw new Error(L('Nicht alle Briefe bestätigt', 'Not all letters confirmed'));
  const pdfs = await zerlegen(bytes, briefe.map(b => b.seiten)), ids = [];
  for (let k = 0; k < briefe.length; k++) {
    const b = briefe[k]; melde(L(`Brief ${k + 1} von ${briefe.length} wird abgelegt …`, `Filing letter ${k + 1} of ${briefe.length} …`));
    const name = (b.titel || L('Brief ', 'Letter ') + (k + 1)).replace(/[\\/:*?"<>|]+/g, ' ').trim();
    const file = new File([pdfs[k]], name + '.pdf', { type: 'application/pdf' });
    const kopf = Object.assign({}, b.kopf || {}, { v: 1, hand: true, aus: 'stapel', am: new Date().toISOString(),
      datum: b.datum ? { wert: b.datum, fund: L('Stapel prüfen', 'stack check') } : null, absender: b.absender ? { wert: b.absender, fund: L('Stapel prüfen', 'stack check') } : null });
    const termine = b.termine.filter(t => t.an).map(t => ({ datum: t.datum, titel: t.titel, zitat: t.zitat, stand: 'bestaetigt' }));
    const neu = await W().importDateien([file], b.ordner || null, { still: true, async vorSpeichern(d) {
      d.name = name; d.briefkopf = kopf; if (!b.ordner) d.folderId = null;
      d.stapel = { auftrag: a.id, quelle: a.name, brief: k + 1, von: briefe.length, seiten: b.seiten.map(i => i + 1), fassung: FASSUNG };
      if (termine.length) d.termine = termine;
    } });
    const d = neu && neu[neu.length - 1]; if (d && window.WFPPdfRein && window.WPPPdfRein && window.WFPPdfRein.grundVon(pdfs[k])) await window.WPPPdfRein.vermerken(d.id, window.WFPPdfRein.grundVon(pdfs[k])); if (!d) throw new Error(L('Brief ließ sich nicht ablegen', 'Letter could not be filed'));
    ids.push(d.id);
    // Gelesener Text (auch korrigierte Wörter) als Seitentext des Dokuments: die Suche findet ihn ohne zweite Texterkennung
    if (b.seiten.some(i => seiten[i] && seiten[i].ocr)) {
      const st = b.seiten.map(i => (seiten[i] && seiten[i].zeilen || []).map(z => [z.text, z.x ?? 6, z.y, z.w ?? 88, z.h ?? 2, ...(z.e ? [z.e] : [])]));
      await DB().put('texte', { id: d.id, v: 1, seiten: st });
      try { W().suche.TEXTE.set(d.id, window.WFP.Suche.vorbereiten(st)); } catch (_) {}
    }
  }
  let kopien = 0, kopieText = '';
  if (opt.kopie) {
    const dateien = [], bauen = [];
    for (let k = 0; k < briefe.length; k++) {
      const b = briefe[k], z = b.seiten.map(i => seiten[i] && seiten[i].ocr ? seiten[i].zeilen : null);
      const name = nameSaeubern(opt.namen && opt.namen[k] || lesbarName({ datum: b.datum, absender: b.absender, titel: b.titel, scan: a.angelegt.slice(0, 24) }));
      const stich = b.termine.filter(t => t.an).map(t => L('Termin ', 'Date ') + t.datum);
      bauen.push(async roh => lesbareKopie(roh, { datum: b.datum, absender: b.absender, titel: b.titel, bereich: b.ordner, stichwoerter: stich, scan: a.angelegt.slice(0, 24) }, z, libKopie()));
      dateien.push({ name, bytes: await bauen[k](pdfs[k]) });
    }
    // Lesbare Kopien gehen hinaus: wie beim Teilen fragen, wenn in einem Brief noch etwas stecken kann. Ein Nein lässt nur die Kopien weg,
    // „Als Bilder ausgeben“ baut die betroffenen Briefe neu als Bild (der erkannte Text kommt wieder darunter).
    const P = window.WPPPdfRein; let wahl = true;
    if (P) {
      const l = []; for (let k = 0; k < ids.length; k++) l.push({ id: ids[k], name: briefe[k].titel, doc: await DB().get('docs', ids[k]), bytes: pdfs[k], m: 'original' });
      wahl = await P.frageAusgabe(l);
      if (wahl === 'bilder') for (const e of P.verdaechtig(l)) { const k = l.indexOf(e), r = await window.WFP.ausgabeAlsBilder(e.doc, pdfs[k], 'original'); dateien[k].bytes = await bauen[k](r.bytes); }
    }
    if (!wahl) { dateien.length = 0; kopieText = L('Lesbare Kopien nicht gespeichert.', 'Readable copies not saved.'); }
    else if (opt.ordner) {
      const belegt = []; try { for await (const n of opt.ordner.keys()) belegt.push(n); } catch (_) {}
      for (const f of dateien) { const n = eindeutigerName(f.name, belegt); belegt.push(n); const fh = await opt.ordner.getFileHandle(n, { create: true }); const w = await fh.createWritable(); await w.write(f.bytes); await w.close(); kopien++; }
      kopieText = L(`${kopien} lesbare Kopien gespeichert (nicht verschlüsselt), Ordner:`, `${kopien} readable copies saved (not encrypted), folder:`) + ' ' + opt.ordner.name;
    } else {
      // Ohne Ordnerwahl (Android-WebView kennt sie nicht): EINE ZIP-Datei über den normalen Speichern-Dialog
      const zip = window.WFP.Zip.zip(dateien.map(f => ({ name: f.name, bytes: f.bytes })));
      const an = document.createElement('a'); an.href = URL.createObjectURL(new Blob([zip], { type: 'application/zip' })); an.download = (a.name.replace(/\.pdf$/i, '') || 'Stapel') + ' – lesbare Kopien.zip'; document.body.append(an); an.click(); an.remove();
      if (window.__wppStapelProbe) window.__wppStapelZip = { name: an.download, dateien: dateien.map(f => ({ name: f.name, groesse: f.bytes.length })), bytes: zip }; // nur Proben
      kopien = dateien.length; kopieText = L(`${kopien} lesbare Kopien als ZIP zum Speichern (nicht verschlüsselt).`, `${kopien} readable copies as ZIP to save (not encrypted).`);
    }
  }
  // Original: als Dokument der Bibliothek bleibt es unverändert, wandert aber in den Ordner „Stapel – Originale“ (Zurückholen holt es zurück)
  if (a.docId) {
    const d = await DB().get('docs', a.docId);
    if (d) { const S = W().S; let o = S.ordner.find(x => x.name === ORIGINALE); if (!o) { o = { id: 'stapel-originale', name: ORIGINALE, createdAt: new Date().toISOString() }; await DB().put('folders', o); }
      a.alterOrdner = d.folderId || null; const am = new Date().toISOString(); await window.WPPDocAendern(a.docId, x => { x.folderId = o.id; x.stapelAufgeteilt = { auftrag: a.id, teile: ids.length, am }; }); }
  }
  a.stand = 'abgelegt'; a.teileIds = ids; a.abgelegtAm = new Date().toISOString();
  await S1.abschliessen(a);
  await neuLaden();
  ereignis('abgelegt', { auftrag: a.id, ids, kopien });
  return { ids, kopien, kopieText };
}

/** Zurückholen: die abgelegten Briefe wieder entfernen; das Original (Datei bzw. Dokument) war nie verändert. */
export async function zurueckholen(id, { fragen = true } = {}) {
  const a = await S1.get(id); if (!a || a.stand !== 'abgelegt') return false;
  if (fragen && !window.confirm(L(`Aufteilung zurücknehmen? Die ${a.teileIds.length} abgelegten Briefe werden wieder entfernt. Das Original bleibt.`, `Undo the split? The ${a.teileIds.length} filed letters are removed again. The original stays.`))) return false;
  for (const d of a.teileIds) { await DB().del('docs', d); await DB().del('files', d); }
  if (a.docId) await window.WPPDocAendern(a.docId, x => { x.folderId = a.alterOrdner || null; delete x.stapelAufgeteilt; });
  a.stand = 'zurueckgeholt'; a.zurueckAm = new Date().toISOString(); await S1.abschliessen(a);
  await neuLaden(); void leiste();
  ereignis('zurueck', { auftrag: id });
  return true;
}

/* ---------- Anschluss: Knopf in der Bibliothek, Eingang-WorkflowPDF, Pro-Scanner ---------- */
function knopf() {
  const vorne = document.querySelector('#sc-bib .import-leiste'); if (!vorne || document.getElementById('btnStapel')) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'gross-knopf'; b.id = 'btnStapel'; b.dataset.stapelStart = ''; b.dataset.keinUe = '';
  b.innerHTML = `<span class="gk-ico">🗂</span><span class="gk-t">${L('Stapel prüfen', 'Check stacks')}<br><small>${L('Briefe trennen · einordnen · ablegen', 'split letters · sort · file')}</small></span>`;
  b.onclick = () => void oeffnen();
  const scan = document.getElementById('btnScan'); (scan || vorne.lastElementChild).after(b);
}
// Nach „Übernehmen“ aus dem Eingang-WorkflowPDF (native-tresorordner.js meldet die Kennungen): mehrseitige PDFs automatisch lesen
document.addEventListener('wpp:eingang-uebernommen', e => {
  const ids = (e.detail && e.detail.ids || []).filter(Boolean);
  void (async () => { const mehr = []; for (const id of ids) { const d = await DB().get('docs', id); if (d && (d.pages || []).length >= 2) mehr.push(id); } if (mehr.length) await dokEinreihen(mehr, true); })();
});
// Nach dem Pro-Scanner: was der Scanner in der Bibliothek abgelegt hat, wird nach dem Schließen gelesen (mehrseitig)
function scannerAnbinden() {
  const sc = window.WFP && WFP.Scanner; if (!sc || sc.__stapel) return;
  const oeffnenAlt = sc.oeffnen, schliessenAlt = sc.schliessen; let abgelegt = new Set();
  sc.oeffnen = function (opt) {
    if (opt && typeof opt.ablegen === 'function') { const ab = opt.ablegen; opt = Object.assign({}, opt, { ablegen: async (...x) => { const id = await ab(...x); if (id) abgelegt.add(id); return id; } }); }
    return oeffnenAlt.call(this, opt);
  };
  sc.schliessen = function (...x) {
    const r = schliessenAlt.apply(this, x), ids = [...abgelegt]; abgelegt = new Set();
    if (ids.length) setTimeout(() => void (async () => { const mehr = []; for (const id of ids) { const d = await DB().get('docs', id); if (d && (d.pages || []).length >= 2) mehr.push(id); } if (mehr.length) await dokEinreihen(mehr, true); })(), 300);
    return r;
  };
  sc.__stapel = FASSUNG;
}
async function start() {
  document.addEventListener('wpp:ablage-offen', () => void nachOeffnen().then(leiste).catch(e => console.warn('Stapel', e)));
  const sauber = S1.aufraeumen().catch(() => {}); // wartet nicht auf das Entsperren: Reste gehen auch bei gesperrter Ablage
  const bereit = () => W() && W().S && W().importDateien && window.WFP && WFP.DB;
  for (let i = 0; i < 6000 && !bereit(); i++) await new Promise(r => setTimeout(r, 100)); // auch nach langem Entsperren des Tresors
  if (!bereit()) return;
  knopf(); scannerAnbinden();
  // Android-Zurück: erst das Wortfeld, dann das Werkzeug schließen (darüber liegende Dialoge und die PDF-Ansicht zuerst)
  const nav = window.WFPNativeNavigation;
  if (nav && typeof nav.back === 'function' && !nav.__stapel) {
    const alt = nav.back.bind(nav);
    nav.back = () => {
      if (document.querySelector('dialog[open], .native-pdf-view, #modals .dlg-grund')) return alt();
      const w = document.querySelector('.wpp-stapel-wort'); if (w) { w.remove(); return true; }
      const p = document.getElementById('wppStapel'); if (p) { p.zu(); return true; }
      return alt();
    };
    nav.__stapel = FASSUNG;
  }
  // Nach einem Neustart: was beim Lesen war, ist angehalten (Fortsetzen macht an derselben Seite weiter)
  await sauber;
  await nachOeffnen().catch(e => console.warn('Stapel', e));
  void leiste();
}
window.WPPStapel = Object.freeze({ FASSUNG, datei: id => S1.datei(id), oeffnen, pruefen, einreihen, abbrechen, fortsetzen, lauf, leiste, ablegen, zurueckholen, verwerfen, anhalten, offene, lesen, auswerten, teileVon, briefVorschlag, termineFinden, zeilenAus,
  auftraege: () => S1.alle(), roh: () => S1.roh(), seiten: id => S1.seiten(id), stand: () => LAUF.stand, laeuft: () => !!LAUF.aktiv, legtAb: () => _legt > 0, bereit: () => _start });   // bereit: das Nachsehen beim Start ist durch
const _start = new Promise(r => { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => r(start())); else r(start()); }); _start.catch(e => console.warn('Stapel', e));
