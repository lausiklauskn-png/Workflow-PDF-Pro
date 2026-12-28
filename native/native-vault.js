/* Product storage boundary, installed before app.js captures WFP.DB. Passwords
   stay in Android. Internal operation is available without an SD card. */
(() => {
  'use strict';
  if (window.WFPDemo?.aktiv) return; // Demo-Modus: nicht angeschlossen (native/native-demo.js)
  if(!window.Capacitor?.isNativePlatform?.())return;
  const api=Capacitor.Plugins.WorkflowVault;if(!api)return;
  const original=WFP.DB, records=new WFPVaultRecords(api);
  const words={
    // Leitfaden § 2 (Klaus 2026-10-28): nur EIN Ding heißt „Tresor“; der Kasten trägt Ablage und Tresor untereinander.
    title:['Tresor & Ablage','Vault & storage','Сейф и хранилище','الخزنة والتخزين'],
    ablage:['Ablage von Workflow PDF Pro','Workflow PDF Pro storage','Хранилище Workflow PDF Pro','تخزين Workflow PDF Pro'],
    info:['Die Ablage ist der eigene verschlüsselte Ordner von Workflow PDF Pro. Der Tresor umschließt die Ablagen aller Pro-Apps. Ein Passwort für alle.','The storage is Workflow PDF Pro’s own encrypted folder. The vault encloses the storage of all Pro apps. One password for all.','Хранилище — собственная зашифрованная папка Workflow PDF Pro. Сейф объединяет хранилища всех Pro-приложений. Один пароль для всех.','التخزين هو مجلد Workflow PDF Pro المشفر. تضم الخزنة تخزين كل تطبيقات Pro. كلمة مرور واحدة للجميع.'],
    geraet:['Gerät','Device','Устройство','الجهاز'],karte:['SD-Karte','SD card','SD-карта','بطاقة SD'],
    KEIN_DATEIEN_PROGRAMM:['Keine Dateien-App gefunden, die Ordner zeigen kann. Pfad: ','No Files app found that can show folders. Path: ','Не найдено приложение «Файлы». Путь: ','لم يُعثر على تطبيق ملفات يعرض المجلدات. المسار: '],
    internal:['Gerätespeicher – keine SD-Karte erforderlich.','Device storage – no SD card required.','Память устройства — SD-карта не требуется.','تخزين الجهاز — لا حاجة إلى بطاقة SD.'],
    folder:['Ablage von Workflow PDF Pro: ','Workflow PDF Pro storage: ','Хранилище Workflow PDF Pro: ','تخزين Workflow PDF Pro: '],
    einrichten:['Tresor einrichten – nur Speicher wählen …','Set up vault – just choose the storage …','Настроить сейф – выбрать только хранилище …','إعداد الخزنة – اختر التخزين فقط …'],
    choose:['Ordner wählen / vorhandenen Tresor öffnen …','Choose folder / open existing vault …','Выбрать папку / открыть хранилище …','اختيار مجلد / فتح خزنة موجودة …'],
    unlock:['Entsperren / erneut versuchen','Unlock / retry','Разблокировать / повторить','فتح القفل / إعادة المحاولة'],
    regrant:['Ordner erneut freigeben …','Grant folder access again …','Снова разрешить доступ к папке …','السماح بالوصول إلى المجلد مجدداً …'],
    lock:['Ablage sperren','Lock storage','Заблокировать хранилище','قفل التخزين'],
    close:['Schließen','Close','Закрыть','إغلاق'],
    // Ehrlich (HS-WPP 22.12.2026): was NICHT im Tresor verschlüsselt ist. Steht auch hinter dem ⓘ des Abschnitts „Tresor & Ablage“ (native-einstellungen.js).
    ohneAblage:['Solange du keinen Ordner gewählt hast, ist nichts verschlüsselt: Auch die PDFs liegen lesbar im Speicher der App.','As long as you have not chosen a folder, nothing is encrypted: the PDFs, too, lie readable in the app’s storage.','Пока вы не выбрали папку, ничего не зашифровано: PDF тоже лежат в памяти приложения в читаемом виде.','ما دمت لم تختر مجلدًا فلا شيء مشفر: ملفات PDF أيضًا تبقى مقروءة في تخزين التطبيق.'],
    klarStapel:['Auch ein Stapel, den du noch nicht abgelegt oder verworfen hast, liegt lesbar dort.','A stack you have not yet filed or discarded is readable there too.','Пачка, которую вы ещё не сохранили и не отклонили, тоже лежит там в читаемом виде.','والرزمة التي لم تحفظها أو تتجاهلها بعد مقروءة هناك أيضًا.'],
    klarStapelZu:['Ein Stapel, den du noch nicht abgelegt oder verworfen hast, liegt dort verschlüsselt. Geht der Tresor selbst verloren, etwa mit einer defekten Karte, ist auch dieser Stapel weg. Stürzt die App ab und hat das Gerät zugleich seinen Schlüssel verloren, fehlt höchstens, was du in der letzten Minute eingetragen hast.','A stack you have not yet filed or discarded is stored there encrypted. If the vault itself is lost, for example with a broken card, this stack is gone too. If the app crashes and the device has lost its key at the same time, at most what you entered in the last minute is missing.','Пачка, которую вы ещё не сохранили и не отклонили, лежит там в зашифрованном виде. Если пропадёт само хранилище, например вместе с неисправной картой, пропадёт и эта пачка. Если приложение аварийно закроется и устройство одновременно потеряет свой ключ, пропадёт самое большее то, что вы ввели за последнюю минуту.','أما الرزمة التي لم تحفظها أو تتجاهلها بعد فهي مشفرة هناك. إذا ضاعت الخزنة نفسها، مثلًا مع بطاقة تالفة، تضيع هذه الرزمة أيضًا. وإذا تعطّل التطبيق وفقد الجهاز مفتاحه في الوقت نفسه، فلا يضيع أكثر مما أدخلته في الدقيقة الأخيرة.'],
    stapelOffen:['Es ist noch ein Stapel offen. Lege ihn zuerst ab oder verwirf ihn, dann kannst du die Ablage wechseln.','A stack is still open. File or discard it first, then you can change the storage.','Есть незавершённая пачка. Сначала сохраните или отклоните её, затем можно сменить хранилище.','ما زالت هناك رزمة مفتوحة. احفظها أو تجاهلها أولًا، ثم يمكنك تغيير مكان التخزين.'],
    spaeterTitel:['Eingaben vom letzten Mal warten noch','Entries from last time are still waiting','Записи с прошлого раза ещё ждут','إدخالات المرة السابقة ما زالت تنتظر'],
    spaeter:['Das Gerät gibt den Schlüssel dafür gerade nicht heraus. Verloren ist nichts. Die App versucht es von selbst weiter. Öffnest du ohne sie, bleiben sie verschlüsselt liegen und kommen beim nächsten Start dazu.','The device is not handing out the key for them right now. Nothing is lost. The app keeps trying by itself. If you open without them, they stay encrypted here and are added at the next start.','Устройство сейчас не выдаёт ключ к ним. Ничего не потеряно. Приложение продолжает попытки само. Если открыть без них, они останутся здесь зашифрованными и добавятся при следующем запуске.','لا يسلّم الجهاز مفتاحها الآن. لم يُفقد شيء. يواصل التطبيق المحاولة تلقائيًا. إذا فتحت بدونها تبقى هنا مشفرة وتُضاف عند التشغيل التالي.'],
    spaeterNochmal:['Noch einmal versuchen','Try again','Попробовать ещё раз','حاول مرة أخرى'],
    eingabenWarten:['Sie gehören zu dieser Ablage und kämen nach dem Umzug nicht mehr dazu. Sobald sie nachgetragen sind, kannst du die Ablage wechseln.','They belong to this storage and could not be added after the move. Once they have been added, you can change the storage.','Они относятся к этому хранилищу, и после переноса их уже нельзя будет добавить. Как только они будут внесены, хранилище можно сменить.','تخص هذا التخزين ولن يمكن إضافتها بعد النقل. بعد إضافتها يمكنك تغيير مكان التخزين.'],
    spaeterOhne:['Ohne diese Eingaben öffnen','Open without these entries','Открыть без этих записей','افتح بدون هذه الإدخالات'],
    zumStapel:['Zum Stapel','Go to stack','К пачке','إلى الرزمة'],
    klartext:['Nicht verschlüsselt ist der Suchindex: Damit die App schnell findet, liegen Namen der Dokumente, kleine Vorschaubilder, ausgefüllte Werte und der Text der Seiten lesbar im Speicher der App – auch mit Tresor und auch, wenn er gesperrt ist. Schütze das Gerät darum mit einer Bildschirmsperre.','The search index is not encrypted: so that the app finds things quickly, document names, small preview images, filled-in values and the text of the pages lie readable in the app’s storage – even with a vault, and even while it is locked. So protect the device with a screen lock.','Поисковый индекс не зашифрован: чтобы приложение быстро находило нужное, названия документов, маленькие изображения предпросмотра, заполненные значения и текст страниц лежат в памяти приложения в читаемом виде – даже с сейфом и даже когда он заперт. Поэтому защитите устройство блокировкой экрана.','فهرس البحث غير مشفر: لكي يجد التطبيق بسرعة، تبقى أسماء المستندات وصور المعاينة الصغيرة والقيم المعبأة ونص الصفحات مقروءة في تخزين التطبيق، حتى مع الخزنة وحتى عندما تكون مقفلة. لذلك احمِ الجهاز بقفل الشاشة.'],
    notice:['PDFs, Originale, Felder und Übersetzungsstände werden übernommen. Alte Ordner und Sicherungen bleiben erhalten. API-Schlüssel und Netzidentitäten bleiben auf diesem Gerät.','PDFs, originals, fields and translation progress are transferred. Old folders and backups are retained. API keys and network identities stay on this device.','PDF, оригиналы, поля и ход перевода будут перенесены. Старые папки и резервные копии сохранятся. Ключи API и сетевые идентификаторы останутся на устройстве.','تُنقل ملفات PDF والأصول والحقول وتقدم الترجمة. تُحفظ المجلدات والنسخ الاحتياطية القديمة. تبقى مفاتيح API وهويات الشبكة على هذا الجهاز.'],
    confirm:['Übernahme starten und diesen Tresor verwenden','Transfer and use this vault','Перенести и использовать это хранилище','بدء النقل واستخدام هذه الخزنة'],
    cancel:['Abbrechen','Cancel','Отмена','إلغاء'],
    writing:['Wird verschlüsselt gespeichert …','Saving encrypted data …','Сохранение зашифрованных данных …','جارٍ حفظ البيانات المشفرة …'],
    saved:['Im Tresor gespeichert und geprüft.','Saved and verified in the vault.','Сохранено и проверено в хранилище.','تم الحفظ والتحقق في الخزنة.'],
    stored:['✓ Auf diesem Gerät gespeichert.','✓ Saved on this device.','✓ Сохранено на этом устройстве.','✓ تم الحفظ على هذا الجهاز.'],
    localHint:['Dokumente und Arbeitsstände liegen im App-Speicher dieses Geräts. Das Löschen der App-Daten entfernt diese Ablage. In den Einstellungen lässt sich ein verschlüsselter Ordner als Hauptablage wählen; zusätzliche Sicherungen bleiben möglich.','Documents and working states are in this device’s app storage. Clearing app data removes this storage. Settings let you choose an encrypted folder as the main storage; additional backups remain available.','Документы и рабочие состояния находятся в памяти приложения на этом устройстве. Очистка данных приложения удаляет их. В настройках можно выбрать зашифрованную папку как основное хранилище и создавать дополнительные резервные копии.','المستندات وحالات العمل في مساحة التطبيق على هذا الجهاز. مسح بيانات التطبيق يزيل هذا التخزين. يمكنك اختيار مجلد مشفر كمخزن أساسي من الإعدادات وإنشاء نسخ احتياطية إضافية.'],
    durable:['Dokument und Arbeitsstand liegen im gewählten verschlüsselten Tresor. Die interne Datenbank dient als Arbeitsindex. Zusätzliche Sicherungen lassen sich wie bisher erstellen.','The document and working state are in your selected encrypted vault. The internal database is a working index. Additional backups remain available.','Документ и рабочее состояние находятся в выбранном зашифрованном хранилище. Внутренняя база служит рабочим индексом. Дополнительные резервные копии доступны.','المستند وحالة العمل في الخزنة المشفرة المحددة. قاعدة البيانات الداخلية فهرس للعمل. يمكنك إنشاء نسخ احتياطية إضافية.'],
    blocked:['Ablage gesperrt oder nicht erreichbar. Die Bibliothek wird nicht durch eine leere ersetzt.','Storage is locked or unavailable. The library will not be replaced by an empty one.','Хранилище заблокировано или недоступно. Библиотека не будет заменена пустой.','التخزين مقفل أو غير متاح. لن تُستبدل المكتبة بمكتبة فارغة.'],
    conflict:['Gleiche Kennungen mit anderem Inhalt gefunden. Es wurde nichts überschrieben. Bitte einen neuen leeren Zielordner wählen.','Conflicting IDs contain different data. Nothing was overwritten. Choose a new empty destination folder.','Найдены одинаковые идентификаторы с разным содержимым. Ничего не перезаписано. Выберите новую пустую папку.','وُجدت معرفات متطابقة بمحتوى مختلف. لم تُستبدل أي بيانات. اختر مجلداً جديداً فارغاً.'],
    failed:['Speichern/Übernahme nicht abgeschlossen. Bisherige Daten bleiben erhalten. Erneut versuchen.','Save/transfer did not complete. Existing data is retained. Retry.','Сохранение/перенос не завершены. Прежние данные сохранены. Повторите попытку.','لم يكتمل الحفظ أو النقل. تبقى البيانات السابقة محفوظة. أعد المحاولة.'],
    cancelled:['Übernahme abgebrochen; die bisherige Bibliothek bleibt erhalten.','Transfer cancelled; the previous library is retained.','Перенос отменён; прежняя библиотека сохранена.','أُلغي النقل وتبقى المكتبة السابقة محفوظة.'],
    recovery:['Ersatzschlüssel für die Ablage erzeugen (3 von 5) …','Create recovery keys for the storage (3 of 5) …','Создать ключи восстановления хранилища (3 из 5) …','إنشاء مفاتيح استرداد التخزين (3 من 5) …'],
    recoveryNone:['Noch keine Ersatzschlüssel. Ohne Passwort und ohne Ersatzschlüssel sind die Daten nicht mehr zu öffnen.','No recovery keys yet. Without the password and without recovery keys the data cannot be opened.','Ключей восстановления пока нет. Без пароля и без ключей данные не открыть.','لا توجد مفاتيح استرداد بعد. بدون كلمة المرور ومفاتيح الاسترداد لا يمكن فتح البيانات.'],
    recoveryDone:['Ersatzschlüssel vorhanden (3 von 5), erstellt am ','Recovery keys exist (3 of 5), created on ','Ключи восстановления есть (3 из 5), созданы ','مفاتيح الاسترداد موجودة (3 من 5)، أُنشئت في ']
  };
  words.kopie=['(nicht gesicherter Stand)','(unsaved version)','(несохранённая версия)','(نسخة غير محفوظة)'];
  words.kopieHinweis=['inzwischen anderswo geändert. Dein letzter Stand liegt als eigene Kopie daneben.','changed elsewhere in the meantime. Your last version is kept next to it as a copy.','изменено в другом месте. Ваша последняя версия сохранена рядом как копия.','عُدِّل في مكان آخر. حُفظت نسختك الأخيرة بجانبه كنسخة منفصلة.'];
  words.nichtGespeichert=['Nicht gespeichert: Die letzte Änderung steht noch nicht im Tresor.','Not saved: the last change is not in the vault yet.','Не сохранено: последнее изменение ещё не в хранилище.','لم يُحفظ: آخر تغيير ليس في الخزنة بعد.'];
  words.uebernahme=['Übernahme in die neue Ablage wird fortgesetzt … ','Resuming the transfer to the new storage … ','Перенос в новое хранилище продолжается … ','يُستأنف النقل إلى مساحة التخزين الجديدة … '];
  words.anderesFenster=['Diese Ablage ist schon in einem anderen Fenster offen. Schließ das andere Fenster, dann geht es hier von selbst weiter.','This storage is already open in another window. Close the other window and it will continue here by itself.','Это хранилище уже открыто в другом окне. Закройте другое окно, и здесь всё продолжится само.','مساحة التخزين هذه مفتوحة بالفعل في نافذة أخرى. أغلق النافذة الأخرى وسيستمر العمل هنا تلقائيًا.'];
  words.oeffnenLange=['Das Öffnen der Ablage dauert länger. Offene Änderungen werden noch gespeichert, erst danach geht die Bibliothek auf. Tut sich lange nichts, beende die App ganz und öffne sie neu. Was noch nicht gespeichert ist, bleibt auf diesem Gerät liegen.','Opening the storage is taking longer. Pending changes are still being saved; the library opens after that. If nothing happens for a long time, close the app completely and open it again. Anything not saved yet stays on this device.','Открытие хранилища занимает больше времени. Незавершённые изменения ещё сохраняются, после этого откроется библиотека. Если долго ничего не происходит, полностью закройте приложение и откройте снова. Всё несохранённое остаётся на этом устройстве.','يستغرق فتح مساحة التخزين وقتًا أطول. لا تزال التغييرات المعلّقة تُحفظ، وبعدها تُفتح المكتبة. إذا لم يحدث شيء لفترة طويلة فأغلق التطبيق تمامًا وافتحه من جديد. ما لم يُحفظ بعد يبقى على هذا الجهاز.'];
  words.wartetNoch=['Noch nicht im Tresor: {n}. Liegt verschlüsselt auf diesem Gerät und wird nach dem Entsperren nachgetragen.','Not in the vault yet: {n}. It is stored encrypted on this device and will be added after unlocking.','Ещё не в хранилище: {n}. Хранится на устройстве в зашифрованном виде и будет добавлено после разблокировки.','لم يصل إلى الخزنة بعد: {n}. محفوظ مشفّرًا على هذا الجهاز وسيُضاف بعد إلغاء القفل.'];
  words.nurImSpeicher=['Noch nicht gesichert: {n} Markierung(en). Sie stehen nur im Arbeitsspeicher, weil die Ablage zu ist. Bitte entsperren, bevor du die App schließt.','Not saved yet: {n} highlight(s). They are only in memory because the storage is locked. Please unlock before you close the app.','Ещё не сохранено: выделений – {n}. Они только в оперативной памяти, потому что хранилище закрыто. Разблокируйте его, прежде чем закрыть приложение.','لم يُحفظ بعد: {n} من التمييزات. هي في الذاكرة المؤقتة فقط لأن مساحة التخزين مقفلة. افتحها قبل إغلاق التطبيق.'];
  words.verlorenTitel=['Änderung nicht mehr lesbar','Change can no longer be read','Изменение больше не читается','لم يعد التغيير مقروءًا'];
  words.verloren=['Diese Änderung stand noch nicht im Tresor und lässt sich nicht mehr entschlüsseln, weil der Geräteschlüssel fehlt. Es gilt der Stand im Tresor, er ist unversehrt.','This change was not in the vault yet and can no longer be decrypted because the device key is missing. The version in the vault applies and is intact.','Это изменение ещё не попало в хранилище и больше не расшифровывается: нет ключа устройства. Действует версия в хранилище, она цела.','لم يصل هذا التغيير إلى الخزنة بعد ولم يعد فكّ تشفيره ممكنًا لأن مفتاح الجهاز مفقود. تسري النسخة الموجودة في الخزنة وهي سليمة.'];
  words.verlorenOk=['Verstanden, Rest löschen','Understood, delete the rest','Понятно, удалить остаток','فهمت، احذف البقية'];
  words.wechselErst=['Erst muss alles gespeichert sein. Das hat nicht geklappt, darum ist nichts umgezogen.','Everything must be saved first. That did not work, so nothing was moved.','Сначала всё должно быть сохранено. Это не удалось, поэтому ничего не перенесено.','يجب حفظ كل شيء أولًا. لم ينجح ذلك، لذلك لم يُنقل شيء.'];
  const t=key=>words[key][Math.max(0,['de','en','ru','ar'].indexOf(document.documentElement.lang))];
  const language=()=>document.documentElement.lang||'de';
  let active=null,needed=null,panel=null,operation=false,gebunden=null,platz=null,verloren=[];
  // Klaus 22.12.2026 (Gerätetest 1.0.30): kein Balken mehr. Gespeichert wird still; dauert es länger als 1,2 s, steht im Dokumentkopf klein
  // „speichert …“, danach kurz „gespeichert ✓“ (native-dokument.js, Ereignis wpp:speichern), in der Bibliothek nichts. Ein Fehler sperrt die
  // Ablage und öffnet deren Dialog; er sagt dazu, wenn eine Änderung nicht gespeichert wurde.
  let schreibt=false,nichtGespeichert=false,speicherStand='';
  function melden(stand){if(stand===speicherStand)return;speicherStand=stand;window.WPPSpeicherStand=stand;window.dispatchEvent(new CustomEvent('wpp:speichern',{detail:{stand}}));}
  function status(kind){
    clearTimeout(status.timer);
    if(kind==='error'){clearTimeout(status.spaet);status.spaet=null;nichtGespeichert=nichtGespeichert||schreibt;schreibt=false;melden(nichtGespeichert?'fehler':'');return;}
    if(kind==='saved'){clearTimeout(status.spaet);status.spaet=null;schreibt=false;nichtGespeichert=false;
      // erst „gespeichert“, wenn nicht gleich das nächste Schreiben folgt
      if(speicherStand==='laeuft')status.timer=setTimeout(()=>{melden('fertig');status.timer=setTimeout(()=>melden(''),2000);},200);
      else if(speicherStand)melden('');
      return;}
    if(kind==='writing')schreibt=true;
    if(!status.spaet&&speicherStand!=='laeuft')status.spaet=setTimeout(()=>{status.spaet=null;melden('laeuft');},1200);
  }
  window.__wppVaultStatus=status;   // Probe
  const gate=new WFPVaultGate(error=>{status('error');void manage(true,error);});
  WFP.DB={...gate.db};   // veränderbar wie im Browser: das Tor ist eingefroren, native-ocr.js hängt sich an del
  /* Der Kern (ab 1.2.21) fragt beim Einordnen, ob die Ablage zu ist: gesperrt, wird gerade gesperrt oder wartet auf Entsperren nach einem Fehler. Dann wartet
     er ruhig und macht danach weiter; antwortet eine OFFENE Ablage nicht, meldet er das. */
  WFP.speicherGesperrt=()=>gate.blocked||gate.fault||gate.pausing;
  const localReady=WFPVaultDB.localIndex(original);
  async function usable(location){
    const state=await api.state(location?{location}:{});
    if(state.configured&&!state.unlocked){needed=state;throw Error(state.problem||'VAULT_LOCKED');}
    return state;
  }
  /* Nur EIN Fenster je Ablage (1.0.34): wer sie öffnet, hält eine Sperre, bis er sie sperrt, wechselt oder zugeht. Ein zweites Fenster wartet mit
     Hinweis und macht von selbst weiter; „trotzdem öffnen“ gibt es nicht. Android und Windows starten ohnehin nur einmal; hier zählt es, wenn das
     System nach einem Absturz ein altes Fenster noch festhält. */
  const gehalten=new Map();
  function einFenster(state){
    if(!state.configured||!navigator.locks)return Promise.resolve();
    const da=gehalten.get(state.id);if(da)return da.offen;
    const h={los:null,offen:null},uhr=setTimeout(()=>wartenZeigen('anderesFenster'),1500);
    h.offen=new Promise(ja=>{const bis=new Promise(los=>{h.los=los;});navigator.locks.request('WPPAblageOffen1|'+state.id,{mode:'exclusive'},()=>{ja();return bis;}).catch(()=>ja());})
      .finally(()=>{clearTimeout(uhr);wartenWeg();});
    gehalten.set(state.id,h);return h.offen;
  }
  function loslassen(ausser){for(const [id,h] of gehalten)if(id!==ausser){gehalten.delete(id);h.los();}}
  function wartenZeigen(wort){
    if(panel?.id==='nativeWarten'){panel.querySelector('p').textContent=t(wort);return;}
    panel?.close();panel?.remove();panel=document.createElement('dialog');panel.className='native-vault-dialog';panel.id='nativeWarten';panel.dataset.keinUe='';panel.dataset.wppUb='ohne';   // keine Kopfzeile mit ‹ und ×: hier gibt es nichts zu schließen
    const h=document.createElement('h2'),p=document.createElement('p');h.textContent=t('title');p.setAttribute('role','status');p.textContent=t(wort);panel.append(h,p);panel.oncancel=e=>e.preventDefault();document.body.append(panel);panel.showModal();
  }
  function wartenWeg(){if(panel?.id==='nativeWarten'){panel.close();panel.remove();panel=null;}}
  /* Hängt das Öffnen (Einspielen), sagt es das nach 15 s. Geöffnet wird ohne Einspielen nie. */
  let langeUhr=null;
  const langeAb=()=>{clearTimeout(langeUhr);langeUhr=setTimeout(()=>wartenZeigen('oeffnenLange'),15000);};
  const langeAus=()=>{clearTimeout(langeUhr);wartenWeg();};
  async function oeffnen(state){
    await einFenster(state);
    langeAb();try{return await attach(state);}finally{langeAus();}
  }
  async function attach(state){
    if(!state.configured)return original;
    const local=await localReady;
    const journal=new WFPVaultJournal({bridge:api,records,local,location:state.location,vaultId:state.id,status});
    await journal.recover();active={state,journal};
    // The selected encrypted vault is authoritative. Rebuild missing cache
    // entries (including a cleared WebView database), never show an empty
    // replacement library merely because the internal index was lost.
    const changes=[];
    for(const store of WFPVaultMigration.stores){
      const localIds=new Set(await original.keys(store));
      const remote=await api.list({location:state.location,store});
      if(!Array.isArray(remote.ids))throw Error('VAULT_RECORD_DAMAGED');
      for(const id of remote.ids){
        const raw=await original.get(store,id),info=await api.info({location:state.location,store,id});
        const same=store==='files'?raw?.__wfpVault?.hash===info.hash&&raw.__wfpVault.location===state.location:raw&&await WFPVaultMigration.hash(raw)===info.hash;
        if(!same){
          const {record}=await records.load(state.location,store,id,info.hash);
          changes.push({kind:'put',store,id,record:store==='files'?{id,__wfpVault:{location:state.location,vaultId:state.id,hash:info.hash}}:record});
        }
        localIds.delete(id);
      }
      for(const id of localIds){
        if(store==='files'&&!(await original.get(store,id))?.__wfpVault)throw Error('VAULT_MIGRATION_REQUIRED');
        changes.push({kind:'delete',store,id});
      }
    }
    await local.commit(changes);
    platz?.vergessen();platz=platzFuer(state);const notstand=WFPVaultNotstand.create(state.id,platz);await knappMessen();
    gebunden=WFPVaultDB.create({journal,local,records,sammeln:{ruheMs:10000,hoechstensMs:60000,zwischen:platz,knapp:()=>knapp,sofort:()=>document.visibilityState==='hidden'||verlaesst,notstand,sicher:sicherMerken,abdruck:WFPVaultMigration.hash,fehler:error=>{gate.fault=true;gate.blocked=true;gate.generation++;status('error');void manage(true,error);}}});
    // Dateien und Angaben unter EINER Sperre: zwei Fenster zugleich legten sonst eine überflüssige Kopie an
    verloren=[];verlorenAngaben=[];dateiKopie.clear();const alles=()=>schluesselAbwarten(async()=>{if(platz)await zwischenEinspielen();await notstandEinspielen(notstand);});angabenWeg=l=>notstand.weg(l);
    if(platz)await platz.einspielen(alles);else await alles();
    return gebunden;
  }
  /* Der Schlüsselspeicher des Geräts antwortet gerade nicht (VAULT_ZWISCHEN_SPAETER): der Schlüssel ist nicht verloren, was wartet, bleibt liegen. Die App
     fragt alle 5 s noch einmal und sagt es nach 1,5 s. „Ohne diese Eingaben öffnen“ ist der Ausweg, falls es dabei bleibt: das Wartende wird nicht
     angerührt und nie überschrieben (vault-notstand.js, vault-zwischen.js legt daneben), der nächste Start versucht es wieder; bis dahin zieht die Ablage
     nicht um (eingabenWarten). Während die App hier nur auf den Schlüssel wartet, steht die 15-s-Uhr von oeffnen(): ihr Hinweis hat keinen Knopf und
     läge über diesem Dialog. */
  const istSpaeter=error=>String(error?.code||error?.message||error).includes('VAULT_ZWISCHEN_SPAETER');
  let ungelesen=false;
  async function schluesselAbwarten(tun){
    const seit=Date.now();let ohne=false,wecken=null,d=null;ungelesen=false;
    try{for(;;){
      try{return await tun();}catch(error){if(!istSpaeter(error))throw error;}
      langeAus();if(ohne){ungelesen=true;return;}
      if(!d&&Date.now()-seit>1500){
        d=document.createElement('dialog');d.className='native-vault-dialog';d.id='nativeSpaeter';d.dataset.keinUe='';d.dataset.wppUb='ohne';
        const h=document.createElement('h2'),p=document.createElement('p'),a=document.createElement('div');h.textContent=t('spaeterTitel');p.textContent=t('spaeter');p.setAttribute('role','status');a.className='pro-knoepfe';d.append(h,p,a);document.body.append(d);d.oncancel=e=>e.preventDefault();
        button(a,'spaeterNochmal',async()=>{wecken?.();},true);button(a,'spaeterOhne',async()=>{ohne=true;wecken?.();});d.showModal();
      }
      await new Promise(r=>{wecken=r;setTimeout(r,d?5000:500);});if(ohne){ungelesen=true;return;}langeAb();
    }}finally{d?.close();d?.remove();}
  }
  // Zwischenplatz für geänderte Dateien (vault-zwischen.js); eine Hülle ohne den Schlüssel dafür schreibt jede Datei wie bisher direkt
  const platzFuer=state=>typeof api.zwischenSchluessel==='function'&&typeof api.zwischenSchluesselWeg==='function'?WFPVaultZwischen.create({bridge:schluesselBruecke,location:state.location,vaultId:state.id}):null;
  // Unter 2 GB frei darf die WebView den App-Speicher räumen (docs/SICHERUNG-UND-HINTERGRUND.md): dann nichts zwischenlegen
  let knapp=false;
  async function knappMessen(){try{const frei=Number((await window.Capacitor.Plugins.WorkflowFiles.speicher({})).frei);knapp=frei>=0&&frei<2e9;}catch{knapp=false;}}
  setInterval(()=>{if(active)void knappMessen();},60000);
  /* Geänderte Dateien, die beim letzten Mal nicht mehr in den Tresor kamen. Dieselben Regeln wie beim Notstand der Datensätze: schon geschrieben oder
     im Tresor gelöscht → weg; beruht auf dem Stand im Tresor → einspielen; sonst eigene Kopie. Nicht mehr zu entschlüsseln → sagen (verlorenZeigen). */
  async function zwischenEinspielen(){
    const da=await platz.lesen(),kopien=[],weg=[];let n=0;verloren=[];
    if(!da.length)return;
    const gesehen=new Set();
    for(const x of da){
      // Zwei Einträge für ein Dokument (zwei Fenster): erst den früheren in den Tresor, dann entscheidet der Prüfwert über den späteren
      if(gesehen.has(x.id))await gebunden.schreibeJetzt();gesehen.add(x.id);
      const doc=await original.get('docs',x.id),ref=(await original.get('files',x.id))?.__wfpVault?.hash||null,basis=Array.isArray(x.basis)?x.basis:[];
      if(!x.inhalt){verloren.push({id:x.id,stempel:x.stempel,name:doc?.name||x.id,zeit:x.zeit});continue;}
      // Dieselbe Datei heißt nur dann „schon geschrieben“, wenn auch der Seitentext derselbe ist (Texterkennung ändert manchmal nur ihn)
      const gleicheDatei=ref!==null&&ref===await WFPVaultMigration.hash({id:x.id,bytes:x.inhalt.bytes});
      if(!ref&&!basis.includes(null)||!doc&&ref===null||gleicheDatei&&(!basis.includes(ref)||await textGleich(x))){weg.push([x.id,x.stempel]);continue;}
      // Der Eintrag liegt schon verschlüsselt da und bleibt, bis er bestätigt im Tresor steht: nicht noch einmal ablegen (true), sonst kam je Abbruch
      // eine weitere ganze PDF dazu. Weg geht er unten mit seinem eigenen Stempel.
      if(basis.includes(ref)){await gebunden.dateiMitText(x.id,x.inhalt.bytes,x.inhalt.texte,true);weg.push([x.id,x.stempel]);n++;continue;}
      const id=x.id+'-'+x.stempel;                                    // fest: ein zweiter Anlauf legt keine zweite Kopie an
      if(doc&&!await original.get('docs',id)){
        for(let i=0;i<100&&!window.PDFLib;i++)await new Promise(r=>setTimeout(r,100));   // beim Start lädt pdf-lib vielleicht noch
        let seiten=seitenAus(doc.pages);try{seiten=(await PDFLib.PDFDocument.load(x.inhalt.bytes,{ignoreEncryption:true,updateMetadata:false})).getPages().map((p,i)=>doc.pages?.[i]||{w:p.getWidth(),h:p.getHeight()});}catch{/* nicht zu lesen: Seitenliste des Dokuments; eine einzelne Datei hält nie die ganze Ablage zu */}
        const d={...doc,id,name:nameAus(doc)+' '+t('kopie'),pages:seiten,fields:felderAuf(doc.fields,seiten.length)};delete d.wppOcr;delete d.wppText;
        await kopieAblegen(d,x.inhalt.bytes,x.inhalt.texte);
      }
      if(doc)dateiKopie.set(x.id,id);
      if(doc)kopien.push(doc.name);weg.push([x.id,x.stempel]);
    }
    if(n||kopien.length)await gebunden.schreibeJetzt();
    if(weg.length)await platz.weg(weg);
    kopienSagen(kopien);
  }
  /* Seiten und Felder einer Kopie. Ein beschädigtes Dokument (S.kaputt) kann beides in jeder Form haben: dann bleiben sie, wie sie sind – der Kern nennt auch
     die Kopie beschädigt und kann sie reparieren. Ein Fehler hier hielte die ganze Ablage zu. */
  const nameAus=d=>WFP.Stand.alsText(d.name).trim()||'Dokument';
  const seitenAus=(...l)=>l.find(Array.isArray)||[];
  const felderAuf=(felder,n)=>Array.isArray(felder)?felder.filter(f=>!((f?.page||0)>=n)):felder||[];
  async function textGleich(x){const da=await original.get('texte',x.id),neu=x.inhalt.texte;return !da&&!neu||!!da&&!!neu&&await WFPVaultMigration.hash(da)===await WFPVaultMigration.hash(neu);}
  // Eigene Kopie eines Stands, der nicht mehr auf den Tresor passt: Datei, Text, Datensatz
  const datensatzDerKopie=d=>gebunden.put('docs',d);
  async function kopieAblegen(d,bytes,texte){await gebunden.dateiMitText(d.id,bytes,texte,true);await datensatzDerKopie(d);}
  function kopienSagen(kopien){if(!kopien.length)return;const uhr=setInterval(()=>{const T=window.__wfpdf?.dlg?.toast;if(!T||gate.blocked)return;clearInterval(uhr);T('„'+kopien.join('“, „')+'“: '+t('kopieHinweis'));},200);}
  const wannText=zeit=>new Date(zeit).toLocaleString(['de-DE','en-GB','ru-RU','ar'][Math.max(0,['de','en','ru','ar'].indexOf(language()))],{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'});
  const liste=l=>l.map(x=>'„'+x.name+'“ ('+wannText(x.zeit)+')').join(', ');
  /* Der Geräteschlüssel ist weg (App-Daten auf ein anderes Gerät übertragen, Schlüsselspeicher geleert): nennen, was fehlt; gelöscht erst auf Tipp */
  function verlorenZeigen(){
    if(!verloren.length||document.getElementById('nativeVerloren'))return;const p=gebunden,d=document.createElement('dialog');d.className='native-vault-dialog';d.id='nativeVerloren';d.dataset.keinUe='';
    const h=document.createElement('h2'),wer=document.createElement('p'),text=document.createElement('p'),a=document.createElement('div');h.textContent=t('verlorenTitel');wer.textContent=liste([...new Map(verloren.map(x=>[x.id,x])).values()]);   // Datei und Angaben desselben Dokuments: einmal nennen
    text.textContent=t('verloren');a.className='pro-knoepfe';
    d.append(h,wer,text,a);document.body.append(d);d.oncancel=e=>e.preventDefault();button(a,'verlorenOk',async()=>{await angabenWeg(verlorenAngaben);await p.verwerfen(verloren.map(x=>[x.id,x.stempel]));verloren=[];verlorenAngaben=[];d.close();d.remove();},true);d.showModal();
  }
  async function wartende(state){const p=state?.id&&platzFuer(state);if(!p)return[];const l=[];for(const x of await p.wartend())l.push({...x,name:(await original.get('docs',x.id))?.name||x.id});return l;}
  let nurImSpeicher=0;
  function nurImSpeicherZeigen(){
    document.getElementById('nativeNurImSpeicher')?.remove();if(!nurImSpeicher)return;
    const ort=document.querySelector('.native-vault-dialog[open] #nativeAblage p');if(!ort){window.__wfpdf?.dlg?.toast?.(t('nurImSpeicher').replace('{n}',nurImSpeicher));return;}
    const p=document.createElement('p');p.id='nativeNurImSpeicher';p.setAttribute('role','alert');p.textContent=t('nurImSpeicher').replace('{n}',nurImSpeicher);ort.after(p);
  }
  const dateiKopie=new Map();let verlorenAngaben=[],angabenWeg=async()=>{};
  /* Was außer dem Zwischenplatz noch mit seinem Schlüssel verschlüsselt ist: Striche und offene Stapel. Kann der Stapel-Baustein nicht zählen (noch nicht
     geladen, Datenbank zu), bleibt der Schlüssel: ihn wegzuwerfen, machte einen offenen Stapel unlesbar. */
  const stricheOffen=async()=>{let stapel=1;try{if(window.WPPStapelOffen)stapel=await window.WPPStapelOffen();}catch{/* bleibt 1 */}return stapel+((await window.WPPStricheOffen?.())||0);};
  /* Schnappschuss des Kerns beim Verlassen der Seite (localStorage, sofort geschrieben und darum immer lesbar): nur für Eingaben, die noch NIRGENDS sicher
     liegen. sicher = bis zu diesem Stand (updatedAt) steht das Dokument verschlüsselt im Notstand oder bestätigt im Tresor; der Kern spielt den Schnappschuss
     ohnehin nur ein, wenn er neuer ist als der Datensatz. Schlägt das Speichern fehl, gilt nichts als sicher und der Schnappschuss bleibt. */
  /* Vor dem Sperren: was gerade getippt ist, speichert der Kern erst nach 0,35 s – dann wäre das Tor schon zu. Scheitert es, sagt es der Dialog der Ablage,
     und der Schnappschuss des Kerns bleibt liegen. */
  async function dokSichern(){const d=window.__wfpdf?.S?.doc;if(!d||gate.blocked||gate.fault||!window.WPPDocAendern||(d.updatedAt||'')<=(sicher.get(d.id)||''))return;const {name,updatedAt}=d,fields=JSON.stringify(d.fields||[]);
    try{await window.WPPDocAendern(d.id,x=>{x.name=name;x.fields=JSON.parse(fields);x.updatedAt=updatedAt;});}catch(error){console.warn('Vor dem Sperren sichern',error);}}
  const SCHNAPP='wfpdf_notstand_v1',sicher=new Map();
  const sicherMerken=d=>{const n=d&&d.updatedAt||'';if(d&&n>=(sicher.get(d.id)||''))sicher.set(d.id,n);};
  const schnappUnnoetig=wert=>{if(!platz)return false;try{const n=JSON.parse(wert);return !!n&&sicher.has(n.id)&&(n.updatedAt||'')<=sicher.get(n.id);}catch{return false;}};
  /* Was beim letzten Mal nicht mehr in den Tresor kam (App beendet, abgestürzt, Fenster zu): einspielen, bevor jemand liest; erst hier, also nur
     bei entsperrter Ablage. Nie etwas Neueres überschreiben: eingespielt wird nur auf den Stand, auf dem der Notstand beruht. Steht im Tresor
     etwas anderes (zweites Gerät, zurückgeholte Sicherung), bleibt das, und der Notstand wird eine eigene Kopie mit Hinweis. Im Tresor
     Gelöschtes kommt nicht wieder. */
  async function notstandEinspielen(notstand){
    const da=await notstand.lesen();   // scheitert es, wird nie still ohne das Wartende geöffnet (schluesselAbwarten)
    const hash=WFPVaultMigration.hash,weg=[],kopien=[],gesehen=new Set();let n=0;
    for(const x of da){
      // Zwei Einträge für ein Dokument (dazwischen lief eine ältere Fassung): erst den einen in den Tresor, dann entscheidet der Prüfwert über den anderen
      if(gesehen.has(x.id)){await gebunden.schreibeJetzt();}gesehen.add(x.id);
      if(!x.record){verlorenAngaben.push([x.id,x.stempel]);verloren.push({id:x.id,stempel:x.stempel,name:(await original.get('docs',x.id))?.name||x.id,zeit:x.zeit});continue;}
      const jetzt=await original.get('docs',x.id),wert=jetzt?await hash(jetzt):null,basis=Array.isArray(x.basis)?x.basis:[];
      const steht=jetzt?wert===await hash(x.record):!basis.includes(null)||!(await original.get('files',x.id));
      if(steht){weg.push([x.id,x.stempel]);continue;}                 // schon geschrieben bzw. im Tresor gelöscht
      if(basis.includes(wert)){await gebunden.put('docs',x.record);n++;weg.push([x.id,x.stempel]);continue;}   // weg erst unten, wenn es bestätigt im Tresor steht
      // Von diesem Dokument liegt aus demselben Abbruch schon eine Kopie mit der Datei daneben: die Angaben gehören zu ihr, keine zweite Kopie
      if(dateiKopie.has(x.id)){const kid=dateiKopie.get(x.id),k=await gebunden.get('docs',kid);if(k){const d={...x.record,id:kid,name:nameAus(x.record)+' '+t('kopie'),pages:seitenAus(k.pages,x.record.pages)};d.fields=felderAuf(x.record.fields,d.pages.length);delete d.wppOcr;delete d.wppText;await datensatzDerKopie(d);n++;weg.push([x.id,x.stempel]);continue;}}
      const id=x.id+'-'+x.stempel;                                    // fest: ein zweiter Anlauf legt keine zweite Kopie an
      if(!await original.get('docs',id)){
        const texte=await gebunden.get('texte',x.id),d={...x.record,id,name:nameAus(x.record)+' '+t('kopie'),pages:seitenAus(jetzt.pages,x.record.pages)};d.fields=felderAuf(x.record.fields,d.pages.length);
        delete d.wppOcr;delete d.wppText;await kopieAblegen(d,await gebunden.getFile(x.id),texte);
      }
      kopien.push(jetzt.name||x.record.name);weg.push([x.id,x.stempel]);
    }
    if(n||kopien.length)await gebunden.schreibeJetzt();
    if(weg.length)await notstand.weg(weg).catch(()=>{});
    kopienSagen(kopien);
  }
  // Die Seite wird verlassen (Neuladen, Fenster zu): ab jetzt sofort schreiben. Bleibt sie doch (Rückfrage, Rücksprung), sammelt sie weiter.
  let verlaesst=false;
  for(const art of ['beforeunload','pagehide'])window.addEventListener(art,()=>{verlaesst=true;setTimeout(()=>{verlaesst=false;},3000);},true);
  window.addEventListener('pageshow',()=>{verlaesst=false;});
  // Gesammelter Arbeitsstand geht vor jedem Sperren/Wechseln, auf „Speichern“, beim Schließen des Dokuments und wenn die App in den
  // Hintergrund geht in den Tresor (Android beendet eine App im Hintergrund ohne Vorwarnung).
  // Zweimal: was zwischen dem ersten Schreiben und dem Schließen des Tors noch hineinkommt (ein Import läuft zu Ende), bliebe sonst gesammelt
  // liegen, und seine Uhr liefe erst nach dem Sperren ab.
  // Zuerst die Markierungen, die noch in ihrer Schlange stehen (höchstens 15 s; danach hält sie ihr Notstand bis zum nächsten Öffnen).
  const stricheZuerst=()=>gate.blocked||gate.fault||!window.WPPStricheSichern?null:Promise.race([window.WPPStricheSichern().catch(()=>{}),new Promise(r=>setTimeout(r,15000))]);
  async function pause(){await stricheZuerst();const alles=async()=>{try{await gebunden?.schreibeJetzt();}catch{/* Fehler meldet das Journal */}};await alles();await gate.pause();await alles();}
  const jetztSchreiben=()=>{void gebunden?.schreibeJetzt().catch(()=>{});};
  // Hintergrund: gelöscht wird im Zwischenplatz erst, was bestätigt im Tresor steht; ist er dann leer, geht auch der Schlüssel weg
  // Der Kern speichert beim Verstecken selbst noch einmal: sein Datensatz wartet dann kurz versiegelt im Notstand, und der Schlüssel darf noch nicht weg.
  // Darum nachsehen, solange die App hinten ist, in immer größeren Abständen (0,4 bis 10 s), höchstens 5 Minuten: auf einem langsamen Gerät rechnet ein Strich
  // Sekunden, bis seine Datei fertig ist. Bleibt etwas offen (Stapel), bleibt auch der Schlüssel. Wieder nach hinten: nur der neueste Lauf geht weiter.
  // Holt nach dem Wegwerfen noch etwas den Schlüssel (eine späte Änderung, solange die App hinten ist), beginnt das Aufräumen von vorn; sonst läge der neue
  // Schlüssel bis zum nächsten Verlassen oder Sperren da (Befund CI 28.12.2026).
  let hintenLauf=0,hintenLaeuft=false,geholt=0;const hinten=()=>document.visibilityState==='hidden';
  const schluesselBruecke={zwischenSchluesselWeg:a=>api.zwischenSchluesselWeg(a),zwischenSchluessel:a=>{geholt++;if(hinten())setTimeout(()=>{if(hinten()&&!hintenLaeuft)void hintenAufraeumen().catch(()=>{});},400);return api.zwischenSchluessel(a);}};
  const hintenAufraeumen=async()=>{const lauf=++hintenLauf,ende=Date.now()+300000;hintenLaeuft=true;try{for(let ms=400;lauf===hintenLauf&&gebunden&&hinten()&&Date.now()<ende;ms=Math.min(10000,ms*1.5)){await gebunden.schreibeJetzt();const n=geholt;if(await gebunden.aufraeumen(stricheOffen)&&n===geholt)return;await new Promise(r=>setTimeout(r,ms));}}finally{if(lauf===hintenLauf)hintenLaeuft=false;}};
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')void hintenAufraeumen().catch(()=>{});});
  window.addEventListener('pagehide',jetztSchreiben);
  document.addEventListener('click',event=>{if(event.target?.closest?.('#edSpeichern,#edZurueck'))setTimeout(jetztSchreiben,80);},true);
  async function sourceState(){
    // A migration can stop after the atomic index transaction but before the
    // native primary pointer. References resolve that interval without guessing.
    for(const id of await original.keys('files')){
      const ref=(await original.get('files',id))?.__wfpVault;
      if(ref)return usable(ref.location);
    }
    return usable();
  }
  // Eine unterbrochene Übernahme läuft beim Start weiter: die Bibliothek ist noch zu, darum ein Dialog mit Stand statt einer leeren Liste (nach 1,2 s)
  function uebernahmeZeigen(){
    let satz=t('uebernahme'),zeile=null;clearTimeout(uebernahmeZeigen.uhr);
    uebernahmeZeigen.uhr=setTimeout(()=>{panel?.close();panel?.remove();panel=document.createElement('dialog');panel.className='native-vault-dialog';panel.id='nativeUebernahme';panel.dataset.keinUe='';
      const h=document.createElement('h2');h.textContent=t('title');zeile=document.createElement('p');zeile.setAttribute('role','status');zeile.textContent=satz;panel.append(h,zeile);panel.oncancel=e=>e.preventDefault();document.body.append(panel);panel.showModal();},1200);
    return (done,total)=>{satz=t('uebernahme')+(total?done+' / '+total:'');if(zeile)zeile.textContent=satz;};
  }
  async function boot(){
    await pause();active=null;needed=null;
    const state=await sourceState(), source=await oeffnen(state);
    let selected=state,bound=source;
    const migration=await api.migration();
    if(migration.location){
      const target=await usable(migration.location);await einFenster(target);
      const extraRecords=await window.WFPProTransferStore?.snapshotFor(state,records)||[];
      // Uhr auch nach einem Fehler anhalten: sonst ersetzt ihr Dialog ohne Knopf gleich darauf den, der ihn meldet
      try{await WFPVaultMigration.transfer({bridge:api,records,source,local:await localReady,location:target.location,vaultId:target.id,extraRecords,progress:uebernahmeZeigen()});}finally{clearTimeout(uebernahmeZeigen.uhr);}
      selected=target;bound=await oeffnen(target);
    }
    // Never release startup readers in the small interval before a required
    // preferences reload. They would otherwise see a ready library that is
    // immediately navigated away, losing in-flight reads or user actions.
    if(selected.configured&&!WFPVaultPreferences.keys.some(key=>localStorage.getItem(key)!==null)&&localStorage.getItem('wfp_native_preferences_loaded')!==selected.id){
      const info=await api.info({location:selected.location,store:'settings',id:'workflow-preferences-v1'});
      if(info.exists)WFPVaultPreferences.restore((await records.load(selected.location,'settings','workflow-preferences-v1',info.hash)).record);
      localStorage.setItem('wfp_native_preferences_loaded',selected.id);location.reload();return gate.db;
    }
    gate.resume(bound);loslassen(selected.configured?selected.id:null);
    delete document.documentElement.dataset.wfpVaultLocked;
    panel?.close();panel?.remove();panel=null;verlorenZeigen();document.dispatchEvent(new CustomEvent('wpp:ablage-offen'));
    return gate.db;
  }
  // Knöpfe aus der gemeinsamen Bedien-Datei (flach, ein farbiger nächster Schritt); ohne sie wie bisher.
  function button(container,label,work,haupt=false){
    const P=window.ProBedienung,run=()=>void work().catch(error=>manage(true,error));
    const b=P?P.knopf(t(label),{beiTipp:run,name:label}):Object.assign(document.createElement('button'),{type:'button',className:'knopf',textContent:t(label),onclick:run});
    b.dataset.vault=label;container.append(b);if(haupt&&P)P.hauptSetzen(container.closest('dialog')||container,b);return b;
  }
  const ablagePfad=state=>(state.speicher==='karte'?t('karte'):state.speicher==='geraet'?t('geraet'):'')+(state.speicher?'/':'')+(state.pfad||state.folder||'');
  // Zustand ● und ganzer Pfad + „In Dateien öffnen“ (Leitfaden § 2, § 5).
  function ortZeile(state,note){
    const P=window.ProBedienung;if(!P)return null;
    const pfad=ablagePfad(state);
    const oeffnen=typeof api.ordnerOeffnen==='function'?async()=>{
      try{await api.ordnerOeffnen({welcher:'ablage'});}
      catch(error){note.textContent=String(error?.code||error?.message||'').includes('KEIN_DATEIEN_PROGRAMM')?t('KEIN_DATEIEN_PROGRAMM')+pfad:t('failed');}
    }:null;
    const z=P.ordnerZeile(pfad,oeffnen);z.prepend(P.zustand(Boolean(state.unlocked)));return z;
  }
  /* Umzug in eine andere Ablage erst, wenn kein Stapel offen ist: er ist mit dem Schlüssel dieser Ablage verschlüsselt, seine Datei liegt vielleicht nur hier. */
  async function stapelOffen(){
    if(!active)return false;let n=1;try{n=window.WPPStapel?.offene?await window.WPPStapel.offene():0;}catch{/* nicht zu zählen: lieber nicht umziehen */}
    if(!n)return false;
    panel?.close();panel?.remove();panel=document.createElement('dialog');panel.className='native-vault-dialog';panel.id='nativeStapelOffen';panel.dataset.keinUe='';
    const h=document.createElement('h2'),p=document.createElement('p'),a=document.createElement('div');h.textContent=t('title');p.setAttribute('role','alert');p.textContent=t('stapelOffen');a.className='pro-knoepfe';panel.append(h,p,a);document.body.append(panel);
    const weg=()=>{panel?.close();panel?.remove();panel=null;};
    button(a,'zumStapel',async()=>{weg();document.querySelector('.dlg.wpp-einst .wpp-es-zu')?.click();await window.WPPStapel.oeffnen();},true);button(a,'cancel',async()=>weg());
    panel.showModal();return true;
  }
  /* Ebenso, solange vom letzten Mal noch etwas wartet, das sich nicht lesen ließ (Angaben, Dateien: „Ohne diese Eingaben öffnen“) oder Markierungen nicht
     nachgetragen sind: alles davon gehört zu dieser Ablage und käme nach dem Umzug nie mehr dazu. */
  async function stricheWarten(){for(let i=0;;i++){let n=1;try{n=window.WPPStricheWarten?await window.WPPStricheWarten():0;}catch{/* nicht zu zählen: lieber nicht umziehen */}if(!n||i>=5)return n>0;await new Promise(r=>setTimeout(r,300));}}
  async function eingabenWarten(){
    await stricheZuerst();
    if(!ungelesen&&!await stricheWarten())return false;
    panel?.close();panel?.remove();panel=document.createElement('dialog');panel.className='native-vault-dialog';panel.id='nativeEingabenWarten';panel.dataset.keinUe='';
    const h=document.createElement('h2'),p=document.createElement('p'),a=document.createElement('div');h.textContent=t('spaeterTitel');p.setAttribute('role','alert');p.textContent=t('eingabenWarten');a.className='pro-knoepfe';panel.append(h,p,a);document.body.append(panel);
    button(a,'spaeterNochmal',async()=>{await dokSichern();await pause();location.reload();},true);button(a,'cancel',async()=>{panel?.close();panel?.remove();panel=null;});   // neu laden = noch einmal lesen und nachtragen
    panel.showModal();return true;
  }
  const wechselGesperrt=async()=>await stapelOffen()||await eingabenWarten();
  async function confirmMove(state){
    if(await wechselGesperrt())return;
    panel?.close();panel?.remove();panel=document.createElement('dialog');panel.className='native-vault-dialog';panel.dataset.keinUe='';
    const title=document.createElement('h2'),text=document.createElement('p'),actions=document.createElement('div');actions.className='pro-knoepfe';title.textContent=t('title');text.textContent=t('notice');panel.append(title,text,actions);document.body.append(panel);panel.showModal();
    button(actions,'cancel',async()=>{panel.close();panel.remove();panel=null;});
    button(actions,'confirm',async()=>{
      if(operation)return;operation=true;
      const old=gate.target,controller=new AbortController();
      // Fortschritt mit Balken, „bitte nicht schließen“ (Leitfaden § 3).
      const lauf=window.ProBedienung?ProBedienung.fortschritt(null,{schliessbar:false}):null;if(lauf)panel.insertBefore(lauf.element,actions);
      actions.replaceChildren();const cancel=button(actions,'cancel',async()=>{controller.abort();cancel.disabled=true;});
      panel.oncancel=event=>{event.preventDefault();controller.abort();cancel.disabled=true;};
      try{
        document.activeElement?.blur();await Promise.resolve();await pause();
        // Kein Wechsel, solange nicht alles bestätigt im alten Tresor steht (pause meldet einen Fehler nur, hier zählt er)
        const alt=gebunden;if(active){try{await alt.schreibeJetzt();if(gate.fault)throw Error('VAULT_WRITE_UNCONFIRMED');}catch{throw Error('VAULT_WECHSEL_ERST');}}
        if(await stricheWarten())throw Error('VAULT_WECHSEL_ERST');
        const source=old||original;await einFenster(state);
        const prefInfo=await api.info({location:state.location,store:'settings',id:'workflow-preferences-v1'});
        const hasDocs=(await source.keys('docs')).length>0;
        const restorePreferences=!hasDocs&&prefInfo.exists;
        const extraRecords=await window.WFPProTransferStore?.snapshotFor(active?.state,records)||[];
        await WFPVaultMigration.transfer({bridge:api,records,source,local:await localReady,location:state.location,vaultId:state.id,signal:controller.signal,
          extraRecords,
          preferences:restorePreferences?undefined:WFPVaultPreferences.snapshot(),
          progress:(done,total,finishing)=>{text.textContent=t('writing')+' '+done+' / '+total;lauf?.schritt(done,total);if(finishing)cancel.disabled=true;}});
        if(restorePreferences)WFPVaultPreferences.restore((await records.load(state.location,'settings','workflow-preferences-v1')).record);
        await alt?.aufraeumen(stricheOffen).catch(()=>{});   // in der alten Ablage bleibt nichts zurück, auch kein Schlüssel
        gate.resume(await oeffnen(state));await Promise.resolve();await pause();
        // User-visible state is rebuilt only after durable data and queued writes.
        location.reload();
      }catch(error){
        if(error.message==='VAULT_MIGRATION_CANCELLED')lauf?.abgebrochen();else lauf?.fehler();
        if(error.message==='VAULT_MIGRATION_CANCELLED'){gate.resume(old||original);loslassen(active?.state.id);text.textContent=t('cancelled');}
        else if(error.message==='VAULT_MIGRATION_CONFLICT'){gate.resume(old||original);loslassen(active?.state.id);text.textContent=t('conflict');}
        else {status('error');text.textContent=t(error.message==='VAULT_WECHSEL_ERST'?'wechselErst':'failed');}
        actions.replaceChildren();button(actions,'unlock',async()=>{await boot();});
      }finally{operation=false;}
    },true);
  }
  async function manage(locked=false,error){
    if(operation)return;
    if(locked)document.documentElement.dataset.wfpVaultLocked='';
    panel?.close();panel?.remove();panel=document.createElement('dialog');panel.className='native-vault-dialog';panel.dataset.keinUe='';
    const P=window.ProBedienung;
    const kopf=document.createElement('div'),h=document.createElement('h2'),text=document.createElement('p'),actions=document.createElement('div');
    kopf.className='pro-kasten-kopf';h.textContent=t('title');kopf.append(h);
    text.id='nativeAblageZeile';actions.className='pro-knoepfe';
    // Erklärungen nur hinter ⓘ, zugeklappt (Leitfaden § 1.2).
    const erklaerung=document.createElement('div');for(const k of ['info',...(active||locked?[]:['ohneAblage']),'klartext','notice']){const p=document.createElement('p');p.textContent=k==='klartext'?t('klartext')+' '+t(stapelZu()?'klarStapelZu':'klarStapel'):t(k);erklaerung.append(p);}
    const i=P?P.info('wpp-tresor-ablage',erklaerung):null;
    if(i)kopf.append(i.knopf);
    panel.append(kopf);if(i)panel.append(i.inhalt);else panel.append(erklaerung);
    const ablage=document.createElement('section');ablage.id='nativeAblage';
    const ah=document.createElement('h3');ah.textContent=t('ablage');ablage.append(ah);
    const note=document.createElement('p');note.id='nativeAblageHinweis';note.setAttribute('role','status');
    panel.append(ablage);document.body.append(panel);panel.showModal();
    panel.oncancel=event=>{if(locked)event.preventDefault();};
    if(locked){
      const wanted=needed||active?.state;
      if(wanted?.configured&&P){const z=ortZeile({...wanted,unlocked:false},note);if(z){z.id='nativeAblageOrt';ablage.append(z);}}
      text.textContent=t('blocked');if(nichtGespeichert){const p=document.createElement('p');p.id='nativeNichtGespeichert';p.setAttribute('role','alert');p.textContent=t('nichtGespeichert');ablage.append(p);}ablage.append(text,note,actions);
      void wartende(wanted).then(l=>{if(!l.length||!ablage.isConnected)return;const p=document.createElement('p');p.id='nativeWartetNoch';p.setAttribute('role','status');p.textContent=t('wartetNoch').replace('{n}',liste(l));text.after(p);}).catch(()=>{});
      nurImSpeicherZeigen();
      {const m=window.WFPWoLiegtWas?.meldung(error);if(m)note.textContent=m;}
      button(actions,'unlock',async()=>{
        const wanted=needed||active?.state;
        if(wanted){const answer=await api.unlock({location:wanted.location,language:language()});if(answer.cancelled)return;}
        await boot();
      },true);
      button(actions,'regrant',async()=>{
        const wanted=needed||active?.state;
        const answer=await api.choose({language:language(),...(wanted?.id?{expectedVaultId:wanted.id}:{})});
        if(!answer.cancelled){
          if(wanted?.location&&answer.location!==wanted.location)
            await WFPVaultMigration.reconnect({bridge:api,records,local:await localReady,location:answer.location,vaultId:answer.state.id});
          await boot();
        }
      });
      window.WFPWoLiegtWas?.knopf(actions);
    }else{
      if(active){const z=ortZeile(active.state,note);if(z){z.id='nativeAblageOrt';ablage.append(z);}else{text.textContent=t('folder')+(active.state.folder||'');}}
      else text.textContent=t('internal');
      if(text.textContent)ablage.append(text);
      ablage.append(note,actions);
      // Ordnerwahl (Klaus 2026-11-03): ein abgelehnter Ordner ist kein Speicherfehler – Meldung im Kasten, Ablage bleibt offen.
      // „Anderen Ordner wählen“ aus der Rückfrage öffnet die Ordnerwahl gleich noch einmal.
      // Ein Schritt (Klaus 2026-11-04): nur den Speicher wählen; Hauptordner, Tresor und eigene Ablage mit einem Passwort.
      const einSchritt=typeof api.tresorEinrichten==='function';
      if(einSchritt)button(actions,'einrichten',async()=>{
        if(await wechselGesperrt())return;note.textContent='';
        let answer;
        try{answer=await api.tresorEinrichten({language:language()});}
        catch(error){const m=window.WFPWoLiegtWas?.meldung(error);if(m){note.textContent=m;return;}throw error;}
        if(answer?.abgebrochen)return;
        await confirmMove(answer.state);
      },!active);
      button(actions,'choose',async()=>{
        if(await wechselGesperrt())return;note.textContent='';
        for(let mal=0;mal<3;mal++){
          let answer;
          try{answer=await api.choose({language:language()});}
          catch(error){const m=window.WFPWoLiegtWas?.meldung(error);if(m){note.textContent=m;return;}throw error;}
          if(answer.cancelled){if(answer.andererOrdner)continue;return;}
          await confirmMove(answer.state);return;
        }
      },!active&&!einSchritt);
      if(active&&typeof api.createRecovery==='function'){
        const line=document.createElement('p');line.id='nativeVaultRecovery';ablage.insertBefore(line,actions);
        const show=info=>{line.textContent=info?.exists?t('recoveryDone')+new Date(info.created||info.createdAt).toLocaleDateString(language()):t('recoveryNone');};
        void api.recoveryInfo({location:active.state.location}).then(show).catch(()=>{});
        button(actions,'recovery',async()=>{const answer=await api.createRecovery({location:active.state.location,language:language()});if(answer?.created)show({exists:true,createdAt:answer.createdAt});});
      }
      // Sperren nur, wenn die Ablage offen ist (Leitfaden § 1.4: Unnötiges verschwindet).
      if(active)button(actions,'lock',async()=>{document.activeElement?.blur();await window.WPPStapel?.anhalten?.();await dokSichern();await pause();await active.journal.tail;await gebunden?.aufraeumen(stricheOffen).catch(()=>{});await api.lock();platz?.vergessen();loslassen();await boot();});
      const fuss=document.createElement('div');fuss.className='pro-knoepfe';panel.append(fuss);
      window.WFPProVerbund?.append(panel,fuss);
      // Gemeinsamer Tresorordner (Schritt D1): eigener Abschnitt „Tresor (alle Pro-Apps)“, nur bei entsperrter Ablage.
      if(active&&window.WFPTresorordner)void WFPTresorordner.abschnitt(panel,fuss,active.state).catch(()=>{});
      window.WFPWoLiegtWas?.knopf(fuss);
      button(fuss,'close',async()=>{panel.close();panel.remove();panel=null;});
    }
  }
  // Existing settings dialog remains intact, including BYOK edits and old backup.
  const observe=new MutationObserver(()=>{
    const backup=document.getElementById('stSicherung');
    if(backup&&!document.getElementById('stNativeVault')){
      const b=document.createElement('button');b.id='stNativeVault';b.className='knopf';b.dataset.keinUe='';b.textContent=t('title');b.onclick=()=>void manage();backup.parentElement.append(b);
    }
    // „Speicher“ in den Einstellungen: nie der Browser-Satz des Kerns (Leitfaden § 4), sondern wo die App ablegt; ohne Ordner schreibt native-einstellungen.js (speicherSatz).
    const storage=document.getElementById('stSpeicher');
    if(storage){const text=active?t('folder')+ablagePfad(active.state):'';if(text&&storage.textContent!==text){storage.dataset.keinUe='';storage.textContent=text;}}
    for(const dialog of document.querySelectorAll('.dlg')){
      if(!dialog.querySelector('h2')?.textContent.startsWith('💾')||!dialog.querySelector('[data-dl]'))continue;
      const paragraphs=dialog.querySelectorAll(':scope > p');if(paragraphs.length<2)continue;
      // „gespeichert und geprüft“ erst, wenn es im Tresor steht
      if(active&&!dialog.dataset.ablage){dialog.dataset.ablage='writing';void gebunden?.schreibeJetzt().then(()=>{dialog.dataset.ablage='saved';},()=>{dialog.dataset.ablage='nichtGespeichert';}).then(()=>{const p=dialog.querySelector(':scope > p');if(p)p.textContent=t(dialog.dataset.ablage);});}
      const first=active?t(dialog.dataset.ablage):t('stored');
      if(paragraphs[0].textContent!==first){paragraphs[0].dataset.keinUe='';paragraphs[0].textContent=first;}
      const hint=active?t('durable'):t('localHint');if(paragraphs[1].textContent!==hint){paragraphs[1].dataset.keinUe='';paragraphs[1].textContent=hint;}
    }
  });observe.observe(document.body,{childList:true,subtree:true});
  // Portable preferences are saved independently of local secrets/consents.
  const set=Storage.prototype.setItem;
  Storage.prototype.setItem=function(key,value){
    if(key===SCHNAPP&&this===localStorage&&schnappUnnoetig(value)){if(schnappUnnoetig(this.getItem(key)))this.removeItem(key);return undefined;}
    const result=set.call(this,key,value);
    if(this===localStorage&&WFPVaultPreferences.keys.includes(key)&&active&&!gate.blocked){
      const snapshot=WFPVaultPreferences.snapshot();
      void active.journal.enqueue(async()=>{status('writing');await active.journal.check();await records.save(active.state.location,'settings',snapshot);status('saved');}).catch(error=>{gate.fault=true;gate.blocked=true;gate.generation++;status('error');void manage(true,error);});
    }
    return result;
  };
  const withStorage=work=>gate.stable(()=>work({db:gate.db,state:active?.state||null,
    records,journal:active?.journal||null,flush:()=>gebunden?.schreibeJetzt()||Promise.resolve()}));
  /* Kopie eines Stapels im Tresor, wenn sein Original nicht in der Bibliothek steht: verschlüsselt im Fach „settings“ wie die Quittungen der Pro-Apps, nicht in
     „files“ – sonst schriebe das Journal die ganze PDF zweimal, und jedes andere Gerät an diesem Tresor bekäme einen Eintrag dafür. Sperren wartet darauf. */
  const stapelId=id=>'stapel~'+id;
  /* In der Reihe des Journals, aber ein Fehler hier (Speicher voll) hält die Ablage nicht an: am Bestand ist nichts geändert, der Aufrufer erfährt es */
  const nebenher=work=>withStorage(async({state,journal})=>{let fehler=null,wert;await journal.enqueue(async()=>{try{await journal.check();wert=await work(state);}catch(error){fehler=error;}});if(fehler)throw fehler;return wert;});
  const stapelKopie={
    /* schreiben, zurücklesen, vergleichen; erst dann gilt sie. Alles Stück für Stück aus den Bytes des Aufrufers: nie eine zweite ganze PDF im Arbeitsspeicher */
    ablegen:(id,name,bytes)=>nebenher(async state=>{const satz={id:stapelId(id),name,bytes},info=await records.save(state.location,'settings',satz,undefined,{strom:true});
      if(!await records.gleich(state.location,'settings',satz,info))throw Error('VAULT_WRITE_UNCONFIRMED');}),
    da:async id=>(await api.info({location:active.state.location,store:'settings',id:stapelId(id)})).exists===true,
    holen:id=>nebenher(async state=>(await records.load(state.location,'settings',stapelId(id))).record),
    weg:id=>nebenher(async state=>{if((await api.remove({location:state.location,store:'settings',id:stapelId(id)})).saved!==true)throw Error('VAULT_WRITE_UNCONFIRMED');})};
  /* Solange ein alter Stapel sich nicht umstellen ließ (Tresor voll, Karte weg), liegt er noch lesbar da: dann sagt der ⓘ das auch */
  const stapelZu=()=>!!(active&&platz&&!(window.WPPStapelLesbar?.()>0));
  const klarText=()=>(active?'':t('ohneAblage')+' ')+t('klartext')+' '+t(stapelZu()?'klarStapelZu':'klarStapel');
  window.WFPNativeVault=Object.freeze({klartext:klarText,manage,boot,gate,selectLocation:confirmMove,wechselGesperrt,aktiv:()=>active?.state||null,withStorage,
    /* Für kleine Datensätze anderer Bausteine (Striche, native-dokument.js): derselbe Schlüssel wie im Zwischenplatz. null = es gibt keinen Tresor;
       {zu:true} = Tresor gesperrt, nicht erreichbar oder noch nicht geöffnet: dann darf nichts lesbar abgelegt werden */
    siegel:()=>!active?gate.blocked||gate.fault?{zu:true}:null:platz&&gebunden?{merken:(wert,ablegen)=>gebunden.siegeln(wert,'striche',ablegen),auf:x=>platz.entsiegeln(x,'striche')}:null,
    /* Für „Stapel prüfen“ (native-stapel.mjs): null und {zu:true} wie oben; sonst versiegeln (mehrere Stücke in einem Zug), öffnen, Prüfwert, und der
       bestätigte Prüfwert einer Datei im Tresor (null = steht dort nicht) */
    stapelSiegel:()=>!active?gate.blocked||gate.fault?{zu:true}:null:gate.blocked||gate.fault?{zu:true}:platz&&gebunden?{ablage:active.state.id,versiegeln:(stuecke,ablegen)=>gebunden.siegelnAlle(stuecke.map(([wert,w])=>[wert,'stapel|'+w]),ablegen),
      zug:tun=>gebunden.siegelnZug(zu=>tun((wert,w)=>zu(wert,'stapel|'+w))),
      auf:(x,w)=>platz.entsiegeln(x,'stapel|'+w),abdruck:WFPVaultMigration.hash,imTresor:async id=>(await original.get('files',id))?.__wfpVault?.hash||null,kopie:stapelKopie}:null,
    /* So viele angenommene Markierungen stehen nur im Arbeitsspeicher, weil der Tresor zu ist */
    nurImSpeicher:n=>{nurImSpeicher=n;nurImSpeicherZeigen();}});
  void boot().catch(error=>{status('error');void manage(true,error);});
})();
