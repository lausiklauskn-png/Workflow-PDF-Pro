// Gegenprobe zu tools/native/test-karten.mjs: jede Sabotage muss die Probe ROT machen; die Kontrolle (unverändertes Bündel) muss grün sein.
// NUR_FALL="…" fährt nur Fälle, deren Name das enthält.
import { grundVon } from './gp-grund.mjs';
import {spawnSync} from 'node:child_process';
import {mkdtemp,readdir,readFile,writeFile,symlink,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {root} from './prepare-web.mjs';
const WWW=join(root,'www'),JS='native/native-karten.js',CSS='native/native-karten.css',BJS='native/native-bibliothek.js',BCSS='native/native-bibliothek.css',CP='native/pro-copilot.js',CPC='native/pro-copilot.css';
const FAELLE=[
  { name: 'Kontrolle: unverändert grün', teil: 'ABCDEFGHIJKLMNOPQR', gruen: true },
  { name: 'große Karten wie 1.0.30', teil: 'A', datei: CSS, alt: 'grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr));', neu: 'grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));' },
  { name: 'ganzer Schirm bleibt 1200 px schmal', teil: 'A', datei: CSS, alt: 'html.wpp-neu #sc-bib { max-width: 128rem; padding-bottom: 4.5rem; }', neu: '' },
  { name: '„0 Felder“ wieder unter dem Bild', teil: 'B', datei: CSS, alt: 'html.wpp-neu #dokGitter .dok-info > .dok-meta:not(.wpp-dok-zeile):not(.wpp-dok-brief),', neu: '' },
  { name: 'Frist nicht an der Kachel', teil: 'B', datei: JS, alt: "s >= 2 ? t('stufe' + Math.min(3, s)) : ''].filter(Boolean).join(' · ') || '–'", neu: "''].filter(Boolean).join(' · ') || '–'" },
  { name: 'Absender breiter als die Kachel', teil: 'B', datei: CSS, alt: 'line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin: 0; }', neu: 'line-height: 1.3; white-space: nowrap; width: max-content; margin: 0; }' },
  { name: '⚠ ohne Wirkung', teil: 'C', datei: JS, alt: "(k.querySelector('.dok-pruefung[data-pruefung=\"warnung\"]') || k.querySelector('[data-pdf-rest]'))?.click();", neu: '' },
  { name: '⚠ unter 24 px', teil: 'C', datei: CSS, alt: 'z-index: 2; width: 1.625rem; height: 1.625rem; padding: 0; margin: 0;', neu: 'z-index: 2; width: 1.25rem; height: 1.25rem; padding: 0; margin: 0;' },
  { name: 'Handy: ⚠ auf dem Namen', teil: 'C', datei: CSS, alt: '  html.wpp-neu #dokGitter > .dok:has(> .wpp-dok-warn) .dok-info { padding-inline-end: 5.875rem; }', neu: '' },
  { name: 'Kachel wächst sofort', teil: 'D', datei: JS, alt: 'VERZUG = 200,', neu: 'VERZUG = 0,' },
  { name: 'große Kachel nur aus dem kleinen Bild', teil: 'D', datei: JS, alt: "i.src = e.url; i.dataset.scharf = 'ja';", neu: "i.dataset.scharf = 'ja';" },
  { name: 'Raster verschiebt sich', teil: 'D', datei: JS, alt: "k.style.marginBottom = (a.height - h) + 'px';", neu: '' },
  { name: 'große Kachel ragt aus dem Fenster', teil: 'D', datei: JS, alt: 'Math.max(rand, Math.min(a.left + a.width / 2 - b / 2, innerWidth - rand - b))', neu: '(a.left + a.width / 2 - b / 2)' },
  { name: 'unterste Reihe ragt hinaus', teil: 'D', datei: JS, alt: 'Math.max(rand + leiste, Math.min(a.top + a.height / 2 - h / 2, innerHeight - rand - h))', neu: '(a.top + a.height / 2 - h / 2)' },
  { name: 'gemessen, während sie schon wächst (Lage falsch)', teil: 'D', datei: JS, alt: "k.classList.add('wpp-gross', 'wpp-still');", neu: "k.classList.add('wpp-gross');" },
  { name: 'klappt auf dem Weg zu „⋯“ zu', teil: 'D', datei: JS, alt: 'V.el.contains(ev.target) || inKarte(V.el, x, y) || tippt(V.el)', neu: 'V.ziel0 === ev.target' },
  { name: 'bleibt beim Verlassen groß', teil: 'D', datei: JS, alt: '|| tippt(V.el)) return; klein(); }', neu: '|| tippt(V.el)) return; return; }' },
  { name: 'große Kachel unter den Nachbarn', teil: 'D', datei: CSS, alt: 'overflow: hidden; z-index: 40;', neu: 'overflow: hidden; z-index: 0;' },
  { name: 'bleibt beim Rollen groß', teil: 'D', datei: JS, alt: "&& !tippt(V.el)) klein(); }, { passive: true, capture: true });", neu: "&& false) klein(); }, { passive: true, capture: true });" },
  { name: 'Bewegung trotz „weniger Bewegung“', teil: 'D', datei: CSS, alt: '@media (prefers-reduced-motion: no-preference) {\n  .dok.wpp-gross', neu: '@media all {\n  .dok.wpp-gross' },
  { name: 'Löschfrage unter der großen Kachel / Kachel bleibt', teil: 'K', datei: JS, alt: "} else if (dialogOffen() || document.body.classList.contains('zieht') ||", neu: '} else if (' },
  { name: 'nach dem Neuzeichnen klein', teil: 'K', datei: JS, alt: 'if (k && $(\'sc-bib\')?.classList.contains(\'on\')) gross(k, art, true);', neu: '' },
  { name: 'Leertaste öffnet statt zu vergrößern', teil: 'K', datei: JS, alt: "if (!leer(ev)) return; ev.preventDefault();", neu: 'return;' },
  { name: '„Vergrößern“ ohne Wirkung', teil: 'K', datei: JS, alt: "v.addEventListener('click', () => gross(k, 'fest'));", neu: '' },
  { name: 'schließender Tipp öffnet das Dokument daneben', teil: 'K', datei: JS, alt: 'V.schluck = Date.now();', neu: '' },
  { name: 'Handy: Tipp auf das Bild öffnet sofort', teil: 'L', datei: JS, alt: "ev.preventDefault(); ev.stopImmediatePropagation(); gross(k, 'fest');", neu: '' },
  { name: 'Handy: Tipp daneben schließt nicht', teil: 'L', datei: JS, alt: 'if (!k || k.contains(ev.target) || dialogOffen()) return; klein();', neu: 'if (!k || k.contains(ev.target) || dialogOffen()) return;' },
  { name: '✦ springt in Hinweis oder Text (Kacheln als Hindernis)', teil: 'M', datei: CP, alt: 'if (!g) return document.querySelectorAll(sel);', neu: 'return document.querySelectorAll(sel);' },
  { name: 'letzte Reihe liegt unter ✦', teil: 'M', datei: CSS, alt: 'max-width: 128rem; padding-bottom: 4.5rem; }', neu: 'max-width: 128rem; padding-bottom: 0; } .rechtfuss, .rechtfuss-zeile { display: none; }' },
  { name: 'Handy: „⋯“ nicht am Zeilenrand', teil: 'N', datei: CSS, alt: 'right: auto; inset-inline-end: .125rem;', neu: 'right: auto; inset-inline-end: 1.75rem;' },
  { name: 'Handy: ✦ zu hoch für die Lücke', teil: 'N', datei: CPC, alt: 'width: 2rem; height: 2rem; padding: 0; } }', neu: 'width: 2rem; padding: 0; } }' },
  { name: 'Handy: ✦ springt schon beim Rollen', teil: 'N', datei: CP, alt: 'if (!rollt) versatz = inDieLuecke(b);', neu: 'versatz = inDieLuecke(b);' },
  { name: 'Handy: Name endet früh vor dem Kreis', teil: 'N', datei: CSS, alt: 'padding-inline: .625rem 4rem; }', neu: 'padding-inline: .625rem 5.75rem; }' },
  { name: 'Handy: lange Wörter ohne Silbentrennung', teil: 'N', datei: JS, alt: "attr(name, 'lang', 'de');", neu: '' },
  { name: 'Handy: ✦ rückt nicht in die Lücke', teil: 'N', datei: CP, alt: "if (!document.querySelector('#sc-bib.on') ||", neu: "if (true ||" },
  { name: 'niedriges Fenster: ✦ weicht auf „Später“ aus', teil: 'R', datei: CP, alt: 'const H = [...Q, ...hindernisse()],', neu: 'const H = [...Q],' },
  { name: 'niedriges Fenster, breite Schrift: ✦ springt nach oben', teil: 'R', datei: CP, alt: '? 125 : Infinity; let weit', neu: '? Infinity : Infinity; let weit' },
  { name: 'Tablet und Klapphandy: ✦ liegt auf „⋯“', teil: 'R', datei: CP, alt: "if (!document.querySelector('#sc-bib.on') ||", neu: "if (innerWidth > 600 || !document.querySelector('#sc-bib.on') ||" },
  { name: '✦ über dem Sortier-Menü', teil: 'M', datei: BJS, alt: "classList.toggle('wpp-menue-offen', !!menue && !menue.hidden)", neu: "classList.remove('wpp-menue-offen')" },
  { name: 'Handy: auf „⋯“ losgelassen bleibt ✦ darauf liegen', teil: 'N', datei: CP, alt: 'schreib(KNOPF, knopfLage); knopfEinpassen();', neu: 'schreib(KNOPF, knopfLage);' },
  { name: 'Kachel breiter als die Seite (210/260)', teil: 'O', datei: CSS, alt: 'aspect-ratio: 210 / 297;', neu: 'aspect-ratio: 210 / 260;' },
  { name: 'große Kachel mindestens 300 px breit', teil: 'P', datei: JS, alt: 'MIN_BREIT = 184', neu: 'MIN_BREIT = 300' },
  { name: 'große Kachel rechnet mit fester Fußhöhe', teil: 'P', datei: JS, alt: 'for (let i = 0; i < 3; i++) masse(', neu: 'for (let i = 0; i < 0; i++) masse(' },
  { name: 'Sicherungs-Hinweis am Handy wieder hoch', teil: 'Q', datei: BJS, alt: 'toastLage(); sichKurz();', neu: 'toastLage();' },
  { name: '„Auch nach Bedeutung suchen?“ lang am Handy', teil: 'Q', datei: BCSS, alt: '.wpp-bed-angebot.wpp-schmal .wpp-bed-lang { display: none; }', neu: '' },
  { name: '„Einschalten · 135 MB“ am Handy zu breit für eine Zeile', teil: 'Q', datei: BCSS, alt: '  .wpp-bed-angebot.wpp-schmal :is(.wpp-bed-ja, .wpp-bed-nein) { padding: 0 .25rem; font-size: .6875rem; }', neu: '  .wpp-bed-angebot.wpp-schmal :is(.wpp-bed-ja, .wpp-bed-nein) { padding: 0 1rem; }' },
  { name: 'Trefferzahl auf dem Namen', teil: 'Q', datei: CSS, alt: '.dok-name { padding-inline-end: 3rem; }', neu: '.dok-name { padding-inline-end: 0; }' },
  { name: 'Querseite am Handy abgeschnitten', teil: 'O', datei: CSS, alt: 'border-radius: 3px; background-size: contain; }', neu: 'border-radius: 3px; background-size: cover; }' },
  { name: 'Querseite am Tablet abgeschnitten', teil: 'O', datei: CSS, alt: '0 0; background-size: contain; }', neu: '0 0; background-size: cover; }' },
  { name: 'Menü breit wie der alte Kasten', teil: 'G', datei: BJS, alt: 'Math.min(r.width >= 184 ? r.width : 192, innerWidth - 16)', neu: 'Math.min(344, innerWidth - 16)' },
  { name: 'Menü ohne Haken', teil: 'G', datei: BJS, alt: "an ? '✓' : ''", neu: "''" },
  { name: 'Tipp wählt, schließt aber nicht', teil: 'G', datei: BJS, alt: 'sortZu(true); if (w &&', neu: 'if (w &&' },
  { name: '„Datum“ öffnet still den Kalender des Kerns', teil: 'G', datei: BJS, alt: 'w.EINST.sortierung = k; w.einstSpeichern(); neuSortiert();', neu: "const s2 = sortBox().querySelector('[data-sort]'); s2.value = k; s2.dispatchEvent(new Event('change'));" },
  { name: 'Menü ohne Pfeiltasten', teil: 'G', datei: BJS, alt: "ev.key === 'ArrowUp' ?", neu: "ev.key === 'Aus' ?" },
  { name: 'Datumsfeld wirkt leer', teil: 'G', datei: BJS, alt: "[d, m, j.slice(2)].join(eng ? '/' : '.') : mt('leer')", neu: "[d, m, j.slice(2)].join(eng ? '/' : '.') : ''" },
  { name: 'Datumsfeld ohne vollen Namen für Vorleser', teil: 'G', datei: BJS, alt: "e.setAttribute('aria-label', mt(k + 'Lang'));", neu: '' },
  { name: 'kein Punkt bei gesetztem Zeitraum', teil: 'G', datei: BCSS, alt: '.wpp-sort-chip.wpp-gefiltert::after {', neu: '.wpp-nie::after {' },
  { name: '„Thema“ ohne Themen', teil: 'G', datei: BJS, alt: 'if (th.length || S.thema) {', neu: 'if (true) {' },
  { name: 'Auswahl-Kreis wieder ein leerer Fleck', teil: 'K', datei: CSS, alt: '> .dok-haken:empty::before { content: "✓";', neu: '> .dok-haken:empty::before {' },
  { name: 'Esc lässt die Kachel groß', teil: 'K', datei: JS, alt: "k.querySelector('.wpp-dok-mehr')?.focus(); } else klein(); });", neu: "k.querySelector('.wpp-dok-mehr')?.focus(); } });" },
  { name: 'Reihen springen beim „⋯“', teil: 'E', datei: CSS, alt: '.dok.wpp-auf > .wpp-dok-blatt { position: absolute; width: 16rem;', neu: '.dok.wpp-auf > .wpp-dok-blatt { width: auto;' },
  { name: 'Blatt klappt immer nach unten', teil: 'E', datei: JS, alt: 'if (r.bottom + 4 + h > innerHeight - 8 && r.bottom - 34 - h > 8)', neu: 'if (false)' },
  { name: 'Tipp daneben schließt das Blatt nicht', teil: 'E', datei: JS, alt: "document.addEventListener('pointerdown', ev => { const k = offeneKarte();", neu: "document.addEventListener('pointerdown-aus', ev => { const k = offeneKarte();" },
  { name: 'Kopf und Leiste rollen nach einer Bildschirmhöhe weg (Kern)', teil: 'F', datei: CSS, alt: 'html.wpp-neu body:has(#sc-bib.on) { height: auto; min-height: 100%; }', neu: '' },
  { name: 'Auswahl-Leiste unter dem Kopf (1.0.30)', teil: 'F', datei: CSS, alt: 'top: calc(var(--wpp-kopf-h, 3rem) + .25rem); z-index: 20;', neu: 'top: 0; z-index: 5;' },
  { name: 'Auswahl-Leiste zweizeilig', teil: 'F', datei: CSS, alt: 'z-index: 20; display: flex; flex-wrap: nowrap;', neu: 'z-index: 20; display: flex; flex-wrap: wrap; max-width: 20rem;' },
  { name: 'Auswahl-Leiste gibt nicht nach (CI: 9 px über)', teil: 'F', datei: CSS, ersetze: [['gap: .125rem; padding-inline: .25rem; font-size: .75rem; }', '}'], ['html.wpp-neu .wahl-leiste .knopf { padding: 0 .25rem; font-size: .75rem; }', ''], ['flex: 0 1 2.125rem; min-width: 1.5rem; padding: 0; }', 'flex: 0 0 2.125rem; padding: 0; }']] },
  { name: 'Erklärsatz steht in der Leiste', teil: 'F', datei: CSS, alt: 'html.wpp-neu .wahl-leiste .wahl-tipp { display: none; }', neu: '' },
  { name: '„Prüfen (0)“ steht da', teil: 'F', datei: JS, alt: 'if (!z) { if (b) b.remove(); continue; }', neu: '' },
  { name: 'zweite Leiste „für die Auswahl“', teil: 'F', datei: BCSS, alt: '[data-pruef-alle-ende])) { display: none !important; }', neu: '[data-pruef-alle-ende], [data-arbeit-wahl])) { display: none !important; }' },
  { name: '„Prüfen (1)“ ohne Wirkung', teil: 'F', datei: JS, alt: "document.querySelector('#pruefAlle ' + sel)?.click()", neu: 'void 0' },
  { name: 'Pfeil wieder rechts', teil: 'G', datei: BJS, alt: 's.append(sortPfeil, sortChip);', neu: 's.append(sortChip, sortPfeil);' },
  { name: 'langes Wort in der Pille', teil: 'G', datei: BJS, alt: "SORT_WORT[sel.value]?.[idx()] || ", neu: '' },
  { name: 'Foto-Filter bleibt nach dem Start an', teil: 'H', datei: JS, alt: 'if (B.filterAn()) { B.filterSetzen(false); return; }', neu: '' },
  { name: 'leerer Zustand sagt nicht, dass alles da ist', teil: 'H', datei: JS, alt: 'leer.replaceChildren(', neu: 'void (' },
  { name: 'kein Hinweis bei eingeschaltetem Filter', teil: 'H', datei: JS, alt: 'versteckt(filterChip, !an || !!leer);', neu: 'versteckt(filterChip, true);' },
  { name: '✦ rechnet beim Rollen über alle Kacheln', teil: 'I', datei: CP, alt: 'if (!g) return document.querySelectorAll(sel);', neu: 'return document.querySelectorAll(sel);' },
  { name: 'Kachelzeile nur deutsch', teil: 'J', datei: JS, alt: "kurz: ['{n} S.', '{n} p.', '{n} с.', '{n} ص']", neu: "kurz: ['{n} S.']" },
];
const echt=['index.html',JS,CSS,BJS,BCSS,CP,CPC];
async function kopie(f){const ziel=await mkdtemp(join(tmpdir(),'wpp-ka-gp-'));for(const e of await readdir(WWW))if(e!=='native'&&e!=='index.html')await symlink(join(WWW,e),join(ziel,e));await mkdir(join(ziel,'native'));
  for(const e of await readdir(join(WWW,'native')))if(!echt.includes('native/'+e))await symlink(join(WWW,'native',e),join(ziel,'native',e));
  for(const rel of echt){let s=await readFile(join(WWW,rel),'utf8');if(rel===f.datei)for(const [alt,neu] of f.ersetze||[[f.alt,f.neu]]){const v=s;s=s.replace(alt,()=>neu);if(s===v)throw new Error('toter Anker');}await writeFile(join(ziel,rel),s);}return ziel;}
const nur=process.env.NUR_FALL||'';let gefangen=0,durch=0,tot=0;
for(const f of FAELLE.filter(x=>!nur||x.name.includes(nur))){let ziel;try{ziel=await kopie(f);}catch(e){console.log('TOT  ',f.name,'—',e.message);tot++;continue;}
  const r=spawnSync(process.execPath,['--test','--test-reporter=tap',join(root,'tools/native/test-karten.mjs')],{env:{...process.env,WWW:ziel,FOTOS:'',TEIL:f.teil},encoding:'utf8',timeout:f.gruen?1500000:600000}),rot=r.status!==0,grund=rot?grundVon(r):'';
  if(f.gruen){console.log(rot?'ROT  ':'GRÜN ',f.name,rot?'— '+grund:'');if(rot)durch++;}else if(rot){gefangen++;console.log('ROT  ',f.name,'— gefangen:',grund.slice(0,140));}else{durch++;console.log('GRÜN ',f.name,'— DURCHGERUTSCHT');}
  await rm(ziel,{recursive:true,force:true});}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`);process.exit(durch||tot?1:0);
