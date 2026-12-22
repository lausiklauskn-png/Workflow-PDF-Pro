// Bibliothek 1.0.31 (Klaus' Gerätetest 1.0.30, 22.12.2026): 50 erfundene Dokumente überblicken – Kacheln, „⋯“, ⚠, Vorschau, Auswahl-Leiste,
// Sortier-Pille, Foto-Filter, Rollen. TEIL=letters wählt aus, FOTOS=1 schreibt docs/vorschau/1.0.31/.
import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {umgebung,fuenfzig,dokumenteEinlesen} from './bibliothek-umgebung.mjs';
import {root} from './prepare-web.mjs';
const teil=b=>!process.env.TEIL||process.env.TEIL.includes(b),FOTOS=process.env.FOTOS==='1';
const foto=(page,n,o={})=>FOTOS?page.screenshot({path:join(root,'docs/vorschau/1.0.31',n+'.png'),...o}):null;
const u=await umgebung();test.after(()=>{u.browser.close();setTimeout(()=>process.exit(),500).unref();});
const G='#dokGitter > .dok';
const mass=page=>page.evaluate(G=>{const k=[...document.querySelectorAll(G)],r=k.map(x=>x.getBoundingClientRect());return {n:k.length,spalten:r.filter(x=>Math.abs(x.top-r[0].top)<2).length,ganz:r.filter(x=>x.bottom<=innerHeight).length,hoch:Math.max(...r.map(x=>x.height)),quer:document.documentElement.scrollWidth-innerWidth};},G);
const wegToast=page=>page.evaluate(()=>{const t=document.getElementById('toast');if(t)t.hidden=true;});

// je Breite eine Seite mit 50 Dokumenten, die Teile teilen sie sich
const seiten={};const hol=async(b,h)=>seiten[b]??=await (async()=>{const s=await u.seite({breite:b,hoehe:h,locale:'de-DE'});await fuenfzig(s.page);return s;})();
const M1000=[1000,1180],M2000=[2000,1125],M360=[360,740];

