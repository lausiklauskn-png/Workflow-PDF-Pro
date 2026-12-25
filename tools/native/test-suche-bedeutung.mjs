// Bedeutungssuche in der Pro-App (Klaus 25.12.2026: nach jeder Wortsuche auch nach Bedeutung, neue Dokumente still einbezogen).
// A Pause: das stille Einordnen fragt WFPEinordnenPause – bei anderer Arbeit und beim Bedienen „ja“, bei der eigenen Aufgabe nicht
// B Stilles Einordnen ist unsichtbar: kein Balken, Demo-Schalter nicht gesperrt, kein Zählerpunkt; ausdrückliches Einordnen wie bisher
// C Angebot: bei jeder neuen Suche, solange es aus ist; „Später“ gilt beim Weitertippen; nie zwei Angebote; vier Sprachen
// D Abnahme: „ich suche meine Krankschreibungen“ zeigt die Bescheinigung oben – ohne Bedeutung, mit Bedeutung und ohne Wortliste; neue Dokumente kommen von
//   selbst dazu (Tresor), auch nach dem Neuladen; fehlt noch etwas, sagt es die Zeile
// E 500 Dokumente, Rechner auf ein Viertel gedrosselt: beim stillen Einordnen und Suchen kein Block über 200 ms
// F Modell nicht mehr auf dem Gerät: Öffnen und Suchen holen nichts aus dem Netz, das Angebot steht da; ebenso bei abgezogener Karte mit der Modell-Ablage
// Sprachmodell gestellt (suche-umgebung.mjs). WWW=<Ordner> prüft ein anderes Bündel (gegenprobe-suche-bedeutung.mjs), TEIL=AB fährt nur diese Teile.
import test from 'node:test';
import assert from 'node:assert/strict';
import {umgebung} from './bibliothek-umgebung.mjs';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {root} from './prepare-web.mjs';
import {unterlagenEinlesen,modellStellen,suchen,trefferNamen,AU,GEHALT} from './suche-umgebung.mjs';
const FOTO_ORT=join(root,'docs/vorschau/1.0.36');
const teil=process.env.TEIL||'',da=n=>!teil||teil.includes(n);
const AUS={wfpdf_einst_v1:JSON.stringify({bedeutung:false})};
const ruhe=page=>page.waitForTimeout(1700);   // länger als RUHE in native-hintergrund.js
const grund=page=>page.evaluate(()=>WFPEinordnenPause.grund());

