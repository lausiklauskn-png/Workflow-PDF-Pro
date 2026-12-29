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
  const sort=async w=>{await page.evaluate(w=>{const e=document.querySelector('[data-sort]');e.value=w;const p=__wfpdf;p.EINST.sortierung=w;p.einstSpeichern();p.suche.zeichneBibliothek();},w);await page.waitForTimeout(250);};
  await sort('brief');s=await sicht();assert.ok(s.every(k=>k.info.length===3&&!k.zuBreit),JSON.stringify(s[0]));assert.ok(s.some(k=>/ · Frist$/.test(k.info[2]))&&s.some(k=>/ · Letzte Mahnung$/.test(k.info[2])));
  assert.ok(Math.max(...s.map(k=>k.h))-Math.min(...s.map(k=>k.h))<2,'Kacheln gleich hoch');
  await sort('groesse');await page.waitForFunction(G=>/ (KB|MB)$/.test(document.querySelector(G+' .wpp-dok-zeile')?.textContent||''),G);
  await sort('erstellt');
});
if(teil('C'))test('C · ⚠ auf dem Bild (≥ 24 px, mit Namen) öffnet den Prüfbericht; Handy ebenso, ohne den Namen zu verdecken',async()=>{
  for(const m of [M1000,M360]){const {page}=await hol(...m);await page.evaluate(()=>scrollTo(0,0));
    assert.equal(await page.locator('.wpp-dok-warn').count(),2);const w=page.locator('.wpp-dok-warn').first(),r=await w.boundingBox();assert.ok(r.width>=24&&r.height>=24);
    assert.equal(await w.getAttribute('aria-label'),'Verdächtiger Inhalt – Prüfbericht ansehen');assert.ok(await w.getAttribute('title'));
    assert.ok(!/Verdächtiger Inhalt/.test(await page.locator('#dokGitter').innerText()),'der Satz steht nicht mehr auf der Kachel');
    if(m[0]===360){const n=await page.evaluate(()=>{const w=document.querySelector('.wpp-dok-warn');return w.parentElement.querySelector('.dok-name').getBoundingClientRect().right-w.getBoundingClientRect().left; /* die ganze Namensfläche, nicht nur dieser eine Name */});assert.ok(n<=0,'Name unter dem Zeichen: '+n);}
    await w.click();const d=page.locator('.dlg, dialog[open]').last();await d.waitFor();assert.match(await d.innerText(),/Prüf/);await page.evaluate(()=>document.querySelectorAll('.dlg-grund, .dlg').forEach(e=>e.remove()));}
});
const gross='#dokGitter > .dok.wpp-gross',ruhe=page=>page.waitForTimeout(260);   // Wachsen (.14 s) abwarten
const lagen=page=>page.evaluate(()=>[...document.querySelectorAll('#dokGitter > .dok:not(.wpp-gross)')].map(k=>{const r=k.getBoundingClientRect();return k.dataset.id+Math.round(r.left)+','+Math.round(r.top+scrollY);}));
const verdeckt=(page,sel)=>page.evaluate(sel=>[...document.querySelectorAll(sel)].filter(x=>x.offsetWidth).filter(x=>{const r=x.getBoundingClientRect(),e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !(e&&(x===e||x.contains(e)));}).map(x=>x.title||x.textContent),sel);
if(teil('D'))test('D · Maus: nach kurzer Ruhe wächst die Kachel an Ort und Stelle – scharf, ganz im Fenster, das Raster steht; Weg zu „⋯“ und den Knöpfen ohne Zuklappen',async()=>{
  for(const m of [M1000,M2000]){const {page,fehler}=await hol(...m);await wegToast(page);await page.evaluate(()=>scrollTo(0,0));await page.mouse.move(3,3);
    const {spalten:sp,ganz}=await mass(page),alt=await lagen(page),hoehe=await page.evaluate(()=>document.documentElement.scrollHeight);
    for(const [name,i] of [['links',0],['mitte',sp+3],['rand',2*sp-1],['unten',Math.floor((ganz-1)/sp)*sp+2]]){
      const k=page.locator(G).nth(i),r=await k.boundingBox(),id=await k.getAttribute('data-id');await page.mouse.move(r.x+r.width/2,r.y+r.height/2,{steps:3});
      assert.equal(await page.locator(gross).count(),0,'nicht sofort');await page.waitForSelector(gross+' [data-scharf="ja"]',{timeout:8000});await ruhe(page);
      const b=await page.locator(gross).boundingBox(),g=await page.evaluate(sel=>{const k=document.querySelector(sel),i=k.querySelector('.wpp-gross-bild');return {id:k.dataset.id,n:i.naturalWidth,b:i.getBoundingClientRect().width,name:k.querySelector('.dok-name').scrollHeight<=k.querySelector('.dok-name').clientHeight+1,quer:document.documentElement.scrollWidth-innerWidth,hoch:document.documentElement.scrollHeight};},gross);
      assert.equal(g.id,id);assert.ok(b.x>=0&&b.y>=0&&b.x+b.width<=m[0]&&b.y+b.height<=m[1],name+' im Fenster: '+JSON.stringify(b));assert.ok(b.width>=560,'groß: '+b.width);assert.ok(g.n>=g.b,'scharf');assert.ok(g.name,'voller Name');
      assert.ok(b.x<=r.x+r.width/2&&b.x+b.width>=r.x+r.width/2&&b.y<=r.y+r.height/2&&b.y+b.height>=r.y+r.height/2,'Zeiger bleibt innerhalb');assert.ok(g.quer<=0&&g.hoch===hoehe,'Seite wird nicht größer');
      const neu=await lagen(page);assert.deepEqual(neu,alt.filter(x=>!x.startsWith(id)),name+': das Raster verschiebt sich');
      assert.deepEqual(await verdeckt(page,gross+' button'),[],'Bedienteile frei');
      if(m[0]===1000)await foto(page,'gross-'+name+'-1000');
      if(name!=='links'){// Weg von der kleinen Kachel zu „⋯“ in der großen, dann ins Blatt, in kleinen Schritten: nie zu, nie eine andere
        const mehr=await page.locator(gross+' > .wpp-dok-mehr').boundingBox();await page.mouse.move(mehr.x+mehr.width/2,mehr.y+mehr.height/2,{steps:25});assert.equal(await page.locator(gross).getAttribute('data-id'),id,'auf dem Weg zugeklappt');
        await page.mouse.down();await page.mouse.up();const blatt=page.locator(gross+' > .wpp-dok-blatt');await blatt.waitFor();const q=await blatt.boundingBox();await page.mouse.move(q.x+20,q.y+20,{steps:15});await page.waitForTimeout(400);
        assert.equal(await page.locator(gross).getAttribute('data-id'),id);assert.ok(await blatt.isVisible(),'„⋯“ bleibt offen');assert.match(await blatt.innerText(),/Prüfbericht|jetzt prüfen/);assert.deepEqual(await verdeckt(page,gross+' > .wpp-dok-blatt button'),[]);
        if(name==='mitte'&&m[0]===1000)await foto(page,'gross-mehr-1000');}
      await page.mouse.move(b.x>20?3:m[0]-3,3);await page.waitForTimeout(60);assert.equal(await page.locator('.wpp-gross, .wpp-auf').count(),0,'wird beim Verlassen klein');assert.deepEqual(await lagen(page),alt);
      assert.deepEqual(await verdeckt(page,'header.kopf button'),[],'Kopf wieder frei');}
    // zügig über viele Kacheln: nichts wächst
    await page.evaluate(()=>{window.__v=0;new MutationObserver(l=>{for(const x of l)if(x.target.classList?.contains('wpp-gross'))window.__v++;}).observe(document.getElementById('dokGitter'),{subtree:true,attributes:true,attributeFilter:['class']});});
    const r=await page.locator(G).first().boundingBox();for(let i=0;i<sp*4;i++){await page.mouse.move(r.x+20+(i%sp)*(r.width+10)+(i%3)*8,r.y+50+Math.floor(i/sp));await page.waitForTimeout(45);}await page.mouse.move(3,3);await page.waitForTimeout(400);assert.equal(await page.evaluate(()=>window.__v),0,'flackert beim Darüberfahren');
    assert.deepEqual(fehler,[]);}
  {const {page}=await hol(...M1000),r=await page.locator(G).nth(9).boundingBox();await page.mouse.move(r.x+40,r.y+60);await page.waitForSelector(gross);await page.mouse.wheel(0,200);await page.waitForFunction(s=>!document.querySelector(s),gross);await page.mouse.move(3,3);await page.evaluate(()=>scrollTo(0,0));}
  // weniger Bewegung gewünscht: ohne Wachs-Bewegung
  {const {page}=await hol(...M1000);await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(250);/* das Zurückrollen davor meldet sich unter Last spät und nähme die Uhr weg */const r=await page.locator(G).nth(9).boundingBox();await page.mouse.move(r.x+40,r.y+60);await page.waitForSelector(gross);assert.equal(await page.evaluate(s=>getComputedStyle(document.querySelector(s)).animationName,gross),'none');await page.emulateMedia({reducedMotion:null});await page.mouse.move(3,3);}
});
if(teil('K'))test('K · Große Kachel: Klick öffnet, Kreis wählt, Ziehen wählt mehrere, Papierkorb fragt; Tastatur; neu gezeichnet bleibt sie stehen; Tablet mit Finger öffnet wie bisher',async()=>{
  const {page,fehler}=await u.seite({breite:1000,hoehe:900});await fuenfzig(page,12);await wegToast(page);
  const zeig=async i=>{await page.mouse.move(3,3);const r=await page.locator(G).nth(i).boundingBox();await page.mouse.move(r.x+r.width/2,r.y+60,{steps:2});await page.waitForSelector(gross+' [data-scharf="ja"]');await ruhe(page);return r;};
  const klick=async sel=>{const r=await page.locator(gross+' '+sel).boundingBox();await page.mouse.move(r.x+r.width/2,r.y+r.height/2,{steps:8});await page.mouse.down();await page.mouse.up();};
  // Auswahlkreis
  await zeig(3);await klick('> .dok-haken');assert.equal(await page.evaluate(()=>__wfpdf.dlg.WAHL.size),1);assert.equal(await page.locator(gross).count(),1,'bleibt groß');await page.evaluate(()=>__wfpdf.dlg.wahlEnde());
  // … er ist als Auswahl zu erkennen: Ring mit ✓, Name, gedrückt ja/nein
  {const h=await page.evaluate(G=>{const k=document.querySelectorAll(G)[1].querySelector('.dok-haken'),c=getComputedStyle(k);return {z:getComputedStyle(k,'::before').content,name:k.getAttribute('aria-label'),an:k.getAttribute('aria-pressed'),rand:parseFloat(c.borderWidth),bg:c.backgroundColor};},G);assert.equal(h.z,'"✓"');assert.equal(h.name,'Auswählen');assert.equal(h.an,'false');assert.ok(h.rand>=1&&/255, 255, 255/.test(h.bg),JSON.stringify(h));}
  // Esc macht auch die mit der Maus vergrößerte Kachel klein
  await zeig(3);await page.keyboard.press('Escape');assert.equal(await page.locator(gross).count(),0);
  // Papierkorb: die Frage liegt obenauf, die Karte ist klein
  await zeig(3);await klick('> .dok-akt [data-loeschen]');await page.waitForSelector('.dlg [data-n]');await page.waitForFunction(s=>!document.querySelector(s),gross);await page.click('.dlg [data-n]');assert.equal(await page.locator(G).count(),12);
  // ⚠ in der großen Kachel
  await zeig(3);await klick('> .wpp-dok-warn');await page.waitForSelector('[data-pruefbericht]');await page.evaluate(()=>document.querySelectorAll('.dlg-grund').forEach(e=>e.remove()));
  // Ziehen aus der großen Kachel sammelt weitere ein
  const ziel=await page.locator(G).nth(0).boundingBox();await zeig(3);const b=await page.locator(gross+' > .dok-bild').boundingBox();await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await page.mouse.move(b.x+b.width/2-30,b.y+b.height/2,{steps:4});await page.waitForFunction(s=>!document.querySelector(s),gross);
  await page.mouse.move(ziel.x+60,ziel.y+60,{steps:10});await page.waitForTimeout(700);await page.mouse.up();assert.ok(await page.evaluate(()=>__wfpdf.dlg.WAHL.size)>=2,'Ziehen wählt mehrere');await page.evaluate(()=>__wfpdf.dlg.wahlEnde());await page.waitForTimeout(450);
  // Der Kern zeichnet neu: dieselbe Karte bleibt groß
  await zeig(4);const id=await page.locator(gross).getAttribute('data-id');await page.evaluate(()=>__wfpdf.suche.zeichneBibliothek());await page.waitForTimeout(150);assert.equal(await page.locator(gross).getAttribute('data-id'),id,'nach dem Neuzeichnen');await page.mouse.move(3,3);await page.waitForFunction(s=>!document.querySelector(s),gross);
  // Tastatur: Leertaste groß, Esc klein, Eingabe öffnet
  await page.locator(G).nth(2).locator('.dok-bild').focus();await page.keyboard.press('Space');await page.waitForSelector(gross);assert.ok(!(await page.evaluate(()=>document.getElementById('sc-ed').classList.contains('on'))));await page.keyboard.press('Tab');assert.ok(await page.evaluate(s=>document.querySelector(s).contains(document.activeElement),gross),'Tab bleibt in der Karte');
  await page.keyboard.press('Escape');assert.equal(await page.locator(gross).count(),0);
  // Klick auf das große Bild öffnet
  await zeig(5);await klick('> .dok-bild');await page.waitForSelector('#sc-ed.on');assert.deepEqual(fehler,[]);await page.close();
  // Finger am Tablet: Tipp auf das Bild öffnet; „⋯“ → „Vergrößern“ macht groß, Tipp daneben schließt und öffnet nichts anderes
  const c=await u.browser.newContext({viewport:{width:1000,height:900},hasTouch:true});const s=await u.seite({breite:1000,hoehe:900,kontext:c});await fuenfzig(s.page,8);await wegToast(s.page);
  await s.page.locator(G).nth(2).locator('.wpp-dok-mehr').tap();await s.page.locator('.wpp-auf [data-wpp-vorschau]').tap();await s.page.waitForSelector(gross+' [data-scharf="ja"]');await ruhe(s.page);assert.equal(await s.page.locator('.wpp-auf').count(),0);
  const gr=await s.page.locator(gross).boundingBox(),o=await s.page.evaluate(([G,g])=>{for(const k of document.querySelectorAll(G)){const r=k.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;if(!k.matches('.wpp-gross')&&(x<g.x-15||x>g.x+g.width+15)&&y<innerHeight-60)return [x,y];}},[G,gr]);
  await s.page.touchscreen.tap(...o);await s.page.waitForTimeout(300);assert.equal(await s.page.locator(gross).count(),0);assert.equal(await s.page.locator('#sc-ed.on').count(),0,'der schließende Tipp öffnet nichts');
  await s.page.locator(G).nth(2).locator('.dok-bild').tap();await s.page.waitForSelector('#sc-ed.on');await c.close();
});
if(teil('L'))test('L · Handy 360 mit Finger: Tipp auf das Seitenbild macht die Zeile groß, noch ein Tipp öffnet, daneben schließt, Name öffnet direkt',async()=>{
  const c=await u.browser.newContext({viewport:{width:360,height:740},hasTouch:true,isMobile:true});const {page,fehler}=await u.seite({breite:360,hoehe:740,kontext:c});await fuenfzig(page,12);await wegToast(page);
  for(const i of [0,3,6]){const k=page.locator(G).nth(i),alt=await lagen(page),id=await k.getAttribute('data-id');await k.locator('.dok-bild').tap();await page.waitForSelector(gross+' [data-scharf="ja"]');await ruhe(page);
    const b=await page.locator(gross).boundingBox();assert.ok(b.x>=0&&b.y>=0&&b.x+b.width<=360&&b.y+b.height<=740&&b.width>=300,JSON.stringify(b));assert.deepEqual(await lagen(page),alt.filter(x=>!x.startsWith(id)),'Zeilen bleiben stehen');assert.deepEqual(await verdeckt(page,gross+' button'),[]);
    if(i===3)await foto(page,'gross-360');
    await page.touchscreen.tap(180,b.y>60?30:735);await page.waitForTimeout(250);assert.equal(await page.locator(gross).count(),0,'daneben schließt');assert.equal(await page.locator('#sc-ed.on').count(),0);}
  await page.locator(G).nth(1).locator('.dok-bild').tap();await page.waitForSelector(gross);await ruhe(page);await page.locator(gross+' > .dok-bild').tap();await page.waitForSelector('#sc-ed.on');
  await page.evaluate(()=>document.querySelector('#btnZurueck, #edZurueck, [data-dok-zurueck]')?.click());await page.waitForSelector('#sc-bib.on');await page.waitForTimeout(300);await page.locator(G).nth(1).locator('.dok-name').tap();await page.waitForSelector('#sc-ed.on');assert.deepEqual(fehler,[]);await c.close();
});
if(teil('M'))test('M · ✦ steht in der Bibliothek unten rechts, nie auf dem Menü; die letzte Reihe lässt sich freirollen',async()=>{
  for(const m of [M1000,M2000,M360]){const {page}=await hol(...m);await wegToast(page);for(const y of [0,1e6]){await page.evaluate(y=>scrollTo(0,y),y);await page.waitForTimeout(500);
      const x=await page.evaluate(G=>{const s=document.getElementById('cp-stern').getBoundingClientRect(),trifft=e=>{if(!e||!e.offsetWidth)return false;const r=e.getBoundingClientRect();return r.right>s.left&&r.left<s.right&&r.bottom>s.top&&r.top<s.bottom;};const k=[...document.querySelectorAll(G)];return {r:innerWidth-s.right,u:innerHeight-s.bottom,letzte:trifft(k[k.length-1])};},G);
      assert.ok(x.r<=30&&x.u<=(m[0]===360?78:141)/* am Handy bis zu eine Zeile, sonst eine halbe Kachel höher, in der Lücke zwischen zwei „⋯“ (Teile N, R) */,'unten rechts: '+JSON.stringify(x));if(y)assert.equal(x.letzte,false,'letzte Reihe frei');}
    await page.evaluate(()=>scrollTo(0,0));await page.click('#wppSort');assert.equal(await page.evaluate(()=>getComputedStyle(document.getElementById('cp-stern')).visibility),'hidden','Menü offen: ✦ tritt zurück');await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>getComputedStyle(document.getElementById('cp-stern')).visibility),'visible');}
});
if(teil('N'))test('N · Handy: ⚠, Kreis und „⋯“ ganz am Zeilenrand; steht die Seite, liegt ✦ nie darauf und bleibt innerhalb einer Zeile am Platz; beim Rollen bleibt es stehen; auch selbst hingezogen; Arabisch gespiegelt',async()=>{
  for(const [b,h,lang] of [[280,653,'de'],[360,740,'de'],[475,751,'de'],[360,740,'ar']]){const wo=b+' '+lang,{page,fehler}=await u.seite({breite:b,hoehe:h,locale:'de-DE',lang});await fuenfzig(page,20);await wegToast(page);await page.waitForTimeout(400);
    const lage=()=>page.evaluate(G=>{const s=document.getElementById('cp-stern').getBoundingClientRect(),treffer=[];for(const e of document.querySelectorAll(`${G} > :is(.wpp-dok-mehr, .dok-haken, .wpp-dok-warn)`)){const q=e.getBoundingClientRect();if(q.width&&q.right>s.left+.6&&q.left<s.right-.6&&q.bottom>s.top+.6&&q.top<s.bottom-.6)treffer.push(e.className+' '+Math.round(q.top));}return {l:s.left,t:s.top,min:Math.min(s.width,s.height),im:s.right<=innerWidth&&s.bottom<=innerHeight,treffer};},G);
    const alle=async(schritt=3)=>{const aus=[],hoch=await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight),ys=[...Array.from({length:Math.ceil(66/schritt)},(_,i)=>i*schritt),Math.round(hoch/2),hoch-31,hoch];for(const y of ys){await page.evaluate(y=>scrollTo(0,y),y);await page.waitForTimeout(420);aus.push({y,...await lage()});}return aus;};
    const ruhig=(l,was)=>{assert.deepEqual(l.filter(x=>x.treffer.length),[],wo+was+': ✦ verdeckt in Ruhe');const ts=l.map(x=>x.t);assert.ok(Math.max(...ts)-Math.min(...ts)<=68,wo+was+': bleibt innerhalb einer Zeile '+ts);assert.ok(l.every(x=>x.min>=24&&x.im),wo+was);};
    let l=await alle();ruhig(l,'');/* Arabisch: ✦ steht rechts über den Seitenbildern, dort ist kein Knopf */assert.equal(new Set(l.map(x=>Math.round(x.t))).size>1,lang==='de',wo+': rückt wirklich in die Lücke');
    // während des Rollens springt es nicht
    await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(420);const roll=await page.evaluate(async()=>{const s=document.getElementById('cp-stern'),aus=new Set();for(let y=0;y<400;y+=7){scrollTo(0,y);await new Promise(requestAnimationFrame);aus.add(Math.round(s.getBoundingClientRect().top));}return [...aus];});assert.equal(roll.length,1,wo+': springt beim Rollen '+roll);
    await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(420);const z=await page.evaluate(G=>{const k=document.querySelector(G),q=k.getBoundingClientRect(),r=s=>k.querySelector(s)?.getBoundingClientRect(),m=r('.wpp-dok-mehr'),h=r('.dok-haken'),n=r('.dok-name'),i=r('.dok-bild'),rtl=document.dir==='rtl'||getComputedStyle(k).direction==='rtl';const rand=rtl?m.left-q.left:q.right-m.right,luft=rtl?n.left-h.right:h.left-n.right,bild=rtl?q.right-i.right:i.left-q.left;
      return {rand,luft,bild,rtl,hoch:Math.max(...[...document.querySelectorAll(G)].map(x=>x.getBoundingClientRect().height)),quer:document.documentElement.scrollWidth-innerWidth,trennen:getComputedStyle(k.querySelector('.dok-name')).hyphens,sprache:k.querySelector('.dok-name').lang,letzte:0};},G);
    assert.ok(z.rand>=0&&z.rand<=5,wo+': „⋯“ am Zeilenrand '+JSON.stringify(z));assert.ok(z.luft>=0&&z.luft<=12,wo+': der Name reicht bis an den Kreis '+JSON.stringify(z));assert.ok(z.bild<=12&&z.rtl===(lang==='ar'),wo+JSON.stringify(z));assert.ok(z.hoch<=54&&z.quer<=0,JSON.stringify(z));assert.deepEqual([z.trennen,z.sprache],['auto','de']);
    await foto(page,'stern-'+b+(lang==='de'?'':'-'+lang));
    // von Hand auf „⋯“ und auf den Kreis gezogen
    for(const sel of ['.wpp-dok-mehr','.dok-haken']){const z=await page.locator(G).nth(4).locator(sel).boundingBox(),s=await page.locator('#cp-stern').boundingBox();await page.mouse.move(s.x+s.width/2,s.y+s.height/2);await page.mouse.down();await page.mouse.move(z.x+z.width/2,z.y+z.height/2,{steps:8});await page.mouse.up();await page.waitForTimeout(420);
      ruhig(await alle(11),': auf '+sel+' gezogen');await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(420);}
    assert.deepEqual(fehler,[]);await page.close();}
});
if(teil('E'))test('E · „⋯“: alles, was die Kachel kürzt; am Tablet springt keine Reihe, am Handy unter der Zeile',async()=>{
  for(const m of [M1000,M360]){const {page}=await hol(...m);await page.evaluate(()=>scrollTo(0,0));await wegToast(page);
    const oben=()=>page.evaluate(G=>[...document.querySelectorAll(G)].map(k=>Math.round(k.getBoundingClientRect().top+scrollY)),G);const vor=await oben();
    const i=m[0]===360?2:10,k=page.locator(G).nth(i);await k.locator('.wpp-dok-mehr').click();await page.mouse.move(m[0]-2,m[1]-2);const b=k.locator('.wpp-dok-blatt');await b.waitFor();
    const text=await b.innerText(),name=await k.locator('.dok-name').textContent();assert.ok(text.includes(name),'voller Name');for(const w of [/\d+ Seiten?/,/Angelegt \d\d\.\d\d\.2026/,/Brief \d\d\.\d\d\.2026/,/Frist oder Mahnung|Letzte Mahnung oder Kündigung/,/Vergrößern/,/Prüfbericht|jetzt prüfen/])assert.match(text,w);
    assert.equal(await b.locator('.dok-akt button').count(),5);
    if(m[0]!==360){assert.deepEqual(await oben(),vor,'Reihen springen');const r=await b.boundingBox();assert.ok(r.x>=0&&r.x+r.width<=m[0]);
      const frei=await page.evaluate(()=>{const b=document.querySelector('.dok.wpp-auf .wpp-dok-blatt'),akt=[...b.querySelectorAll('button')].filter(x=>x.offsetWidth);return akt.filter(x=>{const r=x.getBoundingClientRect(),e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !(e&&x.contains(e));}).map(x=>x.title||x.textContent);});assert.deepEqual(frei,[],'verdeckte Knöpfe');}
    await wegToast(page);await foto(page,'mehr-'+m[0]);
    assert.equal(await b.locator('[data-wpp-vorschau]').innerText(),'Vergrößern');
    if(m[0]!==360){await page.mouse.click(m[0]-3,m[1]-3);assert.equal(await page.locator('.dok.wpp-auf').count(),0,'Tipp daneben schließt');
      // unterste Reihe im Bild: das Blatt klappt nach oben und bleibt im Bild
      const unten=await page.evaluate(G=>[...document.querySelectorAll(G)].findLastIndex(k=>k.getBoundingClientRect().bottom<innerHeight-4),G);await page.locator(G).nth(unten).locator('.wpp-dok-mehr').click();const q=await page.locator('.dok.wpp-auf .wpp-dok-blatt').boundingBox();assert.ok(q.y>=0&&q.y+q.height<=m[1],'im Bild: '+JSON.stringify(q));await page.keyboard.press('Escape');assert.equal(await page.locator('.dok.wpp-auf').count(),0);}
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
    // nachgiebig: 8 % breitere Schrift (CI-Rechner, andere Handys) und 50 gewählte mit „Prüfen“ und „Einordnen“ schieben nichts aus dem Bild
    const eng=await page.evaluate(async()=>{const l=document.getElementById('wahlLeiste'),s=document.createElement('style'),aus=[];document.head.append(s);const mess=was=>{const b=[...l.querySelectorAll('button')].filter(x=>x.offsetWidth).map(x=>x.getBoundingClientRect());aus.push({was,quer:l.scrollWidth-l.clientWidth,min:Math.min(...b.map(q=>Math.min(q.width,q.height))),h:l.offsetHeight});};
      for(const w of ['.08em','.1em']){s.textContent='body *{letter-spacing:'+w+'!important}';mess('breite Schrift '+w);}const z=l.querySelector('[data-wahl-zahl] .wpp-wl-zeichen'),p=l.querySelector('[data-wpp-wl="pruefen"] .wpp-wl-zeichen'),alt=[z.textContent,p.textContent];z.textContent=z.textContent.replace(/\d+/,'50');p.textContent=p.textContent.replace(/\d+/,'50');
      const e=l.querySelector('[data-wpp-wl="pruefen"]').cloneNode(true);l.querySelector('[data-wahl-ende]').before(e);s.textContent='';mess('50 gewählt, zwei Aufgaben');s.textContent='body *{letter-spacing:.1em!important}';mess('50 gewählt, zwei Aufgaben, 10 % breiter');e.remove();[z.textContent,p.textContent]=alt;s.remove();return aus;});
    for(const e of eng)assert.ok(e.quer<=0&&e.min>=24&&e.h<=44,m[0]+': '+JSON.stringify(e));
    await foto(page,'auswahl-'+m[0]);
    await l.locator('.wpp-wl-info').click();assert.match(await page.locator('#toast').innerText(),/Lange drücken und ziehen/);await wegToast(page);
    await l.locator('[data-wahl-ende]').click();assert.ok(!(await l.isVisible()));await page.evaluate(()=>scrollTo(0,0));}
});
if(teil('G'))test('G · Sortieren: eine Pille, schmales Menü mit Haken (28 px), „von“/„bis“ mit TT.MM.JJ, × und Punkt, „Thema“ nur mit Themen, Tastatur',async()=>{
  for(const m of [M1000,M360]){const {page,fehler}=await hol(...m);await wegToast(page);await page.evaluate(()=>scrollTo(0,0));await page.mouse.move(3,3);
    const p=await page.evaluate(()=>{const s=document.getElementById('wppSort'),r=document.getElementById('wppSortRichtung');return {eins:s.parentElement===r.parentElement,vor:r.getBoundingClientRect().right<=s.getBoundingClientRect().left+1,text:s.textContent,h:s.parentElement.getBoundingClientRect().height};});
    assert.ok(p.eins&&p.vor&&p.h<=28,JSON.stringify(p));if(m[0]!==360)assert.match(p.text,/^Sortieren: Datum/);const label=()=>page.locator('#wppSort').getAttribute('aria-label');assert.equal(await label(),'Sortieren: Datum');
    const erste=()=>page.locator(G+' .dok-name').first().textContent();const a=await erste();await page.click('#wppSortRichtung');await page.waitForTimeout(120);assert.notEqual(await erste(),a,'dreht um');await page.click('#wppSortRichtung');
    await page.click('#wppSort');const mn=page.locator('#wppSortMenue');await mn.waitFor();
    const z=await page.evaluate(()=>{const e=document.getElementById('wppSortMenue'),r=e.getBoundingClientRect(),p=document.querySelector('.wpp-sort').getBoundingClientRect(),a=[...e.querySelectorAll('[role=menuitemradio]')];return {b:r.width,unter:r.top-p.bottom,rechts:Math.abs(r.right-p.right),im:r.left>=0&&r.bottom<=innerHeight,arten:a.map(x=>x.firstChild.textContent),h:a.map(x=>x.getBoundingClientRect().height),haken:a.filter(x=>x.getAttribute('aria-checked')==='true').map(x=>x.textContent),
      felder:[...e.querySelectorAll('.wpp-sm-zeile')].map(x=>{const f=x.querySelector('input,select').getBoundingClientRect();return {l:Math.round(f.left),r:Math.round(f.right),wort:x.querySelector('label').textContent,name:x.querySelector('input,select').getAttribute('aria-label'),text:x.querySelector('.wpp-sm-text')?.textContent};}),satz:e.innerText,kasten:document.querySelector('.sortier-box').offsetHeight};});
    assert.ok(z.b<=200&&z.im&&z.unter>=0&&z.unter<=8&&z.rechts<=8,JSON.stringify(z));assert.deepEqual(z.arten,['Datum','Brief','Name','Größe','Geändert','Seiten']);assert.ok(z.h.every(x=>x===28));assert.deepEqual(z.haken,['Datum✓']);
    assert.deepEqual(z.felder.map(x=>[x.wort,x.name,x.text]),[['von','Erstellt von','TT.MM.JJ'],['bis','Erstellt bis','TT.MM.JJ']]);assert.equal(new Set(z.felder.map(x=>x.l+'-'+x.r)).size,1,'in einer Flucht');assert.ok(!/Sortieren nach|Erstellt/.test(z.satz));assert.equal(z.kasten,0);
    await foto(page,'sortieren-'+m[0],{clip:{x:Math.max(0,m[0]-600),y:0,width:Math.min(600,m[0]),height:420}});
    // Tipp wählt und schließt; Tastatur; bei „Datum“ geht kein Kalender von selbst auf
    await page.evaluate(()=>{window.__kal=0;const p=HTMLInputElement.prototype,alt=p.showPicker;p.showPicker=function(){window.__kal++;return alt.call(this);};});
    await mn.locator('[data-wpp-sort="name"]').click();assert.equal(await mn.isVisible(),false);await page.waitForFunction(()=>document.getElementById('wppSort').getAttribute('aria-label')==='Sortieren: Name');
    await page.focus('#wppSort');await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>document.activeElement.dataset.wppSort),'name','Fokus auf der gewählten Art');await page.keyboard.press('ArrowUp');await page.keyboard.press('ArrowUp');assert.equal(await page.evaluate(()=>document.activeElement.dataset.wppSort),'erstellt');await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.getElementById('wppSort').getAttribute('aria-label')==='Sortieren: Datum');assert.equal(await page.evaluate(()=>document.activeElement.id),'wppSort');await page.keyboard.press('Enter');await page.keyboard.press('Escape');assert.equal(await mn.isVisible(),false);assert.equal(await page.evaluate(()=>document.activeElement.id),'wppSort','Esc gibt den Fokus zurück');assert.equal(await page.evaluate(()=>window.__kal),0,'Kalender ging von selbst auf');
    // Zeitraum: wirkt, kurzes Datum, × leert, Punkt an der Pille
    const punkt=()=>page.evaluate(()=>{const c=getComputedStyle(document.getElementById('wppSort'),'::after');return c.content==='""'&&c.width==='8px';});assert.equal(await punkt(),false);
    await page.click('#wppSort');await page.fill('#wppSort-von','2026-12-01');await page.waitForFunction(G=>document.querySelectorAll(G).length===20,G);assert.ok(await mn.isVisible(),'Menü bleibt offen');assert.equal(await mn.locator('.wpp-sm-text').first().textContent(),'01.12.26');
    await page.mouse.click(5,300);assert.equal(await mn.isVisible(),false,'Tipp daneben schließt');assert.equal(await punkt(),true,'Punkt zeigt den Filter');assert.equal(await label(),'Sortieren: Datum – Filter gesetzt');
    await page.waitForTimeout(100);await page.evaluate(()=>window.WPPKarten.klein());await page.click('#wppSort');await mn.locator('.wpp-sm-leeren').click();await page.waitForFunction(G=>document.querySelectorAll(G).length===50,G);assert.ok(await mn.isVisible());assert.equal(await punkt(),false);assert.equal(await mn.locator('.wpp-sm-leeren').count(),0);
    // Thema
    assert.equal(await mn.locator('[data-wpp-thema]').count(),0,'ohne Themen keine Zeile');await page.keyboard.press('Escape');
    const id=await page.locator(G).first().getAttribute('data-id');await page.evaluate(async id=>{await WPPDocAendern(id,d=>{d.briefkopf.thema={wert:'Versicherung'};});__wfpdf.suche.zeichneBibliothek();},id);await page.click('#wppSort');await mn.locator('[data-wpp-thema]').selectOption('Versicherung');await page.waitForFunction(G=>document.querySelectorAll(G).length===1,G);assert.equal(await punkt(),true);
    await mn.locator('[data-wpp-thema]').selectOption('');await page.waitForFunction(G=>document.querySelectorAll(G).length===50,G);await page.keyboard.press('Escape');await page.evaluate(async id=>{await WPPDocAendern(id,d=>{delete d.briefkopf.thema;});__wfpdf.suche.zeichneBibliothek();},id);assert.deepEqual(fehler,[]);}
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
    const r=await page.evaluate(async()=>{let lang=0,punkte=0;const alt=document.elementsFromPoint;document.elementsFromPoint=function(...a){punkte++;return alt.apply(this,a);};const po=new PerformanceObserver(l=>{for(const e of l.getEntries())lang=Math.max(lang,e.duration);});po.observe({entryTypes:['longtask']});let dom=0;const mo=new MutationObserver(l=>{dom+=l.length;});mo.observe(document.getElementById('dokGitter'),{subtree:true,childList:true,attributes:true});
      const max=document.documentElement.scrollHeight-innerHeight,z=[];let v=performance.now();for(let i=0;i<=90;i++){scrollTo(0,max*(i<45?i/45:(90-i)/45));await new Promise(requestAnimationFrame);const n=performance.now();z.push(n-v);v=n;}
      await new Promise(r=>setTimeout(r,400));po.disconnect();mo.disconnect();z.sort((a,b)=>a-b);return {weg:max,mittel:+(z.reduce((a,b)=>a+b)/z.length).toFixed(1),p95:+z[Math.floor(z.length*.95)].toFixed(1),lang:Math.round(lang),dom,punkte:Math.round(punkte/91),weg2:delete document.elementsFromPoint};});
    console.log('   ',m.join('×'),JSON.stringify(r));assert.equal(r.dom,0,'Rollen ändert nichts an den Karten');assert.ok(r.punkte<60,'✦ rechnet beim Rollen zu viel: '+r.punkte+' Messpunkte je Bild');assert.ok(r.lang<200,'längste Blockade '+r.lang);assert.ok(r.p95<100,'p95 '+r.p95);assert.deepEqual(fehler,[]);}
});
if(teil('J'))test('J · EN, RU, AR: Pille, Kachelzeile, Leiste und Kasten in der Sprache, nichts ragt hinaus',async()=>{
  for(const [lang,sort,zeile,ende] of [['en','Sort: Date',/ p\. · /,/[А-Яа-я]|Sortieren|Seiten/],['ru','Сортировка: Дата',/ с\. · /,/Sortieren|Seiten/],['ar','ترتيب: التاريخ',/ ص · /,/Sortieren|Seiten/]])for(const m of [M1000,M360]){
    const {page,fehler}=await u.seite({breite:m[0],hoehe:m[1],lang});await fuenfzig(page,6);assert.equal(await page.locator('#wppSort').getAttribute('aria-label'),sort);assert.match(await page.locator('.wpp-dok-zeile').first().textContent(),zeile);
    await page.evaluate(G=>document.querySelectorAll(G+' [data-haken]').forEach(h=>h.click()),G);await page.waitForTimeout(150);await page.click('#wppSort');await page.waitForTimeout(150);
    const x=await page.evaluate(()=>{const l=document.getElementById('wahlLeiste');return {quer:document.documentElement.scrollWidth-innerWidth,leiste:l.scrollWidth-l.clientWidth,h:l.getBoundingClientRect().height,t:document.getElementById('wppSortMenue').innerText+[...document.querySelectorAll('#wppSortMenue input')].map(i=>i.getAttribute('aria-label')).join('')+l.innerText+[...l.querySelectorAll('button')].map(b=>b.title+b.getAttribute('aria-label')).join('')};});
    assert.ok(x.quer<=0&&x.leiste<=0&&x.h<=44,lang+' '+m[0]+' '+JSON.stringify(x));assert.ok(!ende.test(x.t),lang+': '+x.t);assert.deepEqual(fehler,[]);await page.close();}
});
if(teil('O'))test('O · Querseite in der Bibliothek: ganz zu sehen und so breit wie das Bildfeld, Hochformat ohne graue Ränder, Kacheln beginnen links (Tablet 1333×745, Handy 360)',async()=>{
  for(const [b,h] of [[1333,745],[360,740]]){const {page,fehler}=await u.seite({breite:b,hoehe:h});await page.waitForFunction(()=>window.PDFLib);
    await page.evaluate(async()=>{const {PDFDocument,rgb}=PDFLib,fs=[];for(const [n,w,hh] of [['A Querseite Musterstadt',842,595],['B Hochformat Musterstadt',595,842]]){const p=await PDFDocument.create();p.addPage([w,hh]).drawRectangle({x:0,y:0,width:w,height:hh,color:rgb(0,0,1)});fs.push(new File([await p.save()],n+'.pdf',{type:'application/pdf'}));}await window.__wfpdf.importDateien(fs,null,{});});
    await page.waitForFunction(G=>{const k=[...document.querySelectorAll(G+' > .dok-bild')];return k.length===2&&k.every(x=>getComputedStyle(x).backgroundImage!=='none');},G);await wegToast(page);await page.waitForTimeout(400);
    for(const [i,soll] of [[0,595/842],[1,842/595]]){const k=page.locator(G).nth(i).locator('.dok-bild'),bild=(await k.screenshot()).toString('base64');
      const m=await page.evaluate(async d=>{const i=new Image();i.src='data:image/png;base64,'+d;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);const p=x.getImageData(0,0,i.width,i.height).data;let l=1e9,r=-1,o=1e9,u=-1,grau=0;for(let y=0;y<i.height;y++)for(let X=0;X<i.width;X++){const q=(y*i.width+X)*4,blau=p[q+2]>200&&p[q]<90;if(blau){l=Math.min(l,X);r=Math.max(r,X);o=Math.min(o,y);u=Math.max(u,y);}}const w=(i.height/2|0)*i.width*4+4*2;return {b:r-l+1,h:u-o+1,B:i.width,H:i.height,rand:[...p.slice(w,w+3)]};},bild);
      const wo=b+' '+i+' '+JSON.stringify(m);assert.ok(Math.abs(m.h/m.b-soll)<=.09*soll,wo+': Seite nicht ganz zu sehen');assert.ok(m.b>=m.B*(b===360&&i?.9:.97),wo+': Seite nicht so breit wie das Feld');if(i)assert.ok(m.rand[0]>250&&m.rand[1]>250||m.rand[2]>200,wo+': grauer Rand');}
    assert.ok((await page.locator(G).first().boundingBox()).x<=16,'beginnt links');await foto(page,'quer-'+b);assert.deepEqual(fehler,[]);await page.close();}
});
const farbSeiten=(page,l)=>page.evaluate(async l=>{const {PDFDocument,rgb}=PDFLib,fs=[];for(const [n,w,h,f] of l){const p=await PDFDocument.create();p.addPage([w,h]).drawRectangle({x:0,y:0,width:w,height:h,color:rgb(...f)});fs.push(new File([await p.save()],n+'.pdf',{type:'application/pdf'}));}await window.__wfpdf.importDateien(fs,null,{});},l);
if(teil('P'))test('P · Große Kachel: der Rahmen folgt dem Seitenbild (A4, Querseite, Kassenbon), auch im niedrigen Fenster; Knöpfe frei und ≥ 24 px',async()=>{
  for(const [b,h] of [[1333,745],[2000,1125],[820,420],[360,740]]){const {page,fehler}=await u.seite({breite:b,hoehe:h});await page.waitForFunction(()=>window.PDFLib);await farbSeiten(page,[['A Hochformat',595,842,[0,0,1]],['B Querseite',842,595,[0,0,1]],['C Kassenbon Musterladen',227,900,[0,0,1]]]);
    await page.waitForFunction(G=>document.querySelectorAll(G).length===3,G);await wegToast(page);await page.waitForTimeout(400);
    for(const [i,q] of [[0,595/842],[1,842/595],[2,227/900]]){const wo=b+'×'+h+' '+i;await page.locator(G).nth(i).scrollIntoViewIfNeeded();await page.waitForTimeout(300);/* Rollen macht klein */await page.locator(G).nth(i).locator(".dok-bild").focus();await page.keyboard.press('Space');await page.waitForSelector(gross+' [data-scharf="ja"]');await ruhe(page);
      const m=await page.evaluate(sel=>{const k=document.querySelector(sel),r=e=>{const x=e.getBoundingClientRect();return {x:x.x,y:x.y,w:x.width,h:x.height};};return {k:r(k),b:r(k.querySelector('.dok-bild')),knopf:[...k.querySelectorAll('button')].filter(e=>e.offsetWidth).map(e=>r(e)).map(e=>Math.min(e.w,e.h))};},gross),bild=Math.min(m.b.w,m.b.h*q);
      assert.ok(m.k.x>=0&&m.k.y>=0&&m.k.x+m.k.w<=b&&m.k.y+m.k.h<=h,wo+' im Fenster '+JSON.stringify(m));assert.ok(m.b.w-bild<=4||m.b.w<=186,wo+': Streifen neben dem Bild '+Math.round(m.b.w-bild)+' px, Kachel '+Math.round(m.b.w));assert.ok(m.b.h-m.b.w/q<=4||m.b.h<=80,wo+': leere Streifen über und unter dem Bild '+Math.round(m.b.h-m.b.w/q)+' px');assert.ok(Math.min(...m.knopf)>=24,wo+' Knöpfe '+m.knopf);assert.deepEqual(await verdeckt(page,gross+' button'),[],wo);
      await page.keyboard.press('Escape');await page.waitForFunction(s=>!document.querySelector(s),gross);}
    assert.deepEqual(fehler,[]);await page.close();}
});
if(teil('Q'))test('Q · Handy 280/360: über der Liste stehen nur Ordner · Sortieren und das Suchfeld (DE/EN/RU/AR, auch breitere Schrift und 130 %), Trefferzahl nie auf dem Namen',async()=>{
  for(const b of [280,360])for(const lang of ['de','en','ru','ar']){const {page,fehler}=await u.seite({breite:b,hoehe:740,lang});await fuenfzig(page,6);await wegToast(page);await page.waitForFunction(()=>document.getElementById('wppMehr').dataset.faellig==='ja');await page.fill('#bibSuche','Muster');await page.waitForTimeout(1500);
    for(const breit of ['','*{letter-spacing:.05em!important}','html{font-size:20.8px!important}*{letter-spacing:0!important;font-family:"DejaVu Sans",sans-serif!important}']){if(breit)await page.addStyleTag({content:breit});await page.waitForTimeout(200);
      const m=await page.evaluate(G=>{const r=e=>e.getBoundingClientRect(),z=[...document.querySelectorAll('.wpp-ordner-zeile button, #bibForm button')].filter(e=>e.offsetWidth),ueber=[];z.forEach((p,i)=>z.slice(i+1).forEach(q=>{const x=r(p),y=r(q);if(Math.min(x.right,y.right)-Math.max(x.left,y.left)>1&&Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>1)ueber.push((p.id||p.className)+'/'+(q.id||q.className));}));
        const auf=[];for(const k of document.querySelectorAll(G)){const z=k.querySelector('.treffer-zahl'),n=k.querySelector('.dok-name');if(!z||!z.offsetWidth)continue;const g=document.createRange();g.selectNodeContents(n);const q=z.getBoundingClientRect();for(const r of g.getClientRects())if(r.right>q.left+.5&&r.left<q.right-.5&&r.bottom>q.top+1&&r.top<q.bottom-1)auf.push(n.textContent+' '+[r.left,r.right,r.top,q.left,q.right,q.top].map(Math.round));}
        const s=r(document.getElementById('wppOrdnerWahl')),o=r(document.getElementById('wppSort')),f=r(document.getElementById('bibForm'));
        return {ueber,raus:z.filter(e=>r(e).left<0||r(e).right>innerWidth+.5).map(e=>e.id||e.className),reihe:Math.abs(s.top+s.height/2-o.top-o.height/2),abstand:Math.round(r(document.querySelector(G)).top-f.bottom),streifen:[...document.querySelectorAll('#sicherungErinnerung,#bedeutungLeiste')].filter(e=>e.offsetHeight).length,quer:document.documentElement.scrollWidth-innerWidth,auf,zahlen:document.querySelectorAll(G+' .treffer-zahl').length};},G);
      const wo=b+' '+lang+' '+breit.slice(0,20);assert.deepEqual([m.ueber,m.raus,m.streifen,m.quer,b===280&&/font-size/.test(breit)?[]:m.auf],[[],[],0,0,[]],wo+' '+JSON.stringify(m));assert.ok(m.reihe<=2&&m.abstand<=24,wo+': eine Reihe, die Liste gleich darunter '+JSON.stringify(m));assert.ok(m.zahlen>0);}
    if(lang==='de')await foto(page,'kopf-'+b);assert.deepEqual(fehler,[]);await page.close();}
});
if(teil('R'))test('R · Kacheln, Klapphandy bis Tablet: steht die Seite, liegt ✦ nie auf „⋯“, Kreis, ⚠ oder einem Knopf darüber, an jeder Rollstelle und auch nach dem Ändern der Fenstergröße',async()=>{
  const {page,fehler}=await u.seite({breite:1280,hoehe:800});await fuenfzig(page,60);await page.addStyleTag({content:'#dokGitter .dok-haken{opacity:.75}'});/* wie am Tablet ohne Maus: Kreis immer zu sehen */await wegToast(page);let gerueckt=0;
  // steht wirklich: Rollen vorbei, ✦ bewegt sich nicht mehr (langsame Rechner)
  const steht=async()=>{await page.waitForTimeout(260);let alt='',gleich=0;for(let i=0;i<60&&gleich<3;i++){const j=await page.evaluate(()=>{const r=document.getElementById('cp-stern').getBoundingClientRect();return [r.x,r.y,r.width].join();});gleich=j===alt?gleich+1:0;alt=j;await page.waitForTimeout(40);}};
  for(const [b,h,weit] of [[601,900],[673,841],[700,700],[740,975],[740,360],[653,280],[751,475],[760,475],[741,475],[820,800],[841,673],[882,344],[915,412],[975,740],[1024,768],[1333,745],/* quer mit Bildschirmtastatur: ✦ steht neben dem Suchfeld */[653,150],[653,185],[740,185,'.1em'],...['.05em','.1em'].flatMap(w=>[[653,280,w],[740,360,w],[882,344,w],[751,475,w]])]){
    await page.evaluate(w=>{let s=document.getElementById('probeWeit')||document.head.appendChild(Object.assign(document.createElement('style'),{id:'probeWeit'}));s.textContent=w?`*{letter-spacing:${w}!important}`:'';},weit||'');
    await page.evaluate(()=>scrollTo(0,0));await page.setViewportSize({width:b,height:h});await page.waitForTimeout(500);const hoch=await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight),lagen=new Set();
    for(const y of [0,...Array.from({length:8},(_,i)=>Math.min(hoch,9+i*31)),hoch]){await page.evaluate(y=>scrollTo(0,y),y);await steht();
      const m=await page.evaluate(G=>{const s=document.getElementById('cp-stern').getBoundingClientRect(),auf=[];for(const e of document.querySelectorAll(`${G} > :is(.wpp-dok-mehr, .dok-haken, .wpp-dok-warn), #wppOrdnerZeile button, #bibForm button, header.kopf button`)){const q=e.getBoundingClientRect();if(q.width&&q.right>s.left+.6&&q.left<s.right-.6&&q.bottom>s.top+.6&&q.top<s.bottom-.6)auf.push(e.className);}return {auf,t:Math.round(s.top),im:s.top>=0&&s.right<=innerWidth&&s.bottom<=innerHeight,min:Math.min(s.width,s.height),u:innerHeight-s.bottom};},G);
      assert.deepEqual(m.auf,[],b+'×'+h+' bei '+y+': ✦ verdeckt '+JSON.stringify(m));assert.ok(m.im&&m.min>=24&&m.u<=141,b+'×'+h+' '+(weit||'')+' bei '+y+' '+JSON.stringify(m));if(h<=200)assert.ok(m.min<=26||m.u<=80,b+'×'+h+' '+(weit||'')+' bei '+y+': groß nur unten am Platz, sonst klein in der Nähe '+JSON.stringify(m));lagen.add(m.t);}
    if(lagen.size>1)gerueckt++;if(b===751&&!weit||b===653&&weit==='.1em'){await page.evaluate(()=>scrollTo(0,0));await steht();await foto(page,'stern-'+b);}}
  assert.ok(gerueckt>=5,'rückt wirklich ('+gerueckt+')');assert.deepEqual(fehler,[]);await page.close();
});
