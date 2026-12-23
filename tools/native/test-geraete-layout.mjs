// Messprobe „jede Fenstergröße“ (Klaus: die App passt sich von selbst an, auch auf Klapphandys und im DeX-Fenster).
// Misst nach FENSTERGRÖSSE in CSS-Pixeln, nie nach Gerätenamen. Das Fenster wird im Betrieb verändert (wie Klappen, Ziehen, Drehen), nicht
// neu geladen. Je Ansicht × Größe: Überstand der Seite, Bedienelemente angeschnitten, abgeschnittene Beschriftung, verdeckt, unter 24 px.
// Unabhängig vom Stand der Oberfläche: gesucht werden allgemeine Bedienelemente, keine Kennungen einzelner Knöpfe.
//   node tools/native/test-geraete-layout.mjs                 alles (≈ 1 Minute), rot bei jedem Mangel, der nicht in geraete-layout-bekannt.json steht
//   ANSICHT=scanner GROESSE=360x740 …                         nur ein Teil          FOTOS=<Ordner>  Foto je Ansicht und Größe mit Mangel
//   BERICHT=<Datei.json>  alle Befunde ablegen                WWW=<Ordner>          anderes Bündel (jeder neue Stand)
//   GEGENPROBE=1          Fehler einbauen: jede Art muss gefunden werden, die Kontrolle bleibt ohne neuen Befund
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
import { umgebung, dokumenteEinlesen, NAMEN } from './bibliothek-umgebung.mjs';

export const GROESSEN = ['280x653', '344x882', '360x740', '412x915', '475x751', '600x960', '673x841', '740x975', '840x1100', '975x1280',
  '653x280', '740x360', '882x344', '915x412', '751x475', '841x673', '975x740', '1280x800', '2000x1125', '700x700', '820x800', '1024x768'];
const WWW = process.env.WWW || null;
const wahl = (n, alle) => process.env[n] ? process.env[n].split(',') : alle;

const pdf = (page, name, seiten) => page.evaluate(async ({ name, seiten }) => {
  const { PDFDocument, StandardFonts } = PDFLib, p = await PDFDocument.create(), f = await p.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < seiten; i++) { const s = p.addPage([595, 842]); s.drawText('Musterstadt, erfundenes Schreiben, Seite ' + (i + 1), { x: 60, y: 760, size: 14, font: f }); p.getForm().createTextField('Name' + i).addToPage(s, { x: 60, y: 600, width: 220, height: 24 }); }
  await window.__wfpdf.importDateien([new File([await p.save()], name + '.pdf', { type: 'application/pdf' })], null, {});
}, { name, seiten });
const dokument = async page => { await pdf(page, 'Erfundener Bescheid Musterstadt mit langem Namen 2026', 3); await page.waitForFunction(() => document.getElementById('sc-ed').classList.contains('on') && document.querySelectorAll('#seiten > .seite').length === 3, null, { timeout: 30000 }); };
/* Nur anstoßen und auf den Zustand warten. Ein page.evaluate, das auf auf() wartet, meldete in der CI (Chromium 141) zweimal „Execution context was destroyed, most likely
   because of a navigation“ – diesen Satz setzt Playwright für JEDEN Protokollfehler ein. Ob die Seite wirklich neu lädt, prüft jetzt lauf() selbst (Art „neu geladen“). */
const copilot = async page => { await page.evaluate(() => { void window.WPPCopilot.auf({}); }); await page.waitForFunction(() => window.WPPCopilot.zustand.geladen && document.querySelector('#cp [data-leiste]')); };
/* Ansichten: je eine Vorbereitung. Neue Ansichten hier ergänzen. */
export const ANSICHTEN = {
  bibliothek: page => dokumenteEinlesen(page, NAMEN),
  dokument,
  'dokument+copilot': async page => { await dokument(page); await copilot(page); },
  copilot: async page => { await dokumenteEinlesen(page, NAMEN.slice(0, 3)); await copilot(page); },
  einstellungen: async page => { await page.evaluate(() => document.getElementById('btnEinst').click()); await page.waitForSelector('.dlg.wpp-einst', { state: 'visible' }); },
  scanner: page => page.evaluate(async () => {
    window.__wfpdf.dlg.scanStarten('bibliothek'); const c = document.createElement('canvas'); c.width = 600; c.height = 800; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 600, 800); x.fillStyle = '#000'; x.font = '40px sans-serif'; x.fillText('ERFUNDEN', 80, 200);
    await WFP.Scanner.hinzu([new File([await new Promise(r => c.toBlob(r, 'image/png'))], 'Foto.png', { type: 'image/png' })]);
  }),
  ...Object.fromEntries(['aufnahme', 'seite', 'bild', 'ausgabe', 'text'].map(g => ['scanner+' + g, async page => { await ANSICHTEN.scanner(page); if (g !== 'aufnahme') { await page.click('[data-scan-passt]'); await page.waitForSelector('.scan-buehne img[data-ergebnis]'); } await page.waitForTimeout(250); await page.click(`#wppWzLeiste [data-gruppe="${g}"]`); await page.waitForTimeout(350); if (g === 'seite') { await page.click('#wppUnter [data-scan="folge"]'); await page.waitForTimeout(300); } }])),
  stapel: async page => { await dokumenteEinlesen(page, NAMEN.slice(0, 3)); await page.evaluate(() => document.getElementById('btnStapel').click()); await page.waitForSelector('#wppStapel', { state: 'visible' }); }
};

