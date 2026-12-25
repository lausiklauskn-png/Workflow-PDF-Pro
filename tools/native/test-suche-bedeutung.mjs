// Bedeutungssuche in der Pro-App (Klaus 25.12.2026: nach jeder Wortsuche auch nach Bedeutung, neue Dokumente still einbezogen).
// A Pause: das stille Einordnen fragt WFPEinordnenPause – bei anderer Arbeit und beim Bedienen „ja“, bei der eigenen Aufgabe nicht
// B Stilles Einordnen ist unsichtbar: kein Balken, Demo-Schalter nicht gesperrt, kein Zählerpunkt; ausdrückliches Einordnen wie bisher
// C Angebot: bei jeder neuen Suche, solange es aus ist; „Später“ gilt beim Weitertippen; nie zwei Angebote; vier Sprachen
// Sprachmodell gestellt (suche-umgebung.mjs). WWW=<Ordner> prüft ein anderes Bündel (gegenprobe-suche-bedeutung.mjs), TEIL=AB fährt nur diese Teile.
import test from 'node:test';
import assert from 'node:assert/strict';
import {umgebung} from './bibliothek-umgebung.mjs';
import {unterlagenEinlesen,modellStellen,suchen} from './suche-umgebung.mjs';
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
    const stelle=still=>page.evaluate(still=>{const B=__wfpdf.bedeutung.BED,l=document.getElementById('bedeutungLeiste');B.still=still;B.frei=still;B.zustand='ordnet';B.ordnet=null;__wfpdf.bedeutung.bedeutungZeichnen();l.toggleAttribute('data-bed-still',still);},still);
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
});
