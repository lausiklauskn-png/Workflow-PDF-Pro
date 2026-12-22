/* Explicit native SEND/VIEW intake. The ordinary core import owns parsing,
   working states and manual checks. Durable readback precedes acknowledgement. */
(() => {
  'use strict';
  if (window.WFPDemo?.aktiv) return; // Demo-Modus: nicht angeschlossen (native/native-demo.js)
  if (!window.Capacitor?.isNativePlatform?.()) return;
  const api = Capacitor.Plugins.WorkflowIncoming;
  if (!api) return;
  const words = {
    received: ['Dateien empfangen', 'Files received', 'Получены файлы', 'تم استلام الملفات'],
    read: ['Einlesen', 'Import', 'Импортировать', 'استيراد'],
    reading: ['Dateien werden gelesen …', 'Reading files …', 'Чтение файлов …', 'جارٍ قراءة الملفات …'],
    dismiss: ['Nicht einlesen', 'Dismiss', 'Не импортировать', 'تجاهل'],
    confirm: ['Empfang bestätigen', 'Acknowledge receipt', 'Подтвердить получение', 'تأكيد الاستلام'],
    retry: ['Erneut versuchen', 'Retry', 'Повторить', 'إعادة المحاولة'],
    failed: ['Einlesen nicht vollständig abgeschlossen. Die Empfangskopien bleiben erhalten. Erneut versuchen setzt den Eingang fort.', 'Import did not complete. Intake copies are retained. Retry resumes this intake.', 'Импорт не завершён. Полученные копии сохранены. Повторите, чтобы продолжить.', 'لم يكتمل الاستيراد. تبقى نسخ الاستلام محفوظة. أعد المحاولة للمتابعة.'],
    uncertain: ['Dateien gespeichert und geprüft. Die Empfangsbestätigung ist fehlgeschlagen. Erneut versuchen bestätigt denselben Eingang.', 'Files saved and verified. Acknowledgement failed. Retry acknowledges the same intake.', 'Файлы сохранены и проверены. Подтверждение не удалось. Повторите для того же входящего пакета.', 'حُفظت الملفات وتم التحقق منها. تعذر تأكيد الاستلام. أعد المحاولة لتأكيد الحزمة نفسها.'],
    failedKurz:['Einlesen nicht vollständig – die Empfangskopie bleibt.','Import not complete – the intake copy is kept.','Импорт не завершён – копия сохранена.','لم يكتمل الاستيراد – تبقى نسخة الاستلام.'],
    uncertainKurz:['Gespeichert und geprüft – Empfangsbestätigung fehlt.','Saved and verified – acknowledgement missing.','Сохранено и проверено – нет подтверждения.','حُفظ وفُحص – تأكيد الاستلام ناقص.'],
    imported:['{n} Dateien eingelesen','{n} files imported','Импортировано файлов: {n}','تم استيراد {n} ملفات'],
    importedOne:['1 Datei eingelesen','1 file imported','Импортирован 1 файл','تم استيراد ملف واحد'],
    undo:['Rückgängig','Undo','Отменить','تراجع'],
    undone:['Wieder entfernt. Die Empfangskopie bleibt erhalten.','Removed again. The intake copy is kept.','Удалено. Полученная копия сохранена.','أُزيل مجددًا. تبقى نسخة الاستلام.'],
    history:['Empfangene Dateien wiederherstellen','Recover received files','Восстановить полученные файлы','استعادة الملفات المستلمة'],
    recovery:['Private Empfangskopien bleiben bis zum ausdrücklichen Löschen erhalten. Erneutes Einlesen kann Duplikate erzeugen. Bereits importierte Dokumente bleiben beim Löschen einer Empfangskopie erhalten.','Private intake copies remain until you explicitly delete them. Importing again can create duplicates. Deleting an intake copy preserves imported documents.','Частные копии полученных файлов хранятся до явного удаления. Повторный импорт может создать дубликаты. Удаление копии не удаляет импортированные документы.','تبقى النسخ الخاصة للملفات المستلمة حتى تحذفها صراحة. قد تنشأ نسخ مكررة عند الاستيراد مجدداً. حذف نسخة الاستلام يُبقي المستندات المستوردة.'],
    offer:['Erneut zum Einlesen anbieten','Offer for import again','Предложить импорт снова','إتاحة الاستيراد مجدداً'],
    remove:['Empfangskopie löschen','Delete intake copy','Удалить полученную копию','حذف نسخة الاستلام'],
    really:['Wirklich löschen? Erneut tippen.','Delete this copy? Tap again.','Удалить копию? Нажмите снова.','حذف هذه النسخة؟ اضغط مجدداً.'],
    close:['Schließen','Close','Закрыть','إغلاق'],
    empty:['Keine Empfangskopien vorhanden.','No intake copies available.','Нет полученных копий.','لا توجد نسخ مستلمة.']
  };
  const t = key => words[key][Math.max(0, ['de', 'en', 'ru', 'ar'].indexOf(document.documentElement.lang))];
  /* Neue Bibliothek (Klaus 21.12.2026: „Wozu? Wer teilt, will einlesen“): kein Kasten „Einlesen / Nicht einlesen“ mehr. Sobald die
     Bibliothek bereit ist, wird ein Eingang automatisch eingelesen – derselbe sichere Weg wie bisher: alles lesen, SHA-256 prüfen,
     Kernimport mit Reservierung, Rücklesen (WFPDurableImport), erst DANN acknowledge. Sichtbar ist nur eine kleine Zeile
     „2 Dateien eingelesen · Rückgängig“ (entfernt die eben eingelesenen Dokumente; die Empfangskopie bleibt bis zum Löschen in den
     Einstellungen). Nur bei einem Fehler steht unten eine kleine Zeile mit „Erneut versuchen“ (und ×, das nur ausblendet). */
  let panel, busy = false, requested = false, versteckt = null;
  // Nur EIN Hinweis je Eingang (HS-WPP 21.12.2026): während des Einlesens bleibt der Hinweis des Kerns („1 Dokument eingelesen“,
  // importDateien) unsichtbar; danach steht unserer mit „Rückgängig“ an derselben Stelle. Fehler zeigt der Kern als Fenster (.dlg),
  // die Hülle als Zeile #nativeIncoming – beides bleibt sichtbar. Vorbild: html.wpp-demo-fuellt (native-demo.js);
  // ohne Übergang – der Kern blendet #toast mit „transition: .25s“ (alle Eigenschaften) ein, sonst bliebe er bis zu 0,25 s sichtbar.
  const LIEST = 'wpp-eingang-liest';
  const stil = document.createElement('style'); stil.textContent = 'html.' + LIEST + ' #toast{visibility:hidden!important;transition:none!important}'; document.head.append(stil);
  // Zusätzlich abfangen (Windows-Abnahme sah den Hinweis des Kerns trotz der Regel): ein Hinweis, der während des Einlesens erscheint,
  // wird sofort wieder genommen – im Beobachter, also bevor er gezeichnet wird. Warnungen des Kerns („⚠️ …“) gehen durch.
  const abgefangen = [];
  const toastEl = document.getElementById('toast');
  if (toastEl) new MutationObserver(() => {
    if (!document.documentElement.classList.contains(LIEST) || !toastEl.classList.contains('an')) return;
    const text = toastEl.textContent.trim(); if (!text || text.startsWith('⚠')) return;
    abgefangen.push(text); toastEl.classList.remove('an'); toastEl.replaceChildren();
  }).observe(toastEl, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
  const bereit = () => !!document.getElementById('inDatei')?.onchange && !(window.WFPNativeVault?.gate?.blocked);
  function zeile(text, mitWiederholen, rolle = 'status') {
    if (!panel) { panel = document.createElement('div'); panel.id = 'nativeIncoming'; panel.dataset.keinUe = ''; panel.className = 'wpp-eingang-zeile'; document.body.append(panel); }
    panel.replaceChildren(); panel.setAttribute('role', rolle);
    const p = document.createElement('p'); p.textContent = text; panel.append(p);
    if (mitWiederholen) {
      const retry = document.createElement('button'); retry.type = 'button'; retry.className = 'knopf klein'; retry.dataset.retry = ''; retry.textContent = t('retry');
      retry.onclick = () => { versteckt = null; show(true); };
      const zu = document.createElement('button'); zu.type = 'button'; zu.className = 'wpp-eingang-zu'; zu.dataset.zu = ''; zu.textContent = '×'; zu.setAttribute('aria-label', t('close')); zu.title = t('close');
      zu.onclick = () => { versteckt = panel?.dataset.batch || 'leer'; panel?.remove(); panel = null; };   // nur ausblenden: der Eingang bleibt offen
      panel.append(retry, zu);
    }
  }
  function weg() { panel?.remove(); panel = null; }
  async function rueckgaengig(ids) {
    const w = window.__wfpdf, DB = window.WFP?.DB; if (!w || !DB) return;
    for (const id of ids) { await DB.del('docs', id); await DB.del('files', id); await DB.del('files', id + '~original').catch(() => {}); }
    const raus = new Set(ids); for (let i = w.S.docs.length - 1; i >= 0; i--) if (raus.has(w.S.docs[i].id)) w.S.docs.splice(i, 1);
    try { w.suche.zeichneBibliothek(); } catch { /* fail-soft */ }
    w.dlg?.toast?.(t('undone'));
  }
  async function einlesen(batch) {
    let dispatched = false;
    try {
      // Read and verify every source before importing any file. Persisted
      // per-file reservations make a partial import safe to resume.
      const current = await api.pending();
      if (current.id !== batch.id || !Array.isArray(current.files) || !current.files.length) throw new Error('INCOMING_INVALID_TRANSFER');
      const files = [];let total=0;
      for (const item of current.files) {
        if (typeof item.id !== 'string' || typeof item.name !== 'string' || !Number.isSafeInteger(item.size) || item.size<=0 || item.size>200*1024*1024 || !/^[a-f0-9]{64}$/.test(item.sha256)) throw new Error('INCOMING_INVALID_TRANSFER');
        total+=item.size;if(total>512*1024*1024)throw Error('INCOMING_INVALID_TRANSFER');
        const parts = []; let offset = 0;
        while (true) {
          const part = await api.read({ batch: batch.id, id: item.id, offset });
          if (typeof part.data !== 'string' || part.data.length > 349528 || typeof part.done !== 'boolean') throw new Error('INCOMING_INVALID_TRANSFER');
          const bytes = Uint8Array.from(atob(part.data), char => char.charCodeAt(0));
          if (bytes.length > 262144 || !bytes.length && !part.done) throw new Error('INCOMING_INVALID_TRANSFER');
          parts.push(bytes); offset += bytes.length;
          if(offset>item.size||part.done&&offset!==item.size)throw new Error('INCOMING_INVALID_TRANSFER');
          if (part.done) break;
        }
        const file=new File(parts,item.name,{type:item.mime||''});
        if(await WFPProTransferStore.hash(file)!==item.sha256)throw Error('INCOMING_INVALID_TRANSFER');
        files.push({file,identity:{kind:'native',batch:batch.id,item:item.id},expected:{sha256:item.sha256,size:item.size}});
      }
      document.documentElement.classList.add(LIEST);
      const results = await WFPDurableImport.takeMany(files);
      dispatched = true;
      await api.acknowledge({ id: batch.id });
      weg();
      const neu = (results || []).filter(r => r && !r.repeated).map(r => r.id);
      const n = files.length, text = n === 1 ? t('importedOne') : t('imported').replace('{n}', n);
      const toast = window.__wfpdf?.dlg?.toast;
      document.documentElement.classList.remove(LIEST);   // der Hinweis des Kerns ist schon abgefangen; jetzt unserer
      if (toast) toast(text, neu.length ? { text: t('undo'), tun: () => void rueckgaengig(neu) } : undefined);
      return true;
    } catch {
      // Retry uses the committed receipt and cannot duplicate an accepted
      // file. A failed/partial import keeps the native source pending.
      zeile(t(dispatched ? 'uncertainKurz' : 'failedKurz'), true, 'alert'); panel.dataset.batch = batch.id; panel.title = t(dispatched ? 'uncertain' : 'failed');
      return false;
    } finally {
      document.documentElement.classList.remove(LIEST);   // auch nach einem Fehler
    }
  }
  function show(vonHand) {
    if (busy) { requested = true; return; }
    if (!bereit()) return;
    busy = true;
    void api.pending().then(async batch => {
      if (batch.empty) { weg(); return; }
      if (typeof batch.id !== 'string' || !batch.id) throw new Error('INCOMING_INVALID_TRANSFER');
      if (!vonHand && versteckt === batch.id) return;   // ausgeblendet: erst ein neuer Eingang oder „Erneut versuchen“
      if (panel && panel.dataset.batch === batch.id && !vonHand) return;   // Fehler steht schon da
      zeile(t('reading'), false); panel.dataset.batch = batch.id;
      if (await einlesen(batch)) requested = true;   // gleich nach dem nächsten Eingang sehen
    }).catch(() => {
      // A bridge failure must remain visible even without an available batch.
      zeile(t('failedKurz'), true, 'alert'); panel.title = t('failed');
    }).finally(() => { busy = false; if (requested) { requested = false; show(); } });
  }
  // Capacitor's injected legacy Plugins API returns a synchronous listener
  // handle; registerPlugin proxies return a promise. Support both contracts.
  Promise.resolve(api.addListener('available', () => show())).catch(() => {});
  async function history(){
    if(typeof api.history!=='function')return;
    const dialog=document.createElement('dialog');dialog.className='native-vault-dialog';dialog.dataset.keinUe='';
    const heading=document.createElement('h2'),help=document.createElement('p'),rows=document.createElement('div'),close=document.createElement('button');
    heading.textContent=t('history');help.textContent=t('recovery');close.className='knopf';close.textContent=t('close');close.onclick=()=>dialog.close();
    dialog.append(heading,help,rows,close);dialog.addEventListener('close',()=>dialog.remove());document.body.append(dialog);dialog.showModal();
    try{
      const result=await api.history();if(!Array.isArray(result.receipts))throw Error();
      if(!result.receipts.length)rows.textContent=t('empty');
      for(const receipt of result.receipts){
        const row=document.createElement('section'),name=document.createElement('p'),offer=document.createElement('button'),remove=document.createElement('button');
        name.textContent=(receipt.files||[]).map(file=>file.name).join(' · ');offer.className=remove.className='knopf';offer.textContent=t('offer');remove.textContent=t('remove');
        offer.onclick=async()=>{offer.disabled=remove.disabled=true;try{await api.restore({id:receipt.id});dialog.close();show();}catch{help.textContent=t('failed');offer.disabled=remove.disabled=false;}};
        let armed=false;remove.onclick=async()=>{if(!armed){armed=true;remove.textContent=t('really');return;}offer.disabled=remove.disabled=true;try{await api.discardArchived({id:receipt.id});row.remove();}catch{help.textContent=t('failed');offer.disabled=remove.disabled=false;}};
        row.append(name,offer,remove);rows.append(row);
      }
    }catch{help.textContent=t('failed');}
  }
  function settings(){
    const anchor=document.getElementById('stSicherung');if(!anchor||document.getElementById('stIncomingHistory')||typeof api.history!=='function')return;
    const button=document.createElement('button');button.id='stIncomingHistory';button.className='knopf';button.textContent=t('history');button.onclick=history;anchor.parentNode.append(button);
  }
  new MutationObserver(settings).observe(document.body,{childList:true,subtree:true});
  window.addEventListener('load', () => show());
  // Erst bereit, wenn die Bibliothek steht (und ein Tresor entsperrt ist): dann einmal nachsehen.
  let nachgesehen = false;
  new MutationObserver(() => { if (!nachgesehen && bereit()) { nachgesehen = true; show(); } }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-wfp-vault-locked'] });
  window.WFPNativeIncoming = Object.freeze({ show,history,abgefangen:()=>abgefangen.slice() });
})();
