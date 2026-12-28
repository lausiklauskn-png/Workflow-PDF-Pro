// Ein Arbeitsplatz, zwei Fragen (Klaus 2026-12-03, Plan in Privat-Brain-Pro docs/PLAN_2026-12-03_EIN-ARBEITSPLATZ-ZWEI-FRAGEN.md).
// A · Quelltext: Freigaben gehen nur über Freigaben.zurueckgeben (Befund Private Brain Pro 1.0.67), fester Name „Family_Projekt_de“,
//     „In den Tresor umziehen“ ohne neue Ordnerwahl, Schutz der Modellablage-Wahl, fester Backup-Ordner.
// B · JVM (nur mit TRESOR_JARS=junit:hamcrest und ANDROID_ALL_JAR, sonst ehrlich übersprungen; die CI übersetzt sie mit Gradle).
// C · App mit gestellter Brücke: „Wohin sicherst du?“ (Speicher wählen, fester Ordner, Warnung gleicher Datenträger, Tresor abgewiesen)
//     und der ruhige Hinweis „Ablage außerhalb des Tresors“ mit „In den Tresor umziehen“ (Kopieren/Prüfen über die vorhandene Übernahme).
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,readdir,mkdtemp,rm} from 'node:fs/promises';
import {readdirSync,readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {resolve,join,extname} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {chromium} from 'playwright-core';
import {root} from './prepare-web.mjs';

const J=join(root,'android/app/src/main/java/de/familyprojekt/');
const lies=p=>readFile(p,'utf8');

test('A · Quelltext: Freigaben, fester Name, Umzug, Modellablage-Schutz, Backup-Ordner',async()=>{
  // 1 Keine Freigabe wird zurückgegeben, ohne zu prüfen, ob ein anderer Teil sie braucht.
  const dateien=[];
  for(const d of ['workflowpdf/pro','tresor','hintergrund','dateiorganizer'])for(const f of await readdir(J+d))if(f.endsWith('.java'))dateien.push(d+'/'+f);
  const mitRelease=[];for(const f of dateien)if((await lies(J+f)).includes('releasePersistableUriPermission'))mitRelease.push(f);
  assert.deepEqual(mitRelease.sort(),['workflowpdf/pro/Freigaben.java','workflowpdf/pro/ModellAblagePlugin.java'],'nur Freigaben (geprüft) und das gepinnte Plugin');
  const fr=await lies(J+'workflowpdf/pro/Freigaben.java');
  for(const teil of ['{"workflow-tresorordner-v1", "baum"}','{SicherungsOrt.PREFS, "baum"}','{"modellablage", "baum"}'])assert.ok(fr.includes(teil),'Teil '+teil);
  assert.match(fr,/getStringSet\("locations"/,'alle Ablagen (auch ältere Orte) zählen');
  assert.match(fr,/if \(tree == null \|\| inGebrauch\(context, tree\)\) return false;\s*try \{ context\.getContentResolver\(\)\.releasePersistableUriPermission/);
  // 1b Der Geräteschlüssel der Ablage wird nur angelegt, wenn er sicher fehlt: Anlegen überschriebe ihn (SchluesselBefundTest prüft die Regel)
  const dv=await lies(J+'workflowpdf/pro/DocumentVault.java');
  assert.match(dv,/if \(!create\) return null;[^{}]*if \(!SchluesselBefund\.fehltSicher\(.*\)\) return \(SecretKey\) store\.getKey\(deviceAlias, null\);\s*KeyGenerator generator/);
  // 1c Fenster, die beim Tipp offen bleiben sollen, belegen ihren Knopf im selben Zug wie das Zeigen: ein sehr früher Tipp schlösse sie sonst ohne Antwort
  //    (am Emulator: NativeFensterTippTest, tippt im selben Augenblick)
  const vp=await lies(J+'workflowpdf/pro/ProVaultPlugin.java');assert.doesNotMatch(vp,/\.setOnShowListener\(/,'Knopf nie erst nach dem Zeigen belegen');
  assert.equal((vp.match(/\n\s*dialog\.show\(\);\n\s*dialog\.getButton\(AlertDialog\.BUTTON_POSITIVE\)\.setOnClickListener\(/g)||[]).length,5);assert.match(vp,/dialog\.show\(\);\n\s*android\.widget\.Button done=dialog\.getButton\(AlertDialog\.BUTTON_POSITIVE\);done\.setEnabled\(false\);/);
  // 2 Sicherungsort: alte Freigabe nur über Freigaben, Tresor abgewiesen, fester Ordner, nie „Speichern unter“
  const pf=await lies(J+'workflowpdf/pro/ProFilesPlugin.java');
  assert.match(pf,/if \(SicherungsOrt\.istTresor\(s\)\) \{ Freigaben\.zurueckgeben\(getContext\(\), tree\); throw new IOException\("SICHERUNG_IM_TRESOR"\); \}/);
  assert.match(pf,/if \(alt != null && !alt\.equals\(tree\.toString\(\)\)\) Freigaben\.zurueckgeben\(getContext\(\), Uri\.parse\(alt\)\);/);
  assert.match(pf,/SicherungsOrt\.speichern\(s, sicherungPrefs\(\)\.getString\("ordner", SicherungsOrt\.ORDNER\), t\.name, t\.file\)/);
  const so=await lies(J+'workflowpdf/pro/SicherungsOrt.java');
  assert.match(so,/ORDNER = "Workflow PDF Pro Backup"/);
  assert.match(so,/a\.neu\(p\)/,'nie überschreiben (Ablage.neu)');
  assert.match(so,/SICHERUNG_UNBESTAETIGT/,'nachgelesen und verglichen');
  // 3 Pro-Tresor: fester Name, Umzug ohne neue Ordnerwahl über denselben Weg (erst prüfen, dann schreiben)
  const pv=await lies(J+'workflowpdf/pro/ProVaultPlugin.java');
  assert.match(pv,/static final String HAUPTORDNER="Family_Projekt_de";/);
  assert.match(pv,/if\(!s\.gibtEs\(HAUPTORDNER\)\|\|s\.istOrdner\(HAUPTORDNER\)&&s\.liste\(HAUPTORDNER\)\.isEmpty\(\)\)einrichtenPruefen\(call,tree,s,e,HAUPTORDNER\);/);
  const um=pv.slice(pv.indexOf('public void tresorUmziehen'),pv.indexOf('private static String pfadName'));
  assert.match(um,/tresor\.ort\(\)/);assert.match(um,/TresorOrdner\.vorhanden\(s\)/);assert.match(um,/einrichtenPruefen\(call,tree,s,e,null\)/);
  assert.doesNotMatch(um,/startActivityForResult|ACTION_OPEN_DOCUMENT_TREE/,'keine neue Ordnerwahl');
  assert.match(pv,/Freigaben\.modellwahlNachher\(getContext\(\)\);\}\);\}/,'beim Start aufräumen');
  // 4 Modellablage: vorher beiseite, nachher (auch bei Abbruch) zurück
  const sp=await lies(join(root,'native/native-sprache.mjs'));
  const wahl=sp.slice(sp.indexOf('async function ablageWaehlen'),sp.indexOf('ab.gewaehlt = true'));
  const vor=wahl.indexOf('await V.modellwahlVorher({})');
  assert.ok(vor>=0&&vor<wahl.indexOf('nativ.wahl()'),'vor der Wahl');
  assert.equal((wahl.match(/await V\.modellwahlNachher\(\{\}\)/g)||[]).length,2,'nach Erfolg und nach Abbruch');
});

test('B · JVM: SicherungsOrtTest (fester Ordner, nie überschreiben, Tresor abgewiesen, Datenträger, Freigabe in Gebrauch)',async t=>{
  const jars=process.env.TRESOR_JARS,android=process.env.ANDROID_ALL_JAR;
  if(!jars||!android){t.skip('ohne TRESOR_JARS/ANDROID_ALL_JAR nicht gelaufen (CI: Gradle testReleaseUnitTest)');return;}
  const out=await mkdtemp(join(tmpdir(),'arbeitsplatz-'));t.after(()=>rm(out,{recursive:true,force:true}));
  const src=join(root,'android/app/src/main/java');
  const cp=[out,android,...jars.split(':')].join(':');
  execFileSync('javac',['-nowarn','-d',out,'-cp',android,'-sourcepath',src,join(src,'de/familyprojekt/workflowpdf/pro/SicherungsOrt.java'),join(src,'de/familyprojekt/workflowpdf/pro/Freigaben.java'),join(src,'de/familyprojekt/tresor/DateiAblage.java'),join(src,'de/familyprojekt/tresor/Hauptordner.java')],{stdio:'pipe'});
  execFileSync('javac',['-nowarn','-d',out,'-cp',cp,join(root,'android/app/src/test/java/de/familyprojekt/workflowpdf/pro/SicherungsOrtTest.java')],{stdio:'pipe'});
  const r=execFileSync('java',['-cp',cp,'org.junit.runner.JUnitCore','de.familyprojekt.workflowpdf.pro.SicherungsOrtTest'],{encoding:'utf8'});
  assert.match(r,/OK \(6 tests\)/,r);
});

test('C · App: Sicherungsort und Umzug in den Tresor',async t=>{
  let base=process.env.WWW||join(root,'www');const NEU=base;
  const server=createServer(async(req,res)=>{try{
    const path=resolve(base,'.'+new URL(req.url,'http://localhost').pathname);if(path!==base&&!path.startsWith(base+'/'))throw Error();
    const file=path===base?join(path,'index.html'):path;
    res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.wasm':'application/wasm'})[extname(file)]||'application/octet-stream');res.end(await readFile(file));
  }catch{res.statusCode=404;res.end();}});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());
  const browser=await chromium.launch(process.env.WFP_CHROMIUM?{executablePath:process.env.WFP_CHROMIUM}:{});t.after(()=>browser.close());
  const key=(store,id)=>JSON.stringify([store,id]);
  const fx={log:[],ort:{gewaehlt:false,ordnerName:'Workflow PDF Pro Backup'},ortWahl:[],ordner:new Map(),tickets:new Map(),
    volumes:[{id:'primary',primary:true,label:'Interner Speicher'},{id:'5E6F-7A8B',primary:false,label:'USB-SSD'}],
    records:new Map(),vtickets:new Map(),batch:null,primary:'alt',migration:null,
    tresor:{gewaehlt:true,ordner:'Family_Projekt_de',pfad:'Family_Projekt_de',speicher:'karte',gemerkt:true,offen:true,eingezogen:false,erreichbar:true,vorhanden:true,pruefung:'OHNE_TRESOR',kennung:'t1'}};
  async function files(m,a={}){
    fx.log.push(['files.'+m,a]);
    if(m==='begin'){const id=randomUUID();fx.tickets.set(id,{name:a.name,teile:[],laenge:0});return {id};}
    if(m==='append'){const x=fx.tickets.get(a.id);const b=Buffer.from(a.data,'base64');x.teile.push(b);x.laenge+=b.length;return {};}
    if(m==='finish'){const x=fx.tickets.get(a.id);x.daten=Buffer.concat(x.teile);return {};}
    if(m==='abort'){fx.tickets.delete(a.id);return {};}
    if(m==='save')throw Error('„Speichern unter“ darf nicht kommen');
    if(m==='sicherungsOrt')return {...fx.ort};
    if(m==='sicherungsOrtWaehlen'){fx.ortWahl.push(a.volume||null);if(fx.ortFehler){const e=fx.ortFehler;fx.ortFehler=null;const x=Error(e);x.code=e;throw x;}
      fx.ort={gewaehlt:true,ordnerName:'Workflow PDF Pro Backup',speicher:a.volume==='primary'?'geraet':'extern',datentraeger:a.volume||'primary',pfad:(a.volume&&a.volume!=='primary'?a.volume+'/':'')+'Workflow PDF Pro Backup',erreichbar:true,gleicherDatentraeger:a.volume==='primary'};return {...fx.ort};}
    if(m==='sicherungSpeichern'){const x=fx.tickets.get(a.id);const liste=fx.ordner;let n=x.name;for(let i=2;liste.has(n);i++)n=x.name.replace('.wfps',' ('+i+').wfps');liste.set(n,x.daten);return {...fx.ort,saved:true,name:n};}
    return {};
  }
  const state=()=>({configured:true,location:fx.primary,id:fx.primary==='alt'?'vault-alt':'vault-neu',folder:fx.primary==='alt'?'Alte Ablage':'Workflow PDF Pro',unlocked:true,reachable:true});
  async function vault(m,a={}){
    fx.log.push(['vault.'+m,a]);const view=()=>fx.batch||fx.records;
    if(m==='state')return a.location?{configured:true,location:a.location,id:a.location==='alt'?'vault-alt':'vault-neu',folder:'x',unlocked:true,reachable:true}:state();
    if(m==='volumes')return {items:fx.volumes};
    if(m==='migration')return {location:fx.migration};
    if(m==='prepareMigration'){fx.migration=a.location;return {saved:true};}
    if(m==='completeMigration'){fx.primary=a.location;fx.migration=null;return state();}
    if(m==='cancelMigration'){fx.migration=null;return {saved:true};}
    if(m==='beginBatch'){fx.batch=new Map(fx.records);return {started:true};}
    if(m==='abortBatch'){fx.batch=null;return {aborted:true};}
    if(m==='commitBatch'){fx.records=fx.batch;fx.batch=null;return {saved:true};}
    if(m==='begin'){const ticket=randomUUID();fx.vtickets.set(ticket,{store:a.store,id:a.id,loc:a.location,data:Buffer.alloc(0)});return {ticket};}
    if(m==='append'){const it=fx.vtickets.get(a.ticket);it.data=Buffer.concat([it.data,Buffer.from(a.data,'base64')]);return {ok:true};}
    if(m==='finish'){const it=fx.vtickets.get(a.ticket);it.hash=createHash('sha256').update(it.data).digest('hex');view().set(key(it.loc+'|'+it.store,it.id),it);return {saved:true,size:it.data.length,hash:it.hash};}
    if(m==='abort')return {};
    if(m==='info'){const it=view().get(key(a.location+'|'+a.store,a.id));return it?{exists:true,size:it.data.length,hash:it.hash}:{exists:false};}
    if(m==='read'){const it=view().get(key(a.location+'|'+a.store,a.id));return {data:it.data.subarray(a.offset,a.offset+262144).toString('base64')};}
    if(m==='list')return {ids:[...view().keys()].map(k=>JSON.parse(k)).filter(k=>k[0]===a.location+'|'+a.store).map(k=>k[1])};
    if(m==='remove'){view().delete(key(a.location+'|'+a.store,a.id));return {saved:true};}
    if(m==='recoveryInfo')return {exists:true,created:Date.now()};
    if(m==='tresorZustand')return {...fx.tresor};
    if(m==='tresorEingang')return {eintraege:[],marken:[]};
    if(m==='tresorUmziehen'){if(fx.umzugFehler){const e=fx.umzugFehler;fx.umzugFehler=null;throw Error(e);}return {state:{configured:true,location:'neu',id:'vault-neu',folder:'Workflow PDF Pro',unlocked:true,reachable:true}};}
    if(m==='tresorEinrichten')return {abgebrochen:true};
    throw Error('Unbekannt '+m);
  }
  const vaultMethoden=['state','volumes','migration','prepareMigration','completeMigration','cancelMigration','beginBatch','abortBatch','commitBatch','begin','append','finish','abort','info','read','list','remove','recoveryInfo','createRecovery','lock','choose','unlock','tresorZustand','tresorEinziehen','tresorEingang','tresorUmziehen','tresorEinrichten'];
  async function seite(kontext=browser,fertig=()=>window.WFPNativeSicherung){
    const page=await kontext.newPage(kontext===browser?{viewport:{width:390,height:900}}:undefined);const fehler=[];page.on('pageerror',e=>fehler.push(e.message));
    await page.exposeFunction('__files',files);await page.exposeFunction('__vault',vault);
    await page.addInitScript(vm=>{const f={};for(const m of ['begin','append','finish','abort','save','share','print','openLink','appInfo','sicherungsOrt','sicherungsOrtWaehlen','sicherungSpeichern'])f[m]=a=>__files(m,a);
      const v={};for(const m of vm)v[m]=a=>__vault(m,a);
      window.Capacitor={isNativePlatform:()=>true,Plugins:{WorkflowFiles:f,WorkflowVault:v}};},vaultMethoden);
    await page.goto('http://127.0.0.1:'+server.address().port+'/');
    await page.waitForFunction(()=>window.__wfpdf&&window.WFPNativeSicherung&&window.WFPNativeVault&&!WFPNativeVault.gate.blocked&&window.PDFLib);await page.waitForFunction(fertig);
    return {page,fehler};
  }
  const {page,fehler}=await seite();
  await t.test('Sicherung: ohne Speicher erst wählen, dann in den festen Ordner, nie „Speichern unter“',async()=>{
    await page.evaluate(async()=>{const pdf=await PDFLib.PDFDocument.create();pdf.addPage();await __wfpdf.importDateien([new File([await pdf.save()],'Probe.pdf',{type:'application/pdf'})],null,{still:true});});
    await page.evaluate(()=>__wfpdf.dlg.sicherungDialog());
    await page.waitForSelector('[data-wpp-sicherungsort] [data-sicherungsort-wahl]');
    assert.match(await page.textContent('[data-sicherungsort-zeile]'),/Noch kein Speicher gewählt/);
    // Erklärung hinter ⓘ, zugeklappt; je Speicher ein Knopf, kein Ordner-Feld
    assert.equal(await page.locator('[data-wpp-sicherungsort] [data-pro-info-inhalt]').isHidden(),true);
    assert.match(await page.locator('[data-wpp-sicherungsort] [data-pro-info-inhalt]').textContent(),/„Workflow PDF Pro Backup“.*anderen Datenträger/);
    assert.deepEqual(await page.locator('[data-sicherungsort-wahl]').allTextContents(),['Interner Speicher','USB-SSD','Anderen Speicher wählen …']);
    await page.fill('#siPw1','geheim-123');await page.fill('#siPw2','geheim-123');
    await page.click('#siErstellen');
    await page.waitForSelector('[data-wfp-sicherung-lauf] [data-pro-fortschritt="fertig"]',{timeout:60000});
    const wege=fx.log.map(([m])=>m);
    assert.ok(wege.indexOf('files.sicherungsOrtWaehlen')>=0&&wege.indexOf('files.sicherungsOrtWaehlen')<wege.indexOf('files.begin'),'Speicher vor dem Rechnen gewählt');
    assert.ok(wege.includes('files.sicherungSpeichern')&&!wege.includes('files.save'));
    assert.match(await page.textContent('[data-wfp-sicherung-lauf]'),/Gesichert: 1 Dokument.*Workflow PDF Pro Backup\/Workflow-PDF-Pro-Sicherung-.*\.wfps/);
    assert.equal(fx.ordner.size,1);
  });
  await t.test('Klaus 28.12.: gesichert und gleich beendet (Aktualisierung) – das Datum bleibt, auch wenn der localStorage noch das alte trägt',async()=>{
    const alt=new Date(Date.now()-19*864e5).toISOString();   // so findet die App ihn vor, wenn sie endet, bevor der Browser ihn auf die Platte schrieb
    await page.evaluate(a=>localStorage.setItem('wfpdf_sicherung_zuletzt',a),alt);await page.reload();
    await page.waitForFunction(()=>window.__wfpdf&&window.WFPNativeSicherung&&window.WFPNativeVault&&!WFPNativeVault.gate.blocked&&window.PDFLib&&__wfpdf.S.docs.length===1);await page.waitForTimeout(1200);
    assert.ok(await page.evaluate(()=>Date.now()-Date.parse(localStorage.getItem('wfpdf_sicherung_zuletzt'))<36e5),'das Datum der Sicherung steht wieder da');
    assert.deepEqual(await page.evaluate(()=>[document.getElementById('sicherungErinnerung').hidden,document.getElementById('wppMehr').dataset.faellig]),[true,'nein'],'keine Erinnerung direkt nach dem Sichern');
    await page.evaluate(()=>__wfpdf.dlg.sicherungDialog());assert.equal(await page.textContent('[data-sich-zuletzt]'),'Letzte Sicherung: '+new Date().toLocaleDateString('de-DE')+'.');await page.waitForSelector('[data-sicherungsort-gewaehlt], [data-sicherungsort-wahl]');
  });
  await t.test('Zweite Sicherung: kein Wählen mehr, nichts überschrieben',async()=>{
    const vorher=fx.ortWahl.length;
    await page.evaluate(()=>document.querySelectorAll('[data-wfp-sicherung-lauf]').forEach(e=>e.remove()));
    await page.fill('#siPw1','geheim-123');await page.fill('#siPw2','geheim-123');await page.click('#siErstellen');
    await page.waitForSelector('[data-wfp-sicherung-lauf] [data-pro-fortschritt="fertig"]',{timeout:60000});
    assert.equal(fx.ortWahl.length,vorher);
    assert.equal(fx.ordner.size,2,'zwei Dateien, keine ersetzt');
  });
  await t.test('Speicher wählen: Knopf je Speicher, gleicher Datenträger wird ruhig gewarnt, Tresor abgewiesen',async()=>{
    await page.locator('[data-sicherungsort-wahl]').filter({hasText:'Interner Speicher'}).click();
    await page.waitForFunction(()=>/Derselbe Datenträger/.test(document.querySelector('[data-sicherungsort-warnung]')?.textContent||''));
    assert.equal(fx.ortWahl.at(-1),'primary');
    assert.match(await page.textContent('[data-sicherungsort-zeile]'),/Sicherung nach: Interner Speicher › Workflow PDF Pro Backup/);
    assert.equal(await page.locator('[data-sicherungsort-gewaehlt]').textContent(),'✓ Interner Speicher');
    await page.locator('[data-sicherungsort-wahl]').filter({hasText:'USB-SSD'}).click();
    await page.waitForFunction(()=>/Sicherung nach: USB-SSD \(5E6F-7A8B\) › Workflow PDF Pro Backup/.test(document.querySelector('[data-sicherungsort-zeile]')?.textContent||''));
    assert.equal(await page.locator('[data-sicherungsort-gewaehlt]').textContent(),'✓ USB-SSD');
    assert.equal(await page.textContent('[data-sicherungsort-warnung]'),'');
    fx.ortFehler='SICHERUNG_IM_TRESOR';
    await page.locator('[data-sicherungsort-wahl]').filter({hasText:'USB-SSD'}).click();
    await page.waitForFunction(()=>/Pro-Tresor selbst/.test(document.querySelector('[data-sicherungsort-warnung]')?.textContent||''));
    await page.evaluate(()=>document.querySelector('.dlg')?.remove());
  });
  await t.test('Klaus 09.12.: angeschlossene USB-SSD fehlt in Androids Liste – trotzdem als Knopf, gewählt markiert, lesbarer Name; abgezogen: Knopf weg, ruhiger Hinweis',async()=>{
    fx.volumes=[{id:'primary',primary:true,label:'Interner Speicher'},{id:'1A2B-3C4D',primary:false,label:'SD-Karte'}];
    fx.ort={gewaehlt:true,ordnerName:'Workflow PDF Pro Backup',speicher:'extern',datentraeger:'0E59-8A6D',datentraegerName:null,pfad:'0E59-8A6D/Workflow PDF Pro Backup',erreichbar:true,gleicherDatentraeger:false};
    await page.setViewportSize({width:360,height:740});
    // über die Diskette im Aufklappfeld (Klaus 28.12.2026): der Ort bleibt wählbar und gemerkt
    await page.evaluate(()=>document.querySelectorAll('.dlg-grund').forEach(e=>e.remove()));await page.click('#wppMehr');await page.click('#wppFeld [data-wpp-k="sichern"]');
    await page.waitForSelector('[data-wpp-sicherungsort] [data-sicherungsort-gewaehlt]');
    assert.deepEqual(await page.locator('[data-sicherungsort-wahl]').allTextContents(),['Interner Speicher','SD-Karte','✓ USB-Speicher','Anderen Speicher wählen …']);
    if(process.env.FOTOS)await page.screenshot({path:process.env.FOTOS+'/sichern-wohin-360.png'});
    assert.equal(await page.textContent('[data-sicherungsort-zeile]'),'Sicherung nach: USB-Speicher (0E59-8A6D) › Workflow PDF Pro Backup');
    assert.equal(await page.locator('[data-sicherungsort-gewaehlt]').getAttribute('aria-pressed'),'true');
    const rand=await page.evaluate(()=>[...document.querySelectorAll('[data-wpp-sicherungsort], [data-wpp-sicherungsort] *')].filter(e=>e.offsetParent!==null).some(e=>{const r=e.getBoundingClientRect();return r.right>innerWidth+1||e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflow!=='hidden';}));
    assert.equal(rand,false,'nichts über den Rand bei 360 px');
    // Tipp auf die SSD: Androids Auswahl öffnet auf genau diesem Datenträger
    const vorher=fx.ortWahl.length;await page.locator('[data-sicherungsort-gewaehlt]').click();
    for(let i=0;i<50&&fx.ortWahl.length===vorher;i++)await new Promise(r=>setTimeout(r,100));
    assert.equal(fx.ortWahl.at(-1),'0E59-8A6D');
    // Abgezogen (auch wenn Android ihn noch kurz listet)
    fx.volumes=[...fx.volumes,{id:'0E59-8A6D',primary:false,usb:true,label:null}];
    fx.ort={gewaehlt:true,ordnerName:'Workflow PDF Pro Backup',speicher:'extern',datentraeger:'0E59-8A6D',datentraegerName:null,pfad:'0E59-8A6D/Workflow PDF Pro Backup',erreichbar:false,gleicherDatentraeger:false};
    await page.evaluate(()=>document.querySelector('.dlg')?.remove());await page.evaluate(()=>__wfpdf.dlg.sicherungDialog());
    await page.waitForFunction(()=>/nicht erreichbar/.test(document.querySelector('[data-sicherungsort-warnung]')?.textContent||''));
    assert.deepEqual(await page.locator('[data-sicherungsort-wahl]').allTextContents(),['Interner Speicher','SD-Karte','Anderen Speicher wählen …']);
    await page.evaluate(()=>document.querySelector('.dlg')?.remove());await page.setViewportSize({width:390,height:900});
  });
  await t.test('Ablage außerhalb des Tresors: ruhiger Hinweis, „In den Tresor umziehen“ kopiert und prüft über die Übernahme',async()=>{
    await page.evaluate(()=>WFPNativeVault.manage());
    await page.waitForSelector('#nativeTresorordner[data-zustand]');
    assert.equal(await page.getAttribute('#nativeTresorordner','data-zustand'),'aussen');
    assert.match(await page.textContent('#nativeTresorordnerZeile'),/außerhalb des Pro-Tresors/);
    assert.equal(await page.locator('#nativeVaultStatus:visible').count(),0,'keine rote Leiste');
    const umz=page.locator('#nativeTresorordner button').filter({hasText:'In den Tresor umziehen'});
    assert.equal(await umz.count(),1);assert.equal(await umz.getAttribute('data-pro-haupt'),'');
    assert.match(await page.locator('#nativeTresorordnerInfo').textContent(),/kopiert alle Dokumente hinein, prüft jede Kopie und stellt erst dann um. Der alte Ordner bleibt/);
    // Was noch zu dieser Ablage gehört und nicht nachgetragen ist, sperrt den Umzug, bevor im Tresor ein Ordner entsteht (Nachprüfung 26.12.2026)
    {const rufe=()=>fx.log.filter(([m])=>/umziehen/i.test(m)).length,vor=rufe();await page.evaluate(()=>{window.__warten=window.WPPStricheWarten;window.WPPStricheWarten=async()=>1;});await umz.click();
      await page.waitForSelector('#nativeEingabenWarten');assert.equal(rufe(),vor,'kein Ordner angelegt');await page.click('#nativeEingabenWarten [data-vault="cancel"]');
      await page.evaluate(()=>{window.WPPStricheWarten=window.__warten;void WFPNativeVault.manage();});await page.waitForSelector('#nativeTresorordner[data-zustand]');}
    // Fehler: Klartext, nichts verändert
    fx.umzugFehler='TRESOR_UMZUG_KEIN_TRESOR';await umz.click();
    await page.waitForFunction(()=>/gerade nicht da/.test(document.querySelector('#nativeTresorordnerHinweis')?.textContent||''));
    assert.equal(fx.primary,'alt');
    await umz.click();
    await page.waitForSelector('.native-vault-dialog [data-vault="confirm"]');
    assert.match(await page.textContent('.native-vault-dialog'),/Alte Ordner und Sicherungen bleiben erhalten/);
    const ab=fx.log.length,nav=page.waitForEvent('load',{timeout:60000}).catch(()=>{});
    await page.click('.native-vault-dialog [data-vault="confirm"]');await nav;
    assert.equal(fx.primary,'neu','erst nach dem Kopieren umgestellt');
    const alt=[...fx.records.keys()].filter(k=>k.includes('alt|docs')).length,neu=[...fx.records.keys()].filter(k=>k.includes('neu|docs')).length;
    assert.ok(neu>=1&&alt===neu,'alles kopiert ('+neu+'), alter Ort unverändert ('+alt+')');
    assert.ok(!fx.log.slice(ab).some(([m,a])=>m==='vault.remove'&&a.location==='alt'),'beim Umzug am alten Ort nichts gelöscht');
  });
  assert.deepEqual(fehler,[]);
  /* Klaus 28.12.2026: aus 1.0.34 aktualisiert, gesichert, danach wieder „19 Tage alt“. Echter Browser mit eigenem Profil: ältere Fassung → neue Fassung → über den Dialog sichern →
     sofort hart beendet (SIGKILL, wie beim Aktualisieren) → neu gestartet. ALT_WWW=<Bündel einer älteren Fassung> nimmt sie wirklich, sonst steht nur ihr Datum da. */
  await t.test('Update von einer älteren Fassung, gesichert, hart beendet: keine Erinnerung mehr, die Diskette ist nicht rot',async()=>{
    const profil=await mkdtemp(join(tmpdir(),'wpp-sich-')),opt={headless:true,viewport:{width:390,height:900},args:['--no-sandbox'],...(process.env.WFP_CHROMIUM?{executablePath:process.env.WFP_CHROMIUM}:{})};
    const hart=async c=>{const pidVon=ordner=>{for(const n of readdirSync('/proc')){if(!/^\d+$/.test(n))continue;try{const a=readFileSync('/proc/'+n+'/cmdline','utf8').split('\0');if(a.includes('--user-data-dir='+ordner)&&!a.some(x=>x.startsWith('--type=')))return Number(n);}catch{/* Prozess schon weg */}}return 0;};const pid=pidVon(profil);assert.ok(pid>1,'Prozess des Browsers');process.kill(pid,'SIGKILL');await Promise.race([c.close().catch(()=>{}),new Promise(r=>setTimeout(r,1500))]);await rm(join(profil,'SingletonLock'),{force:true});};
    fx.ort={gewaehlt:true,ordnerName:'Workflow PDF Pro Backup',speicher:'extern',datentraeger:'5E6F-7A8B',pfad:'5E6F-7A8B/Workflow PDF Pro Backup',erreichbar:true,gleicherDatentraeger:false};
    const faellig=p=>p.evaluate(()=>document.getElementById('wppMehr').dataset.faellig),alt=new Date(Date.now()-19*864e5).toISOString();
    try{
      base=process.env.ALT_WWW||NEU;let c=await chromium.launchPersistentContext(profil,opt),{page:p}=await seite(c);
      await p.evaluate(a=>{localStorage.setItem('wfpdf_sicherung_zuletzt',a);__wfpdf.dlg.sicherungErinnerung();},alt);if(process.env.ALT_WWW)assert.equal(await p.evaluate(()=>typeof window.ProZeichen),'undefined','wirklich die ältere Fassung');await p.waitForTimeout(8000);await c.close();
      base=NEU;c=await chromium.launchPersistentContext(profil,opt);({page:p}=await seite(c));
      for(let i=0;i<5&&!await p.evaluate(()=>!!window.ProZeichen);i++){await p.waitForTimeout(3000);await p.reload();await p.waitForFunction(()=>window.WFPNativeVault&&!WFPNativeVault.gate.blocked&&window.PDFLib);}   // der Service Worker der älteren Fassung gibt noch deren Seite aus
      await p.waitForFunction(()=>document.getElementById('wppMehr')?.dataset.faellig==='ja');assert.match(await p.getAttribute('#wppMehr','aria-label'),/19 Tage alt/);
      await p.click('#wppMehr');await p.click('#wppFeld [data-wpp-k="sichern"]');await p.fill('#siPw1','geheim-123');await p.fill('#siPw2','geheim-123');await p.click('#siErstellen');await p.waitForSelector('[data-wfp-sicherung-lauf] [data-pro-fortschritt="fertig"]',{timeout:60000});await hart(c);
      c=await chromium.launchPersistentContext(profil,opt);({page:p}=await seite(c));await p.waitForTimeout(1500);
      assert.equal(await faellig(p),'nein','gerade gesichert: kein roter Punkt');assert.equal(await p.evaluate(()=>document.getElementById('sicherungErinnerung').hidden),true);
      await p.evaluate(()=>__wfpdf.dlg.sicherungDialog());assert.equal(await p.textContent('[data-sich-zuletzt]'),'Letzte Sicherung: '+new Date().toLocaleDateString('de-DE')+'.');await c.close();
    }finally{base=NEU;await rm(profil,{recursive:true,force:true}).catch(()=>{});}
  });
});