test('Bedeutungssuche in der Hülle',async t=>{
  const u=await umgebung(t);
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
    const sicht=()=>page.locator('#bedeutungLeiste').isVisible();
    await stelle(false);await page.waitForFunction(()=>getComputedStyle(document.getElementById('bedeutungLeiste')).display!=='none');
    assert.ok((await page.evaluate(()=>WFPDemo.beschaeftigt())).includes('einordnen'),'ausdrücklich gestartet: Demo wartet');const vorher=await zahl();
    await stelle(true);await page.waitForFunction(()=>getComputedStyle(document.getElementById('bedeutungLeiste')).display==='none',null,{timeout:3000});
    assert.equal(await sicht(),false);assert.deepEqual(await page.evaluate(()=>WFPDemo.beschaeftigt()),[],'still: Demo nicht gesperrt');
    assert.equal(vorher-await zahl(),8,'still: die 8 Unterlagen zählen nicht als offene Aufgabe');
    assert.deepEqual(fehler,[]);await page.close();
  });
  if(da('C'))await t.test('C Angebot bei jeder neuen Suche, solange aus; „Später“ gilt beim Weitertippen; nur eines; DE/EN/RU/AR',async()=>{
    for(const lang of ['de','en','ru','ar']){
      const {page,fehler}=await u.seite({breite:360,hoehe:740,lang,vorher:AUS});await page.evaluate(modellStellen,0);await unterlagenEinlesen(page);
      const angebot=page.locator('#wppBedAngebot');
      await suchen(page,'Miet');await angebot.waitFor({state:'visible'});await page.click('[data-wpp-bed-spaeter]');
      await page.fill('#bibSuche','Mietvertrag');await page.press('#bibSuche','Enter');await page.waitForTimeout(1400);assert.equal(await angebot.isVisible(),false,lang+': weitergetippt, bleibt still');
      await page.fill('#bibSuche','Mie');await page.waitForTimeout(1400);assert.equal(await angebot.isVisible(),false,lang+': gekürzt, bleibt still');
      await suchen(page,'Krankschreibung');await angebot.waitFor({state:'visible',timeout:3000});
      assert.ok(await page.locator('#dokGitter > .dok').count()>=1,lang+': obwohl die Wortsuche etwas fand');
      assert.equal(await page.evaluate(()=>[...document.querySelectorAll('#wppBedAngebot,[data-bed-angebot],[data-bed-an]')].filter(e=>e.getBoundingClientRect().height>0).length),1,lang+': genau ein Angebot');
      assert.deepEqual(await page.evaluate(()=>[__emb.init,__emb.batches,__emb.fragen]),[0,0,0],lang+': ohne Tipp wird kein Modell geladen');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
      assert.deepEqual(fehler,[]);await page.close();
    }
  });
  // „vorher“ wird bei jedem Laden neu gesetzt; wer nach dem Neuladen weitermisst, lässt es weg
  const AN={wfpdf_einst_v1:JSON.stringify({bedeutung:true})};
  const fertig=page=>page.waitForFunction(()=>!__wfpdf.bedeutung.BED.einLauf&&__wfpdf.S.docs.length>0&&__wfpdf.bedeutung.offeneEinordnen().length===0,null,{timeout:90000});
  const gestellt=async(page,ms=0)=>{await page.addInitScript(`(${modellStellen})(${ms});window.SBKIM_MODEL_ROOT='/models/';`);await page.reload();await page.waitForFunction(()=>window.__wfpdf&&window.WPPBibliothek&&window.PDFLib&&(!window.WFPNativeVault||!WFPNativeVault.gate.blocked));};
  const foto=async(page,name)=>{if(!process.env.FOTOS)return;await mkdir(FOTO_ORT,{recursive:true});await page.waitForTimeout(400);await page.screenshot({path:join(FOTO_ORT,name+'.png')});};
  if(da('D'))await t.test('D Abnahme: Bescheinigung oben – aus, an, ohne Wortliste; Neues von selbst, auch nach dem Neuladen',async()=>{
    for(const [breite,hoehe] of [[360,740],[1280,800]]){
      const {page,fehler}=await u.seite({breite,hoehe});await gestellt(page);await page.click('[data-sich-spaeter]').catch(()=>{});await unterlagenEinlesen(page);
      for(const q of ['ich suche meine Krankschreibungen','Krankschreibung','gelber Schein']){await suchen(page,q);const l=await trefferNamen(page);assert.equal(l[0],AU,breite+' aus, „'+q+'“: '+l.join(' | '));}
      await suchen(page,'ich suche meine Krankschreibungen');assert.deepEqual(await trefferNamen(page),[AU,GEHALT],breite+': die Gehaltsabrechnung steht dahinter');await foto(page,'suche-angebot-'+breite);
      await page.click('[data-wpp-bed-ja]');await fertig(page);
      await suchen(page,'ich suche meine Krankschreibungen');await page.waitForFunction(()=>__wfpdf.bedeutung.BED.ergebnis?.frage==='ich suche meine Krankschreibungen');
      let l=await trefferNamen(page);assert.equal(l[0],AU,breite+' an: '+l.join(' | '));assert.equal(new Set(l).size,l.length,'kein Treffer doppelt');await foto(page,'suche-bedeutung-'+breite);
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
  if(da('E'))await t.test('E 500 Dokumente bei einem Viertel der Rechenleistung: längster Block unter 200 ms',async()=>{
    const {page,fehler}=await u.seite({app:false});await gestellt(page);
    await page.evaluate(async()=>{const D=WFP.DB,t='Rundschreiben an alle Bewohner im Musterweg. Der Aufzug wird gewartet, bitte die Treppe benutzen.'.split(' ');for(let i=0;i<500;i++){const id='d'+i,j=new Date(Date.now()-i*1000).toISOString();
      const seite=Array.from({length:220},(_,k)=>[t[k%t.length]+(k===7?' Nummer '+i:''),5+k%9*10,5+(k/9|0)*3.5,8,2]);await D.put('texte',{id,seiten:[seite]});await D.put('docs',{id,name:'Schreiben '+i,pages:[{w:595,h:842}],fields:[],createdAt:j,updatedAt:j,thumb:''});}});
    await unterlagenEinlesen(page);await page.evaluate(()=>{__wfpdf.EINST.bedeutung=true;__wfpdf.einstSpeichern();});await page.reload();await page.waitForFunction(()=>window.__wfpdf&&__wfpdf.S.docs.length>=508,null,{timeout:30000});
    const cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
    await page.evaluate(()=>{window.__lang=[];new PerformanceObserver(l=>{for(const e of l.getEntries())__lang.push(Math.round(e.duration));}).observe({type:'longtask'});});
    await page.waitForFunction(()=>__wfpdf.bedeutung.BED.still===true,null,{timeout:30000});await page.waitForTimeout(6000);
    const still=await page.evaluate(()=>({lang:Math.max(0,...__lang.splice(0)),n:508-__wfpdf.bedeutung.offeneEinordnen().length}));
    await page.fill('#bibSuche','ich suche meine Krankschreibungen');await page.press('#bibSuche','Enter');await page.waitForFunction(()=>document.querySelector('#dokGitter > .dok'),null,{timeout:30000});await page.waitForTimeout(3000);
    const suche=await page.evaluate(()=>Math.max(0,...__lang.splice(0)));await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
    t.diagnostic?.('');console.log(`# 508 Dokumente, 1/4 Rechenleistung: stilles Einordnen längster Block ${still.lang} ms (${still.n} fertig), Suchen ${suche} ms`);
    assert.equal((await trefferNamen(page))[0],AU);assert.ok(still.n>5,'es kommt voran: '+still.n);assert.ok(still.lang<200,'stilles Einordnen: '+still.lang+' ms');assert.ok(suche<200,'Suchen: '+suche+' ms');
    assert.deepEqual(fehler,[]);await page.close();
  });
  if(da('F'))await t.test('F Modell weg oder Karte abgezogen: nichts wird ungefragt geholt, das Angebot steht da',async()=>{
    for(const karte of [false,true]){
      const {page,fehler}=await u.seite({breite:360,hoehe:740,vorher:{...AN,...(karte?{wpp_spracherkennung_v1:JSON.stringify({weg:'android',bedeutungAblage:true})}:{})}});const netz=[];
      await page.context().route(/https:\/\//,r=>{netz.push(r.request().url());return r.abort();});
      // Modell lag in der Ablage „KI-Modelle“ auf der Karte (so gemerkt); jetzt ist die Karte abgezogen: der Ordner ist gewählt, die Dateien fehlen
      if(karte)await page.addInitScript(()=>{const C=window.Capacitor;if(C)C.Plugins.ModellAblage={stand:async()=>({gewaehlt:true,ort:'SD-Karte › KI-Modelle'}),info:async()=>{window.__gefragt=true;return {da:false};},pruefsumme:async()=>({sha256:''})};});
      await unterlagenEinlesen(page);await page.reload();await page.waitForFunction(()=>window.WPPBibliothek&&window.__wfpdf&&__wfpdf.S.docs.length===8);await page.waitForTimeout(1500);const nichts=()=>assert.deepEqual(netz.filter(x=>/jsdelivr|huggingface|family-projekt\.de\/models/.test(x)),[],'nichts geholt'+(karte?' (Karte weg)':''));nichts();
      await suchen(page,'Krankschreibung');await page.locator('#wppBedAngebot').waitFor({state:'visible',timeout:5000});await page.waitForTimeout(800);nichts();
      assert.equal(await page.evaluate(()=>__wfpdf.bedeutung.BED.zustand),'aus');
      if(karte)assert.equal(await page.evaluate(()=>window.__gefragt),true,'die Ablage wurde wirklich gefragt');
      await page.click('[data-wpp-bed-ja]');await page.waitForTimeout(800);assert.ok(netz.length>0,'erst der Tipp lädt');assert.deepEqual(fehler,[]);await page.close();
    }
  });
});
