/* „Wo liegt was?“ (Klaus 2026-11-03, gemeinsamer Tresor-Plan Punkt 7) und die Meldungen zur Ordnerwahl.
   App-eigene Datei; die gemeinsamen Bedien-Bausteine (pro-bedienung.*) bleiben unverändert und werden nur benutzt.
   Gleicher Inhalt wie in den anderen Pro-Apps, darunter das, was nur Workflow PDF Pro betrifft.
   Deutsch, Englisch, Russisch und Arabisch (seit 22.12.2026). */
(() => {
  'use strict';
  if(!window.Capacitor?.isNativePlatform?.())return;
  const DE={
    titel:'Wo liegt was?',
    punkte:[
      'Ein Gerät, ein Arbeitsplatz: Der gemeinsame Tresor aller Pro-Apps ist der Hauptordner „Family_Projekt_de“, erkennbar an der Datei „tresorordner.json“ (so findet die App auch ältere unter anderem Namen). Du wählst in jeder App nur den Speicher (SD-Karte oder Gerätespeicher) – die App findet den Hauptordner selbst oder legt ihn an.',
      'Nie den Unterordner „Tresorordner“ wählen und nie einen App-Ordner darin.',
      'Darin legt jede App ihren eigenen Ordner an: Workflow PDF Pro · Private Brain · BookLedgerPro · Familienakte.',
      'Die Ordner „Eingang-…“ sind Briefkästen: Andere Apps legen dort etwas für diese App ab.',
      'Die Dateien heißen nur nach Nummern und sind verschlüsselt. Den echten Namen zeigt die App. Ohne App lassen sie sich nicht öffnen.',
      'Offene Dateien (PDF, .json, .txt) gehören nicht in den Tresor-Ordner. Ersatzschlüssel ausdrucken oder getrennt aufbewahren.',
      'Ein Passwort gilt für alle Pro-Apps.',
      'Jede Kopie auf einem anderen Datenträger: Gesichert wird nur auf SSD, Festplatte oder eine andere Karte – du wählst nur den Speicher, die App legt dort ihren Ordner „Workflow PDF Pro Backup“ an. Von Gerät zu Gerät über die Sicherung; Zurückholen ergänzt nur, nichts kommt doppelt.'
    ],
    dieseApp:'Diese App: Ordner „Workflow PDF Pro“ · Eingang: „Eingang-WorkflowPDF“',
    weg:'Verbinden: Einstellungen (Zahnrad) › „Tresor & Ablage“ › Abschnitt „Tresor (alle Pro-Apps)“ › „In den Tresor umziehen …“ (kopiert, prüft, stellt erst dann um; der alte Ordner bleibt) oder „In den Tresorordner einziehen …“ (später „Anderen Tresorordner wählen …“). Bei der Ablage („Ordner wählen / vorhandenen Tresor öffnen …“) darfst du den Hauptablageordner oder den Ordner „Workflow PDF Pro“ darin wählen – beides öffnet dieselbe Ablage.',
    original:'Mit echtem Namen speichern: in der Bibliothek beim Dokument 📤 (Teilen) – oder für einen ganzen Ordner „📤 Ordner ausgeben“ › „Original, unverändert“ › „Als ZIP-Datei“. Als Ziel z. B. „Downloads“ wählen, nicht den Tresor. Die Liste mit den echten Namen ist die Bibliothek selbst.',
    knopf:'Wo liegt was?',schliessen:'Schließen',
    // Meldungen zur Ordnerwahl (Codes aus ProVaultPlugin / OrdnerWahl.java)
    VAULT_ORDNER_VERWALTUNG:'Das ist der Ordner „Tresorordner“ – dort liegt nur die Verwaltung. Wähle den Ordner darüber, in dem „tresorordner.json“ liegt. Nichts wurde angelegt.',
    VAULT_ORDNER_FREMDES_FACH:'Das ist der Ordner einer anderen App oder ein Eingang. Wähle den Ordner, in dem „tresorordner.json“ liegt, oder den Ordner „Workflow PDF Pro“. Nichts wurde angelegt.',
    VAULT_ORDNER_FACH_OHNE_KOPF:'In diesem Ordner „Workflow PDF Pro“ liegen Dateien, aber keine Ablage von Workflow PDF Pro. Wähle den Ordner, in dem „tresorordner.json“ liegt. Nichts wurde angelegt oder verändert.',
    TRESOR_ORDNER_APP_ORDNER:'Das ist ein App-Ordner im Tresor. Wähle den Ordner darüber, in dem „tresorordner.json“ liegt. Nichts wurde verändert.',
    TRESOR_ORDNER_VERWALTUNG:'Das ist der Ordner „Tresorordner“ (nur Verwaltung). Wähle den Ordner darüber, in dem „tresorordner.json“ liegt. Nichts wurde verändert.',
    TRESOR_NICHT_VORHANDEN:'In diesem Ordner liegt keine „tresorordner.json“. Wähle den Ordner, in dem „tresorordner.json“ liegt. Es wurde kein neuer Tresor angelegt.',
    TRESOR_UMGEZOGEN:'Dieser Tresor ist umgezogen. Bitte den neuen Ort wählen. Nichts wurde verändert.',
    TRESOR_ORDNER_UNTERORDNER:'Das ist ein Ordner innerhalb des Tresors (ein Fach, ein Eingang oder die Verwaltung). Bitte nur den Speicher wählen, z. B. die SD-Karte, oder den Hauptordner. Nichts wurde angelegt.',
    TRESOR_ORDNER_MEHRERE:'In diesem Speicher liegen mehrere Tresore. Bitte den gewünschten Hauptordner direkt wählen. Nichts wurde angelegt.',
    TRESOR_NAME_BELEGT:'Einen Ordner mit diesem Namen gibt es dort schon, und er ist nicht leer. Bitte einen anderen Namen wählen. Nichts wurde angelegt.',
    TRESOR_ABLAGE_PASSWORT_ANDERS:'Der Tresor ist mit diesem Passwort offen, die Ablage von Workflow PDF Pro darin hat aber ein anderes (älteres) Passwort. Nichts wurde verändert. Bitte „Ordner wählen / vorhandenen Tresor öffnen“ mit dem alten Passwort nutzen.',
    ebeneHoeher:'Gewählt war ein Ordner im Tresor. Verbunden ist jetzt der Ordner darüber, in dem „tresorordner.json“ liegt.',
    imTresor:'Nicht gespeichert: Das Ziel lag im Tresor. Dort liegen nur verschlüsselte Dateien. Bitte z. B. „Downloads“ wählen.'
  };
  const EN={
    titel:'Where is what?',
    punkte:[
      'One device, one workplace: the shared vault of all Pro apps is the main folder “Family_Projekt_de” (older ones with another name are recognised by the file “tresorordner.json”). In each app you only choose the storage (SD card or device storage) – the app finds or creates the main folder.',
      'Never choose the subfolder “Tresorordner” and never an app folder inside it.',
      'Inside it, each app creates its own folder: Workflow PDF Pro · Private Brain · BookLedgerPro · Familienakte.',
      'The “Eingang-…” folders are mailboxes: other apps put something there for this app.',
      'The files are only numbered and encrypted. The app shows the real name. Without the app they cannot be opened.',
      'Open files (PDF, .json, .txt) do not belong in the vault folder. Print the recovery keys or keep them separately.',
      'One password applies to all Pro apps.',
      'Every copy on a different drive: backups go only to an SSD, hard drive or another card – you only choose the storage, the app creates its folder “Workflow PDF Pro Backup” there. Device to device via the backup; restoring only adds, nothing is duplicated.'
    ],
    dieseApp:'This app: folder “Workflow PDF Pro” · inbox: “Eingang-WorkflowPDF”',
    weg:'Connect: Settings (gear) › “Vault & storage” › section “Vault (all Pro apps)” › “Move into the vault …” (copies, checks, only then switches; the old folder stays) or “Move into the shared vault folder …” (later “Choose another shared vault folder …”). For the storage (“Choose folder / open existing vault …”) you may choose the main folder or the “Workflow PDF Pro” folder inside it – both open the same storage.',
    original:'Save with the real name: in the library, 📤 (Share) on the document – or for a whole folder “📤 Ordner ausgeben” › “Original, unverändert” › ZIP. Choose e.g. “Downloads” as the destination, not the vault. The list with the real names is the library itself.',
    knopf:'Where is what?',schliessen:'Close',
    VAULT_ORDNER_VERWALTUNG:'This is the “Tresorordner” folder – it only holds administration files. Choose the folder above it that contains “tresorordner.json”. Nothing was created.',
    VAULT_ORDNER_FREMDES_FACH:'This is another app’s folder or an inbox. Choose the folder that contains “tresorordner.json”, or the “Workflow PDF Pro” folder. Nothing was created.',
    VAULT_ORDNER_FACH_OHNE_KOPF:'This “Workflow PDF Pro” folder contains files but no Workflow PDF Pro storage. Choose the folder that contains “tresorordner.json”. Nothing was created or changed.',
    TRESOR_ORDNER_APP_ORDNER:'This is an app folder inside the vault. Choose the folder above it that contains “tresorordner.json”. Nothing was changed.',
    TRESOR_ORDNER_VERWALTUNG:'This is the “Tresorordner” folder (administration only). Choose the folder above it that contains “tresorordner.json”. Nothing was changed.',
    TRESOR_NICHT_VORHANDEN:'This folder has no “tresorordner.json”. Choose the folder that contains “tresorordner.json”. No new vault was created.',
    TRESOR_UMGEZOGEN:'This vault has moved. Please choose the new location. Nothing was changed.',
    TRESOR_ORDNER_UNTERORDNER:'This is a folder inside the vault (a compartment, an inbox or the administration). Please choose only the storage, e.g. the SD card, or the main folder. Nothing was created.',
    TRESOR_ORDNER_MEHRERE:'There are several vaults in this storage. Please choose the main folder you want directly. Nothing was created.',
    TRESOR_NAME_BELEGT:'A folder with this name already exists there and is not empty. Please choose another name. Nothing was created.',
    TRESOR_ABLAGE_PASSWORT_ANDERS:'The vault opens with this password, but Workflow PDF Pro’s storage inside has a different (older) password. Nothing was changed. Please use “Choose folder / open existing vault” with the old password.',
    ebeneHoeher:'A folder inside the vault was chosen. The folder above it, which contains “tresorordner.json”, is now connected.',
    imTresor:'Not saved: the destination was inside the vault. Only encrypted files belong there. Please choose e.g. “Downloads”.'
  };
  const RU={
    titel:'Что где лежит?',
    punkte:[
      'Одно устройство – одно рабочее место: общий сейф всех Pro-приложений – это главная папка «Family_Projekt_de» (более старые с другим именем узнаются по файлу «tresorordner.json»). В каждом приложении вы выбираете только носитель (SD-карту или память устройства) – главную папку приложение находит или создаёт само.',
      'Никогда не выбирайте вложенную папку «Tresorordner» и папки приложений внутри сейфа.',
      'Внутри каждое приложение создаёт свою папку: Workflow PDF Pro · Private Brain · BookLedgerPro · Familienakte.',
      'Папки «Eingang-…» – это почтовые ящики: туда другие приложения кладут что-то для этого приложения.',
      'Файлы названы только номерами и зашифрованы. Настоящее имя показывает приложение. Без приложения их не открыть.',
      'Открытые файлы (PDF, .json, .txt) не место хранить в папке сейфа. Ключ восстановления распечатайте или храните отдельно.',
      'Один пароль действует для всех Pro-приложений.',
      'Каждая копия – на другом носителе: резервная копия пишется только на SSD, жёсткий диск или другую карту. Вы выбираете только носитель, приложение создаёт там папку «Workflow PDF Pro Backup». С устройства на устройство – через резервную копию; восстановление только дополняет, ничего не удваивается.'
    ],
    dieseApp:'Это приложение: папка «Workflow PDF Pro» · входящие: «Eingang-WorkflowPDF»',
    weg:'Подключение: Настройки (шестерёнка) › «Сейф и хранилище» › раздел «Сейф (все Pro-приложения)» › «Перенести в сейф …» (копирует, проверяет и только потом переключает; старая папка остаётся) или «Перенести в общую папку …» (позже «Выбрать другую общую папку …»). При выборе хранилища можно указать главную папку или папку «Workflow PDF Pro» в ней – откроется одно и то же хранилище.',
    original:'Сохранить с настоящим именем: в библиотеке у документа 📤 (Поделиться) – или для целой папки: выгрузить папку, «оригинал, без изменений», как ZIP-файл. Местом выберите, например, «Загрузки», а не сейф. Список с настоящими именами – это сама библиотека.',
    knopf:'Что где лежит?',schliessen:'Закрыть',
    VAULT_ORDNER_VERWALTUNG:'Это папка «Tresorordner» – в ней только служебные файлы. Выберите папку выше, в которой лежит «tresorordner.json». Ничего не создано.',
    VAULT_ORDNER_FREMDES_FACH:'Это папка другого приложения или входящие. Выберите папку, в которой лежит «tresorordner.json», или папку «Workflow PDF Pro». Ничего не создано.',
    VAULT_ORDNER_FACH_OHNE_KOPF:'В этой папке «Workflow PDF Pro» есть файлы, но нет хранилища Workflow PDF Pro. Выберите папку, в которой лежит «tresorordner.json». Ничего не создано и не изменено.',
    TRESOR_ORDNER_APP_ORDNER:'Это папка приложения внутри сейфа. Выберите папку выше, в которой лежит «tresorordner.json». Ничего не изменено.',
    TRESOR_ORDNER_VERWALTUNG:'Это папка «Tresorordner» (только служебная). Выберите папку выше, в которой лежит «tresorordner.json». Ничего не изменено.',
    TRESOR_NICHT_VORHANDEN:'В этой папке нет «tresorordner.json». Выберите папку, в которой он лежит. Новый сейф не создан.',
    TRESOR_UMGEZOGEN:'Этот сейф перенесён. Выберите новое место. Ничего не изменено.',
    TRESOR_ORDNER_UNTERORDNER:'Это папка внутри сейфа (раздел, входящие или служебная). Выберите только носитель, например SD-карту, или главную папку. Ничего не создано.',
    TRESOR_ORDNER_MEHRERE:'На этом носителе несколько сейфов. Выберите нужную главную папку напрямую. Ничего не создано.',
    TRESOR_NAME_BELEGT:'Папка с таким именем там уже есть, и она не пуста. Выберите другое имя. Ничего не создано.',
    TRESOR_ABLAGE_PASSWORT_ANDERS:'Сейф открыт этим паролем, но у хранилища Workflow PDF Pro внутри другой (более старый) пароль. Ничего не изменено. Откройте имеющееся хранилище со старым паролем: «Сейф и хранилище» › выбор папки.',
    ebeneHoeher:'Была выбрана папка внутри сейфа. Подключена папка выше, в которой лежит «tresorordner.json».',
    imTresor:'Не сохранено: место находилось внутри сейфа. Там лежат только зашифрованные файлы. Выберите, например, «Загрузки».'
  };
  const AR={
    titel:'أين يوجد كل شيء؟',
    punkte:[
      'جهاز واحد، مكان عمل واحد: الخزنة المشتركة لكل تطبيقات Pro هي المجلد الرئيسي «Family_Projekt_de» (ويُعرف الأقدم باسم آخر من الملف «tresorordner.json»). في كل تطبيق تختار وحدة التخزين فقط (بطاقة SD أو ذاكرة الجهاز) – والتطبيق يجد المجلد الرئيسي أو ينشئه بنفسه.',
      'لا تختر أبدًا المجلد الفرعي «Tresorordner» ولا مجلد تطبيق بداخله.',
      'بداخله ينشئ كل تطبيق مجلده: Workflow PDF Pro · Private Brain · BookLedgerPro · Familienakte.',
      'مجلدات «Eingang-…» صناديق بريد: تضع فيها التطبيقات الأخرى شيئًا لهذا التطبيق.',
      'أسماء الملفات أرقام فقط وهي مشفّرة. التطبيق يعرض الاسم الحقيقي. من دون التطبيق لا يمكن فتحها.',
      'الملفات المفتوحة (PDF و‎.json و‎.txt) لا مكان لها في مجلد الخزنة. اطبع مفتاح الاسترداد أو احفظه في مكان منفصل.',
      'كلمة مرور واحدة لكل تطبيقات Pro.',
      'كل نسخة على وحدة تخزين أخرى: النسخ الاحتياطي على SSD أو قرص صلب أو بطاقة أخرى فقط – تختار وحدة التخزين فقط، وينشئ التطبيق هناك مجلده «Workflow PDF Pro Backup». من جهاز إلى جهاز عبر النسخة الاحتياطية؛ الاستعادة تضيف فقط ولا يتكرر شيء.'
    ],
    dieseApp:'هذا التطبيق: المجلد «Workflow PDF Pro» · الوارد: «Eingang-WorkflowPDF»',
    weg:'الربط: الإعدادات (الترس) › «الخزنة والتخزين» › قسم «الخزنة (كل تطبيقات Pro)» › «الانتقال إلى الخزنة …» (ينسخ ويتحقق ثم يبدّل؛ ويبقى المجلد القديم) أو «الانتقال إلى مجلد الخزنة المشترك …» (لاحقًا «اختيار مجلد خزنة مشترك آخر …»). عند اختيار مكان التخزين يمكنك اختيار المجلد الرئيسي أو المجلد «Workflow PDF Pro» بداخله – كلاهما يفتح التخزين نفسه.',
    original:'الحفظ بالاسم الحقيقي: في المكتبة عند المستند 📤 (مشاركة) – أو لمجلد كامل: إخراج المجلد، «الأصل من دون تغيير»، كملف ZIP. اختر مثلًا «التنزيلات» وليس الخزنة. قائمة الأسماء الحقيقية هي المكتبة نفسها.',
    knopf:'أين يوجد كل شيء؟',schliessen:'إغلاق',
    VAULT_ORDNER_VERWALTUNG:'هذا هو المجلد «Tresorordner» – فيه ملفات إدارية فقط. اختر المجلد الأعلى الذي يحتوي «tresorordner.json». لم يُنشأ شيء.',
    VAULT_ORDNER_FREMDES_FACH:'هذا مجلد تطبيق آخر أو صندوق وارد. اختر المجلد الذي يحتوي «tresorordner.json» أو المجلد «Workflow PDF Pro». لم يُنشأ شيء.',
    VAULT_ORDNER_FACH_OHNE_KOPF:'في هذا المجلد «Workflow PDF Pro» ملفات، لكن لا يوجد تخزين لـ Workflow PDF Pro. اختر المجلد الذي يحتوي «tresorordner.json». لم يُنشأ شيء ولم يتغير شيء.',
    TRESOR_ORDNER_APP_ORDNER:'هذا مجلد تطبيق داخل الخزنة. اختر المجلد الأعلى الذي يحتوي «tresorordner.json». لم يتغير شيء.',
    TRESOR_ORDNER_VERWALTUNG:'هذا هو المجلد «Tresorordner» (إداري فقط). اختر المجلد الأعلى الذي يحتوي «tresorordner.json». لم يتغير شيء.',
    TRESOR_NICHT_VORHANDEN:'لا يوجد «tresorordner.json» في هذا المجلد. اختر المجلد الذي يحتويه. لم تُنشأ خزنة جديدة.',
    TRESOR_UMGEZOGEN:'نُقلت هذه الخزنة. اختر المكان الجديد. لم يتغير شيء.',
    TRESOR_ORDNER_UNTERORDNER:'هذا مجلد داخل الخزنة (قسم أو وارد أو مجلد إداري). اختر وحدة التخزين فقط، مثل بطاقة SD، أو المجلد الرئيسي. لم يُنشأ شيء.',
    TRESOR_ORDNER_MEHRERE:'في وحدة التخزين هذه عدة خزنات. اختر المجلد الرئيسي المطلوب مباشرة. لم يُنشأ شيء.',
    TRESOR_NAME_BELEGT:'يوجد هناك مجلد بهذا الاسم وهو غير فارغ. اختر اسمًا آخر. لم يُنشأ شيء.',
    TRESOR_ABLAGE_PASSWORT_ANDERS:'فُتحت الخزنة بكلمة المرور هذه، لكن لتخزين Workflow PDF Pro بداخلها كلمة مرور أخرى (أقدم). لم يتغير شيء. افتح التخزين الموجود بكلمة المرور القديمة: «الخزنة والتخزين» › اختيار المجلد.',
    ebeneHoeher:'اخترت مجلدًا داخل الخزنة. المتصل الآن هو المجلد الأعلى الذي يحتوي «tresorordner.json».',
    imTresor:'لم يُحفظ: كان المكان داخل الخزنة. لا توجد هناك إلا ملفات مشفّرة. اختر مثلًا «التنزيلات».'
  };
  const W=()=>({en:EN,ru:RU,ar:AR})[(document.documentElement.lang||'de').slice(0,2)]||DE;
  const text=key=>W()[key]??DE[key];
  /** Klartext für einen Fehlercode der Ordnerwahl, sonst null. */
  function meldung(code){const c=String(code?.code||code?.message||code||'');return Object.prototype.hasOwnProperty.call(DE,c)&&/^(VAULT|TRESOR)_/.test(c)?text(c):null;}
  function zeigen(){
    document.getElementById('nativeWoLiegtWas')?.close();
    const d=document.createElement('dialog');d.id='nativeWoLiegtWas';d.className='native-vault-dialog';d.dataset.keinUe='';
    const h=document.createElement('h2');h.textContent=text('titel');
    const ul=document.createElement('ul');for(const p of text('punkte')){const li=document.createElement('li');li.textContent=p;ul.append(li);}
    const app=document.createElement('p'),weg=document.createElement('p'),orig=document.createElement('p');
    app.dataset.woApp='';app.textContent=text('dieseApp');weg.dataset.woWeg='';weg.textContent=text('weg');orig.dataset.woOriginal='';orig.textContent=text('original');
    const box=document.createElement('div');box.className='pro-knoepfe';
    const zu=window.ProBedienung?ProBedienung.knopf(text('schliessen'),{beiTipp:()=>d.close()}):Object.assign(document.createElement('button'),{type:'button',className:'knopf',textContent:text('schliessen'),onclick:()=>d.close()});
    box.append(zu);d.append(h,ul,app,weg,orig,box);document.body.append(d);
    d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();return d;
  }
  /** Flacher Knopf „Wo liegt was?“ in einen Behälter (Tresor & Ablage, Pro-Apps). */
  function knopf(behaelter){
    if(!behaelter||behaelter.querySelector('[data-wo-liegt-was]'))return null;
    const b=window.ProBedienung?ProBedienung.knopf(text('knopf'),{beiTipp:()=>void zeigen()}):Object.assign(document.createElement('button'),{type:'button',className:'knopf',textContent:text('knopf'),onclick:()=>void zeigen()});
    b.dataset.woLiegtWas='';behaelter.append(b);return b;
  }
  window.WFPWoLiegtWas=Object.freeze({zeigen,knopf,meldung,text});
})();
