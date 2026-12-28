/* Optional cooperation. Each app keeps its own library; connection alone never
   imports or sends a file. All actions below use the durable transfer adapter. */
(() => {
  'use strict';
  if (window.WFPDemo?.aktiv) return; // Demo-Modus: nicht angeschlossen (native/native-demo.js)
  const T=window.WFPProTransfers,C=window.WFPProContract;
  if(!T)return;
  const api=Capacitor.Plugins.WorkflowVault,names={familienakte:'Familienakte Pro','private-brain':'Private Brain Pro',bookledgerpro:'BookLedgerPro','workflow-pdf-pro':'Workflow PDF Pro'};
  const words={
    title:['Zusammenarbeit mit Pro-Apps','Work with Pro apps','Совместная работа Pro-приложений','التعاون مع تطبيقات Pro'],
    short:['Pro-Apps','Pro apps','Pro-приложения','تطبيقات Pro'],
    info:['Freiwillig denselben Tresorordner verbinden. Jede App behält ihre eigene Ablage. Ausgewählte Dateien kommen erst mit „Übernehmen“ in die Bibliothek. Zum Weitergeben wie gewohnt „Teilen“ wählen.','Optionally connect the same vault folder. Each app keeps its own library. Selected files enter the library when you choose “Import”. Use the normal “Share” action to send files.','Можно подключить общую папку сейфа. У каждого приложения остаётся своя библиотека. Выбранные файлы попадут в неё после нажатия «Принять». Для отправки используйте обычное действие «Поделиться».','يمكن ربط مجلد خزنة مشترك اختيارياً. يحتفظ كل تطبيق بمكتبته. تدخل الملفات المختارة إلى المكتبة عند الضغط على «استلام». للإرسال استخدم «مشاركة» المعتاد.'],
    connect:['Tresorordner verbinden …','Connect vault folder …','Подключить папку сейфа …','ربط مجلد الخزنة …'],
    unlock:['Entsperren …','Unlock …','Разблокировать …','فتح القفل …'],
    other:['Anderen Ordner wählen …','Choose another folder …','Выбрать другую папку …','اختيار مجلد آخر …'],
    lock:['Sperren','Lock','Заблокировать','قفل'],
    keep:['Entsperrt lassen','Keep unlocked','Оставлять разблокированным','إبقاء القفل مفتوحاً'],
    keepInfo:['Mit Haken merkt sich dieses Gerät das Passwort, und der Tresor geht beim Start der App von selbst auf. Ohne Haken fragt die App beim nächsten Start wieder nach dem Passwort – jetzt bleibt der Tresor offen. Das Passwort selbst ändert sich nicht. „Sperren“ schließt den Tresor sofort.','When ticked, this device remembers the password and the vault opens by itself when the app starts. Untick it and the app asks for the password at the next start – the vault stays open for now. The password itself does not change. “Lock” closes the vault right away.','С галочкой это устройство запоминает пароль, и сейф открывается сам при запуске приложения. Без галочки приложение спросит пароль при следующем запуске – сейчас сейф остаётся открытым. Сам пароль не меняется. «Заблокировать» закрывает сейф сразу.','مع العلامة يتذكر هذا الجهاز كلمة المرور وتُفتح الخزنة تلقائياً عند تشغيل التطبيق. بدون العلامة يطلب التطبيق كلمة المرور عند التشغيل التالي – وتبقى الخزنة مفتوحة الآن. كلمة المرور نفسها لا تتغير. «قفل» يغلق الخزنة فوراً.'],
    keepOn:['Dieses Gerät lässt den Tresor entsperrt.','This device keeps the vault unlocked.','Это устройство оставляет сейф разблокированным.','هذا الجهاز يبقي الخزنة مفتوحة.'],
    keepOff:['Dieses Gerät merkt sich das Passwort nicht mehr. Beim nächsten Start fragt die App wieder danach.','This device no longer remembers the password. The app will ask for it at the next start.','Это устройство больше не помнит пароль. При следующем запуске приложение спросит его.','لم يعد هذا الجهاز يتذكر كلمة المرور. سيطلبها التطبيق عند التشغيل التالي.'],
    connected:['Verbunden','Connected','Подключено','متصل'],
    locked:['Gesperrt oder nicht erreichbar','Locked or unavailable','Заблокировано или недоступно','مقفل أو غير متاح'],
    none:['Keine Verbindung gewählt','No connection selected','Подключение не выбрано','لم يتم اختيار اتصال'],
    inbox:['Eingang','Inbox','Входящие','الوارد'],
    outbox:['Ausgang','Outbox','Исходящие','الصادر'],
    empty:['Keine offenen Übergaben.','No pending transfers.','Нет ожидающих передач.','لا توجد عمليات تسليم معلقة.'],
    receive:['Auswahl übernehmen','Import selected','Принять выбранное','استلام المحدد'],
    received:['Auswahl gespeichert und im Eingang bestätigt.','Selection saved and receipt confirmed.','Выбранное сохранено, получение подтверждено.','تم حفظ الملفات المحددة وتأكيد استلامها.'],
    reload:['Aktualisieren','Refresh','Обновить','تحديث'],
    retry:['Erneut bereitstellen','Send again','Отправить снова','إعادة الإرسال'],
    confirm:['Empfang prüfen','Check receipt','Проверить получение','التحقق من الاستلام'],
    prepared:['Vorbereitet – noch nicht bereitgestellt','Prepared – not sent yet','Подготовлено — ещё не отправлено','جاهز — لم يُرسل بعد'],
    forwarded:['Bereitgestellt – Empfang noch offen','Sent – receipt pending','Отправлено — получение ожидается','أُرسل — بانتظار تأكيد الاستلام'],
    confirmed:['In der Ziel-App gespeichert','Saved in the receiving app','Сохранено в приложении-получателе','حُفظ في التطبيق المستلم'],
    target:['Ausgewählte Ausgabe weitergeben','Send selected output','Передать выбранный результат','إرسال الناتج المحدد'],
    targetInfo:['Diese ausgegebene Fassung wird im Eingang der gewählten App bereitgestellt. Die andere App bestätigt den Empfang erst nach dem Speichern.','This output is placed in the selected app’s inbox. The other app confirms receipt only after saving.','Эта версия будет помещена во входящие выбранного приложения. Оно подтвердит получение только после сохранения.','توضع هذه النسخة في وارد التطبيق المختار. يؤكد التطبيق الآخر الاستلام بعد الحفظ فقط.'],
    os:['Über Windows / Android teilen …','Share via Windows / Android …','Поделиться через Windows / Android …','المشاركة عبر Windows / Android …'],
    limits:['Pro-Übergaben: höchstens 20 MiB je Datei. BookLedgerPro nimmt PDF, Bilder und E-Mails.','Pro transfers: up to 20 MiB per file. BookLedgerPro accepts PDF, images and email.','Передачи Pro: до 20 МиБ на файл. BookLedgerPro принимает PDF, изображения и письма.','تسليم Pro: حتى 20 MiB لكل ملف. يقبل BookLedgerPro ملفات PDF والصور والبريد.'],
    close:['Schließen','Close','Закрыть','إغلاق'],
    cancel:['Abbrechen','Cancel','Отмена','إلغاء'],
    failed:['Übergabe noch offen. Bereits gespeicherte Dateien bleiben erhalten. Code: ','Transfer still pending. Already saved files are retained. Code: ','Передача ещё не завершена. Уже сохранённые файлы остаются. Код: ','التسليم لا يزال معلقاً. تبقى الملفات المحفوظة. الرمز: '],
    changed:['Die Arbeitsablage hat gewechselt. Bitte die Ausgabe aus der gewünschten Bibliothek neu erstellen.','The working library changed. Create the output again from the intended library.','Рабочая библиотека изменилась. Создайте результат заново из нужной библиотеки.','تغيرت مكتبة العمل. أنشئ الناتج مجدداً من المكتبة المطلوبة.'],
    progress:['Datei {i} von {n} …','File {i} of {n} …','Файл {i} из {n} …','الملف {i} من {n} …'],
    stop:['Anhalten','Stop','Остановить','إيقاف'],
    stopping:['Wird angehalten …','Stopping …','Останавливается …','جارٍ الإيقاف …'],
    sendingTitle:['Dateien werden weitergegeben','Sending files','Передача файлов','جارٍ إرسال الملفات'],
    receivingTitle:['Dateien werden übernommen','Importing files','Приём файлов','جارٍ استلام الملفات'],
    sentAll:['{n} Dateien bereitgestellt – Empfang noch offen.','{n} files sent – receipt pending.','Отправлено файлов: {n} — получение ожидается.','أُرسل {n} من الملفات — بانتظار تأكيد الاستلام.'],
    sentPart:['{ok} von {n} bereitgestellt. Der Rest ist nicht hinausgegangen und kann wiederholt werden.','{ok} of {n} sent. The rest did not go out and can be repeated.','Отправлено {ok} из {n}. Остальные не ушли, их можно отправить снова.','أُرسل {ok} من {n}. البقية لم تُرسل ويمكن إعادة المحاولة.'],
    receivedAll:['{n} Dateien gespeichert und im Eingang bestätigt.','{n} files saved and receipt confirmed.','Сохранено файлов: {n}, получение подтверждено.','حُفظ {n} من الملفات وتم تأكيد الاستلام.'],
    receivedPart:['{ok} von {n} übernommen. Der Rest bleibt im Eingang.','{ok} of {n} imported. The rest stays in the inbox.','Принято {ok} из {n}. Остальные остаются во входящих.','استُلم {ok} من {n}. تبقى البقية في الوارد.'],
    retryAll:['Alle erneut bereitstellen ({n})','Send all again ({n})','Отправить все снова ({n})','إعادة إرسال الكل ({n})'],
    alreadyThere:['War in der Ziel-App schon da','Was already in the receiving app','Уже было в приложении-получателе','كان موجوداً بالفعل في التطبيق المستلم'],
    notTried:['Noch nicht an der Reihe gewesen','Not reached yet','До него не дошла очередь','لم يحن دوره بعد'],
    TRESOR_SPEICHER_VOLL:['Der Speicher mit dem Tresor ist voll.','The storage holding the vault is full.','Хранилище с сейфом заполнено.','وحدة التخزين التي بها الخزنة ممتلئة.'],
    TRESOR_NICHT_VERFUEGBAR:['Der Tresor ließ sich hier nicht beschreiben oder lesen.','The vault could not be written or read here.','Не удалось записать или прочитать сейф.','تعذّرت الكتابة إلى الخزنة أو القراءة منها.'],
    TRESOR_GESPERRT:['Der Tresor ist gesperrt.','The vault is locked.','Сейф заблокирован.','الخزنة مقفلة.'],
    TRESOR_UEBERGABE_KONFLIKT:['Unter dieser Kennung liegt schon ein anderer Inhalt.','Different content already exists under this ID.','Под этим номером уже есть другое содержимое.','يوجد محتوى آخر بهذا المعرّف.'],
    invalid:['Dieser Eintrag kann nicht übernommen werden.','This entry cannot be imported.','Эту запись нельзя принять.','لا يمكن استلام هذا الإدخال.']
  };
  const lang=()=>document.documentElement.lang||'de',t=(key,v={})=>words[key][Math.max(0,['de','en','ru','ar'].indexOf(lang()))].replace(/\{(\w+)\}/g,(_,x)=>String(v[x]??''));
  const reason=code=>words[code]?t(code):window.WFPWoLiegtWas?.meldung(Error(code))||'Code: '+code;
  const errorText=error=>error?.message==='PRO_LIBRARY_CHANGED'?t('changed'):window.WFPWoLiegtWas?.meldung(error)||t('failed')+String(error?.code||error?.message||'PRO_FAILED');
  // Verbinden: wurde ein App-Ordner im Tresor gewählt und die Ebene darüber genommen, steht das danach da.
  const verbinden=async extra=>{const r=await api.tresorVerbinden({language:lang(),...extra});return r?.ebeneHoeher?window.WFPWoLiegtWas?.text('ebeneHoeher'):undefined;};
  function el(tag,text){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;}
  function button(parent,label,handler,id){
    const b=el('button',label);b.type='button';b.className='knopf';if(id)b.dataset.proAction=id;b.onclick=handler;parent.append(b);return b;
  }
  function panel(title,id){
    const p=el('dialog');p.id=id;p.className='native-vault-dialog native-pro-dialog';p.dataset.keinUe='';p.append(el('h2',title));document.body.append(p);p.showModal();
    p.addEventListener('close',()=>p.remove(),{once:true});return p;
  }
  function explanation(p,key){
    if(window.ProBedienung){const info=ProBedienung.info('pro-'+key,t(key));p.append(info.knopf,info.inhalt);}else p.append(el('p',t(key)));
  }
  /** Stand sichtbar, „Anhalten“ zwischen zwei Päckchen, und Android hält die App solange am Leben. */
  async function mitFortschritt(note,title,work){
    let halt=false;const text=el('span'),stop=el('button',t('stop'));stop.type='button';stop.className='knopf';stop.dataset.proAction='stop';
    const anhalten=()=>{halt=true;stop.disabled=true;text.textContent=t('stopping')+' ';};stop.onclick=anhalten;note.replaceChildren(text,stop);
    const task=await window.ProHintergrund?.beginnen?.({art:'pro-uebergabe',titel:t(title)}).catch(()=>null);task?.signal.addEventListener('abort',anhalten,{once:true});
    try{return await work((i,n)=>{if(halt)return false;const line=t('progress',{i:Math.min(i+1,n),n});text.textContent=line+' ';task?.stand(line,i,n);});}
    finally{task?.ende();note.replaceChildren();}
  }
  /** Was nicht ging, mit Namen und Grund; bleibt stehen, bis der nächste Versuch beginnt. */
  function failures(rows){
    const list=el('ul');list.className='native-pro-list';list.dataset.proFehler='';
    for(const row of rows)list.append(el('li',(row.vertrag?.name||row.name||'')+': '+(row.fehler?reason(row.fehler):t('notTried'))));
    return list;
  }
  const statusLabel=row=>t(row.stand==='im-eingang'?'confirmed':row.stand==='weitergegeben'?'forwarded':'prepared')+(row.stand==='im-eingang'&&row.schonDa?' · '+t('alreadyThere'):'');
  const gone=row=>!row.fehler&&(row.stand==='weitergegeben'||row.stand==='im-eingang');
  function summary(rows,ok,key){
    const good=rows.filter(ok),box=el('div');box.append(el('p',t(key+(good.length===rows.length?'All':'Part'),{ok:good.length,n:rows.length})));
    if(good.length<rows.length)box.append(failures(rows.filter(r=>!ok(r))));
    return box;
  }
  async function dialog(){
    document.getElementById('nativeProVerbund')?.close();
    const p=panel(t('title'),'nativeProVerbund');explanation(p,'info');
    const body=el('div'),note=el('p');note.setAttribute('role','status');note.dataset.proStatus='';p.append(body,note);
    const footer=el('div');p.append(footer);window.WFPWoLiegtWas?.knopf(footer);button(footer,t('close'),()=>p.close(),'close');
    let busy=false;
    const act=async work=>{
      if(busy)return;busy=true;note.textContent='';
      for(const b of p.querySelectorAll('button,input'))b.disabled=true;
      try{const message=await work();await render();if(typeof message==='string')note.textContent=message;else if(message instanceof Node)note.replaceChildren(message);}
      catch(error){note.textContent=errorText(error);}
      finally{busy=false;for(const b of p.querySelectorAll('button,input'))b.disabled=b.dataset.proDisabled==='true';}
    };
    p.oncancel=ev=>{if(busy)ev.preventDefault();};
    async function render(){
      const content=el('div'),z=await T.state(),path=z.pfad||z.ordner||'';
      content.append(el('p',(z.offen?t('connected'):z.gewaehlt?t('locked'):t('none'))+(path?' · '+path:'')));
      // Klaus 08.12.2026: ein Haken „Entsperrt lassen“ statt „Gemerktes Entsperren vergessen“ – gesperrt wie offen an derselben Stelle.
      if(z.gewaehlt&&typeof api.tresorEntsperrtLassen==='function'){
        const row=el('div'),label=el('label'),box=el('input');row.dataset.proKeep='';box.type='checkbox';box.checked=!!z.gemerkt;
        label.append(box,document.createTextNode(' '+t('keep')));row.append(label);content.append(row);
        if(window.ProBedienung){const info=ProBedienung.info('pro-keep',t('keepInfo'));row.append(info.knopf);content.append(info.inhalt);}
        // Offen: Haken merkt/vergisst, der Tresor bleibt offen. Gesperrt: Haken aus vergisst; Haken an heißt entsperren (der Passwort-Dialog merkt).
        box.onchange=()=>void act(async()=>{
          if(box.checked&&!z.offen)return verbinden({});
          await api.tresorEntsperrtLassen({an:box.checked});return t(box.checked?'keepOn':'keepOff');
        });
      }
      if(z.offen)window.WPPTresorBefund?.zeile(content);
      const actions=el('div');content.append(actions);
      if(!z.offen)button(actions,t(z.gewaehlt?'unlock':'connect'),()=>void act(()=>verbinden({})),'connect');
      if(z.gewaehlt){
        button(actions,t('other'),()=>void act(()=>verbinden({neuWaehlen:true})),'choose');
        if(z.offen)button(actions,t('lock'),()=>void act(()=>api.tresorSperren({})),'lock');
      }
      if(z.offen)window.WPPTresorBefund?.knopf(actions);
      button(actions,t('reload'),()=>void act(async()=>{}),'refresh');
      content.append(el('h3',t('inbox')));
      if(z.offen){
        const rows=await T.inbox(z.kennung),list=el('ul');list.className='native-pro-list';content.append(list);
        if(!rows.length)list.append(el('li',t('empty')));
        const chosen=new Map();
        for(const row of rows){
          const li=el('li');li.dataset.proEntry=row.entryId;
          if(row.fehler)li.append(el('span',t('invalid')+' '+row.fehler));
          else{
            const label=el('label'),box=el('input');box.type='checkbox';box.onchange=()=>{if(box.checked)chosen.set(row.entryId,row);else chosen.delete(row.entryId);take.disabled=!chosen.size;take.dataset.proDisabled=String(!chosen.size);};
            label.append(box,document.createTextNode(' '+row.vertrag.name+' · '+names[row.vertrag.quelle]));li.append(label);
          }
          list.append(li);
        }
        const take=button(content,t('receive'),()=>void act(async()=>{
          const all=[...chosen.values()];if(all.length===1){await T.receive(z.kennung,all[0]);return t('received');}
          return summary(await mitFortschritt(note,'receivingTitle',go=>T.receiveMany(z.kennung,all,go)),r=>r.stand==='uebernommen','received');
        }),'receive');
        take.disabled=true;take.dataset.proDisabled='true';
      }
      content.append(el('h3',t('outbox')));
      const rows=await T.outbox(),out=el('ul');out.className='native-pro-list';content.append(out);
      if(!rows.length)out.append(el('li',t('empty')));
      const waiting=z.offen?rows.filter(r=>r.stand==='vorbereitet'&&r.vaultId===z.kennung):[];
      if(waiting.length>1)content.insertBefore(button(content,t('retryAll',{n:waiting.length}),()=>void act(async()=>
        summary(await mitFortschritt(note,'sendingTitle',go=>T.retryAll(z.kennung,go)),gone,'sent')),'retry-all'),out);
      for(const row of rows.sort((a,b)=>b.at.localeCompare(a.at))){
        const li=el('li');li.dataset.proOutgoing=row.id;
        li.append(el('p',row.vertrag.name+' → '+names[row.vertrag.ziel]),el('p',statusLabel(row)));
        if(row.stand!=='im-eingang'){
          const ready=z.offen&&z.kennung===row.vaultId;
          const retry=button(li,t('retry'),()=>void act(async()=>statusLabel(await T.retry(row.id))),'retry');retry.disabled=!ready;retry.dataset.proDisabled=String(!ready);
          if(row.entryId){const check=button(li,t('confirm'),()=>void act(async()=>statusLabel(await T.confirm(row.id))),'confirm');check.disabled=!ready;check.dataset.proDisabled=String(!ready);}
          if(!ready)li.append(el('small',t('locked')+' · '+row.vaultId));
        }
        out.append(li);
      }
      body.replaceChildren(content);
    }
    await act(async()=>{});
  }
  function notice(text){
    let line=document.getElementById('nativeProStatus');if(!line){line=el('p');line.id='nativeProStatus';line.setAttribute('role','status');document.body.append(line);}
    line.replaceChildren(document.createTextNode(text+' '));button(line,t('short'),()=>void dialog());line.hidden=false;
    button(line,t('close'),()=>{line.hidden=true;});
  }
  async function offer(files){
    if(!files?.length)return false;
    const z=await T.state();if(!z.gewaehlt)return false;
    return new Promise((resolve,reject)=>{
      const p=panel(t('target'),'nativeProTarget');explanation(p,'targetInfo');
      const list=el('ul');for(const file of files)list.append(el('li',file.name));p.append(list,el('p',t('limits')));
      const note=el('p');note.setAttribute('role','status');note.dataset.proStatus='';p.append(note);
      let busy=false,done=false;const rest=new Map(); // je Ziel: was beim letzten Versuch nicht hinausging
      const finish=value=>{done=true;p.close();resolve(value);};
      p.oncancel=ev=>{ev.preventDefault();if(!busy){done=true;p.close();reject(new DOMException('Cancelled','AbortError'));}};
      p.addEventListener('close',()=>{if(!done)reject(new DOMException('Cancelled','AbortError'));});
      const targets=el('div');p.append(targets);
      for(const target of C.APPS.filter(x=>x!==C.APP)){
        const b=button(targets,names[target],async()=>{
          if(busy)return;busy=true;for(const b of p.querySelectorAll('button'))b.disabled=true;
          try{
            if(files.length>1){
              const now=rest.get(target)||files,rows=await mitFortschritt(note,'sendingTitle',go=>T.send(now,target,z.kennung,go)),left=now.filter((_,i)=>!gone(rows[i]));
              if(left.length){rest.set(target,left);note.replaceChildren(summary(rows,gone,'sent'));return;}
              notice(rows.every(r=>r.stand==='im-eingang')?t('confirmed'):t('sentAll',{n:files.length}));finish(true);return;
            }
            const rows=await T.send(files,target,z.kennung);notice(rows.every(r=>r.stand==='im-eingang')?t('confirmed'):t('forwarded'));finish(true);}
          catch(error){note.textContent=errorText(error);}
          finally{busy=false;for(const b of p.querySelectorAll('button'))b.disabled=b.dataset.proDisabled==='true';}
        },target);
        const disabled=!z.offen||files.some(f=>!C.accepts(target,f));b.disabled=disabled;b.dataset.proDisabled=String(disabled);
      }
      if(!z.offen){note.textContent=t('locked');button(p,t('unlock'),async()=>{p.close();await dialog();},'unlock');}
      button(p,t('os'),()=>finish(false),'os');
      button(p,t('cancel'),()=>p.dispatchEvent(new Event('cancel',{cancelable:true})),'cancel');
    });
  }
  function append(parent,before=null){
    const box=el('section');box.dataset.proLink='';button(box,t('title'),()=>void dialog(),'manage');parent.insertBefore(box,before);return box;
  }
  new MutationObserver(()=>{
    const backup=document.getElementById('stSicherung');
    if(backup&&!document.getElementById('stNativeProVerbund')){const b=button(backup.parentElement,t('short'),()=>void dialog());b.id='stNativeProVerbund';b.dataset.keinUe='';}
  }).observe(document.documentElement,{childList:true,subtree:true});
  window.WFPProVerbund=Object.freeze({dialog,offer,append});
})();