/* Läuft in der Seite. Liefert [{art, was, mass}] */
export function messen() {
  const B = innerWidth, H = innerHeight, funde = [], weg = new Set();
  const name = e => (e.id ? '#' + e.id : e.tagName.toLowerCase() + ([...e.attributes].filter(a => a.name.startsWith('data-') && a.name !== 'data-kein-ue').map(a => '[' + a.name + (a.value && a.value.length < 18 && !/\d{3}/.test(a.value) ? '=' + a.value : '') + ']').slice(0, 2).join('') || (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/)[0] : '')));
  const dazu = (art, e, mass) => { const was = typeof e === 'string' ? e : name(e), k = art + was; if (!weg.has(k)) { weg.add(k); funde.push({ art, was, mass }); } };
  const quer = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - B; if (quer > 1) dazu('überstand', 'seite', Math.round(quer) + ' px');
  const eltern = function* (e) { for (let p = e.parentElement; p; p = p.parentElement) yield p; };
  const rollt = (e, achse) => { for (const p of eltern(e)) { const s = getComputedStyle(p); if (/auto|scroll/.test(achse === 'x' ? s.overflowX : s.overflowY) && (achse === 'x' ? p.scrollWidth > p.clientWidth + 1 : p.scrollHeight > p.clientHeight + 1)) return p; if (s.position === 'fixed') return null; } return null; };
  const fest = e => { for (let p = e; p; p = p.parentElement) if (getComputedStyle(p).position === 'fixed') return true; return false; };
  const sichtbar = e => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && !e.closest('[inert],[aria-hidden=true]');
  for (const e of document.querySelectorAll('button,input:not([type=hidden]),select,textarea,summary,a[href],[role=button],[role=tab]')) {
    if (!sichtbar(e) || e.closest('.toast')) continue; let r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;   // sichtbar versteckte Eingaben
    const s = getComputedStyle(e), inSeite = !!e.closest('#seiten');   // Felder IN der PDF-Seite folgen dem Zoom des Dokuments
    if (inSeite) continue;
    const xRoll = rollt(e, 'x'), yRoll = rollt(e, 'y');
    if (!xRoll && (r.left < -1 || r.right > B + 1)) dazu('angeschnitten', e, 'x ' + Math.round(r.left) + '…' + Math.round(r.right) + ' von ' + B);
    if (!yRoll && fest(e) && (r.top < -1 || r.bottom > H + 1)) dazu('angeschnitten', e, 'y ' + Math.round(r.top) + '…' + Math.round(r.bottom) + ' von ' + H);
    for (const p of eltern(e)) { const c = getComputedStyle(p); if (p === xRoll || p === document.body) break; if (/hidden|clip/.test(c.overflowX)) { const q = p.getBoundingClientRect(); if (r.right > q.right + 2 && r.left < q.right || r.left < q.left - 2 && r.right > q.left) dazu('angeschnitten', e, 'im Kasten ' + name(p)); break; } }
    const auswahl = e.matches('input[type=checkbox],input[type=radio]'), traeger = auswahl ? e.closest('label') : null, m = traeger ? traeger.getBoundingClientRect() : r;
    const imText = e.matches('a') && s.display === 'inline';
    if (!imText && (m.width < 23.5 || m.height < 23.5)) dazu('klein', e, Math.round(m.width * 10) / 10 + '×' + Math.round(m.height * 10) / 10);
    if (e.matches('button,summary,[role=button]') && /hidden|clip/.test(s.overflowX) && s.textOverflow !== 'ellipsis' && e.scrollWidth > e.clientWidth + 2 && e.textContent.trim()) dazu('beschriftung', e, e.scrollWidth + ' in ' + e.clientWidth);
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (x > 0 && x < B && y > 0 && y < H && s.pointerEvents !== 'none') {
      const o = document.elementFromPoint(x, y); if (o && o !== e && !e.contains(o) && !o.contains(e) && !(traeger && traeger.contains(o)) && !(e.labels && [...e.labels].some(l => l.contains(o)))) {
// Ein geöffnetes Blatt/Fenster über der Ansicht (Copilot, Stapel, Dialog) ist gewollt, ein flüchtiger Hinweis auch; gemeldet wird,
        // was ein kleines schwebendes Teil (Werkzeugleiste, runder Knopf) verdeckt.
        let deck = null; for (let p = o; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).position === 'fixed') deck = p;
        if (deck && !deck.contains(e) && !deck.closest('.toast,[role=status]')) { const q = deck.getBoundingClientRect(); const darunter = document.elementsFromPoint(x, y).find(n => !deck.contains(n)); if (q.width * q.height < B * H * 0.15 && darunter && (e.contains(darunter) || traeger?.contains(darunter))) dazu('verdeckt', e, 'von ' + name(deck)); }
      }
    }
  }
  // Text: von einem Knopf überdeckt oder in eine sehr schmale Spalte gequetscht
  const lauf = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const spanne = document.createRange();
  for (let n = lauf.nextNode(); n; n = lauf.nextNode()) {
    const t = n.textContent.trim(), e = n.parentElement; if (t.length < 3 || !e || e.closest('#seiten,script,style,.toast,option') || !sichtbar(e)) continue;
    spanne.selectNodeContents(n); const zeilen = [...spanne.getClientRects()].filter(q => q.width > 1); if (!zeilen.length) continue;
    const oben = new Set(zeilen.map(q => Math.round(q.top / 4))).size, breit = Math.max(...zeilen.map(q => q.width));
    if (oben >= 5 && breit < 90 && t.length > 20) dazu('gequetscht', e, oben + ' Zeilen in ' + Math.round(breit) + ' px: ' + t.slice(0, 24));
    for (const q of zeilen) for (const x of [q.left + 3, q.left + q.width / 2, q.right - 3]) {
      const y = q.top + q.height / 2; if (x < 0 || x >= B || y < 0 || y >= H) continue;
      const o = document.elementFromPoint(x, y), k = o && o.closest('button'); if (!k || k.id === 'cp-stern' || k.contains(e)) continue;   // ✦ darf über Text liegen, nur nicht auf Bedienelementen (Abnahme 2)
      const kasten = e.getBoundingClientRect(); if ((x < kasten.left || x > kasten.right) && getComputedStyle(e).overflowX !== 'visible') continue;   // mit „…“ gekürzter Text
      const naechstes = document.elementsFromPoint(x, y).find(m => !k.contains(m) && !(m.contains(k) && /^(rgba\(.*, 0\)|transparent)$/.test(getComputedStyle(m).backgroundColor))); if (k.closest('.toast') || !naechstes || naechstes !== e && !e.contains(naechstes) && !(x > kasten.right && naechstes.contains(e))) continue;
      const kr = k.getBoundingClientRect(); if (kr.width * kr.height < B * H * 0.15) dazu('text verdeckt', e, 'von ' + name(k) + ': ' + t.slice(0, 24));
    }
  }
  // Text am Rand eines Kastens abgeschnitten, ohne „…“ (z. B. Name im Kopf bei 280 px)
  for (const e of document.querySelectorAll('header *,h1,h2,h3,h1 *,h2 *,h3 *,[class*=kopf] *,[id*=Kopf] *')) {
    if (e.children.length || e.textContent.trim().length < 3 || !sichtbar(e) || e.closest('#seiten,.toast,option')) continue;
    spanne.selectNodeContents(e); const q = spanne.getBoundingClientRect(); if (q.width < 2 || q.top >= H || q.bottom <= 0) continue;
    for (let p = e; p && p !== document.body; p = p.parentElement) { const c = getComputedStyle(p); if (c.textOverflow === 'ellipsis' && c.overflowX !== 'visible') break;
      if (/hidden|clip/.test(c.overflowX)) { const k = p.getBoundingClientRect(); if (k.width > 2 && q.right > k.right + 2) dazu('text abgeschnitten', e, Math.round(q.right - k.right) + ' px: ' + e.textContent.trim().slice(0, 24)); break; } }
  }
  return funde;
}
const schluessel = (ansicht, g, f) => [ansicht, g, f.art, f.was].join(' | ');

