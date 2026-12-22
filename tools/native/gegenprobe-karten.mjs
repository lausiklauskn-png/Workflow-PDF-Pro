// Gegenprobe zu tools/native/test-karten.mjs: jede Sabotage muss die Probe ROT machen; die Kontrolle (unverändertes Bündel) muss grün sein.
// NUR_FALL="…" fährt nur Fälle, deren Name das enthält.
import {spawnSync} from 'node:child_process';
import {mkdtemp,readdir,readFile,writeFile,symlink,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {root} from './prepare-web.mjs';
const WWW=join(root,'www'),JS='native/native-karten.js',CSS='native/native-karten.css',BJS='native/native-bibliothek.js',BCSS='native/native-bibliothek.css',CP='native/pro-copilot.js';
const FAELLE=[
  { name: 'Kontrolle: unverändert grün', teil: 'ABCDEFGHIJ', gruen: true },
  { name: 'große Karten wie 1.0.30', teil: 'A', datei: CSS, alt: 'grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr));', neu: 'grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));' },
  { name: 'ganzer Schirm bleibt 1200 px schmal', teil: 'A', datei: CSS, alt: 'html.wpp-neu #sc-bib { max-width: 128rem; }', neu: '' },
  { name: '„0 Felder“ wieder unter dem Bild', teil: 'B', datei: CSS, alt: 'html.wpp-neu #dokGitter .dok-info > .dok-meta:not(.wpp-dok-zeile):not(.wpp-dok-brief),', neu: '' },
  { name: 'Frist nicht an der Kachel', teil: 'B', datei: JS, alt: "s >= 2 ? t('stufe' + Math.min(3, s)) : ''].filter(Boolean).join(' · ') || '–'", neu: "''].filter(Boolean).join(' · ') || '–'" },
  { name: 'Absender breiter als die Kachel', teil: 'B', datei: CSS, alt: 'line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin: 0; }', neu: 'line-height: 1.3; white-space: nowrap; width: max-content; margin: 0; }' },
  { name: '⚠ ohne Wirkung', teil: 'C', datei: JS, alt: "k.querySelector('.dok-pruefung[data-pruefung=\"warnung\"]')?.click();", neu: '' },
  { name: '⚠ unter 24 px', teil: 'C', datei: CSS, alt: 'z-index: 2; width: 1.625rem; height: 1.625rem; padding: 0; margin: 0;', neu: 'z-index: 2; width: 1.25rem; height: 1.25rem; padding: 0; margin: 0;' },
  { name: 'Handy: ⚠ auf dem Namen', teil: 'C', datei: CSS, alt: '  html.wpp-neu #dokGitter > .dok:has(> .wpp-dok-warn) .dok-info { padding-right: 6.25rem; }', neu: '' },
  { name: 'Vorschau sofort', teil: 'D', datei: JS, alt: 'const VERZUG = 350,', neu: 'const VERZUG = 0,' },
  { name: 'Vorschau nur aus dem kleinen Bild', teil: 'D', datei: JS, alt: "i.src = e.url; i.dataset.scharf = 'ja';", neu: "i.dataset.scharf = 'ja';" },
  { name: 'Vorschau liegt über der Kachel', teil: 'D', datei: JS, alt: 'rechts >= links ? r.right + rand : r.left - rand - b', neu: 'rechts >= links ? r.left + rand : r.left - rand' },
  { name: 'Vorschau ragt aus dem Bild', teil: 'D', datei: JS, alt: 'Math.max(rand, Math.min(r.top + r.height / 2 - eh / 2, innerHeight - eh - rand))', neu: 'r.top + r.height / 2 - eh / 2' },
  { name: 'Vorschau bleibt beim Rollen stehen', teil: 'D', datei: JS, alt: "addEventListener('scroll', vorschauWeg, { passive: true, capture: true });", neu: '' },
  { name: 'Vorschau bleibt beim Klick stehen', teil: 'D', datei: JS, alt: 'const k = V.karte; vorschauWeg(); V.karte = k;', neu: '' , ersetze: [['const k = V.karte; vorschauWeg(); V.karte = k;', ''], ['if (V.karte && !V.karte.isConnected) vorschauWeg();', '']] },
  { name: 'Reihen springen beim „⋯“', teil: 'E', datei: CSS, alt: '.dok.wpp-auf > .wpp-dok-blatt { position: absolute; width: 16rem;', neu: '.dok.wpp-auf > .wpp-dok-blatt { width: auto;' },
  { name: 'Blatt klappt immer nach unten', teil: 'E', datei: JS, alt: 'if (r.bottom + 4 + h > innerHeight - 8 && r.bottom - 34 - h > 8)', neu: 'if (false)' },
  { name: 'Blatt ohne Vorschau', teil: 'E', datei: JS, alt: "v.addEventListener('click', () => vorschauGross(k.dataset.id));", neu: '' },
  { name: 'Tipp daneben schließt das Blatt nicht', teil: 'E', datei: JS, alt: "document.addEventListener('pointerdown', ev => { const k = offeneKarte();", neu: "document.addEventListener('pointerdown-aus', ev => { const k = offeneKarte();" },
  { name: 'Kopf und Leiste rollen nach einer Bildschirmhöhe weg (Kern)', teil: 'F', datei: CSS, alt: 'html.wpp-neu body:has(#sc-bib.on) { height: auto; min-height: 100%; }', neu: '' },
  { name: 'Auswahl-Leiste unter dem Kopf (1.0.30)', teil: 'F', datei: CSS, alt: 'top: calc(var(--wpp-kopf-h, 3rem) + .25rem); z-index: 20;', neu: 'top: 0; z-index: 5;' },
  { name: 'Auswahl-Leiste zweizeilig', teil: 'F', datei: CSS, alt: 'z-index: 20; display: flex; flex-wrap: nowrap;', neu: 'z-index: 20; display: flex; flex-wrap: wrap; max-width: 20rem;' },
  { name: 'Erklärsatz steht in der Leiste', teil: 'F', datei: CSS, alt: 'html.wpp-neu .wahl-leiste .wahl-tipp { display: none; }', neu: '' },
  { name: '„Prüfen (0)“ steht da', teil: 'F', datei: JS, alt: 'if (!z) { if (b) b.remove(); continue; }', neu: '' },
  { name: 'zweite Leiste „für die Auswahl“', teil: 'F', datei: BCSS, alt: '[data-pruef-alle-ende])) { display: none !important; }', neu: '[data-pruef-alle-ende], [data-arbeit-wahl])) { display: none !important; }' },
  { name: '„Prüfen (1)“ ohne Wirkung', teil: 'F', datei: JS, alt: "document.querySelector('#pruefAlle ' + sel)?.click()", neu: 'void 0' },
  { name: 'Pfeil wieder rechts', teil: 'G', datei: BJS, alt: 's.append(sortPfeil, sortChip);', neu: 's.append(sortChip, sortPfeil);' },
  { name: 'langes Wort in der Pille', teil: 'G', datei: BJS, alt: "SORT_WORT[sel.value]?.[idx()] || ", neu: '' },
  { name: 'Kasten nicht in einer Flucht', teil: 'G', datei: BCSS, alt: 'grid-template-columns: minmax(0, 1fr) 12rem;', neu: 'grid-template-columns: auto minmax(0, 1fr);' },
  { name: 'Datumsfeld wirkt leer', teil: 'G', datei: BCSS, alt: '.wpp-sk-datum.wpp-sk-ohne:not(.tippt) .wpp-sk-leer { display: block; }', neu: '' },
  { name: '„Thema“ ohne Themen', teil: 'G', datei: BJS, alt: 'if (thz.hidden !== nichts) thz.hidden = nichts;', neu: '' },
  { name: 'Kasten schließt bei „✕ jedes Datum“', teil: 'G', datei: BJS, alt: 'ev.target.isConnected && !b.contains', neu: '!b.contains' },
  { name: 'Foto-Filter bleibt nach dem Start an', teil: 'H', datei: JS, alt: 'if (B.filterAn()) { B.filterSetzen(false); return; }', neu: '' },
  { name: 'leerer Zustand sagt nicht, dass alles da ist', teil: 'H', datei: JS, alt: 'leer.replaceChildren(', neu: 'void (' },
  { name: 'kein Hinweis bei eingeschaltetem Filter', teil: 'H', datei: JS, alt: 'versteckt(filterChip, !an || !!leer);', neu: 'versteckt(filterChip, true);' },
  { name: '✦ rechnet bei jedem Rollschritt', teil: 'I', datei: CP, alt: 'rollUhr = setTimeout(neuEinpassen, 120);', neu: 'neuEinpassen();' },
  { name: 'Kachelzeile nur deutsch', teil: 'J', datei: JS, alt: "kurz: ['{n} S.', '{n} p.', '{n} с.', '{n} ص']", neu: "kurz: ['{n} S.']" },
];
const echt=['index.html',JS,CSS,BJS,BCSS,CP];
async function kopie(f){const ziel=await mkdtemp(join(tmpdir(),'wpp-ka-gp-'));for(const e of await readdir(WWW))if(e!=='native'&&e!=='index.html')await symlink(join(WWW,e),join(ziel,e));await mkdir(join(ziel,'native'));
  for(const e of await readdir(join(WWW,'native')))if(!echt.includes('native/'+e))await symlink(join(WWW,'native',e),join(ziel,'native',e));
  for(const rel of echt){let s=await readFile(join(WWW,rel),'utf8');if(rel===f.datei)for(const [alt,neu] of f.ersetze||[[f.alt,f.neu]]){const v=s;s=s.replace(alt,()=>neu);if(s===v)throw new Error('toter Anker');}await writeFile(join(ziel,rel),s);}return ziel;}
const nur=process.env.NUR_FALL||'';let gefangen=0,durch=0,tot=0;
for(const f of FAELLE.filter(x=>!nur||x.name.includes(nur))){let ziel;try{ziel=await kopie(f);}catch(e){console.log('TOT  ',f.name,'—',e.message);tot++;continue;}
  const r=spawnSync(process.execPath,['--test','--test-reporter=tap',join(root,'tools/native/test-karten.mjs')],{env:{...process.env,WWW:ziel,FOTOS:'',TEIL:f.teil},encoding:'utf8',timeout:600000}),rot=r.status!==0,grund=((r.stdout||'').match(/error: (?:'|\|-\n\s*)?([^\n]*)/)||[])[1]||'';
  if(f.gruen){console.log(rot?'ROT  ':'GRÜN ',f.name,rot?'— '+grund:'');if(rot)durch++;}else if(rot){gefangen++;console.log('ROT  ',f.name,'— gefangen:',grund.slice(0,140));}else{durch++;console.log('GRÜN ',f.name,'— DURCHGERUTSCHT');}
  await rm(ziel,{recursive:true,force:true});}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`);process.exit(durch||tot?1:0);
