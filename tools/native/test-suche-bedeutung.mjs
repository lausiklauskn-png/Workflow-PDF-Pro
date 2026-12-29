// Bedeutungssuche in der Pro-App (Klaus 25.12.2026: nach jeder Wortsuche auch nach Bedeutung, neue Dokumente still einbezogen).
// A Pause: das stille Einordnen fragt WFPEinordnenPause – bei anderer Arbeit und beim Bedienen „ja“, bei der eigenen Aufgabe nicht
// B Stilles Einordnen ist unsichtbar: kein Balken, Demo-Schalter nicht gesperrt, kein Zählerpunkt; ausdrückliches Einordnen wie bisher
// C Nur ein Zeichen im Suchfeld (Klaus 28.12.2026): kein Kasten, keine Zeile, von selbst lädt nichts; ein Tipp prüft das Gerät und fragt einmal mit der Größe; vier Sprachen
// M Zeichen je Zustand: Ring beim Laden, Anhalten beim Einordnen, Fehler mit „Erneut versuchen“, an → Tipp schaltet aus
// D Abnahme: „ich suche meine Krankschreibungen“ zeigt die Bescheinigung oben – ohne Bedeutung, mit Bedeutung und ohne Wortliste; neue Dokumente kommen von
//   selbst dazu (Tresor), auch nach dem Neuladen; fehlt noch etwas, sagt es die Zeile
// E 500 Dokumente, Rechner auf ein Viertel gedrosselt: beim stillen Einordnen und Suchen kein Block über 200 ms
// F Modell nicht mehr auf dem Gerät: Öffnen und Suchen holen nichts aus dem Netz, das Zeichen steht auf aus; ebenso bei abgezogener Karte mit der Modell-Ablage
// H Ablage „KI-Modelle“: abgezogen ist nicht „fehlt“ (gemerkt bleibt, was dort liegt; „Nachsehen“ statt Laden; wieder da = Suche startet von selbst);
//   wirklich gelöscht = die normale Frage; ein Modell, das eine andere App dorthin gelegt hat, wird beim Start erkannt; nie wird eine Modelldatei gelöscht
// I Neue Fassung der App (echter Service Worker): das Modell im App-Speicher bleibt, die Suche startet ohne Netz
// J Tresor mitten im Einordnen gesperrt: der Kern wartet ruhig (WFP.speicherGesperrt), nach dem Entsperren geht es weiter, nichts wird neu gerechnet, nichts gemeldet
// K Echtes Modul 03, gestellte Rechenbibliothek, je Hülle ihre Adresse: liegt eine vollständige Kopie da, startet die Suche ohne Frage und ohne Netz (Windows tauri.localhost,
//   Android localhost mit Ablage); liegt keine da, bleibt das Zeichen aus und nichts wird geladen
// Sprachmodell gestellt (suche-umgebung.mjs). WWW=<Ordner> prüft ein anderes Bündel (gegenprobe-suche-bedeutung.mjs), TEIL=AB fährt nur diese Teile.
import test from 'node:test';
import assert from 'node:assert/strict';
import {umgebung,WWW} from './bibliothek-umgebung.mjs';
import {warteBis} from './warten.mjs';
import {paket} from '../../native/sprachkern/modellablage.mjs';
import {mkdir,readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {join,extname} from 'node:path';
import {chromium} from 'playwright-core';
import {root} from './prepare-web.mjs';
import {ortStellen} from './ablage-stellen.mjs';
import {UNTERLAGEN,unterlagenEinlesen,modellStellen,suchen,trefferNamen,AU,GEHALT} from './suche-umgebung.mjs';
const FOTO_ORT=join(root,'docs/vorschau/1.0.40');
const teil=process.env.TEIL||'',da=n=>!teil||teil.includes(n);
const AUS={wfpdf_einst_v1:JSON.stringify({bedeutung:false})};
const ruhe=page=>page.waitForTimeout(1700);   // länger als RUHE in native-hintergrund.js
const sinn=page=>page.getAttribute('#wppSinn','data-sinn'),einschalten=async page=>{await page.click('#wppSinn');await page.click('[data-pz-wahl="ja"]');};   // Zeichen im Suchfeld
const kasten=page=>page.evaluate(()=>[...document.querySelectorAll('#bedeutungLeiste,[data-bed-angebot],[data-bed-an],#sicherungErinnerung')].filter(e=>e.getBoundingClientRect().height>0).length);
const grund=page=>page.evaluate(()=>WFPEinordnenPause.grund());

test('Bedeutungssuche in der Hülle',async t=>{
  const u=await umgebung(t);
  const fertig=page=>page.waitForFunction(()=>!__wfpdf.bedeutung.BED.einLauf&&__wfpdf.S.docs.length>0&&__wfpdf.bedeutung.offeneEinordnen().length===0,null,{timeout:90000});
  const foto=async(page,name)=>{if(!process.env.FOTOS)return;await mkdir(FOTO_ORT,{recursive:true});await page.waitForTimeout(400);await page.screenshot({path:join(FOTO_ORT,name+'.png')});};
  if(da('A'))await t.test('A Pause: andere Aufgabe, Stapel lesen und ablegen, Texterkennung, Bedienung; eigene Aufgabe nicht',async()=>{
    const {page,fehler}=await u.seite({vorher:AUS});await ruhe(page);
    assert.equal(await grund(page),'','in Ruhe keine Pause');
    assert.equal(await page.evaluate(async()=>{const a=await ProHintergrund.beginnen({art:'sichern',titel:'x'});const g=WFPEinordnenPause();a.ende();return [g,WFPEinordnenPause()].join();}),'true,false','Sichern hält an, danach geht es weiter');
    assert.equal(await page.evaluate(async()=>{const B=__wfpdf.bedeutung.BED;B.hg=await ProHintergrund.beginnen({art:'einordnen',titel:'x'});const g=WFPEinordnenPause.grund();const b=await ProHintergrund.beginnen({art:'stapel',titel:'x'});const h=WFPEinordnenPause.grund();b.ende();B.hg.ende();B.hg=null;return g+'|'+h;}),'|aufgabe','die eigene Aufgabe hält sich nicht selbst an, eine zweite schon');
    // Ablegen: der echte Weg, mitten drin gefragt
    assert.deepEqual(await page.evaluate(async()=>{const P=PDFLib.PDFDocument,pdf=await P.create();pdf.addPage();const b=await pdf.save(),aus=[];
      await WPPStapel.ablegen({id:'x',name:'Probe.pdf',briefe:[{seiten:[0],titel:'Musterbrief',ordner:'',datum:'',absender:'',termine:[],bestaetigt:true}]},[{zeilen:[]}],b,{},()=>aus.push(WPPStapel.legtAb(),WFPEinordnenPause.grund())).catch(e=>aus.push('F '+e.message));
      return [aus[0],aus[1],WPPStapel.legtAb()];}),[true,'stapel',false],'beim Ablegen');
    await ruhe(page);
    assert.equal(await page.evaluate(()=>{let z=document.getElementById('wppOcrZeile');const neu=!z;if(neu){z=document.createElement('div');z.id='wppOcrZeile';document.body.append(z);}z.hidden=false;const g=WFPEinordnenPause.grund();z.hidden=true;const h=WFPEinordnenPause.grund();if(neu)z.remove();return g+'|'+h;}),'texterkennung|');
    await page.type('#bibSuche','a');assert.equal(await grund(page),'bedienung','beim Tippen');await ruhe(page);assert.equal(await grund(page),'','kurz danach weiter');
    await page.mouse.move(300,300);await page.mouse.move(340,340);assert.equal(await grund(page),'','die Maus nur bewegen zählt nicht');
    assert.deepEqual(fehler,[]);await page.close();
  });
  if(da('B'))await t.test('B Stilles Einordnen: kein Balken, Demo nicht gesperrt, kein Zählerpunkt; ausdrücklich wie bisher',async()=>{
    const {page,fehler}=await u.seite({breite:360,hoehe:740,vorher:AUS});await unterlagenEinlesen(page);
    const stelle=still=>page.evaluate(still=>{const B=__wfpdf.bedeutung.BED,l=document.getElementById('bedeutungLeiste');B.still=still;__wfpdf.EINST.bedAngehalten=!still;B.zustand='ordnet';B.ordnet=null;__wfpdf.bedeutung.bedeutungZeichnen();l.toggleAttribute('data-bed-still',still);},still);
    // Zahl am Punkt der Kachel „Prüfen“: ungeprüfte Dokumente, dazu noch nicht eingeordnete – aber nur, wenn man dafür etwas tun muss
    const zahl=async()=>{await page.evaluate(()=>{WPPBibliothek.feldZu();WPPBibliothek.feldAuf();});const n=await page.evaluate(()=>+(document.querySelector('#wppFeld [data-wpp-k="pruefen"] .wpp-k-punkt')?.textContent||0));await page.evaluate(()=>WPPBibliothek.feldZu());return n;};
    const sicht=async()=>await kasten(page)?'kasten':await sinn(page);
    await stelle(false);await warteBis(page,()=>document.getElementById('wppSinn').dataset.sinn==='ordnet');assert.equal(await sicht(),'ordnet');
    assert.ok((await page.evaluate(()=>WFPDemo.beschaeftigt())).includes('einordnen'),'ausdrücklich gestartet: Demo wartet');const vorher=await zahl();
    await stelle(true);await warteBis(page,()=>document.getElementById('wppSinn').dataset.sinn==='bereit',null,{frist:3000});
    assert.equal(await sicht(),'bereit');assert.deepEqual(await page.evaluate(()=>WFPDemo.beschaeftigt()),[],'still: Demo nicht gesperrt');
    assert.equal(vorher-await zahl(),8,'still: die 8 Unterlagen zählen nicht als offene Aufgabe');
    assert.deepEqual(fehler,[]);await page.close();
  });
  if(da('C'))await t.test('C Nur ein Zeichen im Suchfeld: kein Kasten, nichts lädt von selbst; Tipp prüft das Gerät und fragt einmal mit der Größe; DE/EN/RU/AR',async()=>{
    for(const lang of ['de','en','ru','ar']){
      const {page,fehler}=await u.seite({breite:360,hoehe:740,lang,vorher:{}});await page.evaluate(modellStellen,0);await unterlagenEinlesen(page);
      for(const q of ['Miet','Krankschreibung','Zebrastreifen']){await suchen(page,q);await page.waitForTimeout(1400);assert.deepEqual([await kasten(page),await page.locator('.pz-frage').count(),await sinn(page)],[0,0,'aus'],lang+' '+q+': weder Kasten noch Frage');}
      const lage=await page.evaluate(()=>{const f=document.getElementById('bibSuche').getBoundingClientRect(),k=['wppSinn','bibMic','bibLos'].map(i=>document.getElementById(i).getBoundingClientRect());return {im:k.every(r=>r.left>=f.left&&r.right<=f.right+1&&r.width>=40&&r.height>=40),ab:k[0].right<=k[1].left&&k[1].right<=k[2].left,platz:k[0].left-f.left,quer:document.documentElement.scrollWidth-innerWidth};});
      assert.ok(lage.im&&lage.ab&&lage.platz>=180&&!lage.quer,lang+': im Feld, nebeneinander, Platz zum Schreiben '+JSON.stringify(lage));
      await page.click('#wppSinn');const frage=page.locator('.pz-frage');assert.match(await frage.innerText(),/135[\s\S]*family-projekt\.de[\s\S]*Hugging Face/,lang+': Größe und Herkunft');assert.deepEqual(await page.locator('[data-pz-wahl]').evaluateAll(l=>l.map(b=>b.dataset.pzWahl)),['nein','ja']);
      assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.pz-frage, .pz-frage button')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&(b.tagName!=='BUTTON'||r.height>=44);})),lang+': ganz im Bild, gut zu treffen');
      if(lang==='de')await foto(page,'sinn-frage-360');
      await page.click('[data-pz-wahl="nein"]');await page.waitForTimeout(300);assert.deepEqual([await sinn(page),await page.evaluate(()=>[__emb.init,__emb.batches,__emb.fragen].join())],['aus','0,0,0'],lang+': Nein heißt nein');
      // Geht es hier gar nicht, steht der Grund da, und nichts lädt
      if(lang==='de'){for(const [wie,tun,re] of [['zu wenig Platz',()=>{navigator.storage.estimate=async()=>({quota:200e6,usage:0});},/nur noch 200 MB/],['ohne Netz',()=>{navigator.storage.estimate=async()=>({quota:9e9,usage:0});Object.defineProperty(navigator,'onLine',{value:false,configurable:true});},/nicht im Internet/],['wenig Arbeitsspeicher',()=>{Object.defineProperty(navigator,'deviceMemory',{value:1,configurable:true});},/Arbeitsspeicher/]]){
        await page.evaluate(tun);await page.click('#wppSinn');assert.match(await frage.innerText(),re,wie);assert.equal(await page.locator('[data-pz-wahl="ja"]').count(),0,wie+': kein Laden angeboten');await page.click('[data-pz-wahl="ok"]');assert.equal(await sinn(page),'aus');}}
      assert.equal(await page.evaluate(()=>__emb.init),0,lang+': ohne „Laden“ wird kein Modell geladen');assert.deepEqual(fehler,[]);await page.close();
    }
  });
  if(da('M'))await t.test('M Zeichen je Zustand: Ring, Anhalten, Fehler, ausschalten',async()=>{
    const {page,fehler}=await u.seite({breite:360,hoehe:740,vorher:AUS});await page.evaluate(modellStellen,0);await unterlagenEinlesen(page);
    const stelle=(z,mehr={})=>page.evaluate(([z,mehr])=>{Object.assign(__wfpdf.bedeutung.BED,{still:false,ordnet:null,fehler:''},mehr,{zustand:z});__wfpdf.bedeutung.bedeutungZeichnen();},[z,mehr]),ist=z=>warteBis(page,z=>document.getElementById('wppSinn').dataset.sinn===z,z);
    const wort=()=>page.locator('#toast').innerText(),name=()=>page.getAttribute('#wppSinn','aria-label');
    await stelle('laedt',{stand:{prozent:45}});await ist('laedt');assert.match(await name(),/45 %/);assert.equal(await page.evaluate(()=>document.getElementById('wppSinn').style.getPropertyValue('--p')),'45%','Ring zeigt den Stand');
    await page.click('#wppSinn');assert.match(await wort(),/lädt … 45 %/);assert.equal(await sinn(page),'laedt','Tippen bricht das Laden nicht ab');await foto(page,'sinn-laedt-360');
    await stelle('ordnet',{ordnet:{fertig:2,gesamt:8}});await ist('ordnet');assert.match(await name(),/25 %/);await page.evaluate(()=>{const b=__wfpdf.bedeutung,e=b.einordnenStopp;window.__halt=0;b.einordnenStopp=()=>{__halt++;return e();};});
    await page.click('#wppSinn');await page.click('[data-pz-wahl="weiter"]');assert.equal(await page.evaluate(()=>__halt),0);await page.click('#wppSinn');await page.click('[data-pz-wahl="halt"]');assert.equal(await page.evaluate(()=>__halt),1,'Anhalten geht über den Kern');
    await stelle('fehler',{fehler:'Netz weg',fehlerArt:'fehlt',modellTot:true});await ist('fehler');assert.equal(await kasten(page),0,'auch beim Fehler kein Kasten');await page.click('#wppSinn');assert.ok((await page.locator('.pz-frage p').innerText()).length>10,'der Grund steht da');
    await page.click('[data-pz-wahl="nochmal"]');
    // Das Modell liegt nicht (mehr) auf dem Gerät: der Kern fragt vor dem Laden, mit der Größe
    await page.waitForSelector('#modals [data-j]');assert.match(await page.locator('#modals .dlg').last().innerText(),/135 MB/);assert.equal(await page.evaluate(()=>__emb.init),0,'vor der Antwort lädt nichts');await page.click('#modals [data-j]');await fertig(page);await ist('bereit');assert.ok(await page.evaluate(()=>__emb.init>0),'„Erneut versuchen“ lädt wirklich');
    await stelle('fehler',{fehler:'Netz weg'});await ist('fehler');await page.click('#wppSinn');await page.click('[data-pz-wahl="aus"]');await ist('aus');
    await stelle('bereit');await ist('bereit');assert.equal(await page.getAttribute('#wppSinn','aria-pressed'),'true');await page.click('#wppSinn');await ist('aus');assert.match(await wort(),/Bedeutung ist aus/);
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('wfpdf_einst_v1')).bedeutung),false,'bleibt aus, auch bei der nächsten Suche');assert.deepEqual(fehler,[]);await page.close();
  });
  if(da('L'))await t.test('L Modell schon auf dem Gerät: die Suche nach Bedeutung geht beim Suchen von selbst an, ohne Frage und ohne Netz; unvollständig: Frage; selbst ausgeschaltet: bleibt aus, ein Tipp genügt',async()=>{
    const M='https://family-projekt.de/models/Xenova/multilingual-e5-small/',D=['config.json','tokenizer.json','tokenizer_config.json','onnx/model_quantized.onnx'];
    for(const [wie,dateien,einst] of [['ganz da',D,null],['eine Datei fehlt',D.slice(0,3),null],['selbst ausgeschaltet',D,{bedeutung:false}]]){
      const {page,fehler}=await u.seite({breite:360,hoehe:740,vorher:einst?{wfpdf_einst_v1:JSON.stringify(einst)}:{}}),netz=[];await page.context().route(/https:\/\//,r=>{netz.push(r.request().url());return r.abort();});
      await page.evaluate(modellStellen,0);await unterlagenEinlesen(page);await page.evaluate(async([M,D])=>{const c=await caches.open('transformers-cache');for(const d of D)await c.put(M+d,new Response('{}'));},[M,dateien]);
      const an=()=>page.waitForFunction(()=>__wfpdf.bedeutung.BED.ergebnis&&!__wfpdf.bedeutung.BED.ergebnis.dauert&&!__wfpdf.bedeutung.BED.einLauf&&!__wfpdf.bedeutung.offeneEinordnen().length,null,{timeout:60000}),gemerkt=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('wfpdf_einst_v1')).bedeutung);
      assert.equal(await page.evaluate(()=>__wfpdf.bedeutung.BED.zustand),'aus',wie+': vor der Suche startet nichts');await suchen(page,'Miete');
      if(wie==='ganz da'){await an();assert.equal(await gemerkt(),true,'bleibt an');assert.equal(await sinn(page),'bereit');}
      else{await page.waitForTimeout(1500);assert.equal(await sinn(page),'aus',wie);await page.click('#wppSinn');
        if(einst){await an();assert.equal(await page.locator('.pz-frage').count(),0,'nichts zu laden, also keine Frage');assert.equal(await gemerkt(),true);}else assert.match(await page.locator('.pz-frage').innerText(),/135 MB/,'zu laden, also gefragt');}
      assert.equal(await kasten(page),0,wie+': kein Kasten');assert.deepEqual(netz.filter(x=>/jsdelivr|huggingface|family-projekt\.de\/models/.test(x)),[],wie+': nichts aus dem Netz');assert.deepEqual(fehler,[]);await page.close();
    }
  });
  // „vorher“ wird bei jedem Laden neu gesetzt; wer nach dem Neuladen weitermisst, lässt es weg
  const AN={wfpdf_einst_v1:JSON.stringify({bedeutung:true})};
  // Das Modell „liegt“ unter /models/ auf dem Gerät: der Kern (ab 1.2.21) sieht dort nach, bevor er es nach einem Neuladen von selbst wieder benutzt
  const gestellt=async(page,ms=0)=>{await page.route('**/models/Xenova/multilingual-e5-small/config.json',r=>r.fulfill({contentType:'application/json',body:'{}'}));await page.addInitScript(`(${modellStellen})(${ms});window.SBKIM_MODEL_ROOT='/models/';`);await page.reload();await page.waitForFunction(()=>window.__wfpdf&&window.WPPBibliothek&&window.PDFLib&&(!window.WFPNativeVault||!WFPNativeVault.gate.blocked));};
  if(da('D'))await t.test('D Abnahme: Bescheinigung oben – aus, an, ohne Wortliste; Neues von selbst, auch nach dem Neuladen',async()=>{
    for(const [breite,hoehe] of [[360,740],[1280,800]]){
      const {page,fehler}=await u.seite({breite,hoehe});await gestellt(page);await unterlagenEinlesen(page);
      for(const q of ['ich suche meine Krankschreibungen','Krankschreibung','gelber Schein']){await suchen(page,q);const l=await trefferNamen(page);assert.equal(l[0],AU,breite+' aus, „'+q+'“: '+l.join(' | '));}
      await suchen(page,'ich suche meine Krankschreibungen');assert.deepEqual(await trefferNamen(page),[AU,GEHALT],breite+': die Gehaltsabrechnung steht dahinter');await foto(page,'suche-angebot-'+breite);
      await einschalten(page);await fertig(page);
      await suchen(page,'ich suche meine Krankschreibungen');await page.waitForFunction(()=>__wfpdf.bedeutung.BED.ergebnis?.frage==='ich suche meine Krankschreibungen');
      let l=await trefferNamen(page);assert.equal(l[0],AU,breite+' an: '+l.join(' | '));assert.equal(new Set(l).size,l.length,'kein Treffer doppelt');await foto(page,'suche-bedeutung-'+breite);
      // Nach dem Neuzeichnen stehen die Karten rund 10 ms ohne „⋯“ da: erst messen, wenn jede eins hat, sonst wäre die Probe grün, ohne etwas gemessen zu haben (Fund Browser-App)
      await page.waitForFunction(()=>{const l=[...document.querySelectorAll('#dokGitter > .dok')];return l.length>0&&l.every(k=>k.querySelector(':scope > .wpp-dok-mehr'));},null,{timeout:5000});
      const lage=await page.evaluate(()=>({auf:[...document.querySelectorAll('#dokGitter > .dok')].flatMap(k=>{const f=k.querySelector('.dok-fund')?.getBoundingClientRect();return f?[...k.querySelectorAll(':scope > .wpp-dok-mehr,:scope > .wpp-dok-warn')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.left<f.right-1&&r.right>f.left+1&&r.top<f.bottom-1&&r.bottom>f.top+1;}).map(e=>e.className):[];}),
        satz:[...document.querySelectorAll('[data-bed-grenze]')].some(e=>e.getBoundingClientRect().height>0)}));
      assert.deepEqual(lage,{auf:[],satz:false},breite+': „⋯“ und ⚠ nie auf dem Fundtext, kein Rechensatz unter den Treffern');
      // ohne Wortliste, allein über die Bedeutung: das Suchwort steht so in keinem Dokument
      await page.evaluate(()=>{window.__liste=globalThis.__WFP_ALLTAG;globalThis.__WFP_ALLTAG=null;__wfpdf.suche.TEXTE.clear();});
      await suchen(page,'Krankschreibungen');await page.waitForFunction(()=>__wfpdf.bedeutung.BED.ergebnis?.frage==='Krankschreibungen');l=await trefferNamen(page);
      assert.ok(l.slice(0,2).includes(AU),breite+' ohne Wortliste: '+l.join(' | '));await page.evaluate(()=>{globalThis.__WFP_ALLTAG=window.__liste;__wfpdf.suche.TEXTE.clear();});
      // ein neues Dokument: ohne Tipp, ohne Balken
      await suchen(page,'');await unterlagenEinlesen(page,[['Neuer Brief',['Rundschreiben zum Aufzug.']]]);let balken=0;for(let i=0;i<60;i++){if(await page.locator('#bedeutungLeiste').isVisible())balken++;if(await page.evaluate(()=>__wfpdf.S.docs.length===9&&__wfpdf.bedeutung.offeneEinordnen().length===0))break;await page.waitForTimeout(100);}
      await fertig(page);assert.equal(balken,0,'kein Balken beim stillen Einordnen');
      // Neuladen: bleibt an, holt nach, was während des Schließens dazukam
      await page.evaluate(()=>{__emb.ms=1e6;});await unterlagenEinlesen(page,[['Noch ein Brief',['Lohn und Gehalt.']]]);await suchen(page,'Aufzug');
      await page.waitForFunction(()=>{const z=document.querySelector('#dokGitter [data-bed-nochnicht]');return z&&!z.hidden&&/1 von 10/.test(z.textContent)&&z.getBoundingClientRect().height>0;},null,{timeout:15000});await foto(page,'suche-noch-nicht-'+breite);
      await page.reload();await page.waitForFunction(()=>window.__wfpdf&&window.WPPBibliothek&&!WFPNativeVault.gate.blocked);await fertig(page);
      assert.equal(await page.evaluate(()=>__wfpdf.S.docs.length),10);assert.ok(await page.evaluate(()=>__emb.batches)<=2,'nach dem Neuladen nur das Fehlende');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0,breite+': kein Querrollen');assert.deepEqual(fehler,[]);await page.close();
    }
  });
  const DROSSEL=+process.env.DROSSEL||1;   // DROSSEL=4: langsames Gerät, nur zum Messen (die Grenze gilt bei voller Leistung)
  if(da('E'))await t.test('E 500 Dokumente: längster Block unter 200 ms; beim Nachlegen rechnet die Hülle nicht je Stück neu; „älteste zuerst“ springt nicht',async()=>{
    const {page,fehler}=await u.seite({app:false});await gestellt(page);
    await page.evaluate(async()=>{const D=WFP.DB,t='Rundschreiben an alle Bewohner im Musterweg. Der Aufzug wird gewartet, bitte die Treppe benutzen.'.split(' ');for(let i=0;i<500;i++){const id='d'+i,j=new Date(Date.now()-i*1000).toISOString();
      const seite=Array.from({length:220},(_,k)=>[t[k%t.length]+(k===7?' Nummer '+i:''),5+k%9*10,5+(k/9|0)*3.5,8,2]);await D.put('texte',{id,seiten:[seite]});await D.put('docs',{id,name:'Schreiben '+i,pages:[{w:595,h:842}],fields:[],createdAt:j,updatedAt:j,thumb:''});}});
    await unterlagenEinlesen(page);await page.evaluate(()=>{__wfpdf.EINST.bedeutung=true;__wfpdf.einstSpeichern();});await page.reload();await page.waitForFunction(()=>window.__wfpdf&&__wfpdf.S.docs.length>=508,null,{timeout:30000});
    const cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:DROSSEL});
    await page.evaluate(()=>{window.__lang=[];new PerformanceObserver(l=>{for(const e of l.getEntries())__lang.push(Math.round(e.duration));}).observe({type:'longtask'});});
    await page.waitForFunction(()=>__wfpdf.bedeutung.BED.still===true,null,{timeout:30000});await page.waitForTimeout(6000);await page.waitForFunction(()=>508-__wfpdf.bedeutung.offeneEinordnen().length>5,null,{timeout:60000});
    const still=await page.evaluate(()=>({lang:Math.max(0,...__lang.splice(0)),n:508-__wfpdf.bedeutung.offeneEinordnen().length}));
    await page.fill('#bibSuche','ich suche meine Krankschreibungen');await page.press('#bibSuche','Enter');await page.waitForFunction(()=>document.querySelector('#dokGitter > .dok'),null,{timeout:30000});await page.waitForTimeout(3000);
    const suche=await page.evaluate(()=>Math.max(0,...__lang.splice(0))),oben=(await trefferNamen(page))[0];
    await suchen(page,'Aufzug');await page.waitForFunction(()=>document.querySelectorAll('#dokGitter > .dok').length>=500&&!document.querySelector('#dokGitter').dataset.kartenOffen,null,{timeout:60000});await page.waitForTimeout(3000);const viele=await page.evaluate(()=>Math.max(0,...__lang.splice(0)));await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
    t.diagnostic?.('');console.log(`# 508 Dokumente, Rechenleistung 1/${DROSSEL}: stilles Einordnen längster Block ${still.lang} ms (${still.n} fertig), Suchen ${suche} ms, 500 Treffer ${viele} ms`);
    assert.equal(oben,AU);assert.ok(still.n>5,'es kommt voran: '+still.n);assert.ok(still.lang<200,'stilles Einordnen: '+still.lang+' ms');assert.ok(suche<200,'Suchen: '+suche+' ms');assert.ok(viele<200,'500 Treffer: '+viele+' ms');
    // Neu zeichnen: der Kern legt 460 Karten in Stücken nach. Die Hülle rechnet Kopf und ✦ dabei höchstens ein paar Mal, nicht je Stück; danach sind alle Karten fertig
    await suchen(page,'');await page.waitForFunction(()=>!document.querySelector('#dokGitter').dataset.kartenOffen);await page.waitForTimeout(500);
    const ruhe=await page.evaluate(async()=>{const zahl={stern:0,kopf:0},mass=Element.prototype.getBoundingClientRect;for(const [k,q] of [['stern','#cp-stern'],['kopf','header.kopf']]){const e=document.querySelector(q);e.getBoundingClientRect=function(){zahl[k]++;return mass.call(this);};}
      __wfpdf.suche.zeichneBibliothek();const g=document.querySelector('#dokGitter');let stuecke=0,alt='';
      while(g.dataset.kartenOffen){if(g.dataset.kartenOffen!==alt){alt=g.dataset.kartenOffen;stuecke++;}await new Promise(r=>requestAnimationFrame(r));}const waehrend={...zahl};await new Promise(r=>setTimeout(r,1500));
      return {waehrend,stuecke,karten:g.querySelectorAll(':scope > .dok').length,ohne:[...g.querySelectorAll(':scope > .dok')].filter(k=>!k.querySelector(':scope > .wpp-dok-mehr')).length};});
    assert.equal(ruhe.karten,508);assert.equal(ruhe.ohne,0,'jede Karte hat ihr „⋯“');assert.ok(ruhe.stuecke>3,'in Stücken: '+ruhe.stuecke);console.log('# Nachlegen: '+JSON.stringify(ruhe));assert.ok(ruhe.waehrend.kopf<=4&&ruhe.waehrend.stern<=16,'beim Nachlegen neu gerechnet: '+JSON.stringify(ruhe));
    // „älteste zuerst“: vom ersten Bild an die ältesten oben, kein Umspringen, wenn die letzten Karten da sind
    await page.evaluate(()=>{__wfpdf.EINST.sortierung='erstellt';localStorage.setItem('wpp_sort_ab_v1','0');__wfpdf.suche.zeichneBibliothek();});
    const oben2=await page.evaluate(async()=>{const g=document.querySelector('#dokGitter'),erste=()=>g.querySelector(':scope > .dok').dataset.id,vorher=erste(),da=new Set();document.querySelector('#wppSortRichtung').click();
      do{da.add(erste());await new Promise(r=>requestAnimationFrame(r));}while(g.dataset.kartenOffen);await new Promise(r=>setTimeout(r,300));da.add(erste());return {vorher,da:[...da],letzte:[...g.querySelectorAll(':scope > .dok')].at(-1).dataset.id};});
    assert.deepEqual(oben2.da,['d499'],'älteste oben, von Anfang an');assert.equal(oben2.letzte,oben2.vorher,'genau umgedreht');
    assert.deepEqual(fehler,[]);await page.close();
  });
  if(da('G'))await t.test('G „HU / AU“ im Prüfbericht heißt Abgasuntersuchung, nicht Krankschreibung (Wortliste ab Familienakte 2.28.144)',async()=>{
    const {page,fehler}=await u.seite({app:false});const TUEV='Werkstatt März 2026';await unterlagenEinlesen(page,[...UNTERLAGEN,[TUEV,['Prüfbericht HU / AU, Fahrzeug bestanden, Plakette zugeteilt.']]]);
    for(const q of ['Krankschreibung','AU']){await suchen(page,q);const l=await trefferNamen(page);assert.equal(l[0],AU,q+': '+l.join(' | '));assert.ok(!l.includes(TUEV),q+': '+l.join(' | '));}
    await suchen(page,'TÜV');assert.deepEqual(await trefferNamen(page),[TUEV]);assert.deepEqual(fehler,[]);await page.close();
  });
  if(da('F'))await t.test('F Modell weg oder Karte abgezogen: nichts wird ungefragt geholt, erst der Tipp fragt',async()=>{
    for(const karte of [false,true]){
      const {page,fehler}=await u.seite({breite:360,hoehe:740,vorher:{...AN,...(karte?{wpp_spracherkennung_v1:JSON.stringify({weg:'android',bedeutungAblage:true})}:{})}});const netz=[];
      await page.context().route(/https:\/\//,r=>{netz.push(r.request().url());return r.abort();});
      // Modell lag in der Ablage „KI-Modelle“ auf der Karte (so gemerkt); jetzt ist die Karte abgezogen: der Ordner ist gewählt, die Dateien fehlen
      if(karte)await page.addInitScript(()=>{const C=window.Capacitor;if(C)C.Plugins.ModellAblage={stand:async()=>({gewaehlt:true,ort:'SD-Karte › KI-Modelle'}),info:async()=>{window.__gefragt=true;return {da:false};},pruefsumme:async()=>({sha256:''})};});
      await unterlagenEinlesen(page);await page.reload();await page.waitForFunction(()=>window.WPPBibliothek&&window.__wfpdf&&__wfpdf.S.docs.length===8);await page.waitForTimeout(1500);const nichts=()=>assert.deepEqual(netz.filter(x=>/jsdelivr|huggingface|family-projekt\.de\/models/.test(x)),[],'nichts geholt'+(karte?' (Karte weg)':''));nichts();
      await suchen(page,'Krankschreibung');await page.waitForTimeout(1800);nichts();assert.equal(await sinn(page),'aus');
      assert.equal(await page.evaluate(()=>__wfpdf.bedeutung.BED.zustand),'aus');
      if(karte)assert.equal(await page.evaluate(()=>window.__gefragt),true,'die Ablage wurde wirklich gefragt');
      await page.click('#wppSinn');if(karte){assert.match(await page.locator('.pz-frage').innerText(),/nicht erreichbar/);await page.click('[data-pz-wahl="sehen"]');await page.waitForTimeout(500);assert.match(await page.locator('.pz-frage').innerText(),/Immer noch nicht/);nichts();}
      await page.click(karte?'[data-pz-wahl="laden"]':'[data-pz-wahl="ja"]');await page.waitForTimeout(800);assert.ok(netz.length>0,'erst der Tipp lädt');assert.deepEqual(fehler,[]);await page.close();
    }
  });
  /* Gestellte Ablage: window.__karte = { da: Karte steckt, modell: Modell liegt dort, frei: Ordner freigegeben }; geantwortet wird wie im Plugin (abgezogen = „nicht da“, leere Prüfsumme) */
  const P=paket('bedeutung'),GROSS=Object.fromEntries(Object.entries(P.gross).map(([d,x])=>[`${P.ordner}/${P.unter}/${d}`,x]));
  const ablageStellen=async(page,karte)=>{await page.addInitScript(modellStellen,0);await page.addInitScript(([GROSS,karte])=>{const C=window.Capacitor;if(!C)return;window.__karte={...karte,...JSON.parse(sessionStorage.getItem('karte')||'{}')};window.__geloescht=[];
    const hat=p=>__karte.da&&__karte.frei!==false&&(/^(Bedeutungsmodelle|Whisper-Sprachmodelle)$/.test(p)||(__karte.modell&&p.startsWith('Bedeutungsmodelle/')));
    C.Plugins.ModellAblage={stand:async()=>({gewaehlt:__karte.frei!==false,ort:'SD-Karte'}),info:async({pfad})=>({da:!!hat(pfad),groesse:hat(pfad)?(GROSS[pfad]||[0,10])[1]:0}),pruefsumme:async({pfad})=>{if(__karte.flackert)return {sha256:''};return {sha256:hat(pfad)?(GROSS[pfad]||[''])[0]:''};},
      loeschen:async({pfad})=>{__geloescht.push(pfad);return {geloescht:true};},schreibeText:async()=>{},umbenennen:async()=>({ok:true})};},[GROSS,karte]);};
  const gemerkt=page=>page.evaluate(()=>!!JSON.parse(localStorage.getItem('wpp_spracherkennung_v1')||'{}').bedeutungAblage),zustand=page=>page.evaluate(()=>__wfpdf.bedeutung.BED.zustand);
  const MODELLNETZ=/jsdelivr|huggingface|family-projekt\.de\/models/;
  if(da('H'))await t.test('H Ablage abgezogen, wieder da, nicht mehr freigegeben, geleert, von anderer App gefüllt',async()=>{
    const {page,fehler}=await u.seite({breite:360,hoehe:740}),netz=[];await page.context().route(/https:\/\//,r=>{netz.push(r.request().url());return r.abort();});
    const nichts=wo=>assert.deepEqual(netz.filter(x=>MODELLNETZ.test(x)),[],wo+': nichts aus dem Netz');
    const neu=async karte=>{await page.evaluate(k=>sessionStorage.setItem('karte',JSON.stringify(k)),karte);await page.reload();await page.waitForFunction(()=>window.WPPBibliothek&&window.WPPSprache&&window.__wfpdf&&__wfpdf.S.docs.length===8);await page.evaluate(()=>WPPSprache.stand());};
    await ablageStellen(page,{da:true,modell:true});await unterlagenEinlesen(page);await page.evaluate(()=>{__wfpdf.EINST.bedeutung=true;__wfpdf.einstSpeichern();});
    // Nichts gemerkt, das Modell liegt schon da (andere Pro-App): erkannt, Suche läuft ohne Tipp
    await neu({da:true,modell:true});await page.waitForFunction(()=>__wfpdf.bedeutung.BED.zustand!=='aus',null,{timeout:8000});assert.equal(await gemerkt(page),true);nichts('erkannt');
    // Karte abgezogen: gemerkt bleibt, Suche aus, Angebot sagt es; Einstellungen ebenso, ohne „In die Ablage holen“
    await neu({da:false,modell:true});assert.equal(await gemerkt(page),true,'abgezogen löscht das Gemerkte nicht');assert.equal(await zustand(page),'aus');assert.equal(await page.evaluate(()=>WPPSprache.bedeutungWo()),'zu');
    await suchen(page,'Krankschreibung');await page.waitForTimeout(1400);assert.equal(await sinn(page),'aus');await page.click('#wppSinn');await page.waitForSelector('[data-pz-wahl="sehen"]');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.pz-frage button')].every(b=>{const r=b.getBoundingClientRect();return r.height>=24&&r.left>=0&&r.right<=innerWidth;})),'Knöpfe im Bild und groß genug');
    if(process.env.FOTOS)await page.screenshot({path:process.env.FOTOS+'/ablage-weg-360.png'});
    // Karte wieder drin, App kommt nach vorn: startet von selbst
    await page.keyboard.press('Escape');
    await page.evaluate(()=>{__karte.da=true;document.dispatchEvent(new Event('visibilitychange'));});await page.waitForFunction(()=>__wfpdf.bedeutung.BED.zustand!=='aus'&&document.getElementById('wppSinn').dataset.sinn!=='aus',null,{timeout:8000});nichts('wieder da');
    // Freigabe weg: ebenso „nicht erreichbar“; „Nachsehen“ nach neuer Freigabe startet
    await neu({da:true,modell:true,frei:false});assert.equal(await gemerkt(page),true);assert.equal(await page.evaluate(()=>WPPSprache.bedeutungWo()),'zu');assert.equal(await zustand(page),'aus');
    await suchen(page,'Miete');await page.click('#wppSinn');await page.waitForSelector('[data-pz-wahl="sehen"]');await page.evaluate(()=>{__karte.frei=true;});await page.click('[data-pz-wahl="sehen"]');await page.waitForFunction(()=>__wfpdf.bedeutung.BED.zustand!=='aus',null,{timeout:8000});nichts('Nachsehen');
    // Karte wackelt zwischen Größe und Prüfsumme: nicht erreichbar, und die gute Datei wird nicht gelöscht
    await neu({da:true,modell:true,flackert:true});assert.deepEqual(await page.evaluate(()=>__geloescht),[],'nie löschen, was nur nicht lesbar war');assert.equal(await gemerkt(page),true);
    // Ordner ist da, das Modell wirklich weg: vergessen, normales Angebot
    await neu({da:true,modell:false});assert.equal(await page.evaluate(()=>WPPSprache.bedeutungWo()),'nein');assert.equal(await gemerkt(page),false);await suchen(page,'Strom');await page.click('#wppSinn');await page.waitForSelector('[data-pz-wahl="ja"]');
    assert.equal(await page.locator('[data-pz-wahl="sehen"]').count(),0);assert.equal(await zustand(page),'aus');nichts('gelöscht');assert.deepEqual(fehler,[]);await page.close();
  });
  if(da('J'))await t.test('J Tresor mitten im Einordnen gesperrt: wartet ruhig, danach weiter an derselben Stelle, nichts doppelt gerechnet',async()=>{
    const k=await u.browser.newContext({viewport:{width:1000,height:800},locale:'de-DE'}),page=await k.newPage(),fehler=[];page.on('pageerror',e=>fehler.push(e.message));
    await page.addInitScript(ortStellen,'tresor');await page.addInitScript(`(${modellStellen})(400);window.SBKIM_MODEL_ROOT='/models/';`);await page.goto(u.url);
    const offen=()=>page.waitForFunction(()=>window.__wfpdf&&window.WPPBibliothek&&window.PDFLib&&window.WFPNativeVault?.aktiv()&&!WFPNativeVault.gate.blocked,null,{timeout:30000});await offen();
    assert.deepEqual(await page.evaluate(()=>{const g=WFPNativeVault.gate,l=[WFP.speicherGesperrt()];for(const f of ['blocked','pausing','fault']){g[f]=true;l.push(WFP.speicherGesperrt());g[f]=false;}return l;}),[false,true,true,true],'offen false; gesperrt, wird gesperrt, gestört true');
    await page.evaluate(()=>{WFP.speicherFrist=1000;});   // sonst zeigte sich erst nach der langen Frist, ob der Kern die Sperre erkennt
    await unterlagenEinlesen(page);await suchen(page,'Miete');await einschalten(page);await page.waitForFunction(()=>__emb.batches===3,null,{timeout:20000,polling:20});
    // sperren wie die Person: Dialog der Ablage; dabei alles mitlesen, was die Leiste und die Meldungen sagen
    await page.evaluate(()=>{window.__sagt=new Set();setInterval(()=>{for(const q of ['#bedeutungLeiste','#toast'])for(const x of document.querySelectorAll(q))if(x.textContent.trim())__sagt.add(x.textContent.trim());},30);void WFPNativeVault.manage();});
    await page.click('.native-vault-dialog [data-vault="lock"]');await page.waitForFunction(()=>document.documentElement.dataset.wfpVaultLocked!==undefined);
    await page.waitForFunction(()=>__wfpdf.bedeutung.BED.wartetAblage>0,null,{timeout:8000});const zu=await page.evaluate(()=>__emb.texte);await page.waitForTimeout(3500);
    const lage=await page.evaluate(()=>({texte:__emb.texte,z:__wfpdf.bedeutung.BED.zustand,wartet:__wfpdf.bedeutung.BED.wartetAblage>0}));assert.ok(lage.texte-zu<=1&&lage.wartet&&lage.z!=='fehler'&&lage.z!=='aus','gesperrt: ruht und wartet '+JSON.stringify([zu,lage]));
    await page.click('.native-vault-dialog [data-vault="unlock"]');await offen();await fertig(page);
    const e=await page.evaluate(async()=>{const v=await WFP.DB.all('vektoren'),st=v.filter(x=>x.id.includes('#'));return {gerechnet:__emb.texte,gespeichert:st.reduce((n,x)=>n+x.st.length,0),dok:v.length-st.length,wartet:!!__wfpdf.bedeutung.BED.wartetAblage,sagt:[...__sagt]};});
    assert.equal(e.dok,8,'alle Dokumente eingeordnet');assert.equal(e.gerechnet,e.gespeichert,'jeder Abschnitt genau einmal gerechnet');assert.equal(e.wartet,false);assert.ok(!e.sagt.some(x=>/nimmt das Eingeordnete nicht auf|⚠|fehlgeschlagen|nicht geklappt/.test(x)),'keine Fehlermeldung: '+e.sagt.join(' | '));
    await suchen(page,'Krankschreibung');assert.equal((await trefferNamen(page))[0],AU);assert.deepEqual(fehler,[]);await k.close();
  });
  if(da('K'))await t.test('K Modell auf dem Gerät: unter der Adresse jeder Hülle ohne Frage und ohne Netz; fehlt es, bleibt das Zeichen aus',async()=>{
    const RECHNEN=`export const env={};export async function pipeline(){return async ts=>{const l=Array.isArray(ts)?ts:[ts],D=384,o=new Float32Array(D*l.length);l.forEach((t,i)=>{o[i*D]=.96;o[i*D+1+t.length%300]=.28;});return {data:o,dims:[l.length,D]};};}`;
    const DATEIEN=['config.json','tokenizer.json','tokenizer_config.json','onnx/model_quantized.onnx'],M='Xenova/multilingual-e5-small/',port=new URL(u.url).port;
    await Promise.all([['Windows, vom eigenen Server geladen','tauri.localhost','https://family-projekt.de/models/'+M,false,true],['Windows, von Hugging Face geladen','tauri.localhost','https://huggingface.co/'+M+'resolve/main/',false,true],
      ['Windows, nichts da','tauri.localhost','',false,false],['Android, Ablage KI-Modelle','localhost','',true,true]].map(async([name,host,kopie,ablage,soll])=>{
      const k=await u.browser.newContext({viewport:{width:1000,height:800},locale:'de-DE',serviceWorkers:'block'}),netz=[],fehler=[];
      await k.route(/^https:\/\//,r=>{const x=r.request().url();if(/xenova\/transformers/.test(x))return r.fulfill({contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:RECHNEN});netz.push(x);return r.abort();});
      if(ablage)await k.route('**/_modellablage/**',r=>r.fulfill({contentType:'application/json',body:'{}'}));
      const p=await k.newPage();p.on('pageerror',e=>fehler.push(e.message));if(ablage)await p.addInitScript(()=>{window.SBKIM_MODEL_ROOT='/_modellablage/Bedeutungsmodelle/';});
      await p.goto(`http://${host}:${port}/`);await p.waitForFunction(()=>window.__wfpdf&&window.PDFLib&&window.WPPBibliothek);await unterlagenEinlesen(p);
      await p.evaluate(async([k,D])=>{if(k){const c=await caches.open('transformers-cache');for(const d of D)await c.put(k+d,new Response('{}'));}__wfpdf.EINST.bedeutung=true;__wfpdf.einstSpeichern();},[kopie,DATEIEN]);
      await p.reload();await p.waitForFunction(()=>window.__wfpdf&&window.WPPBibliothek);
      if(soll){await fertig(p);await suchen(p,'Miete');await p.waitForFunction(()=>!!__wfpdf.bedeutung.BED.ergebnis&&!__wfpdf.bedeutung.BED.ergebnis.dauert,null,{timeout:30000});assert.deepEqual([await p.locator('.pz-frage').count(),await sinn(p)],[0,'bereit'],name+': keine Frage');assert.equal(await p.evaluate(()=>__wfpdf.bedeutung.BED.zustand),'bereit',name);}
      else{await suchen(p,'Miete');await p.waitForTimeout(2500);assert.equal(await sinn(p),'aus',name);assert.equal(await p.evaluate(()=>__wfpdf.bedeutung.BED.zustand),'aus',name);}
      assert.deepEqual(netz,[],name+': nichts aus dem Netz');assert.deepEqual(fehler,[]);await k.close();
    }));
  });
  if(da('I'))await t.test('I Neue Fassung der App: Modell im App-Speicher bleibt, die alte Schale geht, die Suche startet ohne Netz',async()=>{
    let fassung=1;const typ={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json'};
    const server=createServer(async(q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p==='/')p='/index.html';try{let b=await readFile(join(WWW,p));if(p==='/sw.js')b=String(b).replace(/const CACHE_VERSION = '[^']+'/,"const CACHE_VERSION = 'workfloh-pdf-v900"+fassung+"'");r.setHeader('Content-Type',typ[extname(p)]||'application/octet-stream');r.setHeader('Cache-Control','no-store');r.end(b);}catch{r.statusCode=404;r.end();}});
    await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch(process.env.WFP_CHROMIUM?{executablePath:process.env.WFP_CHROMIUM}:{}),ctx=await browser.newContext(),netz=[];
    try{
      const page=await ctx.newPage();await ctx.route(/https:\/\//,r=>{netz.push(r.request().url());return r.abort();});await page.addInitScript(modellStellen,0);
      const url=`http://127.0.0.1:${server.address().port}/`,offen=()=>page.waitForFunction(()=>window.__wfpdf&&window.WPPBibliothek);await page.goto(url);await offen();
      const MODELL='https://family-projekt.de/models/Xenova/multilingual-e5-small/onnx/model_quantized.onnx';
      await page.evaluate(async m=>{await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready;for(const f of ['config.json','tokenizer.json','tokenizer_config.json','onnx/model_quantized.onnx'])await (await caches.open('transformers-cache')).put(m.replace('onnx/model_quantized.onnx',f),new Response('erfundenes Modell'));await (await caches.open('workfloh-pdf-modell-v1')).put('https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/x.js',new Response('erfundenes Programm'));__wfpdf.EINST.bedeutung=true;__wfpdf.einstSpeichern();},MODELL);
      const namen=()=>page.evaluate(()=>caches.keys());assert.ok((await namen()).includes('workfloh-pdf-v9001'));
      fassung=2;await page.evaluate(async()=>{const g=await navigator.serviceWorker.getRegistration();await g.update();});
      await warteBis(page,async()=>{const k=await caches.keys();return k.includes('workfloh-pdf-v9002')&&!k.includes('workfloh-pdf-v9001');},null,{frist:20000});
      await page.reload();await offen();assert.equal(await page.evaluate(async m=>(await (await caches.open('transformers-cache')).match(m))?.text(),MODELL),'erfundenes Modell');
      assert.equal(await page.evaluate(async()=>(await (await caches.open('workfloh-pdf-modell-v1')).keys()).length),1,'Programm fürs Modell');
      await page.waitForFunction(()=>__wfpdf.bedeutung.BED.zustand!=='aus',null,{timeout:8000});assert.deepEqual(netz.filter(x=>MODELLNETZ.test(x)),[]);
    }finally{await browser.close();server.close();}
  });
});
