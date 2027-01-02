// Gegenprobe zum Video-Handbuch (test-video-handbuch.mjs, test-video-in-app.mjs): jede Sabotage muss ROT werden, die Kontrolle grün bleiben. Vier Fälle zugleich.
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, writeFile, symlink, rm, copyFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
const WWW = join(root, 'www'), B = 'pro-video-handbuch.js', C = 'pro-video-handbuch.css', A = 'native/native-video-handbuch.js';
const FAELLE = [
  { name: 'Kontrolle Baustein', ort: 'b', gruen: true }, { name: 'Kontrolle App', ort: 'a', gruen: true },
  { name: 'lädt die Liste schon beim Start', ort: 'b', datei: B, alt: 'return { kamera, kameraFuer,', neu: 'holen().catch(() => {}); return { kamera, kameraFuer,' },
  { name: 'nur ein Abschnitt, die anderen Kapitel fehlen', ort: 'b', datei: B, alt: "if (kennung) u.searchParams.set('kapitel', kennung);", neu: "if (kennung) { u.searchParams.set('kapitel', kennung); if (imRahmen) u.searchParams.set('abschnitt', '1'); }" },
  { name: 'beginnt immer von vorn', ort: 'b', datei: B, alt: "abspielen(w.kennungen.map(x => liste.kapitel.find(k => k.id === x)).find(Boolean) || { id: '' });", neu: "abspielen({ id: '' });" },
  { name: 'Datenmenge steht nicht da', ort: 'b', datei: B, alt: "el('span', 'fpv-menge', t('menge', { m: liste.mb })), ", neu: '' },
  { name: 'die gezogene Größe geht verloren', ort: 'b', datei: B, alt: "if (breite) { f.style.width = breite + 'px'; f.classList.add('fpv-weit'); }", neu: '' },
  { name: 'gezogen über den Rand', ort: 'b', datei: B, alt: 'Math.min(r.width + d, weit)', neu: 'r.width + d' },
  { name: 'Fenster hinter der Taskleiste (Familienakte: --unten-frei)', ort: 'b', datei: C, alt: 'var(--sicher-unten, var(--unten-frei, env(safe-area-inset-bottom, 0px)))', neu: 'var(--sicher-unten, 0px)' },
  { name: 'am Handy unten statt oben', ort: 'b', datei: C, alt: 'top: max(var(--fpv-oben, 0px), calc(.375rem + var(--sicher-oben, env(safe-area-inset-top, 0px)))); bottom: auto;', neu: '' },
  { name: 'am Handy auf dem Kopf der App', ort: 'b', datei: B, alt: 'if (k && k + h <= innerHeight - 8)', neu: 'if (false)' },
  { name: 'groß ohne Kapitelreihe', ort: 'b', datei: C, alt: ', calc((100vh - 7.5rem - 100px) * 16 / 9));', neu: ');' },
  { name: 'Rahmen ohne „credentialless“', ort: 'b', datei: B, alt: "r.setAttribute('credentialless', '');", neu: '' },
  { name: 'Rahmen darf die App wegleiten', ort: 'b', datei: B, alt: "allow-scripts allow-same-origin", neu: "allow-scripts allow-top-navigation allow-same-origin" },
  { name: 'Vorspann und Abspann in der Liste', ort: 'b', datei: B, alt: "NICHT = ['titel', 'schluss'];", neu: 'NICHT = [];' },
  { name: 'nimmt die große Fassung', ort: 'b', datei: B, alt: 'sort((a, b) => a.groesse - b.groesse)[0]', neu: 'sort((a, b) => b.groesse - a.groesse)[0]' },
  { name: 'Datenmenge ohne den Teil im Voraus', ort: 'b', datei: B, alt: '|| (nach && a >= bis)) summe', neu: ') summe' },
  { name: 'keine Frist beim Laden der Liste', ort: 'b', datei: B, alt: 'w = setTimeout(() => ab.abort(), o.frist || FRIST);', neu: 'w = 0;' },
  { name: 'kein Hinweis, wenn kein Bild kommt', ort: 'b', datei: B, alt: "hinweis.textContent = t('langsam');", neu: ';' },
  { name: 'Nachricht von überall zählt', ort: 'b', datei: B, alt: 'ev.source !== r.contentWindow || ev.origin !== new URL(basis).origin ||', neu: '' },
  { name: 'ohne Internet steht nur „lässt sich nicht laden“', ort: 'b', datei: B, alt: "if (fenster === w) w.rumpf.replaceChildren(meldung(t(navigator.onLine === false ? 'offline' : 'fehler')", neu: "if (fenster === w) w.rumpf.replaceChildren(meldung(t('fehler')" },
  { name: 'toter Rahmen, wenn der Browser ihn nicht kann', ort: 'b', datei: B, alt: 'if (!rahmenGeht())', neu: 'if (false)' },
  { name: 'Titel als HTML', ort: 'b', datei: B, alt: "const n = el('span', 'fpv-titel', k.titel);", neu: "const n = el('span', 'fpv-titel'); n.innerHTML = k.titel;" },
  { name: 'Fenster ragt heraus', ort: 'b', datei: C, alt: 'width: min(25rem, calc(100vw - 1.5rem));', neu: 'width: 90rem;' },
  { name: 'Kapitelreihe abgeschnitten (Höhe wie in Fassung 2)', ort: 'b', datei: C, alt: 'height: min(calc(56.25cqw + 100px), var(--_hoechst));', neu: 'height: min(calc(56.25cqw + 2.5rem), var(--_hoechst));' },
  { name: 'Kamera zu klein', ort: 'b', datei: C, alt: 'width: 1.5rem; height: 1.5rem; min-width: 24px; min-height: 24px;', neu: 'width: 1rem; height: 1rem;' },
  { name: 'Fokus geht verloren', ort: 'b', datei: B, alt: 'v.focus({ preventScroll: true }); zeigen();', neu: 'zeigen();' },
  { name: 'das alte Erklärvideo bleibt in der Hilfe', ort: 'a', datei: A, alt: "if (davor?.matches('p.hinweis')) davor.remove(); web?.remove(); reihe.replaceWith(neu);", neu: 'reihe.after(neu);' },
  { name: 'Werkzeug zählt nicht', ort: 'a', datei: A, alt: 'GRUPPE[window.WPPDokument?.leisteOffen?.()] ||', neu: '' },
  { name: 'Copilot zählt nicht', ort: 'a', datei: A, alt: "window.WPPCopilot?.zustand?.auf ? ['copilot', ...k.filter(x => x !== 'copilot')] : k", neu: 'k' },
  { name: 'Scanner ohne Kamera', ort: 'a', datei: A, alt: "z.after(V.kameraFuer(['scannen']));", neu: ';' },
  { name: 'Stapel ohne Kamera', ort: 'a', datei: A, alt: 'if (z && z.previousElementSibling !== k) z.before(k);', neu: '' },
  { name: 'Android-Zurück schließt nicht', ort: 'a', datei: A, alt: 'nav.back = () => V.zu() || davor();', neu: '' },
  { name: 'Einstellungen: Kamera in jedem Abschnitt', ort: 'a', datei: 'native/native-einstellungen.js', alt: "['ablage', 'sicherung'].includes(gebaut.offen) ? ['tresor'] : []", neu: "true ? ['tresor'] : []" },
  { name: 'Demo: Kamera und DEMO-Zeichen schieben sich endlos weg', ort: 'a', datei: 'native/native-video-handbuch.js', alt: 'if (vor ? vor.nextElementSibling !== k : k.parentNode !== z)', neu: 'if (z.lastElementChild !== k) { z.append(k); return; } if (false)' },
  { name: 'Kachel öffnet das alte Video', ort: 'a', datei: 'native/native-bibliothek.js', alt: 'tun: () => window.WPPVideoHandbuch.alle()', neu: "tun: () => klick($('btnVideo'))" },
].filter(f => !process.env.NUR_FALL || f.name.includes(process.env.NUR_FALL));
let gefangen = 0, durch = 0, tot = 0;
async function einer(f) {
  const quelle = f.ort === 'b' ? join(root, 'native', f.datei || B) : join(WWW, f.datei || A), alt = await readFile(quelle, 'utf8'); if (f.alt && alt.split(f.alt).length !== 2) { tot++; console.log('TOT   ' + f.name); return; }
  const neu = f.alt ? alt.replace(f.alt, () => f.neu) : alt, ziel = await mkdtemp(join(tmpdir(), 'wpp-vh-gp-')); let args, env;
  if (f.ort === 'b') { for (const x of [B, C]) await copyFile(join(root, 'native', x), join(ziel, x)); await writeFile(join(ziel, f.datei || B), neu); args = [join(root, 'tools/native/test-video-handbuch.mjs')]; env = { BAUSTEIN: ziel }; }
  else { for (const e of await readdir(WWW)) if (e !== 'native') await symlink(join(WWW, e), join(ziel, e)); await mkdir(join(ziel, 'native')); for (const e of await readdir(join(WWW, 'native'))) if ('native/' + e !== (f.datei || A)) await symlink(join(WWW, 'native', e), join(ziel, 'native', e)); await writeFile(join(ziel, f.datei || A), neu); args = ['--test', '--test-reporter=tap', join(root, 'tools/native/test-video-in-app.mjs')]; env = { WWW: ziel }; }
  const k = spawn(process.execPath, args, { env: { ...process.env, ...env }, timeout: 240000 }); let aus = ''; k.stdout.on('data', d => aus += d); k.stderr.on('data', d => aus += d); const code = await new Promise(g => k.on('close', g)); await rm(ziel, { recursive: true, force: true });
  const grund = (aus.match(/✗ ROT: (.{0,90})/) || aus.match(/^\s+not ok \d+ - (.{0,90})/m) || [])[1] || '';
  if (f.gruen) { if (code) { durch++; console.log('KONTROLLE ROT ' + f.name + ': ' + grund); } else console.log('grün  ' + f.name); } else if (code && grund) { gefangen++; console.log('ROT   ' + f.name + ' — ' + grund); } else { durch++; console.log('DURCHGERUTSCHT ' + f.name + (code ? ' (ohne Grund)' : '')); }
}
const schlange = [...FAELLE]; await Promise.all([1, 2, 3, 4].map(async () => { while (schlange.length) await einer(schlange.shift()); }));
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`); process.exit(durch || tot ? 1 : 0);