if(teil('A'))test('A · 50 Dokumente: mindestens 5 / 9 Kacheln nebeneinander, Handy Zeilen ≤ 56 px, nichts ragt hinaus',async()=>{
  for(const [m,sp,ganz] of [[M1000,5,24],[M2000,9,42],[M360,1,6]]){
    const {page,fehler}=await hol(...m);await page.evaluate(()=>scrollTo(0,0));const x=await mass(page);console.log('   ',m.join('×'),JSON.stringify(x));
    assert.equal(x.n,50);assert.ok(m[0]===360?x.spalten===1:x.spalten>=sp,m[0]+': '+x.spalten+' Spalten');assert.ok(x.ganz>=ganz,m[0]+': nur '+x.ganz+' ganz im Bild');assert.ok(x.quer<=0,'quer '+x.quer);
    if(m[0]===360)assert.ok(x.hoch<=56,'Zeile '+x.hoch);await wegToast(page);await foto(page,'kacheln-'+m[0]);assert.deepEqual(fehler,[]);}
});
if(teil('B'))test('B · Unter dem Bild nur Name und „5 S. · 15.12.“, keine Felderzahl; nach Brief dazu Absender · Frist, nie breiter als die Kachel',async()=>{
  const {page}=await hol(...M1000);
  const sicht=()=>page.evaluate(G=>[...document.querySelectorAll(G)].map(k=>({info:k.querySelector('.dok-info').innerText.trim().split('\n').map(x=>x.trim()).filter(Boolean),zuBreit:[...k.querySelectorAll('.dok-info > *')].some(e=>e.offsetWidth&&e.getBoundingClientRect().right>k.getBoundingClientRect().right+.5),h:k.getBoundingClientRect().height})),G);
  let s=await sicht();for(const k of s){assert.equal(k.info.length,2,JSON.stringify(k.info));assert.match(k.info[1],/^\d+ S\. · \d\d\.\d\d\.(\d\d)?$/);assert.ok(!k.zuBreit);}
  assert.ok(!s.some(k=>/Feld/.test(k.info.join(' '))));
  const sort=async w=>{await page.evaluate(w=>{const e=document.querySelector('[data-sort]');e.value=w;e.dispatchEvent(new Event('change'));},w);await page.waitForTimeout(250);};
  await sort('brief');s=await sicht();assert.ok(s.every(k=>k.info.length===3&&!k.zuBreit),JSON.stringify(s[0]));assert.ok(s.some(k=>/ · Frist$/.test(k.info[2]))&&s.some(k=>/ · Letzte Mahnung$/.test(k.info[2])));
  assert.ok(Math.max(...s.map(k=>k.h))-Math.min(...s.map(k=>k.h))<2,'Kacheln gleich hoch');
  await sort('groesse');await page.waitForFunction(G=>/ (KB|MB)$/.test(document.querySelector(G+' .wpp-dok-zeile')?.textContent||''),G);
  await sort('erstellt');await page.evaluate(()=>{document.querySelector('.sortier-box').open=false;});
});
if(teil('C'))test('C · ⚠ auf dem Bild (≥ 24 px, mit Namen) öffnet den Prüfbericht; Handy ebenso, ohne den Namen zu verdecken',async()=>{
  for(const m of [M1000,M360]){const {page}=await hol(...m);await page.evaluate(()=>scrollTo(0,0));
    assert.equal(await page.locator('.wpp-dok-warn').count(),2);const w=page.locator('.wpp-dok-warn').first(),r=await w.boundingBox();assert.ok(r.width>=24&&r.height>=24);
    assert.equal(await w.getAttribute('aria-label'),'Verdächtiger Inhalt – Prüfbericht ansehen');assert.ok(await w.getAttribute('title'));
    assert.ok(!/Verdächtiger Inhalt/.test(await page.locator('#dokGitter').innerText()),'der Satz steht nicht mehr auf der Kachel');
    if(m[0]===360){const n=await page.evaluate(()=>{const w=document.querySelector('.wpp-dok-warn'),r=document.createRange();r.selectNodeContents(w.parentElement.querySelector('.dok-name'));return Math.max(...[...r.getClientRects()].map(x=>x.right))-w.getBoundingClientRect().left;});assert.ok(n<=0,'Name unter dem Zeichen: '+n);}
    await w.click();const d=page.locator('.dlg, dialog[open]').last();await d.waitFor();assert.match(await d.innerText(),/Prüf/);await page.evaluate(()=>document.querySelectorAll('.dlg-grund, .dlg').forEach(e=>e.remove()));}
});
if(teil('D'))test('D · Maus: Vorschau kommt nach kurzer Zeit von selbst, scharf, nie über Kachel oder Zeiger, im Bild; geht beim Verlassen, Rollen, Klick',async()=>{
  for(const m of [M1000,M2000]){const {page}=await hol(...m);await page.evaluate(()=>scrollTo(0,0));await page.mouse.move(3,3);
    const sp=(await mass(page)).spalten;
    for(const i of [0,Math.floor(sp/2),sp-1,sp*2]){
      const k=page.locator(G).nth(i),r=await k.boundingBox();await page.mouse.move(r.x+r.width/2,r.y+r.height/2,{steps:3});
      assert.equal(await page.locator('.wpp-vorschau').count(),0,'nicht sofort');await page.waitForSelector('.wpp-vorschau [data-scharf="ja"]',{timeout:8000});
      const v=await page.locator('.wpp-vorschau').boundingBox(),g=await page.evaluate(()=>{const i=document.querySelector('.wpp-vorschau img');return {n:i.naturalWidth,b:i.getBoundingClientRect().width,name:document.querySelector('.wpp-vorschau b').textContent,pe:getComputedStyle(document.querySelector('.wpp-vorschau')).pointerEvents};});
      assert.ok(v.x>=0&&v.y>=0&&v.x+v.width<=m[0]&&v.y+v.height<=m[1],'im Bild '+JSON.stringify(v));assert.ok(v.x>=r.x+r.width||v.x+v.width<=r.x,'liegt auf der Kachel');
      assert.ok(v.width>=r.width*3,'groß: '+v.width);assert.ok(g.n>=g.b,'scharf: '+g.n+' < '+g.b);assert.equal(g.pe,'none');assert.equal(g.name,await k.locator('.dok-name').textContent());
      if(i===sp*2)await foto(page,'vorschau-'+m[0]);
      await page.mouse.move(3,3);await page.waitForTimeout(60);assert.equal(await page.locator('.wpp-vorschau').count(),0,'verschwindet');}
    // schnell über mehrere Kacheln: nichts flackert auf
    await page.evaluate(()=>{window.__v=0;new MutationObserver(l=>{for(const x of l)for(const n of x.addedNodes)if(n.classList?.contains('wpp-vorschau'))window.__v++;}).observe(document.body,{childList:true});});
    const r=await page.locator(G).first().boundingBox();for(let i=0;i<sp;i++){await page.mouse.move(r.x+20+i*(r.width+10),r.y+50);await page.waitForTimeout(40);}await page.mouse.move(3,3);await page.waitForTimeout(500);assert.equal(await page.evaluate(()=>window.__v),0,'beim Darüberfahren keine Vorschau');
    await page.mouse.move(r.x+40,r.y+60);await page.waitForSelector('.wpp-vorschau');await page.mouse.wheel(0,200);await page.waitForFunction(()=>!document.querySelector('.wpp-vorschau'));await page.mouse.move(3,3);}
  // Klick öffnet weiter das Dokument
  const {page}=await u.seite({breite:1000,hoehe:900});await dokumenteEinlesen(page,['Musterbrief A','Musterbrief B']);await page.locator(G).first().locator('.dok-bild').hover();await page.waitForSelector('.wpp-vorschau');await page.mouse.down();await page.mouse.up();
  await page.waitForSelector('#sc-ed.on');await page.waitForTimeout(500);assert.equal(await page.locator('.wpp-vorschau').count(),0);await page.close();
});
if(teil('E'))test('E · „⋯“: alles, was die Kachel kürzt; am Tablet springt keine Reihe, am Handy unter der Zeile; „Vorschau“ groß (Touch)',async()=>{
  for(const m of [M1000,M360]){const {page}=await hol(...m);await page.evaluate(()=>scrollTo(0,0));await wegToast(page);
    const oben=()=>page.evaluate(G=>[...document.querySelectorAll(G)].map(k=>Math.round(k.getBoundingClientRect().top+scrollY)),G);const vor=await oben();
    const i=m[0]===360?2:10,k=page.locator(G).nth(i);await k.locator('.wpp-dok-mehr').click();const b=k.locator('.wpp-dok-blatt');await b.waitFor();
    const text=await b.innerText(),name=await k.locator('.dok-name').textContent();assert.ok(text.includes(name),'voller Name');for(const w of [/\d+ Seiten?/,/Angelegt \d\d\.\d\d\.2026/,/Brief \d\d\.\d\d\.2026/,/Frist oder Mahnung|Letzte Mahnung oder Kündigung/,/Vorschau/,/Prüfbericht|jetzt prüfen/])assert.match(text,w);
    assert.equal(await b.locator('.dok-akt button').count(),5);
    if(m[0]!==360){assert.deepEqual(await oben(),vor,'Reihen springen');const r=await b.boundingBox();assert.ok(r.x>=0&&r.x+r.width<=m[0]);
      const frei=await page.evaluate(()=>{const b=document.querySelector('.dok.wpp-auf .wpp-dok-blatt'),akt=[...b.querySelectorAll('button')].filter(x=>x.offsetWidth);return akt.filter(x=>{const r=x.getBoundingClientRect(),e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !(e&&x.contains(e));}).map(x=>x.title||x.textContent);});assert.deepEqual(frei,[],'verdeckte Knöpfe');}
    await wegToast(page);await foto(page,'mehr-'+m[0]);
    await b.locator('[data-wpp-vorschau]').click();const d=page.locator('.wpp-vorschau-dialog[open]');await d.waitFor();await d.locator('[data-scharf="ja"]').waitFor();const r=await d.boundingBox();assert.ok(r.width<=m[0]&&r.x>=0);
    await foto(page,'vorschau-gross-'+m[0]);await page.keyboard.press('Escape');await d.waitFor({state:'detached'});assert.equal(await k.locator('.wpp-dok-blatt').isVisible(),true,'Esc schließt erst die Vorschau');
    if(m[0]!==360){await page.mouse.click(m[0]-3,m[1]-3);assert.equal(await page.locator('.dok.wpp-auf').count(),0,'Tipp daneben schließt');
      // unterste Reihe im Bild: das Blatt klappt nach oben und bleibt im Bild
      const u=await page.evaluate(G=>[...document.querySelectorAll(G)].findLastIndex(k=>k.getBoundingClientRect().bottom<innerHeight-4),G);await page.locator(G).nth(u).locator('.wpp-dok-mehr').click();const q=await page.locator('.dok.wpp-auf .wpp-dok-blatt').boundingBox();assert.ok(q.y>=0&&q.y+q.height<=m[1],'im Bild: '+JSON.stringify(q));await page.keyboard.press('Escape');assert.equal(await page.locator('.dok.wpp-auf').count(),0);}
    else await k.locator('.wpp-dok-mehr').click();}
});
if(teil('F'))test('F · Auswahl-Leiste: einzeilig, bleibt bis zum letzten Dokument unter dem Kopf stehen, Satz hinter ⓘ, „Prüfen“ nur bei > 0',async()=>{
  for(const m of [M1000,M360]){const {page}=await hol(...m);await wegToast(page);await page.evaluate(()=>scrollTo(0,0));
    const waehle=i=>page.evaluate(([G,i])=>document.querySelectorAll(G)[i].querySelector('[data-haken]').click(),[G,i]);
    await waehle(0);await waehle(1);await page.waitForTimeout(120);const l=page.locator('#wahlLeiste');
    assert.equal(await l.locator('[data-wpp-wl="pruefen"]').count(),0,'nichts zu prüfen: kein Knopf');assert.ok(!(await page.locator('#pruefAlle').isVisible()),'keine zweite Leiste');
    assert.ok(!(await l.locator('.wahl-tipp').isVisible()));await waehle(4);await page.waitForTimeout(120);
    assert.match(await l.locator('[data-wpp-wl="pruefen"]').getAttribute('aria-label'),/^Prüfen \(1\)$/);
    // der Knopf tippt den Knopf des Kerns an (hier abgefangen, damit die 50 Dokumente unverändert bleiben)
    assert.equal(await page.evaluate(()=>{let n=0;const auf=e=>{if(e.target.closest('#pruefAlle [data-pruef-alle-los]')){n++;e.stopImmediatePropagation();}};document.addEventListener('click',auf,true);document.querySelector('[data-wpp-wl="pruefen"]').click();document.removeEventListener('click',auf,true);return n;}),1,'„Prüfen (1)“ wirkt');
    await page.evaluate(()=>scrollTo(0,1e6));await page.waitForTimeout(250);
    const s=await page.evaluate(()=>{const l=document.getElementById('wahlLeiste'),r=l.getBoundingClientRect(),k=document.querySelector('header.kopf').getBoundingClientRect(),b=[...l.querySelectorAll('button')].filter(x=>x.offsetWidth);
      return {roll:scrollY,top:r.top,h:r.height,kopf:k.bottom,kopfTop:k.top,quer:l.scrollWidth-l.clientWidth,zeilen:new Set(b.map(x=>Math.round(x.getBoundingClientRect().top))).size,klein:b.filter(x=>{const q=x.getBoundingClientRect();return q.width<24||q.height<24;}).length,
        verdeckt:b.filter(x=>{const q=x.getBoundingClientRect(),e=document.elementFromPoint(q.x+q.width/2,q.y+q.height/2);return !(e&&x.contains(e));}).map(x=>x.textContent),ohneName:b.filter(x=>!(x.getAttribute('aria-label')||x.textContent.trim())).length};});
    assert.ok(s.roll>300);assert.equal(s.kopfTop,0,'Kopf bleibt oben');assert.ok(s.top>=s.kopf&&s.top<=s.kopf+8,JSON.stringify(s));assert.ok(s.h<=44&&s.zeilen===1&&s.quer<=0,JSON.stringify(s));assert.equal(s.klein,0);assert.deepEqual(s.verdeckt,[]);assert.equal(s.ohneName,0);
    await foto(page,'auswahl-'+m[0]);
    await l.locator('.wpp-wl-info').click();assert.match(await page.locator('#toast').innerText(),/Lange drücken und ziehen/);await wegToast(page);
    await l.locator('[data-wahl-ende]').click();assert.ok(!(await l.isVisible()));await page.evaluate(()=>scrollTo(0,0));}
});
if(teil('G'))test('G · Sortieren: EINE Pille [Pfeil | Sortieren: Datum], Kasten in einer Flucht, leere Datumsfelder sagen TT.MM.JJJJ, „Thema“ nur mit Themen',async()=>{
  for(const m of [M1000,M360]){const {page}=await hol(...m);await page.evaluate(()=>scrollTo(0,0));
    const p=await page.evaluate(()=>{const s=document.getElementById('wppSort'),r=document.getElementById('wppSortRichtung');return {eins:s.parentElement===r.parentElement,vor:r.getBoundingClientRect().right<=s.getBoundingClientRect().left+1,text:s.textContent,label:s.getAttribute('aria-label'),h:s.parentElement.getBoundingClientRect().height,pfeile:document.querySelectorAll('.wpp-sort button').length};});
    assert.ok(p.eins&&p.vor&&p.h<=28&&p.pfeile===2,JSON.stringify(p));if(m[0]!==360)assert.match(p.text,/^Sortieren: Datum/);assert.equal(p.label,'Sortieren: Datum');
    const erste=()=>page.locator(G+' .dok-name').first().textContent();const a=await erste();await page.click('#wppSortRichtung');await page.waitForTimeout(120);assert.notEqual(await erste(),a,'dreht um');await page.click('#wppSortRichtung');
    await page.click('#wppSort');await page.waitForTimeout(150);
    const z=await page.evaluate(()=>[...document.querySelectorAll('.sortier-box .wpp-sk-zeile')].filter(e=>e.offsetHeight).map(e=>{const w=e.querySelector('.wpp-sk-wort').getBoundingClientRect(),f=e.querySelector('select,input').getBoundingClientRect(),l=e.querySelector('.wpp-sk-leer');return {wort:e.querySelector('.wpp-sk-wort').textContent,l:Math.round(w.left),fl:Math.round(f.left),fr:Math.round(f.right),h:f.height,leer:l&&l.offsetWidth?l.textContent:''};}));
    assert.deepEqual(z.map(x=>x.wort),['Sortieren nach','Erstellt von','bis']);for(const k of ['l','fl','fr'])assert.equal(new Set(z.map(x=>x[k])).size,1,k+' in einer Flucht '+JSON.stringify(z));assert.ok(z.every(x=>x.h===28));assert.deepEqual(z.map(x=>x.leer),['','TT.MM.JJJJ','TT.MM.JJJJ']);
    await foto(page,'sortieren-'+m[0],{clip:{x:Math.max(0,m[0]-600),y:0,width:Math.min(600,m[0]),height:420}});
    // der Zeitraum des Kerns wirkt weiter; „✕ jedes Datum“ lässt den Kasten offen
    await page.fill('[data-von]','2026-12-01');await page.dispatchEvent('[data-von]','change');await page.waitForFunction(G=>document.querySelectorAll(G).length===20,G);
    assert.equal(await page.locator('[data-wpp-zr="von"] .wpp-sk-leer').isVisible(),false);await page.click('[data-datumweg]');await page.waitForFunction(G=>document.querySelectorAll(G).length===50,G);await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>document.querySelector('.sortier-box').open),true,'Kasten bleibt offen');
    // Themen: erst mit einem Thema erscheint die Zeile
    const id=await page.locator(G).first().getAttribute('data-id');await page.evaluate(async id=>{await WPPDocAendern(id,d=>{d.briefkopf.thema={wert:'Versicherung'};});__wfpdf.suche.zeichneBibliothek();},id);await page.waitForTimeout(150);assert.ok(await page.locator('.wpp-sk-zeile:has([data-thema])').isVisible());
    await page.evaluate(async id=>{await WPPDocAendern(id,d=>{delete d.briefkopf.thema;});const s=document.querySelector('[data-sort]');s.value='brief';s.dispatchEvent(new Event('change'));},id);await page.waitForTimeout(150);assert.equal(await page.locator('.wpp-sk-zeile:has([data-thema])').isVisible(),false,'ohne Themen keine Zeile');
    await page.evaluate(()=>{const s=document.querySelector('[data-sort]');s.value='erstellt';s.dispatchEvent(new Event('change'));});await page.waitForTimeout(150);if(await page.evaluate(()=>document.querySelector('.sortier-box').open))await page.click('#wppSort');}
});
if(teil('H'))test('H · Foto-Filter: nach dem Start aus; an steht „Nur beschriebene Fotos ✕“, leer sagt „alle noch da“ und zeigt mit einem Tipp alles',async()=>{
  const {page,fehler}=await u.seite({breite:1000,hoehe:900});await dokumenteEinlesen(page,['Musterbrief A','Musterbrief B','Musterbrief C']);
  assert.ok(!(await page.locator('#bildZeilen').isVisible()),'Bildbeschreibung-Zeile nur bei Bedarf');
  await page.evaluate(()=>WFP.Bild.filterSetzen(true));const leer=page.locator('[data-bildleer]');await leer.waitFor();await page.waitForTimeout(100);
  assert.match(await leer.innerText(),/kein Foto mit Bildbeschreibung[\s\S]*Deine Dokumente \(3\) sind alle noch da/i);await wegToast(page);await foto(page,'foto-filter-leer-1000');await leer.locator('button').click();await page.waitForFunction(G=>document.querySelectorAll(G).length===3,G);
  // ein beschriebenes Foto: Filter an → Chip
  await page.evaluate(async()=>{await WPPDocAendern(__wfpdf.S.docs[0].id,d=>{d.quelle='foto';d.bild={eigen:'Blaue Tür'};d.bildText={eigen:'Blaue Tür'};});});
  const beschrieben=await page.evaluate(()=>__wfpdf.S.docs.filter(d=>WFP.Bild.beschrieben(d)).length);
  if(beschrieben){await page.evaluate(()=>WFP.Bild.filterSetzen(true));await page.locator('#wppFotoFilter').waitFor();assert.match(await page.locator('#wppFotoFilter').innerText(),/Nur beschriebene Fotos ✕/);await page.click('#wppFotoFilter');await page.waitForFunction(G=>document.querySelectorAll(G).length===3,G);}else assert.fail('Probe: kein beschriebenes Foto gestellt');
  await page.evaluate(()=>WFP.Bild.filterSetzen(true));await page.reload();await page.waitForFunction(()=>window.__wfpdf&&window.WPPKarten);await page.waitForFunction(G=>document.querySelectorAll(G).length===3,G,{timeout:10000});assert.equal(await page.evaluate(()=>WFP.Bild.filterAn()),false,'nach dem Start aus');assert.deepEqual(fehler,[]);await page.close();
});
if(teil('I'))test('I · Rollen mit 50 Dokumenten bleibt flüssig; die Bibliothek zeichnet sich in Ruhe nicht neu',async()=>{
  for(const m of [M1000,M2000,M360]){const {page,fehler}=await hol(...m);await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(300);
    const r=await page.evaluate(async()=>{let lang=0;const po=new PerformanceObserver(l=>{for(const e of l.getEntries())lang=Math.max(lang,e.duration);});po.observe({entryTypes:['longtask']});let dom=0;const mo=new MutationObserver(l=>{dom+=l.length;});mo.observe(document.getElementById('dokGitter'),{subtree:true,childList:true,attributes:true});
      const max=document.documentElement.scrollHeight-innerHeight,z=[];let v=performance.now();for(let i=0;i<=90;i++){scrollTo(0,max*(i<45?i/45:(90-i)/45));await new Promise(requestAnimationFrame);const n=performance.now();z.push(n-v);v=n;}
      await new Promise(r=>setTimeout(r,400));po.disconnect();mo.disconnect();z.sort((a,b)=>a-b);return {weg:max,mittel:+(z.reduce((a,b)=>a+b)/z.length).toFixed(1),p95:+z[Math.floor(z.length*.95)].toFixed(1),lang:Math.round(lang),dom};});
    console.log('   ',m.join('×'),JSON.stringify(r));assert.equal(r.dom,0,'Rollen ändert nichts an den Karten');assert.ok(r.lang<200,'längste Blockade '+r.lang);assert.ok(r.p95<100,'p95 '+r.p95);assert.deepEqual(fehler,[]);}
});
if(teil('J'))test('J · EN, RU, AR: Pille, Kachelzeile, Leiste und Kasten in der Sprache, nichts ragt hinaus',async()=>{
  for(const [lang,sort,zeile,ende] of [['en','Sort: Date',/ p\. · /,/[А-Яа-я]|Sortieren|Seiten/],['ru','Сортировка: Дата',/ с\. · /,/Sortieren|Seiten/],['ar','ترتيب: التاريخ',/ ص · /,/Sortieren|Seiten/]])for(const m of [M1000,M360]){
    const {page,fehler}=await u.seite({breite:m[0],hoehe:m[1],lang});await fuenfzig(page,6);assert.equal(await page.locator('#wppSort').getAttribute('aria-label'),sort);assert.match(await page.locator('.wpp-dok-zeile').first().textContent(),zeile);
    await page.evaluate(G=>document.querySelectorAll(G+' [data-haken]').forEach(h=>h.click()),G);await page.waitForTimeout(150);await page.click('#wppSort');await page.waitForTimeout(150);
    const x=await page.evaluate(()=>{const l=document.getElementById('wahlLeiste');return {quer:document.documentElement.scrollWidth-innerWidth,leiste:l.scrollWidth-l.clientWidth,h:l.getBoundingClientRect().height,t:document.querySelector('.sortier-inhalt').innerText+l.innerText+[...l.querySelectorAll('button')].map(b=>b.title+b.getAttribute('aria-label')).join('')};});
    assert.ok(x.quer<=0&&x.leiste<=0&&x.h<=44,lang+' '+m[0]+' '+JSON.stringify(x));assert.ok(!ende.test(x.t),lang+': '+x.t);assert.deepEqual(fehler,[]);await page.close();}
});
