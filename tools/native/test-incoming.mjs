import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import { chromium } from 'playwright-core';
import { root } from './prepare-web.mjs';

test('native reception with real browser/core and a protocol fixture', async t => {
  const base = process.env.WFP_TEST_BUNDLE || join(root, 'www');
  const server = createServer(async (req, res) => {
    try {
      const path = resolve(base, '.' + new URL(req.url, 'http://localhost').pathname);
      if (path !== base && !path.startsWith(base + '/')) throw Error();
      const file = path === base ? join(path, 'index.html') : path;
      res.setHeader('Content-Type', ({ '.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.wasm':'application/wasm' })[extname(file)] || 'application/octet-stream');
      res.end(await readFile(file));
    } catch { res.statusCode=404; res.end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch(process.env.WFP_CHROMIUM ? { executablePath:process.env.WFP_CHROMIUM } : {});
    // Neue Bibliothek (Klaus 21.12.2026: „Wer teilt, will einlesen“): kein Kasten „Einlesen / Nicht einlesen“ mehr – ein Eingang
    // wird automatisch eingelesen, sobald die Bibliothek bereit ist. Was ein Fall vorher einrichten muss, steht in „vorher“ und läuft
    // VOR der Meldung „available“. leer: kein Eingang (Seiten, die erst später einen bekommen).
    async function pageFor(mode = 'ok', { vorher = null, leer = false } = {}) {
      const page = await browser.newPage({ viewport:{ width:360, height:740 } });
      await page.addInitScript(mode => {
        const f = window.fixture = { queue:[], archive:[], data:{}, mode, events:[], acks:[], reads:[], changes:0 };
        // jeder SICHTBARE Hinweis (#toast) wird mitgeschrieben – gleich beim Setzen, nicht in Abständen
        f.toasts = [];
        document.addEventListener('DOMContentLoaded', () => new MutationObserver(() => { const t = document.getElementById('toast');
          if (t && t.classList.contains('an') && getComputedStyle(t).visibility === 'visible' && f.toasts[f.toasts.length - 1] !== t.textContent) f.toasts.push(t.textContent); })
          .observe(document.documentElement, { subtree:true, childList:true, attributes:true, characterData:true }));
        window.Capacitor = { isNativePlatform:()=>true, Plugins:{ WorkflowIncoming:{
          // Match the actual injected Capacitor.Plugins contract, not the newer
          // registerPlugin promise wrapper. This caught a real native startup gap.
          addListener(name, cb) { f.events.push(cb); return { remove(){} }; },
          async pending() {
            const batch=f.queue[0];if(!batch)return {empty:true};
            for(const item of batch.files||[])if(item.size===undefined){item.size=f.data[item.id].length;item.sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',f.data[item.id])),b=>b.toString(16).padStart(2,'0')).join('');}
            return structuredClone(batch);
          },
          async read({ batch, id, offset }) {
            f.reads.push([batch,id,offset]);
            if (f.mode === 'fail' && id === 'second') throw Error('revoked');
            if (f.mode === 'zero') return { data:'', done:false };
            const bytes=f.data[id].slice(offset,offset+262144);
            if(f.mode==='corrupt'&&offset===0)bytes[0]^=1;
            let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
            return { data:btoa(binary), done:offset+bytes.length>=f.data[id].length };
          },
          async acknowledge({ id,discard }) {
            if (f.mode === 'ackfail') throw Error('ack failure');
            if (f.queue[0].id !== id) throw Error('wrong batch');
            f.acks.push(id);const batch=f.queue.shift();if(!discard)f.archive.push(batch);
          },
          async history(){return{receipts:f.archive};},
          async restore({id}){const index=f.archive.findIndex(r=>r.id===id);f.queue.push(f.archive.splice(index,1)[0]);},
          async discardArchived({id}){f.archive=f.archive.filter(r=>r.id!==id);}
        } } };
        if(mode==='backup'){
          let parts=[],size=0;
          Capacitor.Plugins.WorkflowFiles={
            async begin(){parts=[];size=0;return {id:'backup'};},
            async append(a){if(a.offset!==size)throw Error('offset');const b=Uint8Array.from(atob(a.data),c=>c.charCodeAt(0));parts.push(b);size+=b.length;return {};},
            async finish(a){if(a.size!==size)throw Error('size');return {};},
            async save(){f.backupData=Array.from(new Uint8Array(await new Blob(parts).arrayBuffer()));return {saved:true};},
            async abort(){parts=[];return {};},async share(){return {};},async print(){return {};},async openLink(){return {};},async appInfo(){return {version:'1.0.11'};}
          };
        }
      }, mode);
      await page.goto('http://127.0.0.1:' + server.address().port + '/');
      await page.waitForFunction(() => window.__wfpdf && window.WFPNativeIncoming && window.PDFLib);
      await page.evaluate(async () => {
        const pdf=await PDFLib.PDFDocument.create();pdf.addPage();
        const bytes=await pdf.save();
        // Valid PDF with padding: more than two bridge chunks.
        const padded=new Uint8Array(600001);padded.fill(32);padded.set(bytes);
        fixture.data.first=padded;fixture.data.second=bytes;
        document.getElementById('inDatei').addEventListener('change',()=>fixture.changes++);
      });
      if (!leer) {
        await page.evaluate(() => fixture.queue.push({ id:'batch-1', files:[{ id:'first',name:'Мüller.pdf',mime:'application/pdf' },{ id:'second',name:'Teil 2.pdf',mime:'application/pdf' }] }));
        if (vorher) await page.evaluate(vorher);
        await page.evaluate(() => fixture.events.forEach(cb=>cb()));
        // Automatisch: das Lesen beginnt ohne Tipp (sonst schlägt jeder Fall hier schnell fehl, nicht erst nach 30 s).
        await page.waitForFunction(() => fixture.reads.length > 0 || fixture.acks.length > 0, null, { timeout: 5000 }).catch(() => {});
        assert.ok(await page.evaluate(() => fixture.reads.length > 0 || fixture.acks.length > 0), 'Eingang wird ohne Tipp gelesen');
      }
      return page;
    }
    // Begrenzt gewartet, dann als Aussage geprüft (die Gegenprobe verlangt einen Fehlschlag durch Aussage, nicht durch Zeitablauf).
    const fertig = async (page, n = 2) => { await page.waitForFunction(n => fixture.acks.length && __wfpdf.S.docs.length===n && !document.getElementById('nativeIncoming'), n, { timeout: 15000 }).catch(() => {});
      assert.deepEqual(await page.evaluate(() => [fixture.acks.length > 0, __wfpdf.S.docs.length, !!document.getElementById('nativeIncoming')]), [true, n, false], 'automatisch eingelesen und bestätigt'); };
    const fehler = (page, text) => page.waitForFunction(text => document.querySelector('#nativeIncoming p')?.textContent.includes(text) || fixture.acks.length, text);
    const nochmal = async page => { assert.equal(await page.locator('#nativeIncoming [data-retry]').count(), 1, 'bei einem Fehler: „Erneut versuchen“'); await page.locator('#nativeIncoming [data-retry]').click(); };
    const alterKasten = page => page.evaluate(() => /Nicht einlesen|Dismiss|Dateien empfangen/.test(document.body.innerText));
    await t.test('imports automatically once the library is ready; complete chunks preserve bytes and manual check status', async () => {
      const page=await pageFor();
      await fertig(page);
      const result=await page.evaluate(async () => {
        const doc=(await WFP.DB.all('docs')).find(d=>d.name==='Мüller');
        return { bytes:Array.from(await WFP.DB.getFile(doc.id)),expected:Array.from(fixture.data.first),check:doc.pruefung||null,acks:fixture.acks,changes:fixture.changes,offsets:fixture.reads.filter(r=>r[1]==='first').map(r=>r[2]) };
      });
      assert.deepEqual(result.bytes,result.expected);assert.equal(result.check,null);
      assert.deepEqual(result.acks,['batch-1']);assert.equal(result.changes,0);assert.deepEqual(result.offsets,[0,262144,524288]);
      assert.equal(await alterKasten(page),false,'kein Kasten „Einlesen / Nicht einlesen“');
      await page.waitForFunction(() => document.getElementById('toast')?.classList.contains('an'));
      assert.match(await page.textContent('#toast'),/2 Dateien eingelesen/);
      const sicht=await page.evaluate(()=>fixture.toasts);
      assert.deepEqual(sicht.filter(x=>/Dokumente? eingelesen/.test(x)),[],'nur EIN Hinweis: der des Kerns bleibt beim Eingang unsichtbar: '+JSON.stringify(sicht));
      assert.ok(sicht.some(x=>/2 Dateien eingelesen/.test(x)),'unser Hinweis war zu sehen');
      assert.ok((await page.evaluate(()=>WFPNativeIncoming.abgefangen())).some(x=>/Dokument/.test(x)),'der Hinweis des Kerns wurde abgefangen (nicht nur versteckt)');
      const t=await page.evaluate(()=>{const b=document.getElementById('toast').getBoundingClientRect();return {h:b.height,unten:innerHeight-b.bottom};});
      assert.ok(t.h<=44&&t.unten<=16,'kleine Zeile unten: '+JSON.stringify(t));
      if (process.env.FOTOS) { await page.screenshot({ path: join(root, 'docs/vorschau/1.0.30/eingang-360x740.png') }); await page.setViewportSize({ width:1280, height:800 }); await page.screenshot({ path: join(root, 'docs/vorschau/1.0.30/eingang-1280x800.png') }); }
      await page.close();
    });
    await t.test('undo removes the just imported documents; the intake copy stays in the history', async () => {
      const page=await pageFor();await fertig(page);
      await page.waitForFunction(() => document.querySelector('#toast.an button'));
      assert.equal(await page.textContent('#toast button'),'Rückgängig');
      await page.click('#toast button');
      await page.waitForFunction(() => __wfpdf.S.docs.length===0);
      assert.deepEqual(await page.evaluate(async()=>[(await WFP.DB.all('docs')).length,fixture.archive.length,fixture.queue.length]),[0,1,0]);
      await page.close();
    });
    await t.test('acknowledged copies can be offered again explicitly; discarding them preserves imported documents',async()=>{
      const page=await pageFor();await fertig(page);
      await page.evaluate(()=>WFPNativeIncoming.history());await page.waitForSelector('dialog.native-vault-dialog section button');
      await page.locator('dialog.native-vault-dialog section button').first().click();
      await page.waitForFunction(()=>fixture.acks.length===2&&!document.getElementById('nativeIncoming'));
      assert.deepEqual(await page.evaluate(()=>[__wfpdf.S.docs.length,fixture.changes]),[2,0],'erneut angeboten: dieselben Dokumente, keine Doppelten');
      await page.evaluate(()=>WFPNativeIncoming.history());await page.waitForSelector('dialog.native-vault-dialog section button');
      await page.locator('dialog.native-vault-dialog section button').nth(1).click();await page.locator('dialog.native-vault-dialog section button').nth(1).click();
      await page.waitForFunction(()=>fixture.archive.length===0);assert.deepEqual(await page.evaluate(()=>[__wfpdf.S.docs.length,fixture.changes]),[2,0]);await page.close();
    });
    await t.test('later read failure submits nothing, keeps batch and can retry', async () => {
      const page=await pageFor('fail');await fehler(page,'nicht vollständig');
      assert.deepEqual(await page.evaluate(() => [fixture.changes,fixture.acks.length,__wfpdf.S.docs.length]),[0,0,0]);
      const z=await page.evaluate(()=>{const e=document.getElementById('nativeIncoming').getBoundingClientRect(),k=document.querySelector('#nativeIncoming [data-retry]').getBoundingClientRect();return {l:e.left,r:e.right,unten:innerHeight-e.bottom,knopf:k.height};});
      assert.ok(z.l>=0&&z.r<=360&&z.unten<=16&&z.knopf<=30,'kleine Zeile unten, Knopf 28 px: '+JSON.stringify(z));
      if (process.env.FOTOS) { await page.screenshot({ path: join(root, 'docs/vorschau/1.0.30/eingang-fehler-360x740.png') }); await page.setViewportSize({ width:1280, height:800 }); await page.screenshot({ path: join(root, 'docs/vorschau/1.0.30/eingang-fehler-1280x800.png') }); }
      await page.evaluate(() => fixture.mode='ok');await nochmal(page);
      await fertig(page);assert.equal(await page.evaluate(() => fixture.changes),0);await page.close();
    });
    await t.test('error line stays visible beside the toast of the batch before (360 and 1280)', async () => {
      for(const [w,h] of [[360,740],[1280,800]]){
        const page=await pageFor('ok',{leer:true});await page.setViewportSize({width:w,height:h});
        // Eingang 1 gelingt (Hinweis steht 7 s), Eingang 2 ist beschädigt (Prüfsumme passt nicht) → Fehlerzeile daneben
        await page.evaluate(()=>{fixture.queue.push({id:'gut',files:[{id:'second',name:'gut.pdf',mime:'application/pdf'}]},{id:'kaputt',files:[{id:'second',name:'kaputt.pdf',mime:'application/pdf',size:fixture.data.second.length,sha256:'0'.repeat(64)}]});fixture.events.forEach(cb=>cb());});
        await page.waitForFunction(()=>document.querySelector('#nativeIncoming[role="alert"]')&&fixture.acks.includes('gut'));await page.waitForTimeout(500);
        const l=await page.evaluate(()=>{const f=document.getElementById('nativeIncoming').getBoundingClientRect(),e=document.getElementById('toast'),t=e.getBoundingClientRect(),k=document.querySelector('#nativeIncoming [data-retry]'),r=k.getBoundingClientRect();
          return {an:e.classList.contains('an'),text:e.textContent,fehlerOben:f.top,hinweisUnten:t.bottom,hinweisOben:t.top,frei:k.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)),punkt:document.getElementById('nativeIncoming').contains(document.elementFromPoint(f.left+20,f.top+f.height/2))};});
        assert.ok(l.an&&/1 Datei eingelesen/.test(l.text),'Probe trifft den Fall, Hinweis steht noch: '+JSON.stringify(l));
        assert.ok(l.hinweisUnten<=l.fehlerOben&&l.hinweisOben>=0&&l.frei&&l.punkt,w+': Hinweis überdeckt die Fehlerzeile: '+JSON.stringify(l));
        if(process.env.FOTOS)await page.screenshot({path:join(root,`docs/vorschau/1.0.30/eingang-fehler-und-hinweis-${w}x${h}.png`)});
        await page.close();
      }
    });
    await t.test('a second warm batch is imported automatically after the first', async () => {
      const page=await pageFor('ok',{vorher:()=>{fixture.queue.push({ id:'batch-2', files:[{ id:'second',name:'next.pdf',mime:'application/pdf' }] });}});
      await page.waitForFunction(()=>fixture.acks.length===2&&!document.getElementById('nativeIncoming'));
      assert.deepEqual(await page.evaluate(() => [fixture.changes,fixture.acks,__wfpdf.S.docs.length]),[0,['batch-1','batch-2'],3]);await page.close();
    });
    await t.test('ack failure cannot automatically import twice', async () => {
      const page=await pageFor('ackfail');await fehler(page,'Empfangsbestätigung');
      await page.evaluate(() => fixture.events.forEach(cb=>cb()));await page.waitForTimeout(300);
      assert.equal(await page.evaluate(() => fixture.changes),0);assert.equal(await page.locator('#nativeIncoming [data-retry]').isVisible(),true);
      const ids=await page.evaluate(()=>__wfpdf.S.docs.map(d=>d.id).sort());
      await page.evaluate(()=>fixture.mode='ok');await nochmal(page);
      await page.waitForFunction(()=>fixture.acks.length&&!document.getElementById('nativeIncoming'));
      assert.deepEqual(await page.evaluate(()=>__wfpdf.S.docs.map(d=>d.id).sort()),ids);await page.close();
    });
    await t.test('acknowledgement waits for the ordinary document write to finish',async()=>{
      const page=await pageFor('ok',{vorher:()=>{
        const put=WFP.DB.put;let first=true;WFP.DB.put=async function(store,row){if(store==='docs'&&first){first=false;fixture.waiting=true;await new Promise(r=>fixture.finish=r);}return put.call(this,store,row);};
      }});
      await page.waitForFunction(()=>fixture.waiting||fixture.acks.length);
      assert.deepEqual(await page.evaluate(()=>[fixture.waiting===true,fixture.acks.length,fixture.queue.length]),[true,0,1]);
      await page.evaluate(()=>fixture.finish());await page.waitForFunction(()=>fixture.acks.length&&!document.getElementById('nativeIncoming'));
      assert.equal(await page.evaluate(()=>fixture.acks.length),1);await page.close();
    });
    await t.test('changed native bytes are rejected before any ordinary import or acknowledgement',async()=>{
      const page=await pageFor('corrupt');await fehler(page,'nicht vollständig');
      assert.deepEqual(await page.evaluate(()=>[fixture.acks.length,__wfpdf.S.docs.length,fixture.queue.length]),[0,0,1]);
      await page.evaluate(()=>fixture.mode='ok');await nochmal(page);
      await fertig(page);await page.close();
    });
    await t.test('fresh persisted PDF mismatch keeps the source and retries without a duplicate',async()=>{
      const page=await pageFor('ok',{vorher:()=>{
        fixture.getFile=WFP.DB.getFile;WFP.DB.getFile=async id=>{const bytes=await fixture.getFile(id);return bytes?new Uint8Array([0,1,2]):bytes;};
      }});
      await fehler(page,'nicht vollständig');
      assert.deepEqual(await page.evaluate(()=>[fixture.acks.length,fixture.queue.length,__wfpdf.S.docs.length]),[0,1,1]);
      const id=await page.evaluate(()=>{WFP.DB.getFile=fixture.getFile;return __wfpdf.S.docs[0].id;});
      await nochmal(page);await page.waitForFunction(()=>fixture.acks.length&&!document.getElementById('nativeIncoming'));
      assert.equal(await page.evaluate(id=>__wfpdf.S.docs.length===2&&__wfpdf.S.docs.some(d=>d.id===id),id),true);await page.close();
    });
    await t.test('receipt request success followed by transaction abort is never acknowledged',async()=>{
      const page=await pageFor('ok',{vorher:()=>{
        fixture.abortReceipt=true;const put=IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put=function(row,...args){const request=put.call(this,row,...args);
          if(this.name==='receipts'&&row.record?.stand==='gespeichert')request.addEventListener('success',()=>{if(fixture.abortReceipt)this.transaction.abort();});return request;};
      }});
      await fehler(page,'nicht vollständig');
      assert.deepEqual(await page.evaluate(()=>[fixture.acks.length,fixture.queue.length,__wfpdf.S.docs.length]),[0,1,1]);
      await page.evaluate(()=>fixture.abortReceipt=false);await nochmal(page);
      await fertig(page);await page.close();
    });
    await t.test('a later document write failure keeps completed documents and resumes the same reservations',async()=>{
      const page=await pageFor('ok',{vorher:()=>{
        fixture.failSecond=true;const put=WFP.DB.put;WFP.DB.put=async function(store,row){if(fixture.failSecond&&store==='docs'&&row.name==='Teil 2')throw Error('synthetic-storage-full');return put.call(this,store,row);};
      }});
      await fehler(page,'nicht vollständig');
      assert.deepEqual(await page.evaluate(()=>[fixture.acks.length,fixture.queue.length,__wfpdf.S.docs.length]),[0,1,1]);
      const id=await page.evaluate(()=>__wfpdf.S.docs[0].id);await page.locator('.dlg [data-x]').click();
      await page.evaluate(()=>fixture.failSecond=false);await nochmal(page);
      await page.waitForFunction(()=>fixture.acks.length&&!document.getElementById('nativeIncoming'));
      assert.equal(await page.evaluate(id=>__wfpdf.S.docs.length===2&&__wfpdf.S.docs.some(d=>d.id===id),id),true);await page.close();
    });
    await t.test('cold page restart after ack failure retains receipt and subsequent user edits',async()=>{
      const page=await pageFor('ackfail');await fehler(page,'Empfangsbestätigung');
      const saved=await page.evaluate(async()=>{
        const d=__wfpdf.S.docs[0];d.name='Edited after intake';await WFP.DB.put('docs',d);
        return {id:d.id,queue:fixture.queue,data:Object.fromEntries(Object.entries(fixture.data).map(([k,v])=>[k,Array.from(v)]))};
      });
      await page.reload();await page.waitForFunction(()=>window.__wfpdf&&window.WFPNativeIncoming);
      await page.evaluate(saved=>{fixture.queue=saved.queue;fixture.data=Object.fromEntries(Object.entries(saved.data).map(([k,v])=>[k,new Uint8Array(v)]));fixture.mode='ok';fixture.events.forEach(cb=>cb());},saved);
      await page.waitForFunction(()=>fixture.acks.length&&!document.getElementById('nativeIncoming'));
      assert.equal(await page.evaluate(id=>__wfpdf.S.docs.length===2&&__wfpdf.S.docs.find(d=>d.id===id)?.name==='Edited after intake',saved.id),true);await page.close();
    });
    await t.test('reused source identity with different valid bytes remains pending',async()=>{
      const page=await pageFor('ackfail');await fehler(page,'Empfangsbestätigung');
      await page.evaluate(()=>{fixture.mode='ok';fixture.data.first[fixture.data.first.length-1]=10;delete fixture.queue[0].files[0].size;});
      await nochmal(page);await page.waitForFunction(()=>document.querySelector('#nativeIncoming p')?.textContent.includes('nicht vollständig')||fixture.acks.length);
      assert.deepEqual(await page.evaluate(()=>[fixture.acks.length,fixture.queue.length,__wfpdf.S.docs.length]),[0,1,2]);await page.close();
    });
    await t.test('native backup restores receipts only after complete authentication and does not duplicate an open intake',async()=>{
      const page=await pageFor('backup',{vorher:()=>{fixture.mode='ackfail';}});await page.setViewportSize({width:1100,height:900});
      await fehler(page,'Empfangsbestätigung');
      const intake=await page.evaluate(()=>({queue:fixture.queue,data:Object.fromEntries(Object.entries(fixture.data).map(([k,v])=>[k,Array.from(v)]))}));
      const rows=await page.evaluate(()=>WFPProTransferStore.snapshot());assert.equal(rows.length,2);
      await page.evaluate(()=>__wfpdf.dlg.sicherungDialog());await page.fill('#siPw1','receipt-backup-2026');await page.fill('#siPw2','receipt-backup-2026');await page.click('#siErstellen');
      await page.waitForSelector('[data-wfp-sicherung-lauf] [data-pro-fortschritt="fertig"]');
      const backup=Buffer.from(await page.evaluate(()=>fixture.backupData));await page.close();
      const corrupt=await pageFor('backup',{leer:true});await corrupt.setViewportSize({width:1100,height:900});await corrupt.evaluate(()=>__wfpdf.dlg.sicherungDialog());
      const damaged=Buffer.from(backup);damaged[damaged.length-1]^=1;
      await corrupt.setInputFiles('#siDatei',{name:'receipt.wfps',mimeType:'application/octet-stream',buffer:damaged});await corrupt.fill('#siPwZ','receipt-backup-2026');await corrupt.click('#siZurueck');
      await corrupt.waitForSelector('[data-wfp-sicherung-lauf] [data-pro-fortschritt="fehler"]');
      assert.deepEqual(await corrupt.evaluate(()=>WFPProTransferStore.snapshot()),[],'damaged trailer must not restore accepted receipts');await corrupt.close();
      const target=await pageFor('backup',{leer:true});await target.setViewportSize({width:1100,height:900});await target.evaluate(()=>__wfpdf.dlg.sicherungDialog());
      await target.setInputFiles('#siDatei',{name:'receipt.wfps',mimeType:'application/octet-stream',buffer:backup});await target.fill('#siPwZ','receipt-backup-2026');await target.click('#siZurueck');
      await target.waitForSelector('[data-wfp-sicherung-lauf] [data-pro-fortschritt="fertig"]');
      await target.waitForFunction(()=>window.__wfpdf&&__wfpdf.S.docs.length===2&&!document.querySelector('#siDatei'));
      assert.deepEqual(await target.evaluate(()=>WFPProTransferStore.snapshot()),rows);
      await target.evaluate(intake=>{fixture.queue=intake.queue;fixture.data=Object.fromEntries(Object.entries(intake.data).map(([k,v])=>[k,new Uint8Array(v)]));fixture.mode='ok';fixture.events.forEach(cb=>cb());},intake);
      await target.waitForFunction(()=>fixture.acks.length&&!document.getElementById('nativeIncoming'));
      assert.equal(await target.evaluate(()=>__wfpdf.S.docs.length),2);
      const kept=await target.evaluate(async()=>{const rows=await WFPProTransferStore.snapshot();try{await WFPProTransferStore.restore([{...rows[0],sha256:'0'.repeat(64)}]);return false;}catch{return JSON.stringify(await WFPProTransferStore.snapshot())===JSON.stringify(rows);}});
      assert.equal(kept,true,'conflicting restored receipt must preserve the committed one');await target.close();
    });
    await t.test('nonfinal empty chunk fails closed; Arabic failure line fits narrow view; × only hides', async () => {
      const page=await pageFor('zero');await fehler(page,'nicht vollständig');
      assert.equal(await page.evaluate(() => fixture.changes),0);
      await page.locator('#nativeIncoming [data-zu]').click();
      assert.equal(await page.locator('#nativeIncoming').count(),0,'× blendet aus');assert.deepEqual(await page.evaluate(()=>[fixture.acks.length,fixture.queue.length]),[0,1],'der Eingang bleibt offen');
      await page.evaluate(() => { document.documentElement.lang='ar';document.documentElement.dir='rtl';WFPNativeIncoming.show(true); });
      await page.waitForFunction(() => document.querySelector('#nativeIncoming')?.textContent.includes('لم يكتمل'));
      assert.equal(await page.evaluate(() => { const b=document.querySelector('#nativeIncoming').getBoundingClientRect(); return b.right <= innerWidth && b.left >= 0; }),true);await page.close();
    });
    await t.test('working-state receipt retains field values and removal notes but distrusts foreign clean status', async () => {
      const page=await pageFor('ok',{vorher:async () => {
        const [seed]=await __wfpdf.importDateien([new File([fixture.data.second],'seed.pdf',{type:'application/pdf'})],null,{still:true});
        const doc=structuredClone(seed);doc.id='received-working-state';doc.name='Arbeitsstand Мüller';
        doc.fields=[{id:'field',page:0,type:'text',label:'Name',value:'Мüller',x:10,y:10,w:30,h:5}];
        doc.kiEntfernt=[{zeit:'2026-10-21',weg:'chrome',seite:1,text:'synthetic',grund:'hidden'}];
        doc.pruefung={stand:'sauber'};
        let pdf='';for(const byte of fixture.data.second)pdf+=String.fromCharCode(byte);
        fixture.data.state=new TextEncoder().encode(JSON.stringify({format:'workfloh-pdf-arbeitsstand',version:1,doc,pdf:btoa(pdf)}));
        fixture.queue[0].files=[{id:'state',name:'Мüller.workfloh.json',mime:'application/json'}];
      }});
      await page.waitForFunction(() => __wfpdf.S.docs.some(d=>d.proEingang?.source.item==='state')&&!document.getElementById('nativeIncoming'));
      const result=await page.evaluate(async () => {const d=__wfpdf.S.docs.find(d=>d.proEingang?.source.item==='state');return {doc:await WFP.DB.get('docs',d.id),bytes:Array.from(await WFP.DB.getFile(d.id)),expected:Array.from(fixture.data.second),original:Array.from((await WFP.DB.get('files',d.id+'~original')).bytes),raw:Array.from(fixture.data.state)};});
      assert.equal(result.doc.fields[0].value,'Мüller');assert.equal(result.doc.kiEntfernt[0].text,'synthetic');assert.equal(result.doc.pruefung,undefined);assert.deepEqual(result.bytes,result.expected);assert.deepEqual(result.original,result.raw);await page.close();
    });
    await t.test('received image keeps exact unexamined original beside generated PDF', async () => {
      const page=await pageFor('ok',{vorher:async () => {
        const canvas=document.createElement('canvas');canvas.width=160;canvas.height=220;
        const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,160,220);ctx.fillStyle='black';ctx.fillText('Synthetic photo',10,30);
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
        fixture.data.photo=new Uint8Array(await blob.arrayBuffer());
        fixture.queue[0].files=[{id:'photo',name:'Original Мüller.png',mime:'image/png'}];
      }});
      await page.waitForFunction(() => __wfpdf.S.docs.length===1&&!document.getElementById('nativeIncoming'));
      const result=await page.evaluate(async () => {
        const doc=__wfpdf.S.docs[0], original=await WFP.DB.get('files',doc.id+'~original');
        return {source:doc.quelle,check:doc.pruefung||null,original:Array.from(original.bytes),expected:Array.from(fixture.data.photo),name:original.name,pdf:Array.from((await WFP.DB.getFile(doc.id)).slice(0,5))};
      });
      assert.equal(result.source,'foto');assert.equal(result.check,null);assert.deepEqual(result.original,result.expected);assert.equal(result.name,'Original Мüller.png');assert.deepEqual(result.pdf,[37,80,68,70,45]);await page.close();
    });
  } finally { if(browser)await browser.close();await new Promise(resolve=>server.close(resolve)); }
});