async function lauf({ stoerung = null, bekannt = null } = {}) {
  const u = await umgebung(null, WWW ? { www: WWW } : {}), alle = [], ordner = process.env.FOTOS;
  if (ordner) await mkdir(ordner, { recursive: true });
  try {
    await Promise.all(wahl('ANSICHT', Object.keys(ANSICHTEN)).map(async ansicht => {
      const { page, fehler } = await u.seite({ breite: 1280, hoehe: 800, vorher: { wpp_ocr_v1: 'aus' } });
      // Wächter: die App darf im Betrieb nie von selbst neu laden (Eingetipptes wäre weg). Das Zeichen im Fenster überlebt kein Neuladen.
      const geladen = []; page.on('request', q => { if (q.isNavigationRequest() && q.frame() === page.mainFrame()) geladen.push(q.url()); }); page.on('crash', () => geladen.push('Seite abgestürzt'));
      await page.evaluate(() => { window.__probeSeite = true; });
      if (process.env.DROSSEL) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.DROSSEL) });   // langsamer Rechner
      try { await ANSICHTEN[ansicht](page); } catch (e) { throw new Error(`Ansicht ${ansicht}: ${e.message} · neu geladen: ${geladen.join(', ') || 'nein'}`, { cause: e }); }
      await page.waitForTimeout(700);
      if (stoerung) await page.evaluate(stoerung);
      for (const g of wahl('GROESSE', GROESSEN)) {
        const [width, height] = g.split('x').map(Number); await page.setViewportSize({ width, height }); await page.waitForTimeout(650);
        let funde = await page.evaluate(messen);
        // Ein langsamer Rechner ist nach 650 ms noch mitten im Umbau: Funde, die nicht als bekannt gelten, bis zu 6 s nachmessen. Was stehen bleibt, ist ein Mangel.
        for (let i = 0; i < 12 && bekannt && funde.some(f => !bekannt.has(schluessel(ansicht, g, f))); i++) { if (i === 0) console.log(`nachgemessen: ${ansicht} ${g}`); await page.waitForTimeout(500); funde = await page.evaluate(messen); }
        if (geladen.length || !(await page.evaluate(() => window.__probeSeite === true))) funde.push({ art: 'neu geladen', was: 'seite', mass: geladen.join(', ') || 'Zeichen weg' }); for (const f of funde) alle.push({ ansicht, groesse: g, ...f });
        if (ordner && (funde.length || process.env.ALLE_FOTOS)) await page.screenshot({ path: join(ordner, ansicht + '-' + g + '.png') });
      }
      for (const m of fehler) alle.push({ ansicht, groesse: 'alle', art: 'skriptfehler', was: m, mass: '' });
      await page.close();
    }));
  } finally { await u.browser.close(); }
  return alle;
}
/* Je Störung eine Art, die gefunden werden muss */
const STOERUNGEN = [
  ['neu geladen', () => { setTimeout(() => location.reload(), 0); }],
  ['überstand', () => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;top:0;left:0;width:calc(100vw + 60px);height:2px'; document.body.append(d); document.documentElement.style.overflowX = 'visible'; document.body.style.overflowX = 'visible'; }],
  ['angeschnitten', () => { const b = document.createElement('button'); b.id = 'stoer'; b.textContent = 'Knopf'; b.style.cssText = 'position:fixed;z-index:99999;right:-20px;top:40%;width:80px;height:40px'; document.body.append(b); }],
  ['klein', () => { const b = document.createElement('button'); b.id = 'stoer'; b.textContent = 'x'; b.style.cssText = 'position:fixed;z-index:99999;left:40%;top:40%;width:16px;height:16px;padding:0;min-width:0;min-height:0'; document.body.append(b); }],
  ['beschriftung', () => { const b = document.createElement('button'); b.id = 'stoer'; b.textContent = 'Eine viel zu lange Beschriftung'; b.style.cssText = 'position:fixed;z-index:99999;left:30%;top:40%;width:60px;height:40px;overflow:hidden;white-space:nowrap;text-overflow:clip'; document.body.append(b); }],
  ['gequetscht', () => { const b = document.createElement('p'); b.id = 'stoer'; b.textContent = 'Ein langer erklärender Satz in einer viel zu schmalen Spalte'; b.style.cssText = 'position:fixed;z-index:99999;left:30%;top:20%;width:60px'; document.body.append(b); }],
  ['text verdeckt', () => { const b = document.createElement('p'); b.id = 'stoer'; b.textContent = 'Workflow'; b.style.cssText = 'position:fixed;z-index:99998;left:30%;top:40%;margin:0'; const k = document.createElement('button'); k.id = 'deckel'; k.style.cssText = 'position:fixed;z-index:99999;left:calc(30% + 30px);top:calc(40% - 8px);width:60px;height:40px'; document.body.append(b, k); }],
  ['text abgeschnitten', () => { const b = document.createElement('h2'); b.style.cssText = 'position:fixed;z-index:99999;left:30%;top:20%;width:50px;overflow:hidden;white-space:nowrap;margin:0'; const t = document.createElement('span'); t.id = 'stoer'; t.textContent = 'Ein langer Name'; b.append(t); document.body.append(b); }],
  ['verdeckt', () => { for (const [id, z] of [['stoer', 99998], ['deckel', 99999]]) { const b = document.createElement('button'); b.id = id; b.textContent = 'K'; b.style.cssText = 'position:fixed;left:30%;top:40%;width:60px;height:40px;z-index:' + z; document.body.append(b); } }]
];

if (process.argv[1]?.endsWith('test-geraete-layout.mjs')) {
  const datei = join(root, 'tools/native/geraete-layout-bekannt.json');
  // Gemeldete, noch offene Mängel anderer Bausitzungen: { "ansicht | art | was": [Größen] }. Nur kürzen; jeder neue Mangel ist rot.
  const liste = JSON.parse(await readFile(datei, 'utf8')).offen; const bekannt = new Set(Object.entries(liste).flatMap(([k, g]) => { const [a, ...r] = k.split(' | '); return g.map(x => [a, x, ...r].join(' | ')); }));
  let rot = 0;
  if (process.env.GEGENPROBE) {
    process.env.ANSICHT ||= 'bibliothek'; process.env.GROESSE ||= '360x740,975x740';
    const kontrolle = new Set((await lauf()).map(f => schluessel(f.ansicht, f.groesse, f)));
    for (const [art, stoerung] of STOERUNGEN) {
      const neu = (await lauf({ stoerung })).filter(f => !kontrolle.has(schluessel(f.ansicht, f.groesse, f)) && f.art === art && (art === 'überstand' || art === 'neu geladen' || f.was === '#stoer'));
      const gut = neu.length === 2; if (!gut) rot++; console.log((gut ? 'gefangen  ' : 'ENTGANGEN ') + art + ' (' + neu.length + ' von 2 Größen)');
    }
    const wieder = (await lauf()).filter(f => !kontrolle.has(schluessel(f.ansicht, f.groesse, f))); if (wieder.length) rot++; console.log(wieder.length ? 'Kontrolle wacklig ' + JSON.stringify(wieder) : 'Kontrolle: zweimal gleich');
  } else {
    const alle = await lauf({ bekannt }), neu = alle.filter(f => !bekannt.has(schluessel(f.ansicht, f.groesse, f)));
    if (process.env.BERICHT) await writeFile(process.env.BERICHT, JSON.stringify(alle, null, 1));
    const gruppen = new Map(); for (const f of neu) { const k = f.ansicht + ' · ' + f.art + ' · ' + f.was; gruppen.set(k, [...(gruppen.get(k) || []), f.groesse + ' (' + f.mass + ')']); }
    for (const [k, v] of [...gruppen].sort()) console.log('MANGEL ' + k + ': ' + v.slice(0, 5).join(', ') + (v.length > 5 ? ' … ' + v.length + ' Größen' : ''));
    const da = new Set(alle.map(f => schluessel(f.ansicht, f.groesse, f))), voll = !process.env.ANSICHT && !process.env.GROESSE;
    const weg = voll ? Object.keys(liste).filter(k => { const [a, ...r] = k.split(' | '); return !liste[k].some(x => da.has([a, x, ...r].join(' | '))); }) : [];
    for (const k of weg) console.log('ERLEDIGT (aus geraete-layout-bekannt.json streichen): ' + k);
    console.log(`${alle.length} Befunde, davon ${alle.length - neu.length} bekannt, ${neu.length} neu`); rot = neu.length;
  }
  process.exit(rot ? 1 : 0);
}
