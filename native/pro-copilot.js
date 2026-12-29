/* Copilot ✦ für Workflow PDF Pro (WPP-B4, Klaus 21.12.2026: „genauso wie in Privatakte und Familienakte“; Vorbild Private Akte
   copilot.js @ ca64f0d, Fenster-Verhalten Familienakte app/fliegend.tsx).
   EIN ✦-Knopf und EIN Fenster für die ganze App, am <body>, über allem (Bibliothek, Dokument, Stapel prüfen, Einstellungen, Scanner).
   Drei Größen NUR als Symbole: ▁ klein · □ normal · ⤢ Vollbild · × schließen (Strichgrafik, Name in aria-label und title).
   Am Kopf ziehen verschiebt das Fenster, Doppeltipp setzt es zurück; Lage, Größe und Weg werden je Gerät gemerkt.
   Hier steht nur die Oberfläche. Kern, Tor, Maske, Werkzeuge und der einzige Netzweg stehen in native/pro-copilot-ki.mjs (erst beim
   ersten Öffnen geladen). Claude ändert nie selbst: Vorschläge kommen als Karte mit „Übernehmen“/„Verwerfen“. */
(() => {
  'use strict';
  if (window.WPPCopilot || window !== window.top) return;
  const MERK = 'wpp_ki_fenster_v1', KNOPF = 'wpp_ki_knopf_v1';
  const lies = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
  const schreib = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* nur Komfort */ } };
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const gem = lies(MERK) || {};
  const Z = { auf: false, groesse: ['klein', 'normal', 'voll'].includes(gem.groesse) ? gem.groesse : 'normal', weg: gem.weg === 'kopie' ? 'kopie' : 'direkt',
    x: +gem.x || 0, y: +gem.y || 0, w: +gem.w || 0, h: +gem.h || 0, umfang: ['seite', 'auswahl', 'dokument', 'mehrere', 'seiten'].includes(gem.umfang) ? gem.umfang : 'seite',
    tafel: null, ohneOffen: false, personen: [], person: null, n: [], rechnet: null, halt: null, schluessel: null, meld: '', kopie: null, bilder: [], mehr: new Set(), seiten: { docId: null, nrs: new Set() }, vor: null, fund: null, auswahl: '', vb: null, wzAuf: false, anleitung: false };
  let K = null, G = null, geladen = null, uhr = 0;
  const merken = () => schreib(MERK, { groesse: Z.groesse, weg: Z.weg, x: Z.x, y: Z.y, w: Z.w, h: Z.h, umfang: Z.umfang });

  // ── Sprache (DE/EN/RU/AR) ──────────────────────────────────────────────────────────────────────────────────────────────────
  const TX = {
    titel: ['✦ Copilot', '✦ Copilot', '✦ Копилот', '✦ المساعد'],
    knopf: ['Copilot ✦ öffnen', 'Open Copilot ✦', 'Открыть копилот ✦', 'افتح المساعد ✦'],
    klein: ['Minimieren', 'Minimise', 'Свернуть', 'تصغير'], normal: ['Normale Größe', 'Normal size', 'Обычный размер', 'الحجم العادي'],
    voll: ['Vollbild', 'Full screen', 'Во весь экран', 'ملء الشاشة'], zu: ['Schließen', 'Close', 'Закрыть', 'إغلاق'],
    griff: ['Ziehen verschiebt das Fenster. Doppeltipp setzt es zurück.', 'Drag to move. Double-tap resets.', 'Перетащите, чтобы сдвинуть. Двойное касание — сброс.', 'اسحب للتحريك. نقرتان لإعادة الضبط.'],
    kopie: ['Kopieren und einfügen', 'Copy and paste', 'Копировать и вставить', 'نسخ ولصق'], direkt: ['✦ Direkt mit Claude', '✦ Directly with Claude', '✦ Напрямую с Claude', '✦ مباشرة مع Claude'],
    einst: ['Einstellungen', 'Settings', 'Настройки', 'الإعدادات'], neu: ['Neues Gespräch', 'New conversation', 'Новый разговор', 'محادثة جديدة'],
    maske: ['durch die Maske', 'through the mask', 'через маску', 'عبر القناع'], offen: ['offen', 'open', 'открыто', 'مكشوف'],
    gesehen: ['Was hat Claude gesehen?', 'What did Claude see?', 'Что видел Claude?', 'ماذا رأى Claude؟'], modell: ['Modell', 'Model', 'Модель', 'النموذج'],
    umfang: ['Umfang', 'Scope', 'Объём', 'النطاق'], u_seite: ['Seite', 'Page', 'Страница', 'صفحة'], u_auswahl: ['Auswahl', 'Selection', 'Выделение', 'التحديد'],
    u_dokument: ['Dokument', 'Document', 'Документ', 'المستند'], u_mehrere: ['Dokumente …', 'Documents …', 'Документы …', 'المستندات …'], u_seiten: ['Seiten …', 'Pages …', 'Страницы …', 'صفحات …'],
    seiten_wahl: ['Seiten dieses Dokuments, z. B. 1–3, 5', 'Pages of this document, e.g. 1–3, 5', 'Страницы этого документа, напр. 1–3, 5', 'صفحات هذا المستند، مثل 1–3, 5'], seiten_kurz: ['S.', 'p.', 'стр.', 'ص'],
    feld: ['Frag oder sag, was zu tun ist …', 'Ask or say what to do …', 'Спросите или скажите, что сделать …', 'اسأل أو قل ما يجب فعله …'],
    feld_kurz: ['Frag oder sag …', 'Ask …', 'Спросите …', 'اسأل …'],
    senden: ['Senden', 'Send', 'Отправить', 'إرسال'], halt: ['Anhalten', 'Stop', 'Остановить', 'إيقاف'], bild: ['Bild anhängen (höchstens 4)', 'Attach image (max. 4)', 'Прикрепить изображение (макс. 4)', 'إرفاق صورة (4 كحد أقصى)'],
    leer: ['Frag etwas zu deinen Dokumenten – oder sag, was zu tun ist.', 'Ask about your documents – or say what to do.', 'Спросите о документах или скажите, что сделать.', 'اسأل عن مستنداتك أو قل ما يجب فعله.'],
    // Begrüßung nach der echten Werkzeugliste (Abnahme 2): was angehakt ist, erledigt die App selbst – sichtbar und mit Rückgängig.
    leer_selbst: ['Selbst erledigt (mit Rückgängig): {0}.', 'Done right away (with Undo): {0}.', 'Сразу выполняется (с отменой): {0}.', 'يُنفَّذ مباشرة (مع تراجع): {0}.'],
    leer_fragen: ['Mit Vorschau und „Übernehmen“: {0}.', 'Preview first, then “Apply”: {0}.', 'Сначала предпросмотр, затем «Применить»: {0}.', 'معاينة أولاً ثم «تطبيق»: {0}.'],
    leer_alles_fragen: ['Jede Änderung zeigt er erst als Vorschau; geändert wird nach „Übernehmen“.', 'Every change is shown as a preview first; nothing changes until “Apply”.', 'Каждое изменение сначала показывается как предпросмотр; применяется после «Применить».', 'كل تغيير يُعرض أولاً كمعاينة؛ ولا يتغير شيء قبل «تطبيق».'],
    leer_einst: ['Einstellen unter ⚙ › Werkzeuge.', 'Change under ⚙ › Tools.', 'Настройка: ⚙ › Инструменты.', 'الضبط من ⚙ › الأدوات.'],
    bereit: ['Bereit.', 'Ready.', 'Готово.', 'جاهز.'], laedt: ['Wird geladen …', 'Loading …', 'Загрузка …', 'جارٍ التحميل …'],
    auftrag: ['Dieser Auftrag', 'This request', 'Этот запрос', 'هذا الطلب'], heute: ['heute', 'today', 'сегодня', 'اليوم'], grenze: ['Grenze', 'Limit', 'Лимит', 'الحد'],
    fertig: ['Fertig', 'Done', 'Готово', 'تم'], abbrechen: ['Abbrechen', 'Cancel', 'Отмена', 'إلغاء'], speichern: ['Speichern', 'Save', 'Сохранить', 'حفظ'],
    ja: ['Ja', 'Yes', 'Да', 'نعم'], nein: ['Nein', 'No', 'Нет', 'لا'],
    kein_eu: ['kein EU-Anbieter', 'not an EU provider', 'не из ЕС', 'ليس من الاتحاد الأوروبي'],
    seitenbild: ['+ Seite als Bild', '+ Page as image', '+ Страница как изображение', '+ الصفحة كصورة'],
    weg_name: ['Weg: {0} – tippen zum Umschalten', 'Route: {0} – tap to switch', 'Способ: {0} – нажмите, чтобы переключить', 'الطريقة: {0} – اضغط للتبديل'],
    maske_an: ['Maske an: Namen und Nummern werden verdeckt – tippen für offen', 'Mask on: names and numbers are hidden – tap for open', 'Маска вкл.: имена и номера скрыты – нажмите, чтобы открыть', 'القناع مفعّل: الأسماء والأرقام مخفية – اضغط للكشف'],
    maske_aus: ['Maske aus: Klartext geht hinaus – tippen zum Verdecken', 'Mask off: plain text goes out – tap to hide', 'Маска выкл.: уходит открытый текст – нажмите, чтобы скрыть', 'القناع متوقف: يُرسل النص كما هو – اضغط للإخفاء'],
    mik_zeile: ['Mikrofon: {0}', 'Microphone: {0}', 'Микрофон: {0}', 'الميكروفون: {0}'], sr_google: ['Google', 'Google', 'Google', 'Google'], sr_android: ['Android', 'Android', 'Android', 'Android'],
    sr_geraet: ['Auf dem Gerät', 'On the device', 'На устройстве', 'على الجهاز'],
    mik: ['Sprechen', 'Speak', 'Говорить', 'تحدث'], vorlesen: ['Vorlesen', 'Read aloud', 'Прочитать вслух', 'قراءة بصوت عالٍ'], vorlesen_stopp: ['Vorlesen anhalten', 'Stop reading', 'Остановить чтение', 'إيقاف القراءة'],
    laut: ['Lautsprecher · Vorlesen', 'Speaker · read aloud', 'Динамик · чтение вслух', 'السماعة · القراءة'], stimme: ['Stimme', 'Voice', 'Голос', 'الصوت'], stimme_auto: ['Automatisch', 'Automatic', 'Автоматически', 'تلقائي'],
    tempo: ['Tempo', 'Speed', 'Скорость', 'السرعة'], hoehe: ['Tonhöhe', 'Pitch', 'Высота', 'طبقة الصوت'], lautst: ['Lautstärke', 'Volume', 'Громкость', 'مستوى الصوت'],
    auto_vorlesen: ['Antworten automatisch vorlesen', 'Read answers aloud automatically', 'Читать ответы автоматически', 'قراءة الإجابات تلقائيًا'], probe: ['Probe hören', 'Test', 'Проверить', 'تجربة'],
    keine_stimme: ['Auf diesem Gerät liegt keine Stimme zum Vorlesen.', 'There is no voice for reading aloud on this device.', 'На этом устройстве нет голоса для чтения вслух.', 'لا يوجد على هذا الجهاز صوت للقراءة.'],
    keine_stimme_spr: ['Für {0} liegt auf diesem Gerät keine Stimme.', 'There is no voice for {0} on this device.', 'Для языка «{0}» на устройстве нет голоса.', 'لا يوجد على هذا الجهاز صوت للغة {0}.'],
    stimme_holen: ['Stimme in Android laden ›', 'Load a voice in Android ›', 'Загрузить голос в Android ›', 'تنزيل صوت في Android ›'], stimme_lokal: ['Es werden nur Stimmen benutzt, die auf dem Gerät liegen. Der Text verlässt es beim Vorlesen nicht.', 'Only voices stored on the device are used. The text does not leave it when read aloud.', 'Используются только голоса, которые есть на устройстве. Текст при чтении его не покидает.', 'تُستخدم فقط الأصوات الموجودة على الجهاز، ولا يغادره النص عند القراءة.'],
    l_sprache: ['Sprache', 'Language', 'Язык', 'اللغة'], l_app: ['wie die App', 'same as the app', 'как в приложении', 'مثل التطبيق'], anhalten: ['Anhalten', 'Stop', 'Остановить', 'إيقاف'], lesefehler: ['Vorlesen hat nicht geklappt.', 'Reading aloud did not work.', 'Не удалось прочитать вслух.', 'لم تنجح القراءة.'],
    probe_satz: ['So klingt der Copilot beim Vorlesen.', 'This is how the Copilot sounds when reading aloud.', 'Так звучит копилот при чтении вслух.', 'هكذا يبدو المساعد عند القراءة.'],
    kein_mik: ['Spracheingabe gibt es hier nicht. Unter Einstellungen › Spracherkennung lässt sich „Auf dem Gerät“ wählen.', 'Speech input is not available here. Choose “On the device” under Settings › Speech recognition.', 'Голосовой ввод здесь недоступен. Выберите «На устройстве» в Настройки › Распознавание речи.', 'الإدخال الصوتي غير متاح هنا. اختر «على الجهاز» في الإعدادات › التعرف على الكلام.'],
    einzeln: ['einzeln', 'one by one', 'по одному', 'كلٌ على حدة'], vorher: ['Vorher', 'Before', 'До', 'قبل'], nachher: ['Nachher', 'After', 'После', 'بعد'],
    zurueckgenommen: ['Zurückgenommen', 'Undone', 'Отменено', 'تم التراجع'],
    uebernehmen: ['Übernehmen', 'Apply', 'Применить', 'تطبيق'], verwerfen: ['Verwerfen', 'Discard', 'Отклонить', 'تجاهل'], verworfen: ['Verworfen', 'Discarded', 'Отклонено', 'تم التجاهل'],
    erledigt: ['Übernommen', 'Applied', 'Применено', 'تم التطبيق'], rueckgaengig: ['Rückgängig', 'Undo', 'Отменить', 'تراجع'], oeffnen: ['Öffnen', 'Open', 'Открыть', 'فتح'],
    alle: ['Alle {0} übernehmen', 'Apply all {0}', 'Применить все {0}', 'تطبيق الكل {0}'], ging_nicht: ['Das ging nicht', 'That did not work', 'Не получилось', 'لم ينجح ذلك'],
    weiter: ['Weitermachen', 'Continue', 'Продолжить', 'متابعة'],
    s_titel: ['Schlüssel für Claude eintragen', 'Enter key for Claude', 'Ввести ключ для Claude', 'أدخل مفتاح Claude'],
    s_feld: ['Schlüssel einfügen', 'Paste key', 'Вставьте ключ', 'الصق المفتاح'], s_zeigen: ['Schlüssel anzeigen', 'Show key', 'Показать ключ', 'إظهار المفتاح'],
    s_holen: ['Schlüssel bei Anthropic holen', 'Get a key from Anthropic', 'Получить ключ у Anthropic', 'احصل على مفتاح من Anthropic'],
    s_wie: ['So bekommst du einen Schlüssel', 'How to get a key', 'Как получить ключ', 'كيف تحصل على مفتاح'],
    s_eu: ['Anthropic ist kein EU-Anbieter. Meine Fragen und die Stellen, die Claude liest, gehen dorthin.', 'Anthropic is not an EU provider. My questions and the passages Claude reads go there.', 'Anthropic — не поставщик из ЕС. Мои вопросы и прочитанные фрагменты уходят туда.', 'Anthropic ليست مزوّدًا من الاتحاد الأوروبي. أسئلتي والمقاطع التي يقرؤها Claude تذهب إليها.'],
    s_haken: ['Bitte erst den Haken setzen.', 'Please tick the box first.', 'Сначала поставьте галочку.', 'يرجى وضع العلامة أولاً.'],
    a1: ['Konto bei Anthropic anlegen (console.anthropic.com) und anmelden.', 'Create an Anthropic account (console.anthropic.com) and sign in.', 'Создайте аккаунт Anthropic (console.anthropic.com) и войдите.', 'أنشئ حسابًا لدى Anthropic ‏(console.anthropic.com) وسجّل الدخول.'],
    a2: ['Unter „Billing“ Guthaben aufladen (z. B. 5 €). Ohne Guthaben antwortet Claude nicht.', 'Add credit under “Billing” (e.g. €5). Without credit Claude will not answer.', 'Пополните баланс в «Billing» (например, 5 €). Без баланса Claude не отвечает.', 'أضف رصيدًا في «Billing» (مثلاً 5 €). بدون رصيد لا يجيب Claude.'],
    a3: ['Unter „API Keys“ auf „Create Key“ tippen und den Schlüssel kopieren (beginnt mit „sk-ant-“).', 'Under “API Keys” tap “Create Key” and copy it (starts with “sk-ant-”).', 'В «API Keys» нажмите «Create Key» и скопируйте ключ (начинается с «sk-ant-»).', 'في «API Keys» اضغط «Create Key» وانسخ المفتاح (يبدأ بـ «sk-ant-»).'],
    a4: ['Hier einfügen und speichern. Die App speichert ihn verschlüsselt auf diesem Gerät; er erscheint nie wieder ganz.', 'Paste here and save. The app stores it encrypted on this device; it is never shown in full again.', 'Вставьте сюда и сохраните. Приложение хранит его зашифрованным на этом устройстве; полностью он больше не показывается.', 'الصقه هنا واحفظه. يحفظه التطبيق مشفّرًا على هذا الجهاز؛ ولن يظهر كاملاً مرة أخرى.'],
    a4_web: ['Hier einfügen und speichern. In der Web-Version gilt er nur, bis du das Fenster schließt oder neu lädst; er wird nirgends abgelegt.', 'Paste here and save. In the web version it is only valid until you close or reload the window; it is not stored anywhere.', 'Вставьте сюда и сохраните. В веб-версии он действует, только пока вы не закроете или не обновите окно; он нигде не сохраняется.', 'الصقه هنا واحفظه. في نسخة الويب يسري فقط حتى تغلق النافذة أو تعيد تحميلها؛ ولا يُحفظ في أي مكان.'],
    e_titel: ['Copilot · Einstellungen', 'Copilot · Settings', 'Копилот · Настройки', 'المساعد · الإعدادات'], anbieter: ['Anbieter', 'Provider', 'Поставщик', 'المزوّد'],
    zwei: ['Zwei Schlüssel – wählen', 'Two keys – choose', 'Два ключа — выбрать', 'مفتاحان – اختر'],
    schl: ['Schlüssel', 'Key', 'Ключ', 'المفتاح'], keiner: ['noch keiner', 'none yet', 'пока нет', 'لا يوجد بعد'], aendern: ['Ändern', 'Change', 'Изменить', 'تغيير'],
    eintragen: ['Eintragen', 'Enter', 'Ввести', 'إدخال'], entfernen: ['Entfernen', 'Remove', 'Удалить', 'إزالة'],
    klartext_web: ['liegt unverschlüsselt in diesem Browser (aus „KI-Felderkennung“)', 'stored unencrypted in this browser (from “AI field detection”)', 'лежит незашифрованным в этом браузере (из «ИИ-распознавания полей»)', 'محفوظ دون تشفير في هذا المتصفح (من «كشف الحقول بالذكاء الاصطناعي»)'],
    bleibt: ['bleibt auf diesem Gerät (verschlüsselt)', 'stays on this device (encrypted)', 'остаётся на устройстве (зашифрован)', 'يبقى على هذا الجهاز (مشفّر)'], sitzung: ['gilt, bis die App geschlossen wird', 'valid until the app is closed', 'действует до закрытия приложения', 'صالح حتى إغلاق التطبيق'],
    g_auftrag: ['Grenze je Auftrag', 'Limit per request', 'Лимит на запрос', 'الحد لكل طلب'], g_tag: ['Grenze je Tag', 'Limit per day', 'Лимит в день', 'الحد اليومي'],
    werkzeuge: ['Werkzeuge', 'Tools', 'Инструменты', 'الأدوات'], wz_info: ['Nur Angehaktes kann Claude benutzen.', 'Claude can only use what is ticked.', 'Claude может использовать только отмеченное.', 'يستخدم Claude ما هو محدد فقط.'],
    knopf_an: ['✦-Knopf zeigen', 'Show ✦ button', 'Показывать кнопку ✦', 'إظهار زر ✦'], rueckfragen: ['Die KI fragt zuerst, wenn etwas unklar ist', 'The AI asks first if something is unclear', 'ИИ сначала спрашивает, если что-то неясно', 'يسأل الذكاء الاصطناعي أولًا إذا كان شيء غير واضح'],
    rueckfragen_wo: ['Gilt, wenn du den Auftrag kopierst und bei einer KI einfügst.', 'Applies when you copy the request and paste it into an AI.', 'Действует, когда вы копируете запрос и вставляете его в ИИ.', 'يسري عندما تنسخ الطلب وتلصقه لدى ذكاء اصطناعي.'], g_sprache: ['Sprechen und Vorlesen', 'Speaking and reading aloud', 'Речь и чтение вслух', 'التحدث والقراءة'],
    g_ki: ['KI und Schlüssel', 'AI and key', 'ИИ и ключ', 'الذكاء والمفتاح'], g_maske: ['Maske', 'Mask', 'Маска', 'القناع'], g_mehr: ['Mehr', 'More', 'Ещё', 'المزيد'],
    m_verdeckt: ['Haken = wird verdeckt', 'Ticked = hidden', 'Галочка = скрывается', 'محدد = مخفي'], m_zeile: ['wird verdeckt: {0}', 'hidden: {0}', 'скрывается: {0}', 'مخفي: {0}'], m_wort: ['Text ändern: {0}', 'Edit text: {0}', 'Изменить текст: {0}', 'تعديل النص: {0}'],
    m_offen: ['geht offen hinaus', 'goes out readable', 'уходит открыто', 'يُرسل مكشوفًا'], m_hier: ['nur hier', 'only here', 'только здесь', 'هنا فقط'], m_immer: ['immer', 'always', 'всегда', 'دائمًا'],
    m_hier_info: ['Lesbar nur in diesem Dokument – tippen für alle Dokumente', 'Readable only in this document – tap for all documents', 'Открыто только в этом документе – нажмите для всех', 'مقروء في هذا المستند فقط – اضغط للجميع'],
    m_immer_info: ['Lesbar in allen Dokumenten – tippen für nur dieses Dokument', 'Readable in all documents – tap for this document only', 'Открыто во всех документах – нажмите, чтобы только в этом', 'مقروء في كل المستندات – اضغط لهذا المستند فقط'],
    m_auch: ['auch so gelesen', 'also read as', 'также прочитано как', 'قُرئ أيضًا'], m_neu: ['Name oder Wortgruppe', 'Name or phrase', 'Имя или фраза', 'اسم أو عبارة'], m_leer: ['Noch keine eigenen Einträge.', 'No entries of your own yet.', 'Своих записей пока нет.', 'لا توجد إدخالات بعد.'],
    vs_titel: ['Immer verdeckt, von selbst', 'Always hidden, automatically', 'Всегда скрывается само', 'يُخفى دائمًا تلقائيًا'],
    vs_info: ['Dafür musst du nichts eintragen. Namen erkennt die Maske mit Anrede oder Titel, im Anschriftfeld, in Formularfeldern und unter dem Gruß; ein Name mitten im Satz ohne Anrede nur, wenn er unten steht. Nummern erkennt sie an ihrer Form oder am Wort davor. Beträge, Fristen und Firmen bleiben lesbar. Einzelne Stellen gibst du über das Auge frei oder verdeckst sie dort.', 'You need not enter anything for this. The mask recognises names with a form of address or title, in the address block, in form fields and below the closing; a name mid-sentence without one only if it is listed below. Numbers are recognised by their form or the word before them. Amounts, deadlines and companies stay readable. Use the eye to release or hide single places.', 'Ничего вводить не нужно. Имена маска узнаёт по обращению или титулу, в адресном блоке, в полях формы и под подписью; имя посреди фразы без обращения — только если оно указано ниже. Номера узнаются по форме или по слову перед ними. Суммы, сроки и фирмы остаются читаемыми. Отдельные места открываются и скрываются через «глаз».', 'لا حاجة لإدخال شيء. يتعرف القناع على الأسماء مع صيغة المخاطبة أو اللقب، وفي خانة العنوان وحقول النموذج وتحت التحية؛ أما الاسم وسط الجملة دون مخاطبة فقط إذا كان مدرجًا أدناه. تُعرف الأرقام من شكلها أو الكلمة قبلها. تبقى المبالغ والمواعيد والشركات مقروءة. افتح أو أخفِ مواضع مفردة عبر العين.'],
    vs_konto: ['IBAN, Kontonummer, BLZ', 'IBAN, account number', 'IBAN, номер счёта', 'IBAN ورقم الحساب'], vs_karten: ['Karten', 'Cards', 'Карты', 'البطاقات'], vs_steuer: ['Steuer-ID, Steuernummer', 'Tax ID, tax number', 'Налоговые номера', 'الأرقام الضريبية'],
    vs_nummern: ['Versicherten-, Kunden-, Vertrags-, Aktennummern', 'Insurance, customer, contract and file numbers', 'Номера страховки, клиента, договора, дела', 'أرقام التأمين والعميل والعقد والملف'], vs_telefon: ['Telefon', 'Phone', 'Телефон', 'الهاتف'], vs_email: ['E-Mail', 'E-mail', 'Эл. почта', 'البريد الإلكتروني'],
    vs_geburt: ['Geburtsdatum', 'Date of birth', 'Дата рождения', 'تاريخ الميلاد'], vs_anschrift: ['Anschriften', 'Addresses', 'Адреса', 'العناوين'], vs_namen: ['Namen', 'Names', 'Имена', 'الأسماء'],
    a_jetzt: ['Das ginge jetzt hinaus', 'This would go out now', 'Сейчас ушло бы это', 'هذا ما سيُرسل الآن'], a_schon: ['Schon hinausgegangen', 'Already sent', 'Уже отправлено', 'أُرسل من قبل'], a_nichts: ['Noch kein Text im Umfang.', 'No text in scope yet.', 'В объёме пока нет текста.', 'لا يوجد نص في النطاق بعد.'],
    a_tipp: ['Verdeckte Stelle antippen: lesbar lassen. Text markieren: verdecken.', 'Tap a hidden place to leave it readable. Select text to hide it.', 'Нажмите на скрытое место, чтобы открыть. Выделите текст, чтобы скрыть.', 'اضغط على موضع مخفي لإبقائه مقروءًا. حدّد نصًا لإخفائه.'],
    a_lesbar: ['Lesbar lassen', 'Leave readable', 'Оставить открытым', 'إبقاؤه مقروءًا'], a_verdecken: ['Verdecken', 'Hide', 'Скрыть', 'إخفاء'], a_auswahl: ['Markierten Text verdecken', 'Hide selected text', 'Скрыть выделенное', 'إخفاء النص المحدد'], a_erst: ['Erst im Text oben etwas markieren.', 'Select something in the text above first.', 'Сначала выделите что-нибудь в тексте.', 'حدّد شيئًا في النص أولاً.'],
    a_offen: ['Die Maske ist aus: alles geht offen hinaus.', 'The mask is off: everything goes out readable.', 'Маска выключена: всё уходит открыто.', 'القناع متوقف: يُرسل كل شيء مكشوفًا.'], a_leck: ['„{0}“ ließ sich nicht verdecken. Dieses Stück ginge nicht hinaus.', '“{0}” could not be hidden. This part would not go out.', '«{0}» не удалось скрыть. Эта часть не уйдёт.', 'تعذر إخفاء «{0}». لن يُرسل هذا الجزء.'],
    profil: ['Profil der Maske', 'Mask profile', 'Профиль маски', 'ملف القناع'],
    profil_kurz: ['Profil der Maske', 'Mask profile', 'Профиль маски', 'ملف القناع'], profil_info: ['Eigene Namen und Anschriften; Empfänger aus den Briefköpfen kommen von selbst dazu.', 'Your own names and addresses; recipients from letterheads are added automatically.', 'Свои имена и адреса; получатели из шапок писем добавляются сами.', 'أسماؤك وعناوينك؛ يضاف المستلمون من ترويسات الرسائل تلقائيًا.'],
    hinzu: ['Hinzufügen', 'Add', 'Добавить', 'إضافة'],
    wer: ['Wer ist wer? · dieses Gespräch', 'Who is who? · this conversation', 'Кто есть кто? · этот разговор', 'من هو من؟ · هذه المحادثة'], wer_kurz: ['Wer ist wer?', 'Who is who?', 'Кто есть кто?', 'من هو من؟'],
    wer_leer: ['In diesem Gespräch wurde noch nichts verdeckt.', 'Nothing has been hidden in this conversation yet.', 'В этом разговоре ещё ничего не скрыто.', 'لم يُخفَ شيء في هذه المحادثة بعد.'],
    bleibtGeraet: ['Bleibt auf dem Gerät.', 'Stays on the device.', 'Остаётся на устройстве.', 'يبقى على الجهاز.'],
    verb: ['Verbesserungen für die App', 'Improvements for the app', 'Улучшения для приложения', 'تحسينات للتطبيق'], ansehen: ['Ansehen', 'View', 'Смотреть', 'عرض'],
    buendeln: ['Für die Bausitzung bündeln', 'Bundle for the build session', 'Собрать для сессии сборки', 'تجميع لجلسة البناء'], kopieren: ['Kopieren', 'Copy', 'Копировать', 'نسخ'],
    verb_gemerkt: ['Als Verbesserung gemerkt (nur auf diesem Gerät). Unter Einstellungen › Verbesserungen bündeln.', 'Saved as improvement (only on this device). Bundle under Settings › Improvements.', 'Сохранено как улучшение (только на устройстве). Собрать в Настройки › Улучшения.', 'حُفظ كتحسين (على هذا الجهاز فقط). جمّعه في الإعدادات › التحسينات.'],
    sprache: ['Spracherkennung', 'Speech recognition', 'Распознавание речи', 'التعرف على الكلام'], waehlen: ['Wählen', 'Choose', 'Выбрать', 'اختيار'],
    nichts_hinaus: ['In dieser Sitzung ist noch nichts hinausgegangen.', 'Nothing has been sent in this session yet.', 'В этой сессии ещё ничего не отправлено.', 'لم يُرسل شيء في هذه الجلسة بعد.'],
    k_zwischen: ['Das geht in die Zwischenablage', 'This goes to the clipboard', 'Это попадёт в буфер обмена', 'هذا ما سيُنسخ'], nur_kopieren: ['Nur kopieren', 'Copy only', 'Только копировать', 'نسخ فقط'],
    als_datei: ['Als Datei', 'As file', 'Как файл', 'كملف'], k_antwort: ['Antwort der KI einfügen', 'Paste the AI’s answer', 'Вставьте ответ ИИ', 'الصق إجابة الذكاء'],
    k_echt: ['Echte Angaben einsetzen', 'Insert real details', 'Вставить настоящие данные', 'إدراج البيانات الحقيقية'], k_neu: ['Neuer Auftrag', 'New request', 'Новый запрос', 'طلب جديد'],
    k_leer: ['Schreib unten, was die KI tun soll, und schick es ab. Die App verdeckt Namen und Nummern und kopiert den Text. Dann fügst du ihn bei Claude, ChatGPT oder Gemini ein. Einen Schlüssel brauchst du dafür nicht.', 'Write below what the AI should do and send it. The app hides names and numbers and copies the text. Then you paste it into Claude, ChatGPT or Gemini. You do not need a key for this.', 'Напишите ниже, что должен сделать ИИ, и отправьте. Приложение скроет имена и номера и скопирует текст. Затем вставьте его в Claude, ChatGPT или Gemini. Ключ для этого не нужен.', 'اكتب أدناه ما يجب أن يفعله الذكاء الاصطناعي وأرسله. يُخفي التطبيق الأسماء والأرقام وينسخ النص، ثم تلصقه في Claude أو ChatGPT أو Gemini. لا تحتاج إلى مفتاح لذلك.'],
    k_leer_offen: ['Schreib unten, was die KI tun soll, und schick es ab. Die App kopiert den Text. Dann fügst du ihn bei Claude, ChatGPT oder Gemini ein. Die Maske ist aus: Namen und Nummern stehen lesbar darin. Einen Schlüssel brauchst du dafür nicht.', 'Write below what the AI should do and send it. The app copies the text. Then you paste it into Claude, ChatGPT or Gemini. The mask is off: names and numbers are readable in it. You do not need a key for this.', 'Напишите ниже, что должен сделать ИИ, и отправьте. Приложение скопирует текст. Затем вставьте его в Claude, ChatGPT или Gemini. Маска выключена: имена и номера видны в тексте. Ключ для этого не нужен.', 'اكتب أدناه ما يجب أن يفعله الذكاء الاصطناعي وأرسله. ينسخ التطبيق النص ثم تلصقه في Claude أو ChatGPT أو Gemini. القناع متوقف: الأسماء والأرقام مقروءة فيه. لا تحتاج إلى مفتاح لذلك.'],
    k_ins_feld: ['Ins Feld übernehmen', 'Insert into field', 'Вставить в поле', 'إدراج في الحقل'],
    kopiert: ['Kopiert.', 'Copied.', 'Скопировано.', 'تم النسخ.'], k_fehler: ['Kopieren ging nicht – den Text oben markieren und kopieren.', 'Copy failed – select the text above and copy.', 'Не удалось скопировать — выделите текст выше.', 'تعذر النسخ — حدد النص أعلاه وانسخه.'],
    zurueckgehalten: ['Nicht mitgegeben (Prüfung/Maske)', 'Not included (check/mask)', 'Не включено (проверка/маска)', 'لم يُضمَّن (فحص/قناع)'],
    gelesen: ['Gelesen', 'Read', 'Прочитано', 'تمت القراءة'], nicht_gelesen: ['Nicht gelesen', 'Not read', 'Не прочитано', 'لم يُقرأ'],
    bildhinweis: ['Bilder gehen unverdeckt hinaus – die Maske sieht nicht hinein.', 'Images go out unmasked – the mask cannot see inside.', 'Изображения уходят без маски — маска их не видит.', 'تُرسل الصور دون قناع — لا يرى القناع داخلها.'],
    offen_x: ['Dieses Dokument nicht mitgeben', 'Do not include this document', 'Не передавать этот документ', 'لا تُرسل هذا المستند'],
    demo: ['Demo', 'Demo', 'Демо', 'تجريبي'],
    ort_bib: ['Bibliothek', 'Library', 'Библиотека', 'المكتبة'], ort_dok: ['Dokument', 'Document', 'Документ', 'المستند'], ort_stapel: ['Stapel prüfen', 'Check stacks', 'Проверка стопок', 'فحص الرزم'],
    ort_einst: ['Einstellungen', 'Settings', 'Настройки', 'الإعدادات'], ort_scan: ['Scanner', 'Scanner', 'Сканер', 'الماسح'],
    seite_von: ['Seite {0} von {1}', 'page {0} of {1}', 'стр. {0} из {1}', 'صفحة {0} من {1}'],
    kein_dok: ['Kein Dokument offen', 'No document open', 'Документ не открыт', 'لا يوجد مستند مفتوح'], keine_auswahl: ['Nichts markiert', 'Nothing selected', 'Ничего не выделено', 'لم يُحدَّد شيء'],
    mehr_wahl: ['Dokumente wählen (höchstens 12)', 'Choose documents (max. 12)', 'Выберите документы (макс. 12)', 'اختر المستندات (12 كحد أقصى)'],
    rechnet: ['Claude {0} … {1} s', 'Claude {0} … {1} s', 'Claude {0} … {1} с', 'Claude {0} … {1} ث'],
    person_fuer: ['Angaben von: {0} (tippen zum Wechseln)', 'Details of: {0} (tap to switch)', 'Данные: {0} (нажмите, чтобы сменить)', 'بيانات: {0} (انقر للتبديل)'],
    v_frage: ['denkt nach', 'is thinking', 'думает', 'يفكر'], v_aendern: ['ändert', 'is changing', 'изменяет', 'يغيّر'],
    erl_kurz: ['Erledigt', 'Done', 'Готово', 'تم'], immer: ['immer', 'always', 'всегда', 'دائمًا'], immer_info: ['Für diese Sitzung selbst ausführen', 'Do it myself for this session', 'Выполнять самому в этом сеансе', 'نفّذه تلقائيًا في هذه الجلسة'], v_lesen: ['liest', 'is reading', 'читает', 'يقرأ'], v_suchen: ['sucht', 'is searching', 'ищет', 'يبحث'],
    grenze_frage: ['Die Grenze je {0} ist erreicht (bisher {1}). Weitermachen?', 'The limit per {0} is reached (so far {1}). Continue?', 'Лимит на {0} достигнут (пока {1}). Продолжить?', 'تم بلوغ الحد لكل {0} (حتى الآن {1}). متابعة؟'],
    g_tag_w: ['Tag', 'day', 'день', 'يوم'], g_auftrag_w: ['Auftrag', 'request', 'запрос', 'طلب'],
    nicht_fertig: ['Der Auftrag wurde nicht fertig.', 'The request did not finish.', 'Запрос не завершён.', 'لم يكتمل الطلب.'],
    ki_fehlt: ['Der Copilot ließ sich nicht laden.', 'The Copilot could not be loaded.', 'Не удалось загрузить копилот.', 'تعذر تحميل المساعد.'],
    max_bilder: ['Höchstens 4 Bilder je Frage.', 'At most 4 images per question.', 'Не более 4 изображений на вопрос.', '4 صور كحد أقصى لكل سؤال.'],
  };
  const SPR = ['de', 'en', 'ru', 'ar'];
  const spr = () => { const l = String(document.documentElement.lang || 'de').slice(0, 2).toLowerCase(); return SPR.includes(l) ? l : 'en'; };
  const T = (k, ...a) => { const z = TX[k]; let s = z ? (z[SPR.indexOf(spr())] || z[0]) : k; a.forEach((v, i) => { s = s.replace('{' + i + '}', v); }); return s; };

  const svgVon = n => { const d = window.WPPBibliothek && window.WPPBibliothek.symbol && window.WPPBibliothek.symbol(n); return d ? `<svg viewBox="0 0 24 24" aria-hidden="true" data-symbol="${n}"><path d="${d}"/></svg>` : '<span aria-hidden="true">⚙</span>'; };
  const I = {
    min: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 18h14"/></svg>', norm: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2"/></svg>',
    voll: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>', zu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    get rad() { return svgVon('einst'); },   // dasselbe Zahnrad wie „Einstellungen“ im Feld ˄ der Bibliothek (native-bibliothek.js), nicht neu gezeichnet
    auge: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    send: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/></svg>', halt: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>',
    neu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    schild: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6v6c0 4 3 7.5 7 9 4-1.5 7-5 7-9V6z"/></svg>',
    kopie: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
    mik: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    laut: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
    stopp: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="1.5"/></svg>', klammer: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5 12.5 20a5 5 0 0 1-7-7L14 4.5a3.5 3.5 0 0 1 5 5L10.5 18a2 2 0 0 1-3-3L15 7.5"/></svg>',
  };
  const toast = t => { try { if (window.__wfpdf && window.__wfpdf.dlg && window.__wfpdf.dlg.toast) return window.__wfpdf.dlg.toast(t); } catch { /* ohne Kern-Meldung */ } };

  // ── Wo ist die Person gerade? ──────────────────────────────────────────────────────────────────────────────────────────────
  function ort() { const o = ortRoh(); if (window.WFPDemo && window.WFPDemo.aktiv) o.zeile = `${T('demo')} · ${o.zeile}`; return o; }
  function ortRoh() {
    const w = window.__wfpdf, S = w && w.S, sicht = el => el && !el.hidden && el.getClientRects().length > 0;
    if (sicht(document.querySelector('.scan .scan-kopf, .pro-scanner, #proScanner'))) return { art: 'scanner', zeile: T('ort_scan') };
    if (sicht($('wppStapel'))) return { art: 'stapel', zeile: T('ort_stapel') };
    const dlg = document.querySelector('.dlg-grund .dlg'); if (dlg && /⚙️|Einstellungen|Settings|Настройки|الإعدادات/.test((dlg.querySelector('h2') || {}).textContent || '')) return { art: 'einst', zeile: T('ort_einst') };
    if ($('sc-ed') && $('sc-ed').classList.contains('on') && S && S.doc) {
      const n = (S.doc.pages && S.doc.pages.length) || 0, s = K ? K.sichtbareSeite() : 1;
      return { art: 'dokument', docId: S.doc.id, titel: S.doc.name, seite: s, seiten: n, zeile: `${T('ort_dok')} „${S.doc.name}“ · ${T('seite_von', s, n)}` };
    }
    const o = S && S.aktOrdner && S.aktOrdner !== 'alle' ? (S.ordner || []).find(x => x.id === S.aktOrdner) : null;
    return { art: 'bib', zeile: T('ort_bib') + (o ? ` · ${o.name}` : '') };
  }
  /* Kurze Wege über der Eingabe, je nachdem, wo die Person ist. Mit „…“ füllen sie nur das Feld. Stufe 2 bringt die WPP-Aufträge. */
  const WEGE = {
    de: { bib: ['Gib mir einen Überblick über meine Bibliothek', 'Suche …', 'Schlag für die gewählten Dokumente Name, Datum, Absender und Ordner vor'],
      dokument: ['Fasse diesen Brief zusammen', 'Erkläre mir diese Seite in einfachen Worten', 'Gibt es hier eine Frist?', 'Entwirf eine Antwort als neues PDF', 'Entwirf einen Widerspruch als neues PDF', 'Fülle mit meinen Angaben aus', 'Markiere die wichtigsten Stellen', 'Ordne und drehe die Seiten richtig', 'Fülle die Formularfelder aus', 'Mach Datumsfelder zu Datum-Feldern', 'Schlag Name, Datum, Absender und Ordner vor', 'Übersetze diese Seite ins …'],
      stapel: ['Prüfe die Trennstellen in diesem Stapel'], einst: ['Was kann ich hier einstellen?'], scanner: ['Verbessere das Bild für die Texterkennung'] },
    en: { bib: ['Give me an overview of my library', 'Search …', 'Suggest name, date, sender and folder for the selected documents'],
      dokument: ['Summarise this letter', 'Explain this page in simple words', 'Is there a deadline here?', 'Draft a reply as a new PDF', 'Draft an objection as a new PDF', 'Fill in with my details', 'Highlight the key passages', 'Put the pages in the right order and orientation', 'Fill in the form fields', 'Make date fields into date fields', 'Suggest name, date, sender and folder', 'Translate this page into …'],
      stapel: ['Check the split points in this stack'], einst: ['What can I set here?'], scanner: ['Improve the image for text recognition'] },
    ru: { bib: ['Дай обзор моей библиотеки', 'Найди …', 'Предложи имя, дату, отправителя и папку для выбранных документов'],
      dokument: ['Кратко изложи это письмо', 'Объясни эту страницу простыми словами', 'Есть ли здесь срок?', 'Составь ответ как новый PDF', 'Составь возражение как новый PDF', 'Заполни моими данными', 'Выдели главные места', 'Упорядочь и поверни страницы', 'Заполни поля формы', 'Сделай поля с датой полями даты', 'Предложи имя, дату, отправителя и папку', 'Переведи эту страницу на …'],
      stapel: ['Проверь места разделения в этой стопке'], einst: ['Что здесь можно настроить?'], scanner: ['Улучши изображение для распознавания текста'] },
    ar: { bib: ['أعطني نظرة عامة على مكتبتي', 'ابحث عن …', 'اقترح الاسم والتاريخ والمرسل والمجلد للمستندات المحددة'],
      dokument: ['لخّص هذه الرسالة', 'اشرح لي هذه الصفحة بكلمات بسيطة', 'هل يوجد موعد نهائي هنا؟', 'اكتب ردًا كملف PDF جديد', 'اكتب اعتراضًا كملف PDF جديد', 'املأ ببياناتي', 'ميّز أهم المقاطع', 'رتّب الصفحات ودوّرها بشكل صحيح', 'املأ حقول النموذج', 'حوّل حقول التاريخ إلى حقول تاريخ', 'اقترح الاسم والتاريخ والمرسل والمجلد', 'ترجم هذه الصفحة إلى …'],
      stapel: ['افحص مواضع الفصل في هذه الرزمة'], einst: ['ما الذي يمكنني ضبطه هنا؟'], scanner: ['حسّن الصورة للتعرف على النص'] },
  };
  const verbWeg = () => ({ de: 'Verbesserung: …', en: 'Improvement: …', ru: 'Улучшение: …', ar: 'تحسين: …' })[spr()];

  // ── Laden des Kerns (erst beim ersten Öffnen) ──────────────────────────────────────────────────────────────────────────────
  const kiUrl = () => { const m = document.querySelector('meta[name="wpp-copilot-ki"]'); return m ? new URL(m.content, document.baseURI).href : new URL('native/pro-copilot-ki.mjs', document.baseURI).href; };
  const laden = () => geladen || (geladen = import(kiUrl()).then(m => { K = m.default || window.WPPCopilotKI; if (!K) throw new Error('leer'); return K; }, e => { geladen = null; throw e; }));

  // ── Zeichnen ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const ph = t => esc(t).replace(/⟦[^⟧]{1,40}⟧/g, m => `<mark>${m}</mark>`);
  const anbieter = () => { const e = K.einst.lesen(); return K.anbieter.find(a => a.id === e.anbieter) || K.anbieter[0]; };
  const VERB = { aendern: 'v_aendern', frage: 'v_frage', angaben_lesen: 'v_lesen', seite_lesen: 'v_lesen', dokument_lesen: 'v_lesen', felder_lesen: 'v_lesen', suchen: 'v_suchen', uebersicht: 'v_suchen' };
  const rechnetText = () => Z.rechnet ? T('rechnet', T(VERB[Z.rechnet.schritt] || 'v_frage') + (Z.rechnet.was ? ` ${Z.rechnet.was}` : ''), Math.max(0, Math.round((Date.now() - Z.rechnet.seit) / 1000))) : '';
  const letzteAntwort = () => { for (let i = Z.n.length - 1; i >= 0; i--) { const m = Z.n[i]; if (m.art === 'antwort' && (m.text || m.meldung)) return m.text || m.meldung; } return ''; };

  /* Vorschläge (Klaus 21.12.2026, Foto Handy): KEINE Tabellenkarten. Je Vorschlag EINE kurze Zeile, die Wirkung steht sofort als
     Vorschau in der Ansicht (gestrichelt im Dokument, im Scanner Vorher/Nachher, im Stapel der Spalt). Darunter EINE Leiste
     „Übernehmen · Verwerfen“ und „einzeln ›“ zum Aufklappen. Erst „Übernehmen“ schreibt; Verwerfen nimmt die Vorschau weg. */
  function vorschlaegeHtml(m) {
    const ks = m.karten.map(nr => [nr, G.karte(nr)]).filter(x => x[1]), offen = ks.filter(([, k]) => k.stand === 'offen'), rueck = ks.filter(([, k]) => k.stand === 'erledigt' && k.rueck);
    const stand = k => ({ erledigt: T('erledigt'), verworfen: T('verworfen'), zurueck: T('zurueckgenommen') })[k.stand] || '';
    let h = `<div class="cp-vorschlaege" data-vorschlaege>`;
    for (const [nr, k] of ks) {
      h += `<div class="cp-vline" data-karte="${esc(nr)}" data-art="${esc(k.art)}" data-stand="${esc(k.stand)}">${k.auto && k.stand === 'erledigt' ? `<span class="cp-erl">${esc(T('erl_kurz'))}:</span> ` : ''}<span class="cp-vtext">${esc(k.zeile)}</span>${k.stand !== 'offen' && !(k.auto && k.stand === 'erledigt') ? `<span class="cp-spur">${esc(stand(k))}</span>` : ''}
        ${m.einzeln && k.stand === 'offen' ? `<button class="cp-kb cp-chip" data-c="ja" data-nr="${esc(nr)}" aria-label="${esc(T('uebernehmen'))}" title="${esc(T('uebernehmen'))}">✓</button><button class="cp-kb cp-chip" data-c="nein" data-nr="${esc(nr)}" aria-label="${esc(T('verwerfen'))}" title="${esc(T('verwerfen'))}">✕</button><button class="cp-k hell" data-c="immer" data-nr="${esc(nr)}" title="${esc(T('immer_info'))}" aria-label="${esc(T('immer_info'))}">${esc(T('immer'))}</button>` : ''}
        ${m.einzeln && k.stand === 'erledigt' && k.rueck ? `<button class="cp-k hell" data-c="zurueck" data-nr="${esc(nr)}">${esc(T('rueckgaengig'))}</button>` : ''}
        ${k.neuId ? `<button class="cp-k hell" data-c="neu-oeffnen" data-id="${esc(k.neuId)}">${esc(T('oeffnen'))}</button>` : ''}</div>`;
      if (k.bildVorher && k.bildNachher && (k.stand === 'offen' || (k.auto && k.stand === 'erledigt'))) h += `<div class="cp-vorher-nachher" data-vorher-nachher><figure><img src="${k.bildVorher}" alt="${esc(T('vorher'))}"><figcaption>${esc(T('vorher'))}</figcaption></figure><figure><img src="${k.bildNachher}" alt="${esc(T('nachher'))}"><figcaption>${esc(T('nachher'))}</figcaption></figure></div>`;
    }
    const i = Z.n.indexOf(m);
    if (offen.length) h += `<div class="cp-vleiste" data-vleiste><button class="cp-k" data-c="alle" data-i="${i}">${esc(T('uebernehmen'))}</button><button class="cp-k hell" data-c="alle-weg" data-i="${i}">${esc(T('verwerfen'))}</button>${rueck.length ? `<button class="cp-k hell" data-c="alle-zurueck" data-i="${i}">${esc(T('rueckgaengig'))}</button>` : ''}${ks.length > 1 || rueck.length ? `<button class="cp-k hell" data-c="einzeln" data-i="${i}" aria-expanded="${Boolean(m.einzeln)}">${esc(T('einzeln'))} ${m.einzeln ? '‹' : '›'}</button>` : ''}</div>`;
    else if (rueck.length) h += `<div class="cp-vleiste" data-vleiste>${rueck.every(([, k]) => k.auto) ? '' : `<span class="cp-erl">${esc(T('erledigt'))}</span>`}<button class="cp-k hell" data-c="alle-zurueck" data-i="${i}">${esc(T('rueckgaengig'))}</button>${ks.length > 1 ? `<button class="cp-k hell" data-c="einzeln" data-i="${i}" aria-expanded="${Boolean(m.einzeln)}">${esc(T('einzeln'))} ${m.einzeln ? '‹' : '›'}</button>` : ''}</div>`;
    return h + '</div>';
  }
  /* Vorschau im Dokument: für jeden offenen Vorschlag gestrichelte Rechtecke auf der Seite, mit dem künftigen Inhalt. Gespeichert wird nichts. */
  const TYP_ICO = { text: '📝', datum: '📅', email: '✉️', tel: '📞', url: '🔗', kdnr: '🔢', artnr: '🏷️' };
  function vorschauZeichnen() {
    document.querySelectorAll('.cp-vorschau-ebene').forEach(e => e.remove());
    document.querySelectorAll('.wpp-spalt.cp-vorschau-spalt').forEach(e => e.classList.remove('cp-vorschau-spalt'));
    if (!G) return;
    const S = window.__wfpdf && window.__wfpdf.S, seiten = [...document.querySelectorAll('#seiten .seite')];
    for (const m of Z.n) for (const nr of (m.karten || [])) {
      const k = G.karte(nr), hell = k && k.stand === 'erledigt' && k.hell > Date.now(); if (!k || (k.stand !== 'offen' && !hell) || !k.vorschau) continue;
      if (k.vorschau.stapel != null) { const b = document.querySelector(`#wppStapel [data-spalt="${k.vorschau.stapel}"]`); if (b) b.classList.add('cp-vorschau-spalt'); continue; }
      if (!k.vorschau.rechtecke || !S || !S.doc || S.doc.id !== k.vorschau.docId) continue;
      for (const r of k.vorschau.rechtecke) {
        const el = seiten[r.seite]; if (!el) continue;
        let ebene = el.querySelector(':scope > .cp-vorschau-ebene'); if (!ebene) { ebene = document.createElement('div'); ebene.className = 'cp-vorschau-ebene'; ebene.setAttribute('aria-hidden', 'true'); el.appendChild(ebene); }
        const d = document.createElement('div'); d.className = 'cp-vorschau' + (hell ? ' erledigt' : r.neu ? ' neu' : ''); d.dataset.vorschau = nr; d.dataset.typ = r.typ || '';
        d.style.cssText = `left:${r.x}%;top:${r.y}%;width:${r.w}%;height:${r.h}%`;
        d.textContent = `${TYP_ICO[r.typ] || ''} ${r.text || ''}`.trim(); if (r.typAlt) d.title = `${r.typAlt} → ${r.typ}`;
        if (r.typ === 'druck') { const hoch = el.clientHeight * r.h / 100; d.style.fontSize = hoch / 1.1 + 'px'; d.style.lineHeight = hoch + 'px'; d.style.minWidth = r.w + '%'; /* deckt die alte Zeile ganz */ if (r.winkel) d.style.transform = `rotate(${r.winkel}deg)`; }   // so stünde die Zeile dann da
        ebene.appendChild(d);
      }
    }
  }
  async function vorschauAn(m) { for (const nr of (m.karten || [])) { const k = G.karte(nr); if (k && k.stand === 'offen' && k.vorschau && k.vorschau.scanner) await G.vorschauAn(nr); } vorschauZeichnen(); }
  const WZ_KURZ = {
    felder_vorschlagen: ['Felder', 'fields', 'поля', 'الحقول'], angaben_ausfuellen: ['Meine Angaben', 'my details', 'мои данные', 'بياناتي'],
    textfeld_vorschlagen: ['Textfeld', 'text box', 'текстовое поле', 'مربع نص'], feld_anlegen_vorschlagen: ['neue Felder', 'new fields', 'новые поля', 'حقول جديدة'],
    einordnen_vorschlagen: ['Name und Ordner', 'name and folder', 'имя и папка', 'الاسم والمجلد'], bild_verbessern_vorschlagen: ['Bild verbessern', 'improve image', 'улучшить изображение', 'تحسين الصورة'],
    text_aendern_vorschlagen: ['Gedruckten Text ändern', 'edit printed text', 'изменить печатный текст', 'تعديل النص المطبوع'], notiz_vorschlagen: ['Notiz', 'note', 'заметка', 'ملاحظة'],
    markieren_vorschlagen: ['Markieren', 'highlight', 'выделение', 'تمييز'], pdf_entwerfen: ['neues PDF', 'new PDF', 'новый PDF', 'PDF جديد'],
    termin_vorschlagen: ['Frist', 'deadline', 'срок', 'موعد'], uebersetzung_vorschlagen: ['Übersetzen', 'translate', 'перевод', 'ترجمة'],
    trennstelle_vorschlagen: ['Trennstellen', 'split points', 'места разделения', 'نقاط الفصل'], seiten_ordnen_vorschlagen: ['Seiten ordnen', 'order pages', 'порядок страниц', 'ترتيب الصفحات'],
    seiten_loeschen_vorschlagen: ['Seiten löschen', 'delete pages', 'удалить страницы', 'حذف الصفحات'], zusammenfuehren_vorschlagen: ['Zusammenführen', 'merge', 'объединить', 'دمج'],
  };
  /** Welche Ändern-Werkzeuge gerade selbst laufen und welche fragen – aus der echten Werkzeugliste (Titel auf Deutsch aus der Liste). */
  function leerWerkzeuge() {
    const kurz = x => { const k = WZ_KURZ[x.name]; return k ? k[Math.max(0, SPR.indexOf(spr()))] || k[1] : x.titel; };
    const l = K.werkzeuge.liste().filter(x => x.gruppe === 'vorschlagen'), an = l.filter(x => x.an).map(kurz), aus = l.filter(x => !x.an).map(kurz);
    return '<br>' + (an.length ? esc(T('leer_selbst', an.join(', '))) + ' ' + (aus.length ? esc(T('leer_fragen', aus.join(', '))) : '') : esc(T('leer_alles_fragen'))) + ' ' + esc(T('leer_einst'));
  }
  /** Passt ein Text in ein Eingabefeld (Schrift und Innenabstand des Felds)? */
  let messFlaeche = null;
  function passt(feld, text) {
    if (!feld.clientWidth) return true;
    const st = getComputedStyle(feld), c = messFlaeche || (messFlaeche = document.createElement('canvas').getContext('2d'));
    c.font = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
    return c.measureText(text).width + parseFloat(st.paddingLeft) + parseFloat(st.paddingRight) + 2 <= feld.clientWidth;
  }
  function gespraechHtml() {
    if (!Z.n.length && !Z.rechnet) return `<p class="cp-leer" data-leer>${esc(T('leer'))}${K ? leerWerkzeuge() : ''}</p>`;
    let h = '';
    for (const m of Z.n) {
      if (m.art === 'frage') h += `<div class="cp-frage">${esc(m.text)}</div>`;
      else if (m.art === 'rueckfrage') h += `<div class="cp-rueckfrage" data-rueckfrage><span>${esc(m.text)}</span>${m.offen ? `<div class="cp-kn"><button class="cp-k" data-c="rf-ja">${esc(m.ja)}</button><button class="cp-k hell" data-c="rf-nein">${esc(T('nein'))}</button></div>` : `<span class="cp-spur">${esc(m.antwort ? T('ja') : T('nein'))}</span>`}</div>`;
      else if (m.art === 'info') h += `<div class="cp-spur" data-info>${esc(m.text)}</div>`;
      else {
        if (m.gesperrt && m.gesperrt.length) h += m.gesperrt.map(g => `<div class="cp-spur rot">${esc(T('nicht_gelesen'))}: „${esc(g.titel)}“ – ${esc(g.grund)}</div>`).join('');
        if (m.gelesen && m.gelesen.length) h += `<div class="cp-spur">${esc(T('gelesen'))}: ${esc(m.gelesen.slice(0, 4).join(' · '))}${m.gelesen.length > 4 ? ` +${m.gelesen.length - 4}` : ''}</div>`;
        if (m.text) h += `<div class="cp-antw" data-antwort>${esc(m.text)}</div><div class="cp-kn cp-antw-kn"><button class="cp-kb" data-c="vorlesen" data-i="${Z.n.indexOf(m)}" aria-label="${esc(SP.liestGerade(Z.n.indexOf(m)) ? T('vorlesen_stopp') : T('vorlesen'))}" title="${esc(SP.liestGerade(Z.n.indexOf(m)) ? T('vorlesen_stopp') : T('vorlesen'))}" aria-pressed="${SP.liestGerade(Z.n.indexOf(m))}" ${SP.fuerSprache() ? '' : 'disabled'}>${SP.liestGerade(Z.n.indexOf(m)) ? I.stopp : I.laut}</button><button class="cp-kb" data-c="antwort-kopieren" data-i="${Z.n.indexOf(m)}" aria-label="${esc(T('kopieren'))}" title="${esc(T('kopieren'))}">${I.kopie}</button></div>`;
        if (m.meldung) h += `<div class="cp-antw fehler" data-meldung>${esc(m.meldung)}</div>`;
        if (m.hinweise && m.hinweise.length) h += m.hinweise.map(x => `<div class="cp-spur rot">${esc(x)}</div>`).join('');
        if (m.karten && m.karten.length) h += vorschlaegeHtml(m);
        if (m.fehler) h += `<div class="cp-antw fehler" data-meldung>${esc(m.fehler)}</div>`;
      }
    }
    if (Z.rechnet) h += `<div class="cp-rechnet" data-rechnet><span class="cp-dreh"><i></i><i></i><i></i></span><span id="cp-rechnet-text">${esc(rechnetText())}</span></div>`;
    return h;
  }
  function schluesselTafel() {
    const a = anbieter(), e = K.einst.lesen(), st = Z.schluessel || {};
    const kern = st.da ? `<div class="cp-spur" data-schluessel-da>${esc(T('schl'))}: ${esc(st.ende)}</div>` : '';   // derselbe gilt für die KI-Wege des Kerns
    return `<div class="cp-tafel" data-tafel="schluessel"><h5>${esc(T('s_titel'))}</h5>${kern}
      <form class="cp-form" data-cform="schluessel"><input type="password" name="schluessel" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="API-Schlüssel" placeholder="${esc(T('s_feld'))}">
      <label class="cp-haken"><input type="checkbox" data-pwzeigen><span>${esc(T('s_zeigen'))}</span></label>
      <span class="cp-kn"><a href="${esc(a.schluesselSeite)}" target="_blank" rel="noopener" data-schluessel-seite>${esc(T('s_holen'))}</a><button type="button" class="cp-info" data-c="anleitung" aria-expanded="${Z.anleitung}" aria-label="${esc(T('s_wie'))}" title="${esc(T('s_wie'))}">i</button></span>
      ${Z.anleitung ? `<ol class="cp-anleitung" data-anleitung><li>${esc(T('a1'))}</li><li>${esc(T('a2'))}</li><li>${esc(T('a3'))}</li><li>${esc(T(window.WPPWeb ? 'a4_web' : 'a4'))}</li></ol>` : ''}
      ${a.eu ? '' : `<label class="cp-haken"><input type="checkbox" name="eu" ${e.euOk ? 'checked' : ''}><span>${esc(T('s_eu'))}</span></label>`}
      <div class="cp-kn"><button class="cp-k" type="submit">${esc(T('speichern'))}</button><button class="cp-k hell" type="button" data-c="tafel-zu">${esc(T('abbrechen'))}</button></div>
      <span class="cp-meld" id="cp-meld" role="status">${esc(Z.meld)}</span></form></div>`;
  }
  function einstTafel() {
    const a = anbieter(), e = K.einst.lesen(), st = Z.schluessel || { da: false }, wz = K.werkzeuge.liste();
    return `<div class="cp-tafel" data-tafel="einst"><h5>${esc(T('e_titel'))}</h5>
      <h6>${esc(T('g_maske'))}</h6>
      <button class="cp-ez cp-zeile-knopf" data-c="t-profil"><span>${esc(T('profil_kurz'))}<small>${esc(T('m_verdeckt'))}</small></span><span aria-hidden="true">›</span></button>
      <button class="cp-ez cp-zeile-knopf" data-c="t-wer"><span>${esc(T('wer_kurz'))}</span><span aria-hidden="true">›</span></button>
      <button class="cp-ez cp-zeile-knopf" data-c="t-gesehen"><span>${esc(T('a_jetzt'))} · ${esc(T('gesehen'))}</span><span aria-hidden="true">›</span></button>
      <h6>${esc(T('g_ki'))}</h6>
      <div class="cp-ez"><span>${esc(T('anbieter'))}<small>${esc(a.firma)}${a.eu ? '' : ' · ' + esc(T('kein_eu'))}</small></span><select class="cp-modell" data-cwahl="anbieter" aria-label="${esc(T('anbieter'))}">${K.anbieter.map(x => `<option value="${esc(x.id)}" ${x.id === a.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
      <div class="cp-ez"><label for="cp-modell">${esc(T('modell'))}</label><select id="cp-modell" class="cp-modell" data-cwahl="modell" aria-label="${esc(T('modell'))}">${a.modelle.map(m => `<option value="${esc(m.id)}" ${m.id === e.modell ? 'selected' : ''}>${esc(m.name)} · ${esc(m.hinweis)}</option>`).join('')}</select></div>
      <div class="cp-ez"><span>${esc(T('schl'))}<small data-schluessel-stand>${st.da ? `${esc(st.ende)} · ${esc(st.dauerhaft ? T('bleibt') : T(st.klartextWeb ? 'klartext_web' : 'sitzung'))}` : esc(st.fehler || T('keiner'))}</small><a href="${esc(a.schluesselSeite)}" target="_blank" rel="noopener">${esc(T('s_holen'))}</a></span><span class="cp-kn"><button class="cp-k hell" data-c="schluessel-neu">${esc(st.da ? T('aendern') : T('eintragen'))}</button>${st.zwei ? `<button class="cp-k" data-c="schluessel-zwei">${esc(T('zwei'))}</button>` : ''}${st.da ? `<button class="cp-k hell" data-c="schluessel-weg">${esc(T('entfernen'))}</button>` : ''}</span></div>
      <div class="cp-ez"><span>${esc(T('g_auftrag'))}</span><span><input type="number" min="0.05" max="100" step="0.05" value="${e.grenzen.jeAuftragEur}" data-cgrenze="jeAuftragEur" aria-label="${esc(T('g_auftrag'))} (€)"> €</span></div>
      <div class="cp-ez"><span>${esc(T('g_tag'))}</span><span><input type="number" min="0.05" max="100" step="0.5" value="${e.grenzen.jeTagEur}" data-cgrenze="jeTagEur" aria-label="${esc(T('g_tag'))} (€)"> €</span></div>
      <details ${Z.wzAuf ? 'open' : ''} data-werkzeuge><summary>${esc(T('werkzeuge'))} <small>${wz.filter(x => x.an).length}/${wz.length}</small></summary><p class="cp-spur">${esc(T('wz_info'))}</p>
        ${wz.map((x, i, l) => `${!i || l[i - 1].gruppe !== x.gruppe ? `<h6>${esc(x.gruppeTitel)}</h6>` : ''}<label class="cp-z"><input type="checkbox" data-cwahl="werkzeug" value="${esc(x.name)}" ${x.an ? 'checked' : ''}><span>${esc(x.titel)}</span></label>`).join('')}</details>
      <h6>${esc(T('g_sprache'))}</h6>
      <button class="cp-ez cp-zeile-knopf" data-c="t-sprache" data-mikro-zeile><span>${esc(T('mik_zeile', mikroName()))}</span><span aria-hidden="true">›</span></button>
      <button class="cp-ez cp-zeile-knopf" data-c="t-laut" data-laut-zeile><span>${esc(T('laut'))}<small>${esc(SP.fuerSprache() ? SP.beschreibung() : keineStimme())}</small></span><span aria-hidden="true">›</span></button>
      <h6>${esc(T('g_mehr'))}</h6>
      <div class="cp-ez"><label for="cp-rueck">${esc(T('rueckfragen'))}<small>${esc(T('rueckfragen_wo'))}</small></label><input type="checkbox" id="cp-rueck" data-cwahl="rueckfragen" ${e.rueckfragen ? 'checked' : ''}></div>
      <div class="cp-ez"><label for="cp-knopf-an">${esc(T('knopf_an'))}</label><input type="checkbox" id="cp-knopf-an" data-cwahl="knopf" ${e.knopfAus ? '' : 'checked'}></div>
      <div class="cp-ez"><span>${esc(T('verb'))}<small>${K.verbesserungen.liste().length}</small></span><button class="cp-k hell" data-c="t-verb">${esc(T('ansehen'))}</button></div>
      <div class="cp-kn"><button class="cp-k" data-c="tafel-zu">${esc(T('fertig'))}</button></div></div>`;
  }
  /** Spracherkennung direkt hier (Klaus 22.12.2026): derselbe Kasten wie in den Einstellungen (native-sprache.mjs), nach dem Zeichnen hineingelegt. */
  const spracheTafel = () => `<div class="cp-tafel" data-tafel="sprache"><div data-sprache-platz></div><div class="cp-kn"><button class="cp-k" data-c="tafel-zu">${esc(T('fertig'))}</button></div></div>`;
  const keineStimme = () => (SP.moeglich() ? T('keine_stimme_spr', SP.sprachName(SP.sprache())) : T('keine_stimme'));
  function lautTafel() {
    const e = SP.einst(), st = SP.stimmen(), sprachen = SP.sprachen(), liest = SP.liestGerade(-1);
    const regler = (k, min, max, step) => `<div class="cp-ez"><label for="cp-${k}">${esc(T(k))}</label><span class="cp-kn"><input type="range" id="cp-${k}" min="${min}" max="${max}" step="${step}" value="${e[k]}" data-claut="${k}"><output>${e[k]}</output></span></div>`;
    const wahl = e.sprache && !sprachen.some(([k]) => k === e.sprache) ? [...sprachen, [e.sprache, SP.sprachName(e.sprache)]] : sprachen;
    return `<div class="cp-tafel" data-tafel="laut"><h5>${esc(T('laut'))}</h5>
      ${sprachen.length ? `<div class="cp-ez"><label for="cp-lsprache">${esc(T('l_sprache'))}</label><select id="cp-lsprache" class="cp-modell" data-claut="sprache"><option value="">${esc(T('l_app'))}</option>${wahl.map(([k, n]) => `<option value="${esc(k)}" ${k === e.sprache ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>` : ''}
      ${st.length ? `<div class="cp-ez"><label for="cp-stimme">${esc(T('stimme'))}</label><select id="cp-stimme" class="cp-modell" data-claut="stimme"><option value="">${esc(T('stimme_auto'))}</option>${st.map(v => `<option value="${esc(v.voiceURI)}" ${v.voiceURI === e.stimme ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select></div>
      ${regler('tempo', 0.5, 2, 0.1)}${regler('hoehe', 0.5, 2, 0.1)}${regler('lautst', 0, 1, 0.1)}
      <div class="cp-ez"><label for="cp-autolesen">${esc(T('auto_vorlesen'))}</label><input type="checkbox" id="cp-autolesen" data-claut="auto" ${e.auto ? 'checked' : ''}></div>`
      : `<p class="cp-spur rot" data-keine-stimme>${esc(keineStimme())}</p>`}
      <p class="cp-spur">${esc(T('stimme_lokal'))}</p>
      <div class="cp-kn">${st.length ? `<button class="cp-k hell" data-c="laut-probe" aria-pressed="${liest}">${esc(T(liest ? 'anhalten' : 'probe'))}</button>` : ''}${SP.android() ? `<button class="cp-k hell" data-c="stimme-holen">${esc(T('stimme_holen'))}</button>` : ''}<button class="cp-k" data-c="tafel-zu">${esc(T('fertig'))}</button></div></div>`;
  }
  /** Ausnahmen gelten ab Werk nur im offenen Dokument. */
  const hierDok = () => { const o = ort(); return o.art === 'dokument' ? o.docId : null; };
  /* Profil der Maske (Klaus 22.12.2026): jede Zeile gleich – Haken = wird verdeckt, Text im Feld änderbar, ✕ entfernt. Ohne Haken geht der Wert offen
     hinaus: ab Werk nur in diesem Dokument, auf Tipp immer. Darüber fest, was die Maske von selbst verdeckt. */
  function profilTafel() {
    const hier = hierDok(), l = K.maske.zeilen(hier);
    return `<div class="cp-tafel" data-tafel="profil"><h5>${esc(T('profil'))}</h5>
      <div class="cp-vs" data-von-selbst><div class="cp-vs-kopf"><b>${esc(T('vs_titel'))}</b><button type="button" class="cp-info" data-c="vs-info" aria-expanded="${Boolean(Z.vsInfo)}" aria-label="${esc(T('vs_titel'))}">i</button></div>
      ${Z.vsInfo ? `<p class="cp-spur">${esc(T('vs_info'))}</p>` : ''}<ul>${K.maske.vonSelbst.map(x => `<li><span aria-hidden="true">✓</span> ${esc(T('vs_' + x))}</li>`).join('')}</ul></div>
      <form class="cp-mz" data-cform="profil"><input type="text" name="wert" data-merk="neu" aria-label="${esc(T('m_neu'))}" placeholder="${esc(T('m_neu'))}" autocomplete="off"><button class="cp-k" type="submit">${esc(T('hinzu'))}</button></form>
      <p class="cp-spur">${esc(l.length ? T('m_verdeckt') : T('m_leer'))}</p>
      ${l.map(z => `<div class="cp-mz" data-zeile="${esc(z.id)}" data-an="${z.an}"><input type="checkbox" data-cmaske="haken" ${z.an ? 'checked' : ''} aria-label="${esc(T('m_zeile', z.text))}"><input type="text" data-cmaske="text" data-merk="z-${esc(z.id)}" value="${esc(z.text)}" aria-label="${esc(T('m_wort', z.text))}" autocomplete="off" spellcheck="false">${z.an ? '' : `<button type="button" class="cp-k hell cp-wo" data-c="m-wo" data-wo="${z.wo}" ${hier || z.wo !== 'immer' ? '' : 'disabled'} title="${esc(T(z.wo === 'immer' ? 'm_immer_info' : 'm_hier_info'))}">${esc(T(z.wo === 'immer' ? 'm_immer' : 'm_hier'))}</button>`}<button type="button" class="cp-kb cp-chip" data-c="m-weg" aria-label="${esc(T('entfernen'))}: ${esc(z.text)}" title="${esc(T('entfernen'))}">✕</button>
        ${z.an ? '' : `<small class="cp-offen">${esc(T('m_offen'))}</small>`}${z.gelesen.length ? `<small class="cp-auch">${esc(T('m_auch'))}: ${z.gelesen.map(g => `<span>${esc(g)} <button type="button" data-c="m-auch-weg" data-wert="${esc(g)}" aria-label="${esc(T('entfernen'))}: ${esc(g)}">✕</button></span>`).join(' ')}</small>` : ''}</div>`).join('')}
      <span class="cp-spur">${esc(T('bleibtGeraet'))}</span><div class="cp-kn"><button class="cp-k" data-c="tafel-zu">${esc(T('fertig'))}</button></div></div>`;
  }
  function werTafel() {
    const l = G ? G.werIstWer() : [];
    return `<div class="cp-tafel" data-tafel="wer"><h5>${esc(T('wer'))}</h5>${l.length ? `<p class="cp-spur">${esc(T('m_verdeckt'))}</p>` + l.map(z => `<div class="cp-wz" data-an="${!z.frei}"><label><input type="checkbox" data-cfund="${esc(z.wert)}" ${z.frei ? '' : 'checked'} aria-label="${esc(T('m_zeile', z.wert))}"></label><code class="cp-ph">${esc(z.token)}</code><span>${esc(z.wert)}${z.frei ? ` <small class="cp-offen">${esc(T('m_offen'))}</small>` : ''}</span></div>`).join('') : `<p class="cp-spur">${esc(T('wer_leer'))}</p>`}
      <span class="cp-spur">${esc(T('bleibtGeraet'))}</span><div class="cp-kn"><button class="cp-k" data-c="tafel-zu">${esc(T('fertig'))}</button></div></div>`;
  }
  /* Auge: oben, was jetzt hinausginge (Umfang und Frage durch die Maske, nichts wird gesendet) – jede verdeckte Stelle antippbar („Lesbar lassen“),
     jede offene Ausnahme auch („Verdecken“), markierter Text lässt sich verdecken. Darunter, was schon hinausging. */
  const ANSICHT_MAX = 20000;
  async function vorschauRechnen() {
    const nr = Z.vorNr = (Z.vorNr || 0) + 1; if (!G) G = K.gespraech();
    let v = null; try { v = await G.vorschau($('cp-feld') ? $('cp-feld').value : '', await umfangStuecke(ort())); } catch { v = null; }
    if (nr !== Z.vorNr) return; Z.vor = v || { stuecke: [], wert: () => '' }; if (Z.tafel === 'gesehen') zeichnen();
  }
  function vorschauText(x) {
    return esc(x.text.slice(0, ANSICHT_MAX)).replace(/⟦[^⟧]{1,40}⟧/g, m => `<mark data-c="fund" data-token="${m}" role="button" tabindex="0">${m}</mark>`)
      .replace(/\uE000([^\uE001]*)\uE001/g, (m, w) => `<mark class="offen" data-c="fund" data-wert="${w}" role="button" tabindex="0" title="${esc(T('m_offen'))}">${w}</mark>`).replace(/[\uE000\uE001]/g, '') + (x.text.length > ANSICHT_MAX ? ' …' : '');
  }
  function gesehenTafel() {
    const p = G ? G.gesehen() : [], v = Z.vor, offen = K.modus.lesen() === 'offen', f = Z.fund;
    const gh = t => esc(t).replace(/⟦[^⟧]{1,40}⟧/g, m => `<mark data-c="hinter" data-token="${m}" role="button" tabindex="0">${m}</mark>`);
    return `<div class="cp-tafel" data-tafel="gesehen"><h5>${esc(T('a_jetzt'))}</h5>
      ${offen ? `<p class="cp-spur rot">${esc(T('a_offen'))}</p>` : !v ? `<p class="cp-spur">…</p>` : !v.stuecke.length ? `<p class="cp-spur">${esc(T('a_nichts'))}</p>` : `<p class="cp-spur">${esc(T('a_tipp'))}</p>
      ${v.stuecke.map((x, i) => x.leck ? `<p class="cp-spur rot">${esc(T('a_leck', x.leck))}</p>` : `<div class="cp-gesehen" data-vorschau="${i}">${vorschauText(x)}</div>`).join('')}
      <div class="cp-kn cp-fund" data-fund>${f ? `<span class="${f.an ? '' : 'cp-offen'}">${esc(f.wert)}${f.an ? '' : ' · ' + esc(T('m_offen'))}</span>${f.an ? `<button class="cp-k" data-c="fund-lesbar">${esc(T('a_lesbar'))}</button>` : `${f.docId ? `<button class="cp-k hell cp-wo" data-c="fund-wo" data-wo="${f.immer ? 'immer' : 'hier'}" title="${esc(T(f.immer ? 'm_immer_info' : 'm_hier_info'))}">${esc(T(f.immer ? 'm_immer' : 'm_hier'))}</button>` : ''}<button class="cp-k" data-c="fund-verdecken">${esc(T('a_verdecken'))}</button>`}` : ''}<button class="cp-k hell" data-c="fund-auswahl">${esc(T('a_auswahl'))}</button></div>`}
      <h5>${esc(T('gesehen'))}</h5>${p.length ? p.slice(0, 5).map(x => `<div class="cp-ez"><span>${esc(x.frage.slice(0, 80))}<small>${esc(x.modus === 'maske' ? T('maske') : T('offen'))} · ${esc(K.euro(x.eur))}</small></span></div>
      <div class="cp-gesehen" data-gesehen>${x.schritte.filter(s => s.hinaus).map(s => gh(s.hinaus)).join('\n\n')}</div>`).join('') : `<p class="cp-spur">${esc(T('nichts_hinaus'))}</p>`}
      <div class="cp-kn"><button class="cp-k" data-c="tafel-zu">${esc(T('fertig'))}</button></div></div>`;
  }
  function verbTafel() {
    const l = K.verbesserungen.liste();
    return `<div class="cp-tafel" data-tafel="verb"><h5>${esc(T('verb'))} · ${l.length}</h5>
      ${l.map(x => `<div class="cp-ez"><span>${esc(x.text)}<small>${esc(x.ort)} · ${esc(new Date(x.zeit).toLocaleDateString('de-DE'))}</small></span><button class="cp-k hell" data-c="vb-weg" data-id="${esc(x.id)}" aria-label="${esc(T('entfernen'))}">✕</button></div>`).join('')}
      <span class="cp-spur">${esc(K.verbesserungen.woerter.join(' · '))}</span>
      ${Z.vb ? (Z.vb.ok ? `<textarea class="cp-vb" readonly rows="8" aria-label="${esc(T('verb'))}">${esc(Z.vb.text)}</textarea>` : `<p class="cp-spur rot">${esc(Z.vb.grund)}</p>`) : ''}
      <div class="cp-kn">${l.length ? `<button class="cp-k" data-c="vb-buendeln">${esc(T('buendeln'))}</button>` : ''}${Z.vb && Z.vb.ok ? `<button class="cp-k hell" data-c="vb-kopieren">${esc(T('kopieren'))}</button>` : ''}<button class="cp-k hell" data-c="tafel-zu">${esc(T('fertig'))}</button></div></div>`;
  }
  function kopieHtml() {
    const kp = Z.kopie || {};
    return `<div class="cp-tafel cp-kopie" data-tafel="kopie">
      ${kp.text ? `<h5>${esc(T('k_zwischen'))}</h5><div class="cp-gesehen" id="cp-kopie-text" data-kopie-text>${ph(kp.text)}</div>
        ${kp.zurueckgehalten && kp.zurueckgehalten.length ? `<div class="cp-spur rot">${esc(T('zurueckgehalten'))}: ${esc(kp.zurueckgehalten.join(', '))}</div>` : ''}
        <div class="cp-kn"><button class="cp-k" data-c="kopie-oeffnen" data-url="https://claude.ai/new">Claude</button><button class="cp-k hell" data-c="kopie-oeffnen" data-url="https://chatgpt.com/">ChatGPT</button><button class="cp-k hell" data-c="kopie-oeffnen" data-url="https://gemini.google.com/app">Gemini</button><button class="cp-k hell" data-c="kopie-nur">${esc(T('nur_kopieren'))}</button><button class="cp-k hell" data-c="kopie-datei">${esc(T('als_datei'))}</button></div>
        <h5>${esc(T('k_antwort'))}</h5><textarea id="cp-kopie-antwort" aria-label="${esc(T('k_antwort'))}"></textarea>
        <div class="cp-kn"><button class="cp-k" data-c="kopie-zurueck">${esc(T('k_echt'))}</button><button class="cp-k hell" data-c="kopie-neu">${esc(T('k_neu'))}</button></div>
        ${kp.klar ? `<div class="cp-antw" id="cp-kopie-klar" data-kopie-klar>${esc(kp.klar)}</div>${(kp.hinweise || []).map(x => `<div class="cp-spur rot">${esc(x)}</div>`).join('')}<div class="cp-kn"><button class="cp-k hell" data-c="kopie-klar">${esc(T('kopieren'))}</button>${Z.feld ? `<button class="cp-k hell" data-c="ins-feld">${esc(T('k_ins_feld'))}</button>` : ''}</div>` : ''}`
        : `<p class="cp-leer">${esc(T(K.modus.lesen() === 'maske' ? 'k_leer' : 'k_leer_offen'))}</p>`}
      <span class="cp-meld${kp.gut ? ' gut' : ''}" role="status">${esc(kp.meld || '')}</span></div>`;
  }
  /** Zwei gleiche Namen unterscheidbar: Briefdatum (sonst Tag des Einlesens) und Seitenzahl. */
  function dokZusatz(d) { const b = d.briefkopf && d.briefkopf.datum && d.briefkopf.datum.wert, t = b || d.createdAt || d.updatedAt || '', m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t), n = (d.pages || []).length;
    return [m ? `${m[3]}.${m[2]}.${m[1]}` : String(b || ''), n ? `${n} ${T('seiten_kurz')}` : ''].filter(Boolean).join(' · '); }
  /* Umfang „Seiten …“ (Klaus 22.12.2026: „Mehrere“ hieß für ihn mehrere Seiten): Tippen auf Vorschaubilder oder „1–3, 5“. Gilt für das offene Dokument. */
  function seitenWahl(o) { if (Z.seiten.docId !== o.docId) Z.seiten = { docId: o.docId, nrs: new Set([o.seite]) }; for (const x of Z.seiten.nrs) if (x > o.seiten) Z.seiten.nrs.delete(x); return Z.seiten; }
  function seitenText(nrs) { const l = [...nrs].sort((a, b) => a - b), aus = []; for (let i = 0; i < l.length; i++) { let j = i; while (l[j + 1] === l[j] + 1) j++; aus.push(j > i ? `${l[i]}–${l[j]}` : String(l[i])); i = j; } return aus.join(', '); }
  function seitenLesen(t, n) { const s = new Set(); for (const m of String(t).matchAll(/(\d+)(?:\s*(?:-|–|—|bis)\s*(\d+))?/g)) { const a = Math.max(1, +m[1]), b = Math.min(n, +(m[2] || m[1])); for (let i = a; i <= b; i++) s.add(i); } return s; }
  const SB = new Map(); let sbLauf = 0;
  const seitenBild = (id, nr) => { const u = SB.get(`${id}:${nr}`); return u ? `src="${u}"` : ''; };
  async function seitenBilder(o) {
    const lauf = ++sbLauf, S = window.__wfpdf && window.__wfpdf.S; if (!S || !S.pdf || !S.doc || S.doc.id !== o.docId) return;
    if (SB.pdf !== S.pdf) { SB.clear(); SB.pdf = S.pdf; }
    for (let nr = 1; nr <= Math.min(o.seiten, 200); nr++) { if (lauf !== sbLauf || !Z.umfangAuf || Z.umfang !== 'seiten') return; const k = `${o.docId}:${nr}`; if (SB.has(k)) continue;
      try { const pg = await S.pdf.getPage(nr), v1 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: 88 / v1.width }), c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
        await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; SB.set(k, c.toDataURL('image/jpeg', 0.7)); c.width = c.height = 0; } catch { return; }
      const b = document.querySelector(`#cp [data-sb="${nr}"]`); if (b) b.src = SB.get(k); }
  }
  function seitenZeigen(o) { const w = seitenWahl(o); document.querySelectorAll('#cp [data-c="s-um"]').forEach(b => b.setAttribute('aria-pressed', String(w.nrs.has(+b.dataset.nr)))); const c = document.querySelector('#cp .cp-umfang-chip'); if (c) c.firstChild.data = umfangChip(o); }
  const umfangChip = o => { const u = umfangJetzt(o) || Z.umfang; return u === 'seiten' && o.art === 'dokument' ? `${T('seiten_kurz')} ${seitenText(seitenWahl(o).nrs) || '–'}` : u === 'mehrere' && Z.mehr.size ? `${T('u_mehrere').replace(/\s*…/, '')} ${Z.mehr.size}` : T('u_' + u); };
  function umfangHtml(o) {
    const dok = o.art === 'dokument', w = window.__wfpdf, docs = (w && w.S && w.S.docs) || [];
    const knopf = (u, an) => `<button role="menuitemradio" data-c="u-${u}" data-u="${u}" aria-checked="${Z.umfang === u}" aria-pressed="${Z.umfang === u}" ${an ? '' : 'disabled'} title="${esc(an ? T('u_' + u) : u === 'auswahl' ? T('keine_auswahl') : T('kein_dok'))}">${esc(T('u_' + u))}</button>`;
    let h = `<div class="cp-umfang" role="menu" aria-label="${esc(T('umfang'))}" data-umfang-menue>${knopf('seite', dok)}${knopf('seiten', dok)}${knopf('auswahl', Boolean(Z.auswahl))}${knopf('dokument', dok)}${knopf('mehrere', docs.length > 0)}${dok && Z.weg === 'direkt' ? `<button role="menuitem" data-c="seitenbild" title="${esc(T('bildhinweis'))}">${esc(T('seitenbild'))}</button>` : ''}`;
    if (Z.umfang === 'mehrere') h += `<div class="cp-dokwahl" aria-label="${esc(T('mehr_wahl'))}" data-dokwahl>${docs.slice(0, 300).map(d => `<label><input type="checkbox" data-cmehr="${esc(d.id)}" ${Z.mehr.has(d.id) ? 'checked' : ''}><span>${esc(d.name)}</span><small>${esc(dokZusatz(d))}</small></label>`).join('')}</div>`;
    if (Z.umfang === 'seiten' && dok) { const w2 = seitenWahl(o); h += `<div class="cp-seitenwahl" data-seitenwahl><input type="text" id="cp-seiten-text" data-merk="seiten" inputmode="numeric" value="${esc(seitenText(w2.nrs))}" aria-label="${esc(T('seiten_wahl'))}" placeholder="${esc(T('seiten_wahl'))}" autocomplete="off"><div class="cp-sb-reihe">${Array.from({ length: o.seiten }, (_, i) => `<button type="button" class="cp-sb" data-c="s-um" data-nr="${i + 1}" aria-pressed="${w2.nrs.has(i + 1)}" aria-label="${esc(T('u_seite'))} ${i + 1}"><img alt="" data-sb="${i + 1}" ${seitenBild(o.docId, i + 1)}><span>${i + 1}</span></button>`).join('')}</div></div>`; }
    return h + '</div>';
  }
  /* Umfang, der wirklich gilt: was gewählt ist, wenn es geht – sonst ohne Umfang. */
  function umfangJetzt(o) {
    if (Z.umfang === 'auswahl' && Z.auswahl) return 'auswahl';
    if ((Z.umfang === 'seite' || Z.umfang === 'dokument') && o.art === 'dokument') return Z.umfang;
    if (Z.umfang === 'mehrere' && Z.mehr.size) return 'mehrere';
    if (Z.umfang === 'seiten' && o.art === 'dokument' && seitenWahl(o).nrs.size) return 'seiten';
    return '';
  }
  /* Neu zeichnen tauscht die Knöpfe aus. Liegt gerade ein Finger oder die Maustaste im Fenster, wartet es bis nach dem Tipp (höchstens DRUCK_MS),
     sonst träfe der Tipp einen Knopf, den es nicht mehr gibt, und ginge verloren (Fund B5, 22.12.2026). */
  const DRUCK_MS = 1500; let druck = null;
  function druckEnde() { if (!druck) return; const d = druck; druck = null; clearTimeout(d.frist); clearTimeout(d.uhr); if (d.offen) zeichnen(); }
  function druckBinden(o) {
    o.addEventListener('pointerdown', ev => { if (druck) druckEnde(); druck = { id: ev.pointerId, offen: false, frist: setTimeout(druckEnde, DRUCK_MS), uhr: 0 }; }, true);
    // der Klick kommt gleich nach dem Loslassen; seine Aufgabe zeichnet selbst
    o.addEventListener('click', () => { if (!druck) return; const offen = druck.offen; clearTimeout(druck.frist); clearTimeout(druck.uhr); druck = null; if (offen) setTimeout(zeichnen, 0); }, true);
    for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, ev => { if (druck && ev.pointerId === druck.id) { clearTimeout(druck.uhr); druck.uhr = setTimeout(druckEnde, 80); } }, true);
  }
  function zeichnen() {
    if (druck) { druck.offen = true; return; }
    const o = $('cp'); if (!o) return;
    const kl = Z.groesse === 'klein', off = ort(), k = K, modus = k ? k.modus.lesen() : 'maske', e = k ? k.einst.lesen() : null, a = k ? anbieter() : null;
    o.className = `cp ${Z.groesse}`; o.dataset.groesse = Z.groesse; o.setAttribute('dir', spr() === 'ar' ? 'rtl' : 'ltr'); o.setAttribute('lang', spr()); o.setAttribute('aria-label', T('titel'));
    $('cp-kopf').title = Z.groesse === 'voll' ? '' : T('griff');
    $('cp-kopf').innerHTML = `<b>${esc(T('titel'))}</b><span class="cp-ort" id="cp-ort">${esc(off.zeile)}</span><span class="cp-r">
      <button type="button" class="cp-kb" data-c="g-klein" aria-label="${esc(T('klein'))}" title="${esc(T('klein'))}" aria-pressed="${kl}">${I.min}</button><button type="button" class="cp-kb" data-c="g-normal" aria-label="${esc(T('normal'))}" title="${esc(T('normal'))}" aria-pressed="${Z.groesse === 'normal'}">${I.norm}</button><button type="button" class="cp-kb" data-c="g-voll" aria-label="${esc(T('voll'))}" title="${esc(T('voll'))}" aria-pressed="${Z.groesse === 'voll'}">${I.voll}</button><button type="button" class="cp-kb" data-c="zu" aria-label="${esc(T('zu'))}" title="${esc(T('zu'))}">${I.zu}</button></span>`;
    let h = '';
    if (!k) h = `<p class="cp-leer">${esc(T('laedt'))}</p>`;
    else if (kl) h = `<button class="cp-stand" data-c="g-normal" id="cp-stand">${Z.rechnet ? '<span class="cp-dreh"><i></i><i></i><i></i></span>' : ''}<span id="cp-stand-text">${esc(Z.rechnet ? rechnetText() : (letzteAntwort() || T('bereit')))}</span>›</button>`;
    else {
      // EINE Zeile unter dem Kopf (Klaus 21.12.2026, Foto Handy): nur Symbole/Chips, Name in aria-label und title.
      const wegName = Z.weg === 'direkt' ? T('direkt') : T('kopie'), maskeAn = modus === 'maske', u = umfangJetzt(off) || Z.umfang;
      h = `<div class="cp-leiste" data-leiste role="toolbar" aria-label="${esc(T('titel'))}">
        <button class="cp-kb cp-chip" data-c="weg-um" data-weg="${Z.weg}" aria-label="${esc(T('weg_name', wegName))}" title="${esc(T('weg_name', wegName))}">${Z.weg === 'direkt' ? '<span aria-hidden="true">✦</span>' : I.kopie}</button>
        <button class="cp-kb cp-chip cp-maske" data-c="maske-um" data-modus="${modus}" aria-pressed="${maskeAn}" aria-label="${esc(maskeAn ? T('maske_an') : T('maske_aus'))}" title="${esc(maskeAn ? T('maske_an') : T('maske_aus'))}">${I.schild}${maskeAn ? '' : `<span>${esc(T('offen'))}?</span>`}</button>
        <button class="cp-chip cp-umfang-chip" data-c="umfang-menue" aria-haspopup="menu" aria-expanded="${Boolean(Z.umfangAuf)}" aria-label="${esc(T('umfang'))}: ${esc(umfangChip(off))}" title="${esc(T('umfang'))}">${esc(umfangChip(off))}<span aria-hidden="true"> ▾</span></button>
        <button class="cp-kb cp-chip" data-c="t-gesehen" aria-label="${esc(T('a_jetzt'))} · ${esc(T('gesehen'))}" title="${esc(T('a_jetzt'))} · ${esc(T('gesehen'))}" aria-pressed="${Z.tafel === 'gesehen'}">${I.auge}</button>
        ${Z.weg === 'direkt' && off && off.art === 'dokument' && Z.personen.length > 1 ? (() => { const p = Z.personen.find(x => x.id === Z.person) || Z.personen.find(x => x.ich) || Z.personen[0]; return `<button class="cp-chip cp-person" data-c="person-um" data-person="${esc(p.id)}" aria-label="${esc(T('person_fuer', p.name))}" title="${esc(T('person_fuer', p.name))}"><span aria-hidden="true">👤</span> ${esc(p.vorname || p.name)}</button>`; })() : ''}
        <span class="cp-leiste-luft"></span>
        ${Z.weg === 'direkt' && Z.n.length ? `<button class="cp-kb cp-chip" data-c="neu" aria-label="${esc(T('neu'))}" title="${esc(T('neu'))}">${I.neu}</button>` : ''}
        <button class="cp-kb cp-chip" data-c="t-einst" aria-label="${esc(T('einst'))}" title="${esc(T('einst'))}" aria-pressed="${Z.tafel === 'einst'}">${I.rad}</button></div>`;
      if (Z.umfangAuf && !Z.tafel) h += umfangHtml(off);
      if (Z.tafel === 'schluessel') h += schluesselTafel();
      else if (Z.tafel === 'einst') h += einstTafel();
      else if (Z.tafel === 'profil') h += profilTafel();
      else if (Z.tafel === 'wer') h += werTafel();
      else if (Z.tafel === 'gesehen') h += gesehenTafel();
      else if (Z.tafel === 'verb') h += verbTafel();
      else if (Z.tafel === 'laut') h += lautTafel();
      else if (Z.tafel === 'sprache') h += spracheTafel();
      else if (Z.weg === 'kopie') h += kopieHtml();
      else {
        h += `<div class="cp-gespraech" id="cp-gespraech" aria-live="polite">${gespraechHtml()}</div>`;
        h += `<div class="cp-wege">${[...((WEGE[spr()] || WEGE.de)[off.art] || []), verbWeg()].map(w => `<button data-c="weg" data-text="${esc(w)}">${esc(w)}</button>`).join('')}</div>`;
      }
    }
    /* Umzeichnen nimmt das Feld mit dem Fokus weg. Verschwindet es einfach, geht am Tablet die Tastatur ohne Abmeldung zu und das Fenster springt
       (dunkle Linie quer im DeX-Fenster, Klaus 22.12.2026): dasselbe Feld bekommt Fokus und Schreibstelle zurück, sonst wird es vorher abgemeldet. */
    const alt = document.activeElement, drin = alt && $('cp-mitte').contains(alt) && /^(INPUT|TEXTAREA)$/.test(alt.tagName) ? { merk: alt.dataset.merk || alt.id, wert: alt.value, a: alt.type === 'text' ? alt.selectionStart : null } : null;
    const roll = Z.tafel && Z.tafelVorher === Z.tafel ? ($('cp-mitte').querySelector('.cp-tafel') || {}).scrollTop || 0 : 0; Z.tafelVorher = Z.tafel;
    if (drin && !(drin.merk && h.includes(`="${esc(drin.merk)}"`))) alt.blur();
    $('cp-mitte').innerHTML = h;
    if (Z.tafel === 'sprache' && !kl) { const p = $('cp-mitte').querySelector('[data-sprache-platz]'); if (p && !window.WPPSprache?.zeigeIn?.(p)) p.innerHTML = `<p class="cp-spur">${esc(T('kein_mik'))}</p>`; }
    if (roll) { const t2 = $('cp-mitte').querySelector('.cp-tafel'); if (t2) t2.scrollTop = roll; }
    if (drin && drin.merk) { const n = [...$('cp-mitte').querySelectorAll('input, textarea')].find(x => (x.dataset.merk || x.id) === drin.merk); if (n) { n.focus({ preventScroll: true }); if (drin.a != null && n.type === 'text') { try { n.setSelectionRange(drin.a, drin.a); } catch { /* ohne Schreibstelle */ } } } }
    // In den Einstellungen gibt es nichts zu fragen: Eingabezeile weg
    { const e = document.querySelector('#cp .cp-eing'); if (e) { const weg = ['einst', 'profil', 'wer', 'verb', 'laut', 'sprache'].includes(Z.tafel) && !kl; if (weg && e.contains(document.activeElement)) document.activeElement.blur(); e.hidden = weg; } }
    const sk = $('cp-senden'); if (sk) { sk.className = 'cp-s' + (Z.rechnet ? ' halt' : ''); sk.innerHTML = Z.rechnet ? I.halt : I.send; sk.setAttribute('aria-label', Z.rechnet ? T('halt') : T('senden')); sk.title = sk.getAttribute('aria-label'); }
    const feld = $('cp-feld'); if (feld) { feld.placeholder = passt(feld, T('feld')) ? T('feld') : T('feld_kurz'); feld.setAttribute('aria-label', T('feld')); }   // 360 px: kurzer Platzhalter, nie abgeschnitten
    const kl2 = $('cp-klammer'); if (kl2) { kl2.hidden = Z.weg !== 'direkt' || kl; kl2.setAttribute('aria-label', T('bild')); kl2.title = T('bild'); }
    const fuss = $('cp-fuss'); fuss.hidden = kl || !k || Z.weg !== 'direkt';
    if (k && !kl) { const t = k.tag(); const lz = Z.n.filter(m => m.art === 'antwort' && m.eurText).pop();
      fuss.innerHTML = `<span data-kosten-auftrag>${esc(T('auftrag'))}: ${esc(lz ? lz.eurText : k.euro(0))}</span><span data-kosten-tag>${esc(T('heute'))}: ${esc(k.euro(t.eur))}</span><span>${esc(T('grenze'))}: ${esc(k.euroGrenze(e.grenzen.jeAuftragEur))}</span>`; }
    const g = $('cp-gespraech'); if (g) g.scrollTop = g.scrollHeight;
    bilderZeichnen(); lage();
  }
  async function bildLesen(f) { const bm = await createImageBitmap(f); const s = Math.min(1, 1568 / Math.max(bm.width, bm.height)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bm.width * s)); c.height = Math.max(1, Math.round(bm.height * s)); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); if (bm.close) bm.close();
    const url = c.toDataURL('image/jpeg', 0.85); return { typ: 'image/jpeg', daten: url.slice(url.indexOf(',') + 1), url }; }
  /* „Diese Seite als Bild“ (Q4): nur auf ausdrücklichen Tipp. Die sichtbare Seite, auf 1568 px neu gezeichnet – geht UNVERDECKT hinaus (Hinweis). */
  async function seiteAlsBild() {
    const o = ort(); if (o.art !== 'dokument') return;
    if (Z.bilder.length >= 4) { toast(T('max_bilder')); return; }
    const bytes = await window.WFP.DB.getFile(o.docId); const pdf = await window.pdfjsLib.getDocument({ data: bytes.slice(0) }).promise;
    try { const page = await pdf.getPage(o.seite), v1 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: 1568 / Math.max(v1.width, v1.height) });
      const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: x, viewport: vp }).promise; const url = c.toDataURL('image/jpeg', 0.85); c.width = c.height = 0;
      Z.bilder.push({ typ: 'image/jpeg', daten: url.slice(url.indexOf(',') + 1), url }); } finally { try { pdf.destroy(); } catch { /* zu */ } }
  }
  async function bilderDazu(dateien) {
    const frei = 4 - Z.bilder.length; if (frei <= 0) { toast(T('max_bilder')); return; }
    for (const f of [...dateien].slice(0, frei)) { try { Z.bilder.push(await bildLesen(f)); } catch { /* Bild unlesbar */ } }
    if (dateien.length > frei) toast(T('max_bilder'));
    if (Z.groesse === 'klein') Z.groesse = 'normal'; zeichnen(); }
  function bilderZeichnen() { const b = $('cp-bilder'); if (!b) return; const zeig = Z.bilder.length && Z.weg === 'direkt' && Z.groesse !== 'klein'; b.hidden = !zeig;
    b.innerHTML = !zeig ? '' : Z.bilder.map((x, i) => `<span class="cp-bild"><img src="${x.url}" alt="${i + 1}"><button data-c="bild-weg" data-i="${i}" aria-label="${esc(T('entfernen'))} ${i + 1}">✕</button></span>`).join('') + `<span class="cp-bildhinweis">${esc(T('bildhinweis'))}</span>`; }

  /* Platz: klein und normal lassen sich verschieben; Kopf oben und Eingabezeile unten bleiben immer im Bild (Private Akte 02.12.2026). */
  function untenFrei() { let m = document.querySelector('.cp-unten-mass'); if (!m) { m = document.createElement('div'); m.className = 'cp-unten-mass'; m.setAttribute('aria-hidden', 'true'); document.body.appendChild(m); } return m.getBoundingClientRect().height || 0; }
  function lage() {
    const o = $('cp'); if (!o) return;
    if (Z.groesse === 'voll') { o.style.transform = ''; o.style.width = ''; o.style.height = ''; return; }
    const breit = matchMedia('(min-width:900px)').matches;
    o.style.width = breit && Z.w ? Z.w + 'px' : ''; o.style.height = breit && Z.h && Z.groesse === 'normal' ? Z.h + 'px' : '';
    o.style.transform = 'translate(0,0)';
    const r = o.getBoundingClientRect();
    const x = Math.min(Math.max(Z.x, 72 - r.right), innerWidth - 72 - r.left), y = Math.min(Math.max(Z.y, 4 - r.top), innerHeight - 4 - untenFrei() - r.bottom);
    o.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
  }
  function bauen() {
    if ($('cp')) return;
    const o = document.createElement('section'); o.id = 'cp'; o.className = 'cp'; o.setAttribute('role', 'dialog'); o.hidden = true;
    o.innerHTML = `<div class="cp-kopf" id="cp-kopf"></div><div id="cp-mitte" style="display:contents"></div>
      <div class="cp-bilder" id="cp-bilder" hidden></div>
      <div class="cp-eing"><button type="button" class="cp-m" id="cp-klammer" data-c="bild">${I.klammer}</button><input type="file" id="cp-bilddatei" accept="image/*" multiple hidden><textarea id="cp-feld" rows="1"></textarea><button type="button" class="cp-m" id="cp-mikro">${I.mik}</button><button type="button" class="cp-s" id="cp-senden" data-c="senden">${I.send}</button></div>
      <div class="cp-fuss" id="cp-fuss"></div>`;
    document.body.appendChild(o);
    druckBinden(o);
    o.addEventListener('pointerdown', ev => { if (ev.target.closest('[data-c="fund-auswahl"]')) ev.preventDefault(); });   // die Markierung im Text bleibt stehen
    o.addEventListener('click', klick); o.addEventListener('change', wechsel); o.addEventListener('submit', absenden); o.addEventListener('input', laufend); o.addEventListener('change', laufend);
    mikroAnhaengen();
    o.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !Z.rechnet) { ev.stopPropagation(); zu(); } if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches && ev.target.matches('mark[data-c]')) { ev.preventDefault(); ev.target.click(); } });
    $('cp-feld').addEventListener('paste', ev => { const f = [...(ev.clipboardData ? ev.clipboardData.files : [])].filter(x => /^image\//.test(x.type)); if (f.length && Z.weg === 'direkt') { ev.preventDefault(); bilderDazu(f); } });
    o.addEventListener('dragover', ev => { if (ev.dataTransfer && [...ev.dataTransfer.types].includes('Files')) ev.preventDefault(); });
    o.addEventListener('drop', ev => { const f = [...(ev.dataTransfer ? ev.dataTransfer.files : [])].filter(x => /^image\//.test(x.type)); if (f.length) { ev.preventDefault(); ev.stopPropagation(); bilderDazu(f); } });
    $('cp-feld').addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing && matchMedia('(pointer:fine)').matches) { ev.preventDefault(); senden(); } });
    $('cp-feld').addEventListener('input', ev => { const f = ev.target; f.style.height = 'auto'; f.style.height = Math.min(f.scrollHeight, 128) + 'px'; });
    const kopf = $('cp-kopf'); let zug = null, zuletzt = 0;
    kopf.addEventListener('pointerdown', ev => { if (ev.target.closest('button') || Z.groesse === 'voll' || (ev.pointerType === 'mouse' && ev.button !== 0)) return; zug = { id: ev.pointerId, sx: ev.clientX, sy: ev.clientY, x: Z.x, y: Z.y }; try { kopf.setPointerCapture(ev.pointerId); } catch { /* ohne Fang */ } });
    kopf.addEventListener('pointermove', ev => { if (!zug || zug.id !== ev.pointerId) return; Z.x = zug.x + ev.clientX - zug.sx; Z.y = zug.y + ev.clientY - zug.sy; lage(); });
    const los = ev => { if (!zug) return; const weit = Math.hypot(ev.clientX - zug.sx, ev.clientY - zug.sy) > 6; zug = null;
      if (!weit) { if (Date.now() - zuletzt < 350) { Z.x = 0; Z.y = 0; lage(); } zuletzt = Date.now(); }
      const m = /translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec($('cp').style.transform); if (m) { Z.x = +m[1]; Z.y = +m[2]; } merken(); };
    kopf.addEventListener('pointerup', los); kopf.addEventListener('pointercancel', los);
    kopf.addEventListener('dblclick', ev => { if (ev.target.closest('button') || Z.groesse === 'voll') return; Z.x = 0; Z.y = 0; lage(); merken(); });
    // Gezogenes Maß (breite Fenster, „normal“): gemerkt; kleiner als 230 px hoch = „klein“.
    if (window.ResizeObserver) { let t = 0; new ResizeObserver(() => { if (!Z.auf || Z.groesse !== 'normal' || !matchMedia('(min-width:900px)').matches) return; clearTimeout(t); t = setTimeout(() => {
      const r = o.getBoundingClientRect(); if (r.height <= 0) return; if (r.height < 230) { Z.h = 0; groesse('klein'); return; }
      if (Math.abs(r.width - (Z.w || r.width)) > 2 || Math.abs(r.height - (Z.h || r.height)) > 2 || (!Z.w && o.style.width === '' && Math.abs(r.width - 440) > 2)) { if (o.style.width || o.style.height || Z.w) { Z.w = Math.round(r.width); Z.h = Math.round(r.height); merken(); } } }, 150); }).observe(o); }
    addEventListener('resize', () => { lage(); knopfEinpassen(); });
  }
  function groesse(g) { Z.groesse = g; merken(); zeichnen(); }

  // ── Öffnen, Schließen, Knopf ───────────────────────────────────────────────────────────────────────────────────────────────
  /* opt: { umfang: 'seite'|'auswahl'|'dokument'|'mehrere', docIds: [], text: '…', feld: Element } – für die Einstiege „KI ✦“ (Werkzeugleiste)
     und „Mit KI ✦“ (Bibliothek): vorgewählter Umfang, vorbefülltes Feld, Ergebnis zurück ins aufrufende Feld. */
  // „Meine Angaben“: nur Kennung und Name für den Chip (Werte bleiben in native-angaben.js).
  async function personenLaden() { const A = window.WPPAngaben; if (!A) return; try { const d = await A.lesen(); const vorher = JSON.stringify(Z.personen); Z.personen = d.personen.map(p => ({ id: p.id, name: A.personName(p), vorname: p.vorname, ich: p.rolle === 'ich' })); if (Z.auf && vorher !== JSON.stringify(Z.personen)) zeichnen(); } catch { Z.personen = []; } }
  window.addEventListener('wpp:angaben', () => personenLaden());
  // Schnelle Copilot-Änderungen öffnen das Dokument neu, während pdf.js noch zeichnet; pdf.js bricht dann ab und meldet das als
  // unbehandeltes RenderingCancelledException (Abnahme 2). Gewollt und harmlos – nur genau diese Meldung wird abgefangen.
  const abgebrochenesZeichnen = (e) => !!e && (e.name === 'RenderingCancelledException' || /^Rendering cancelled/.test(String(e.message || '')));
  window.addEventListener('unhandledrejection', (ev) => { if (abgebrochenesZeichnen(ev.reason)) ev.preventDefault(); });
  // Der Kern fängt das Abbrechen in seiteRendern selbst und schreibt es mit console.error(e) – genau diese eine Meldung bleibt still.
  { const konsoleFehler = console.error; console.error = function (...a) { if (a.length === 1 && abgebrochenesZeichnen(a[0])) return; return konsoleFehler.apply(this, a); }; }
  /* Abschnitt „Copilot ✦“ in den Einstellungen der App (Liste aus native-einstellungen.js): ein Knopf, der die Einstellungen des
     Copilots öffnet (Schlüssel, Modell, Grenzen, Werkzeuge, Lautsprecher). Die Einstellungen selbst bleiben im Copilot (⚙). */
  const EK = { titel: ['Copilot ✦', 'Copilot ✦', 'Copilot ✦', 'Copilot ✦'], knopf: ['Einstellungen des Copilots öffnen', 'Open Copilot settings', 'Открыть настройки Copilot', 'فتح إعدادات Copilot'],
    info: ['Schlüssel, Modell, Kostengrenzen, Werkzeuge (selbst ausführen oder fragen) und Lautsprecher stellst du im Copilot unter ⚙ ein.', 'Key, model, cost limits, tools (do it or ask) and speaker are set in Copilot under ⚙.', 'Ключ, модель, лимиты, инструменты и динамик настраиваются в Copilot под ⚙.', 'المفتاح والنموذج وحدود التكلفة والأدوات والسماعة تُضبط في Copilot تحت ⚙.'] };
  let kastenCp = null;
  function cpKastenEinsetzen() {
    const nach = document.getElementById('wppTexterkennung') || document.getElementById('wppSprache') || (document.getElementById('stSicherung') || {}).parentElement;
    if (!nach || document.getElementById('wppCopilotEinst') || !window.ProBedienung) return;
    if (!kastenCp || kastenCp.lang !== document.documentElement.lang) {   // nach einem Sprachwechsel neu
      const i = ['de', 'en', 'ru', 'ar'].indexOf(spr()), w = k => EK[k][i < 0 ? 1 : i];
      kastenCp = { ...window.ProBedienung.kasten('copilot', w('titel'), { erklaerung: w('info') }), lang: document.documentElement.lang };
      kastenCp.element.id = 'wppCopilotEinst'; kastenCp.element.dataset.keinUe = '';
      kastenCp.rumpf.innerHTML = `<button type="button" class="knopf" data-cp-einst-auf>${esc(w('knopf'))} ›</button>`;
      kastenCp.element.addEventListener('click', ev => { if (!ev.target.closest('[data-cp-einst-auf]')) return; auf({ tafel: 'einst' }); });   // der Copilot liegt über allem, die Einstellungen der App bleiben offen
    }
    nach.after(kastenCp.element);
  }
  new MutationObserver(cpKastenEinsetzen).observe(document.documentElement, { childList: true, subtree: true });
  async function auf(opt = {}) {
    merkeAuswahl();
    if (opt.umfang && ['seite', 'auswahl', 'dokument', 'mehrere', 'seiten'].includes(opt.umfang)) Z.umfang = opt.umfang;
    if (Array.isArray(opt.docIds) && opt.docIds.length) { Z.mehr = new Set(opt.docIds.slice(0, 12)); Z.umfang = 'mehrere'; }
    else if (Z.umfang === 'mehrere' && !Z.mehr.size) { const w = window.__wfpdf; const sel = w && w.dlg && w.dlg.WAHL; if (sel && sel.size) Z.mehr = new Set([...sel].slice(0, 12)); }
    Z.feld = opt.feld || null;
    personenLaden();
    SP.laden();   // Android: welche Stimmen liegen auf dem Gerät?
    bauen(); Z.auf = true; $('cp').hidden = false; knopfZeichnen(); zeichnen();
    if (typeof opt.text === 'string') { const f = $('cp-feld'); f.value = opt.text; }
    if (opt.tafel === 'einst') { try { await laden(); } catch { return; } Z.schluessel = await K.schluessel.stand(); Z.tafel = 'einst'; if (Z.groesse === 'klein') Z.groesse = 'normal'; zeichnen(); }
    try { await laden(); } catch (err) { $('cp-mitte').innerHTML = `<p class="cp-leer">${esc(T('ki_fehlt'))}</p>`; return; }
    if (!G) G = K.gespraech();
    Z.schluessel = await K.schluessel.stand();
    if (Z.weg === 'direkt' && !bereit() && !Z.tafel) Z.tafel = 'schluessel';
    zeichnen();
    setTimeout(() => { const f = $('cp-feld'); if (f && Z.auf && !Z.tafel && matchMedia('(pointer:fine)').matches && !/Android/i.test(navigator.userAgent)) f.focus(); }, 0);   // nie von selbst am Tablet: DeX meldet „pointer:fine“, der Fokus holte die Tastatur
  }
  const bereit = () => { const e = K.einst.lesen(), a = anbieter(); return Boolean(Z.schluessel && Z.schluessel.da && (a.eu || e.euOk)); };
  function zu() { Z.auf = false; const o = $('cp'); if (o) o.hidden = true; if (window.WPPCopilotSprache) window.WPPCopilotSprache.aus(); knopfZeichnen(); const b = $('cp-stern'); if (b && !b.hidden) b.focus({ preventScroll: true }); }
  /* Markierter Text: beim Öffnen und laufend gemerkt (ein Tipp auf ✦ hebt die Markierung am Handy oft auf). */
  function merkeAuswahl() { try { const s = String(getSelection() || '').trim(); const node = getSelection().anchorNode; if (s.length >= 2 && !(node && node.parentElement && node.parentElement.closest('#cp'))) Z.auswahl = s; } catch { /* ohne Auswahl */ } }
  document.addEventListener('selectionchange', () => { merkeAuswahl(); });

  let knopfLage = lies(KNOPF);
  /** Bibliothek, jede Breite (Klaus 22.12.2026: „⋯“ ganz rechts, ✦ unten rechts): ✦ darf keinen Knopf einer Zeile verdecken. Steht die Seite, rückt es in die
      nächste Lücke zwischen zwei Zeilen (meist unter einer halben Zeile; ganz unten am Rand, wo es nicht tiefer kann, etwas mehr); während des Rollens bleibt es, wo es ist. Gilt auch, wo es hingezogen wurde. */
  const KEIN = { x: 0, y: 0 }; let rollt = 0, versatz = KEIN;
  function inDieLuecke(b) {
    if (!document.querySelector('#sc-bib.on') || b.dataset.fasst) return KEIN;
    const r = b.getBoundingClientRect(), Q = [];
    for (const k of $('dokGitter')?.children || []) { if (!k.classList.contains('dok') || k.classList.contains('wpp-gross')) continue;   // die Karten stehen von oben nach unten: unterhalb der Reichweite ist Schluss (500 Dokumente)
      const kr = k.getBoundingClientRect(); if (kr.top > r.bottom + 130) break; if (kr.bottom < r.top - 130) continue;
      for (const e of k.querySelectorAll(':scope > :is(.wpp-dok-mehr, .dok-haken, .wpp-dok-warn)')) { const q = e.getBoundingClientRect(); if (q.width && q.right > r.left + 0.5 && q.left < r.right - 0.5 && q.bottom > r.top - 130 && q.top < r.bottom + 130) Q.push(q); }
    }
    if (!Q.length) return KEIN;
    const H = [...Q, ...hindernisse()], unten = innerHeight - 4 - untenFrei(), bis = innerWidth > 600 ? 125 : 62;   // halbe Kachel, am Handy eine Zeile
    const frei = (x, d) => r.left + x >= 4 && r.right + x <= innerWidth - 4 && r.top + d >= 4 && r.bottom + d <= unten && !H.some(q => q.bottom > r.top + d + 0.5 && q.top < r.bottom + d - 0.5 && q.right > r.left + x + 0.5 && q.left < r.right + x - 0.5 && zaehlt(q));
    // zuerst senkrecht; ist dort alles belegt (niedriges Fenster), neben die Knopfspalte
    for (const x of [0, -40, 40, -80, 80, -120, 120]) for (let d = 0; d <= bis; d += 0.5) for (const v of [-d, d]) if (frei(x, v)) return { x, y: v };
    return KEIN;
  }
  function knopfEinpassen() {
    const b = $('cp-stern'); if (!b || b.hidden) return;
    // Über einem Fenster des Kerns („PDF ausgeben“, „Prüfbericht“) läge ✦ auf dem rollenden Text: so lange ganz weg, danach wieder an seinem Platz (HS-WPP, 28.12.2026).
    // Die Einstellungen sind ein eigenes Blatt mit Platz für ✦; ein offenes Gespräch bleibt in jedem Fall stehen.
    const kern = [...document.querySelectorAll('#modals .dlg')].pop(), ruht = Boolean(kern && !kern.querySelector('.wpp-es-liste'));
    if (ruht !== (b.style.visibility === 'hidden')) b.style.visibility = ruht ? 'hidden' : ''; if (ruht) return;
    const l = knopfLage && Number.isFinite(knopfLage.x) && Number.isFinite(knopfLage.y) ? knopfLage : { x: 0, y: 0 };
    if (b.dataset.klein) delete b.dataset.klein;
    b.style.transition = 'none'; b.style.translate = '0 0';
    b.style.transform = 'translate(0,0)'; const r = b.getBoundingClientRect();
    const x = Math.min(Math.max(l.x, 4 - r.left), innerWidth - 4 - r.right); let y = Math.min(Math.max(l.y, 4 - r.top), innerHeight - 4 - untenFrei() - r.bottom);
    b.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
    // Über Fußzeilen ausweichen (HS-WPP/B5 21.12.2026, Foto Handy: ✦ lag auf „Speichern“): überdeckt ✦ einen sichtbaren Knopf in einem
    // offenen Dialog oder Blatt, rückt er über dessen Zeile (8 px Luft). Nur vorübergehend – die gemerkte Lage (knopfLage) bleibt.
    for (let i = 0; i < 4; i++) {
      const k = b.getBoundingClientRect(), oben = fussOben(k); if (oben == null) break;
      y = Math.max(4 - r.top, y - (k.bottom - oben + 8)); b.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
      if (y <= 4 - r.top) break;
    }
    // Liegt ✦ danach noch auf einem Bedienelement oder einer Leiste (Abnahme 2: niedrige Höhe, Kopf, Einstellungen, Bibliothek),
    // sucht es die nächste freie Stelle – senkrecht bevorzugt; gibt es keine, dockt es verkleinert an den Rand.
    const H = hindernisse();
    if (trifft(b.getBoundingClientRect(), H)) { const p = freiePlatz(b, x, y, H); if (p) { b.style.transform = `translate(${p.x}px,${p.y}px)`; y = p.y; } }
    b.dataset.ausgewichen = y < Math.min(Math.max(l.y, 4 - r.top), innerHeight - 4 - untenFrei() - r.bottom) - 0.5 || b.dataset.klein ? 'ja' : '';
    const alt = versatz; if (!rollt) versatz = inDieLuecke(b);
    b.style.translate = alt.x + 'px ' + alt.y + 'px'; if (versatz.x !== alt.x || versatz.y !== alt.y) { void b.offsetWidth; b.style.transition = ''; b.style.translate = versatz.x + 'px ' + versatz.y + 'px'; }
  }
  /** Rechtecke, auf denen ✦ nie liegen darf: sichtbare Bedienelemente (außer dem Copilot selbst) und Fußzeilen/Leisten als ganze Fläche. */
  const BEDIEN = ':is(button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="menuitem"], [contenteditable="true"]):not(#cp *, #cp-stern)';
  /** Wie querySelectorAll, aber ohne in die Karten der Bibliothek zu steigen (bei 500 Dokumenten mehr als 10.000 Elemente, in denen nie etwas Gesuchtes steht). */
  function ausserKarten(sel) {
    const g = $('dokGitter'), aus = [], nimm = (n) => { if (n.matches(sel)) aus.push(n); if (n.firstElementChild) aus.push(...n.querySelectorAll(sel)); };
    if (!g) return document.querySelectorAll(sel);
    for (const n of g.children) if (!n.classList.contains('dok')) nimm(n);
    for (let p = g; p && p !== document.body; p = p.parentElement) { if (p.matches(sel)) aus.push(p); for (const n of p.parentElement ? p.parentElement.children : []) if (n !== p) nimm(n); }
    return aus;
  }
  function hindernisse() {
    const H = [], W = innerWidth, V = innerHeight;
    const dazu = (e, oben) => { const q = e.getBoundingClientRect(); if (q.width < 1 || q.height < 1 || q.bottom <= 0 || q.top >= V || q.right <= 0 || q.left >= W) return; q.von = e; q.oben = oben; H.push(q); };
    // Bibliothek: Kacheln zählen nicht – ✦ bleibt unten rechts über einer Kachel stehen, statt mitten in Hinweise und Text zu springen (Klaus' Fotos 22.12.2026);
    // mit 50 Dokumenten kostete das Rechnen beim Rollen sonst auch ≈ 40 ms je Bild
    for (const e of ausserKarten(BEDIEN)) dazu(e, true);
    for (const e of ausserKarten(FUSS_FLAECHEN)) dazu(e, true);
    return H;
  }
  /** Sichtbar und obenauf? Teuer (fragt den Browser je Punkt), darum erst für Rechtecke, die ✦ wirklich in die Quere kommen, und je Lauf nur einmal. */
  const zaehlt = (q) => { if (q.gilt === undefined) q.gilt = !q.von || (sichtbar(q.von) && (!q.oben || obenauf(q.von, q))); return q.gilt; };
  /** Liegt das Element an seinem Mittelpunkt obenauf (nicht unter einem Blatt oder Dialog)? ✦ und das Copilot-Fenster zählen nicht. */
  function obenauf(e, q) {
    // Mitte und vier Punkte nahe den Ecken: ein halb verdecktes Element (Zeile unter der Fußleiste) zählt, wenn ein Teil frei liegt
    const l = Math.max(q.left, 0), r = Math.min(q.right, innerWidth - 1), o = Math.max(q.top, 0), u = Math.min(q.bottom, innerHeight - 1); if (r <= l || u <= o) return false;
    const dx = Math.min(3, (r - l) / 2), dy = Math.min(3, (u - o) / 2);
    for (const [x, y] of [[(l + r) / 2, (o + u) / 2], [l + dx, o + dy], [r - dx, o + dy], [l + dx, u - dy], [r - dx, u - dy]]) {
      const oben = document.elementsFromPoint(x, y).find((n) => !n.closest('#cp, #cp-stern'));
      if (!oben || oben === e || e.contains(oben) || oben.contains(e)) return true;
    }
    return false;
  }
  const trifft = (k, H, rand = 2) => H.some((q) => q.right > k.left - rand && q.left < k.right + rand && q.bottom > k.top - rand && q.top < k.bottom + rand && zaehlt(q));
  function freiePlatz(b, x0, y0, H) {
    // Bibliothek: lieber klein in der Nähe als groß irgendwo oben (niedriges Fenster, zweizeiliger Sicherungs-Hinweis: ✦ sprang neben die Ordner)
    const nah = document.querySelector('#sc-bib.on') && !document.querySelector('dialog[open], #modals .dlg, .scan') ? 125 : Infinity; let weit = null;
    for (const klein of [false, true]) {
      if (klein) b.dataset.klein = 'ja';
      b.style.transform = 'translate(0,0)'; const r = b.getBoundingClientRect();
      const xmin = 4 - r.left, xmax = innerWidth - 4 - r.right, ymin = 4 - r.top, ymax = innerHeight - 4 - untenFrei() - r.bottom;
      const xs = Math.min(Math.max(x0, xmin), xmax), ys = Math.min(Math.max(y0, ymin), ymax);
      let best = null;
      for (let dy = ymin; dy <= ymax; dy += 6) for (let dx = xmin; dx <= xmax; dx += 6) {
        const kosten = Math.abs(dy - ys) + 2 * Math.abs(dx - xs); if (best && kosten >= best.k) continue;
        if (!trifft({ left: r.left + dx, right: r.right + dx, top: r.top + dy, bottom: r.bottom + dy }, H, 4)) best = { x: Math.round(dx), y: Math.round(dy), k: kosten };
      }
      if (best && !klein && best.k > nah) { weit = best; continue; }
      if (best && weit && best.k > nah) break;
      if (best) return best;
    }
    if (weit) { delete b.dataset.klein; return weit; }
    return null;   // nirgends frei: klein am alten Platz
  }
  /** Oberkante der höchsten Fußzeile, deren sichtbare Knöpfe das Rechteck k überdecken; null = nichts überdeckt. */
  // Leisten, die als ganze Fläche zählen: Eingang-Zeile (native-incoming.js), Stapel-Leiste, Toast des Kerns und die schwebende
  // Werkzeugleiste der Dokumentansicht (#117: native-dokument.js – Leiste, Unterleiste, Mehr-Menü, Seiten-Pille)
  const RAND_LEISTEN = '#nativeIncoming, #wppStapelLeiste, #toast, #wppWzLeiste, #wppUnter, #wppLeisteMehr, #wppDokPille';
  const FUSS_IN = 'dialog[open], #modals .dlg, .dlg-grund, [role="dialog"], .wpp-es-fuss, .native-vault-dialog, #wppStapel, .scan, ' + RAND_LEISTEN;
  // Fußleisten selbst (auch neben den Knöpfen): Einstellungen, Unterblätter, letzte Knopfzeile der Dialoge des Kerns, dazu die Leisten oben
  const FUSS_FLAECHEN = '.wpp-es-fuss, .wpp-ub .fuss, #modals .dlg > .zeile:last-child, .native-vault-dialog footer, [data-fusszeile], ' + RAND_LEISTEN;
  /** Wirklich sichtbar: auch die Eltern zählen (der Toast des Kerns steht immer im Dokument und wird über Klasse/Deckkraft ausgeblendet). */
  function sichtbar(e) {
    for (let x = e; x && x !== document.body; x = x.parentElement) { const st = getComputedStyle(x); if (st.display === 'none' || st.visibility === 'hidden' || +st.opacity < 0.05) return false; }
    return true;
  }
  function fussOben(k) {
    const kaesten = ausserKarten(FUSS_IN); if (!kaesten.length) return null;
    let oben = null;
    const gesehen = new Set();
    for (const c of kaesten) for (const e of c.querySelectorAll('button, a[href], input:not([type="hidden"]), select, [role="button"]')) {
      if (gesehen.has(e)) continue; gesehen.add(e);
      if (e.closest('#cp, #cp-stern')) continue;
      const r = e.getBoundingClientRect(); if (!r.width || !r.height || r.bottom <= k.top || r.top >= k.bottom || r.right <= k.left || r.left >= k.right) continue;
      if (!sichtbar(e)) continue;
      const zeile = e.parentElement && e.parentElement.getBoundingClientRect(), t = zeile && zeile.height > 0 && zeile.height <= 120 && /* 0 = display: contents (Kopf der Leiste unten): ✦ sprang ganz nach oben */ zeile.top <= r.top ? zeile.top : r.top;
      oben = oben == null ? t : Math.min(oben, t);
    }
    // Fußleisten selbst (auch neben den Knöpfen): Einstellungen, Unterblätter, letzte Knopfzeile der Dialoge des Kerns
    // dazu ganze Leisten am unteren Rand: Eingang-Zeile, Stapel-Leiste, Toast des Kerns (nur sichtbar)
    for (const e of ausserKarten(FUSS_FLAECHEN)) {
      const r = e.getBoundingClientRect(); if (!r.width || !r.height || r.bottom <= k.top || r.top >= k.bottom || r.right <= k.left || r.left >= k.right || !sichtbar(e)) continue;
      oben = oben == null ? r.top : Math.min(oben, r.top);
    }
    return oben;
  }
  let fussPlan = 0;
  // Die Zeile des stillen Einordnens ist unsichtbar und ändert sich mehrmals je Sekunde: kein Grund, ✦ neu zu setzen
  // ebenso der Nachzug der Karten außerhalb des Bildes (native-karten.js)
  new MutationObserver(muts => { const zug = window.WPPKarten?.zieht?.() ? ', #dokGitter > .dok' : ''; if (muts.every(m => (m.target.closest && m.target.closest('#cp, #cp-stern, #bedeutungLeiste[data-bed-still]' + zug)) || window.WPPKarten?.still?.(m))) return; if (fussPlan) return; fussPlan = requestAnimationFrame(() => { fussPlan = 0; knopfEinpassen(); }); })
    .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'hidden', 'class', 'style', 'data-leiste'] });
  // Rollen verschiebt Bedienelemente unter ✦, ohne dass sich das DOM ändert (Abschnitt der Einstellungen rollt ins Bild): neu einpassen
  const neuEinpassen = () => { if (!fussPlan) fussPlan = requestAnimationFrame(() => { fussPlan = 0; knopfEinpassen(); }); };
  document.addEventListener('scroll', (ev) => { if (ev.target && ev.target.closest && ev.target.closest('#cp')) return; clearTimeout(rollt); rollt = setTimeout(rollEnde, 160); neuEinpassen(); }, { capture: true, passive: true });
  function rollEnde() { rollt = 0; neuEinpassen(); }
  if (window.visualViewport) window.visualViewport.addEventListener('resize', neuEinpassen);   // Tastatur
  // Ein- und Ausblenden mit Übergang (Toast des Kerns): erst am Ende des Übergangs ist die Deckkraft endgültig
  document.addEventListener('transitionend', ev => { if (ev.target.closest && ev.target.closest('#cp, #cp-stern')) return; if (!fussPlan) fussPlan = requestAnimationFrame(() => { fussPlan = 0; knopfEinpassen(); }); }, true);
  function knopfZeichnen() {
    let b = $('cp-stern');
    if (!b) {
      b = document.createElement('button'); b.id = 'cp-stern'; b.className = 'cp-stern'; b.type = 'button'; b.innerHTML = '<span aria-hidden="true">✦</span>';
      document.body.appendChild(b);
      // Ziehen setzt ihn um (bleibt ganz im Fenster), Ziehen öffnet nichts; nah am Platz ab Werk losgelassen: dockt dort an (FA andocken 24).
      let zug = null;
      b.addEventListener('pointerdown', ev => { merkeAuswahl(); if (ev.pointerType === 'mouse' && ev.button !== 0) return; const m = /translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec(b.style.transform); zug = { id: ev.pointerId, sx: ev.clientX, sy: ev.clientY, x: (m ? +m[1] : 0) + versatz.x, y: (m ? +m[2] : 0) + versatz.y, weit: false }; b.dataset.fasst = 'ja'; try { b.setPointerCapture(ev.pointerId); } catch { /* ohne Fang */ } });
      b.addEventListener('pointermove', ev => { if (!zug || zug.id !== ev.pointerId) return; const dx = ev.clientX - zug.sx, dy = ev.clientY - zug.sy; if (!zug.weit && Math.hypot(dx, dy) < 8) return; zug.weit = true; knopfLage = { x: zug.x + dx, y: zug.y + dy }; knopfEinpassen(); });
      const los = () => { delete b.dataset.fasst; if (!zug) return; const weit = zug.weit; zug = null; if (weit) {
        const m = /translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec(b.style.transform); knopfLage = m ? { x: +m[1], y: +m[2] } : { x: 0, y: 0 };
        if (Math.hypot(knopfLage.x, knopfLage.y) < 24) { knopfLage = { x: 0, y: 0 }; knopfEinpassen(); try { localStorage.removeItem(KNOPF); } catch { /* nur Komfort */ } } else { schreib(KNOPF, knopfLage); knopfEinpassen(); /* losgelassen auf „⋯“: gleich in die Lücke */ }
        b.dataset.gezogen = String(Date.now()); } };
      b.addEventListener('pointerup', los); b.addEventListener('pointercancel', los);
      b.addEventListener('click', () => { if (Date.now() - (+b.dataset.gezogen || 0) < 400) return; auf(); });
      // Nah = größer (Maus/Stift auf ≈ 40 px heran), wie FA useNahGross.
      document.addEventListener('pointermove', ev => { if (ev.pointerType === 'touch' || b.hidden) return; const r = b.getBoundingClientRect();
        const dx = Math.max(r.left - ev.clientX, 0, ev.clientX - r.right), dy = Math.max(r.top - ev.clientY, 0, ev.clientY - r.bottom); const nah = Math.hypot(dx, dy) <= 40;
        if (nah !== (b.dataset.nah === 'ja')) { if (nah) b.dataset.nah = 'ja'; else delete b.dataset.nah; } }, { passive: true });
    }
    b.setAttribute('aria-label', T('knopf')); b.title = T('knopf');
    const aus = (() => { const e = lies('wpp_ki_einst_v1'); return Boolean(e && e.knopfAus); })();
    b.hidden = Z.auf || aus;
    if (!b.hidden) requestAnimationFrame(knopfEinpassen);
  }

  /* Welche Spracherkennung das Mikrofon nimmt. Gewählt wird sie hier unter ⚙ › Mikrofon oder in den Einstellungen – es ist derselbe Kasten
     (native-sprache.mjs, Klaus 22.12.2026: im Copilot einstellbar, ohne in ein anderes Fenster zu springen). */
  function mikroName() { let w = 'google', l = ''; try { w = window.WPPSprache.gewaehlt(); const e = window.WPPSprache.E(); if (e.sprech !== 'auto' && e.sprech !== 'dok') l = ' · ' + e.sprech.toUpperCase(); } catch { /* ab Werk */ }
    return T(w === 'geraet' ? 'sr_geraet' : w === 'android' ? 'sr_android' : 'sr_google') + l; }
  // ── Sprache: Mikrofon (vorhandene Spracheingabe des Kerns mit der Pro-Weiche Google/Android/Whisper davor) und Vorlesen ────────
  const SPRACHCODE = { de: 'de-DE', en: 'en-US', ru: 'ru-RU', ar: 'ar-SA' };
  let mik = null, mikVor = '';
  function mikroAnhaengen() {
    const k = $('cp-mikro'); if (!k || mik !== null) return;
    k.setAttribute('aria-label', T('mik'));
    if (!window.WFSprechen) { mik = false; k.addEventListener('click', () => toast(T('kein_mik'))); return; }
    k.addEventListener('pointerdown', () => { SP.stopp(); const f = $('cp-feld'); mikVor = f.value ? f.value.replace(/\s*$/, ' ') : ''; }, true);
    mik = window.WFSprechen.anhaengen({ knopf: k, nach: k.closest('.cp-eing'), feld: $('cp-feld'), sprache: () => SPRACHCODE[spr()] || 'de-DE',
      text(t) { const f = $('cp-feld'); if (f) { f.value = mikVor + t; f.dispatchEvent(new Event('input')); } }, meldung(m) { if (m) toast(m); } }) || false;
    k.title = T('mik'); if (!mik) k.addEventListener('click', () => toast(T('kein_mik')));
  }
  /* Vorlesen: native/native-vorlesen.js (Android: eigenes Plugin, sonst speechSynthesis). Ab Werk NICHT automatisch.
     Gibt es keine Stimme, steht das ehrlich da und die Knöpfe sind aus. */
  const SP = (() => {
    const V = window.WPPVorlesen;
    // Neu zeichnen nur, wo das Vorlesen zu sehen ist (mitten in einem Tipp wartet zeichnen() selbst)
    const neu = () => { if (Z.auf && (Z.tafel === 'laut' || Z.tafel === 'einst' || Z.n.some(m => m.art === 'antwort' && m.text))) zeichnen(); };
    window.addEventListener('wpp:vorlesen', neu);
    return { ...V, lesen(text, i) { const ok = V.lesen(text, i, () => toast(T('lesefehler'))); if (!ok) toast(keineStimme()); return ok; },
      beschreibung: () => { const e = V.einst(); return `${V.sprachName(V.sprache())} · ${e.tempo}× · ${Math.round(e.lautst * 100)} %${e.auto ? ' · ' + T('auto_vorlesen') : ''}`; } };
  })();
  window.WPPCopilotSprache = { aus() { try { if (mik && mik.laeuft && mik.laeuft()) mik.stop(); } catch { /* aus */ } SP.stopp(); },
    antwort(text) { if (SP.einst().auto && SP.fuerSprache()) { const i = Z.n.length - 1; SP.lesen(text, i); if (Z.auf) zeichnen(); } } };

  // ── Senden ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const fragePerson = (text, ja) => new Promise(ok => { const m = { art: 'rueckfrage', text, ja, offen: true, antwort: false, ok }; Z.n.push(m); if (Z.groesse === 'klein') Z.groesse = 'normal'; Z.tafel = null; zeichnen(); if (Z.halt) Z.halt.signal.addEventListener('abort', () => { if (m.offen) { m.offen = false; ok(false); } }); });
  /** Umfang als Textstücke (Klartext, bleibt bis zur Maske auf dem Gerät). */
  async function umfangStuecke(o) {
    const u = umfangJetzt(o), w = window.__wfpdf, S = w && w.S;
    if (u === 'auswahl') return [{ titel: o.art === 'dokument' ? `${o.titel} · ${T('u_auswahl')}` : T('u_auswahl'), text: Z.auswahl, docId: o.docId, max: 40000 }];
    if (u === 'seite' || u === 'dokument' || u === 'seiten') { const d = S.doc, nrs = u === 'seiten' ? [...seitenWahl(o).nrs].sort((a, b) => a - b) : null; const l = await K.dokText(d, u === 'seite' ? [o.seite] : nrs);
      return [{ titel: `${d.name}${u === 'seite' ? ` · ${T('seite_von', o.seite, o.seiten)}` : nrs ? ` · ${T('seiten_kurz')} ${seitenText(nrs)}` : ''}`, docId: d.id, text: l.map(p => `— ${T('u_seite')} ${p.nr}${p.hinweis ? ` (${p.hinweis})` : ''} —\n${p.text}`).join('\n\n'), max: 40000 }]; }
    if (u === 'mehrere') { const aus = []; for (const id of [...Z.mehr].slice(0, 12)) { const d = (S.docs || []).find(x => x.id === id); if (!d) continue; const l = await K.dokText(d, null, 2);
      aus.push({ titel: d.name, docId: d.id, text: l.map(p => `— ${T('u_seite')} ${p.nr}${p.hinweis ? ` (${p.hinweis})` : ''} —\n${p.text}`).join('\n\n'), max: 12000 }); } return aus; }
    return [];
  }
  async function senden() {
    if (Z.rechnet) { if (Z.halt) Z.halt.abort(); return; }
    const feld = $('cp-feld'), text = feld.value.trim();
    if (!text && Z.weg === 'direkt') { feld.focus(); return; }
    try { await laden(); } catch { toast(T('ki_fehlt')); return; }
    if (!G) G = K.gespraech();
    if (window.WPPCopilotSprache) window.WPPCopilotSprache.aus();
    const o = ort();
    // „Verbesserung: …“ bleibt auf dem Gerät (wie die Private Akte): gemerkt für die Bausitzung, nichts geht hinaus.
    if (/^\s*(verbesserung|improvement|улучшение|تحسين)\s*:/i.test(text)) { K.verbesserungen.merken(text.replace(/^[^:]*:\s*/, ''), o.zeile); feld.value = ''; Z.n.push({ art: 'info', text: T('verb_gemerkt') }); Z.tafel = null; return zeichnen(); }
    if (Z.weg === 'kopie') {
      Z.tafel = null; Z.kopie = { meld: '…' }; zeichnen();
      const r = await K.kopie.auftrag(text, { maske: K.modus.lesen() === 'maske', umfang: await umfangStuecke(o), rueckfragen: K.einst.lesen().rueckfragen });
      Z.kopie = r.ok ? { text: r.text, zurueckgehalten: r.zurueckgehalten, meld: '' } : { meld: r.grund }; if (r.ok) feld.value = '';
      if (Z.groesse === 'klein') Z.groesse = 'normal'; return zeichnen();
    }
    Z.schluessel = await K.schluessel.stand();
    if (!bereit()) { Z.tafel = 'schluessel'; Z.meld = ''; if (Z.groesse === 'klein') Z.groesse = 'normal'; return zeichnen(); }
    feld.value = ''; feld.style.height = ''; Z.tafel = null; Z.n.push({ art: 'frage', text }); Z.halt = new AbortController(); Z.rechnet = { seit: Date.now(), schritt: 'frage' }; zeichnen();
    clearInterval(uhr); uhr = setInterval(() => { const t = rechnetText(); const a = $('cp-rechnet-text'), b = $('cp-stand-text'); if (a) a.textContent = t; if (b && Z.rechnet) b.textContent = t; }, 1000);
    const bilder = Z.bilder.map(x => ({ typ: x.typ, daten: x.daten })); Z.bilder = [];
    let r;
    try {
      const umfang = await umfangStuecke(o);
      const offen = o.art === 'dokument' && !Z.ohneOffen ? { docId: o.docId, art: 'dokument', titel: o.titel, mehr: `${o.seiten} Seiten · offen ist Seite ${o.seite}` } : undefined;
      r = await G.fragen(text, { bilder, offen, umfang, seiten: umfangJetzt(o) === 'seiten' ? { docId: o.docId, nrs: [...seitenWahl(o).nrs].sort((a, b) => a - b) } : null, ort: o.zeile, ansicht: o.art, person: Z.person, signal: Z.halt.signal,
        weiter: (grund, eur) => fragePerson(T('grenze_frage', grund === 'tag' ? T('g_tag_w') : T('g_auftrag_w'), K.euro(eur)), T('weiter')),
        aufSchritt: x => { if (Z.rechnet) Z.rechnet.schritt = x.werkzeug; } });
    } catch (err) { r = { ende: 'fehler', antwort: '', meldung: String(err && err.message || err), hinweise: [], gelesen: [], gesperrt: [], karten: [] }; }
    // Angehakte Ändern-Werkzeuge führt der Copilot selbst aus (Klaus 21.12.2026, wie FA/PA): sichtbar in der Ansicht, eine Zeile „Erledigt: … · Rückgängig“.
    const auto = [];
    for (const nr of (r && r.karten) || []) { const k = G.karte(nr); if (k && k.stand === 'offen' && K.werkzeuge.selbst(k.art)) auto.push(nr); }
    for (const nr of auto) { if (Z.halt && Z.halt.signal.aborted) break; const k = G.karte(nr); Z.rechnet = { ...(Z.rechnet || { seit: Date.now() }), schritt: 'aendern', was: k.zeile }; zeichnen();
      if (k.vorschau && k.vorschau.scanner) await G.vorschauAn(nr);
      const x = await G.bestaetigen(nr); if (x.ok) { k.auto = true; k.hell = Date.now() + 4000; if (x.neuId) k.neuId = x.neuId; } else { r.meldung = `${T('ging_nicht')}: ${x.grund}`; if (!x.gewechselt) G.verwerfen(nr); } }   // anderes Dokument offen: der bezahlte Vorschlag bleibt stehen, „Übernehmen“ geht nach dem Zurückkehren
    if (auto.length) setTimeout(() => vorschauZeichnen(), 4100);
    clearInterval(uhr); Z.rechnet = null; Z.halt = null;
    Z.n.push({ art: 'antwort', text: r.antwort, meldung: r.ende === 'fertig' ? (r.meldung || '') : (r.meldung || T('nicht_fertig')), hinweise: r.hinweise, gelesen: r.gelesen, gesperrt: r.gesperrt, karten: r.karten || [], eurText: r.eurText });
    if (Z.groesse === 'klein' && (r.karten || []).length) Z.groesse = 'normal';
    zeichnen();
    if ((r.karten || []).length) { await vorschauAn(Z.n[Z.n.length - 1]); zeichnen(); vorschauZeichnen(); }
    if (window.WPPCopilotSprache && r.antwort) window.WPPCopilotSprache.antwort(r.antwort);
  }

  // ── Klicks, Wahlen, Formulare ──────────────────────────────────────────────────────────────────────────────────────────────
  const kopieren = async t => { try { await navigator.clipboard.writeText(t); return true; } catch { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; } a.remove(); return ok; } };
  function insFeld(el, text) { try { const d = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value'); if (d && d.set) d.set.call(el, text); else el.value = text; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; } catch { return false; } }
  async function alsDatei(text) {
    const name = `Copilot-Auftrag-${new Date().toISOString().slice(0, 10)}.txt`, bytes = new TextEncoder().encode(text);
    try { const f = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.WorkflowFiles; if (f && typeof f.save === 'function' && window.WPPNativeSave) return await window.WPPNativeSave(name, bytes, 'text/plain'); } catch { /* weiter mit dem Browser-Weg */ }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: 'text/plain' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); return true;
  }
  async function klick(ev) {
    const b = ev.target.closest('[data-c]'); if (!b) return; const c = b.dataset.c;
    if (c === 'zu') return zu();
    if (c.startsWith('g-')) { groesse(c.slice(2)); return; }
    if (c === 'senden') return senden();
    if (c === 'bild') { const i = $('cp-bilddatei'); if (i) { i.value = ''; i.click(); } return; }
    if (c === 'bild-weg') { Z.bilder.splice(+b.dataset.i, 1); return zeichnen(); }
    if (c === 'weg') { const f = $('cp-feld'), t = b.dataset.text; if (/…/.test(t)) { f.value = t.replace(/\s*…\s*$/, ' ').replace(/…/g, ''); f.focus(); } else { f.value = t; senden(); } return; }
    if (c.startsWith('u-')) { Z.umfang = b.dataset.u; if (Z.umfang !== 'mehrere' && Z.umfang !== 'seiten') Z.umfangAuf = false; merken(); zeichnen(); if (Z.umfang === 'seiten') seitenBilder(ort()); return; }
    if (c === 's-um') { const o = ort(), w = seitenWahl(o), nr = +b.dataset.nr; if (w.nrs.has(nr)) w.nrs.delete(nr); else w.nrs.add(nr); const f = $('cp-seiten-text'); if (f) f.value = seitenText(w.nrs); return seitenZeigen(o); }
    if (c === 'person-um') { const i = Z.personen.findIndex(x => x.id === b.dataset.person); Z.person = Z.personen[(i + 1) % Z.personen.length].id; return zeichnen(); }
    if (c === 'umfang-menue') { Z.umfangAuf = !Z.umfangAuf; zeichnen(); if (Z.umfangAuf && Z.umfang === 'seiten') seitenBilder(ort()); return; }
    if (c === 'anleitung') { Z.anleitung = !Z.anleitung; return zeichnen(); }
    if (!K) return;
    if (c === 'weg-um') { Z.weg = Z.weg === 'direkt' ? 'kopie' : 'direkt'; Z.tafel = Z.weg === 'direkt' && !bereit() ? 'schluessel' : null; merken(); return zeichnen(); }
    if (c === 'maske-um') { K.modus.schreiben(K.modus.lesen() === 'maske' ? 'offen' : 'maske'); return zeichnen(); }
    if (c === 'w-kopie' || c === 'w-direkt') { Z.weg = c.slice(2); Z.tafel = Z.weg === 'direkt' && !bereit() ? 'schluessel' : null; merken(); return zeichnen(); }
    if (c === 'm-maske' || c === 'm-offen') { K.modus.schreiben(c.slice(2)); return zeichnen(); }
    if (c === 'neu') { G = K.gespraech(); Z.n = []; return zeichnen(); }
    if (c.startsWith('t-')) { const t = c.slice(2); Z.tafel = Z.tafel === t ? null : t; Z.meld = ''; Z.vb = null; if (Z.tafel && Z.groesse === 'klein') Z.groesse = 'normal'; if (Z.tafel === 'einst') Z.schluessel = await K.schluessel.stand(); if (Z.tafel === 'profil') await K.maske.laden(); if (Z.tafel === 'gesehen') { Z.vor = null; Z.fund = null; vorschauRechnen(); } return zeichnen(); }
    if (c === 'tafel-zu') { Z.tafel = Z.tafel === 'profil' || Z.tafel === 'wer' || Z.tafel === 'verb' || Z.tafel === 'laut' || Z.tafel === 'sprache' ? 'einst' : null; if (Z.weg === 'direkt' && Z.tafel === null && !bereit()) Z.tafel = 'schluessel'; if (Z.tafel === 'schluessel' && Z.schluessel && Z.schluessel.da) Z.tafel = null; return zeichnen(); }
    if (c === 'schluessel-neu') { Z.tafel = 'schluessel'; Z.meld = ''; return zeichnen(); }
    if (c === 'schluessel-zwei') { if (await K.schluessel.waehlen()) { Z.schluessel = await K.schluessel.stand(); zeichnen(); } return; }
    if (c === 'schluessel-weg') { await K.schluessel.loeschen(); Z.schluessel = await K.schluessel.stand(); return zeichnen(); }
    if (c === 'vs-info') { Z.vsInfo = !Z.vsInfo; return zeichnen(); }
    if (c === 'm-weg' || c === 'm-wo' || c === 'm-auch-weg') { const id = b.closest('[data-zeile]').dataset.zeile; if (c === 'm-weg') K.maske.weg(id); else if (c === 'm-wo') K.maske.immer(id, b.dataset.wo !== 'immer', hierDok()); else K.maske.gelesenWeg(id, b.dataset.wert); return zeichnen(); }
    if (c === 'fund') { const i = +b.closest('[data-vorschau]').dataset.vorschau, x = Z.vor.stuecke[i], an = b.dataset.token !== undefined, wert = an ? Z.vor.wert(b.dataset.token) : b.dataset.wert; if (!wert) return;
      const z = an ? null : K.maske.zeilen(x.docId).find(y => [y.text, ...y.gelesen].some(q => q.toLowerCase().replace(/[\s-]+/g, ' ') === wert.toLowerCase().replace(/[\s-]+/g, ' '))); Z.fund = { wert: z ? z.text : wert, an, docId: x.docId, immer: Boolean(z && z.wo === 'immer') }; return zeichnen(); }
    if (c === 'fund-lesbar' || c === 'fund-verdecken') { const f = Z.fund; f.an = c === 'fund-verdecken'; f.immer = !f.docId; K.maske.fund(f.wert, f.an, f.docId); return vorschauRechnen(); }
    if (c === 'fund-wo') { const f = Z.fund, z = K.maske.zeilen(f.docId).find(y => y.text === f.wert); if (z) { f.immer = !f.immer; K.maske.immer(z.id, f.immer, f.docId); } return vorschauRechnen(); }
    if (c === 'fund-auswahl') { const s = getSelection(), n = s && s.anchorNode && s.anchorNode.parentElement, w = String(s || '').replace(/\s+/g, ' ').trim(); if (!n || !n.closest('[data-vorschau]') || w.length < 2 || w.length > 120 || /⟦/.test(w)) { toast(T('a_erst')); return; }
      const d = Z.vor.stuecke[+n.closest('[data-vorschau]').dataset.vorschau].docId; K.maske.fund(w, true, d); Z.fund = { wert: w, an: true, docId: d }; return vorschauRechnen(); }
    if (c === 'vb-weg') { K.verbesserungen.loeschen(b.dataset.id); Z.vb = null; return zeichnen(); }
    if (c === 'vb-buendeln') { Z.vb = await K.verbesserungen.buendeln(); return zeichnen(); }
    if (c === 'vb-kopieren') { const ok = Z.vb && Z.vb.ok && await kopieren(Z.vb.text); toast(ok ? T('kopiert') : T('k_fehler')); return; }
    if (c === 'rf-ja' || c === 'rf-nein') { const m = Z.n.filter(x => x.art === 'rueckfrage' && x.offen).pop(); if (m) { m.offen = false; m.antwort = c === 'rf-ja'; m.ok(m.antwort); } return zeichnen(); }
    if (c === 'hinter') { const w = G ? G.hinter(b.dataset.token) : ''; if (w) { const an = b.dataset.auf === '1'; b.dataset.auf = an ? '' : '1'; b.textContent = an ? b.dataset.token : `${b.dataset.token} = ${w}`; } return; }
    if (c === 'seitenbild') { Z.umfangAuf = false; b.disabled = true; try { await seiteAlsBild(); } catch { toast(T('ging_nicht')); } return zeichnen(); }
    if (c === 'antwort-kopieren') { const m = Z.n[+b.dataset.i], ok = Boolean(m && m.text) && await kopieren(m.text); toast(ok ? T('kopiert') : T('k_fehler')); return; }
    if (c === 'vorlesen') { const i = +b.dataset.i; if (SP.liestGerade(i)) SP.stopp(); else { const m = Z.n[i]; if (m && m.text) SP.lesen(m.text, i); } return zeichnen(); }
    if (c === 'laut-probe') { if (SP.liestGerade(-1)) SP.stopp(); else { const x = SP.sprache(), n = ['de', 'en', 'ru', 'ar'].indexOf(x); SP.lesen(n < 0 ? T('probe_satz') : TX.probe_satz[n], -1); } return zeichnen(); }
    if (c === 'stimme-holen') { SP.einrichten().catch(() => toast(T('ging_nicht'))); return; }
    if (c === 'ja') { b.disabled = true; const r = await G.bestaetigen(b.dataset.nr); if (!r.ok) Z.n.push({ art: 'antwort', text: '', meldung: `${T('ging_nicht')}: ${r.grund}` }); else if (r.neuId) { const k = G.karte(b.dataset.nr); if (k) k.neuId = r.neuId; } vorschauZeichnen(); return zeichnen(); }
    if (c === 'nein') { G.verwerfen(b.dataset.nr); vorschauZeichnen(); return zeichnen(); }
    if (c === 'zurueck') { b.disabled = true; const r = await G.zurueck(b.dataset.nr); if (!r.ok) Z.n.push({ art: 'antwort', text: '', meldung: r.grund }); vorschauZeichnen(); return zeichnen(); }
    if (c === 'immer') { const k = G.karte(b.dataset.nr); if (!k) return; K.werkzeuge.sitzung(K.werkzeuge.werkzeugVon(k.art)); b.disabled = true;
      const r = await G.bestaetigen(b.dataset.nr); if (r.ok) { k.auto = true; k.hell = Date.now() + 4000; if (r.neuId) k.neuId = r.neuId; setTimeout(() => vorschauZeichnen(), 4100); } else Z.n.push({ art: 'antwort', text: '', meldung: `${T('ging_nicht')}: ${r.grund}` });
      vorschauZeichnen(); return zeichnen(); }
    if (c === 'einzeln') { const m = Z.n[+b.dataset.i]; if (m) m.einzeln = !m.einzeln; return zeichnen(); }
    if (c === 'alle' || c === 'alle-weg' || c === 'alle-zurueck') { b.disabled = true; const m = Z.n[+b.dataset.i]; if (!m) return; let kettePruefung = false;
      // Rückgängig nimmt die ganze Kette des Auftrags zurück – rückwärts, wie sie ausgeführt wurde.
      for (const nr of (c === 'alle-zurueck' ? m.karten.slice().reverse() : m.karten)) { const k = G.karte(nr); if (!k) continue;
        if (c === 'alle' && k.stand === 'offen') { const r = await G.bestaetigen(nr); if (!r.ok) { Z.n.push({ art: 'antwort', text: '', meldung: `${T('ging_nicht')}: ${r.grund}` }); break; } if (r.neuId) k.neuId = r.neuId; }
        else if (c === 'alle-weg' && k.stand === 'offen') G.verwerfen(nr);
        // ganze Kette rückwärts: geprüft wird beim ersten (zuletzt ausgeführten) Schritt gegen den Stand danach, die übrigen folgen ohne neue Prüfung
        else if (c === 'alle-zurueck' && k.stand === 'erledigt' && k.rueck) { const r = await G.zurueck(nr, kettePruefung); kettePruefung = true; if (!r.ok) { Z.n.push({ art: 'antwort', text: '', meldung: r.grund }); break; } } }
      vorschauZeichnen(); return zeichnen(); }
    if (c === 'neu-oeffnen') { groesse('klein'); try { await window.__wfpdf.oeffneDok(b.dataset.id); } catch { /* Dokument weg */ } return; }
    if (c === 'kopie-oeffnen' || c === 'kopie-nur') { const ok = await kopieren(Z.kopie.text); Z.kopie.meld = ok ? T('kopiert') : T('k_fehler'); Z.kopie.gut = ok; zeichnen(); if (ok && c === 'kopie-oeffnen') window.open(b.dataset.url, '_blank', 'noopener'); return; }
    if (c === 'kopie-datei') { await alsDatei(Z.kopie.text); return; }
    if (c === 'kopie-zurueck') { const t = $('cp-kopie-antwort').value.trim(); if (!t) return; const r = await K.kopie.zurueck(t); Z.kopie.klar = r.text; Z.kopie.hinweise = r.hinweise; Z.kopie.meld = ''; return zeichnen(); }
    if (c === 'kopie-klar') { const ok = await kopieren(Z.kopie.klar || ''); Z.kopie.meld = ok ? T('kopiert') : T('k_fehler'); Z.kopie.gut = ok; return zeichnen(); }
    if (c === 'ins-feld') { if (Z.feld && Z.kopie && Z.kopie.klar) insFeld(Z.feld, Z.kopie.klar); return; }
    if (c === 'kopie-neu') { Z.kopie = null; return zeichnen(); }
  }
  function wechsel(ev) {
    const e = ev.target;
    if (e.id === 'cp-bilddatei') { if (e.files && e.files.length) bilderDazu(e.files); return; }
    if (e.matches('[data-pwzeigen]')) { const f = e.closest('form'); if (f && f.schluessel) f.schluessel.type = e.checked ? 'text' : 'password'; return; }
    if (e.dataset.cmehr !== undefined) { if (e.checked) { if (Z.mehr.size >= 12) { e.checked = false; toast(T('mehr_wahl')); return; } Z.mehr.add(e.dataset.cmehr); } else Z.mehr.delete(e.dataset.cmehr); return; }
    if (!K) return;
    if (e.dataset.cwahl === 'modell') { const vorher = K.einst.lesen().modell; K.einst.schreiben({ modell: e.value }); if (vorher !== e.value && Z.n.length) { G = K.gespraech(); Z.n = []; } return zeichnen(); }
    if (e.dataset.cwahl === 'anbieter') { K.einst.schreiben({ anbieter: e.value, modell: '' }); G = K.gespraech(); Z.n = []; K.schluessel.stand().then(st => { Z.schluessel = st; zeichnen(); }); return; }
    if (e.dataset.cwahl === 'werkzeug') { K.werkzeuge.setzen(e.value, e.checked); Z.wzAuf = true; return zeichnen(); }
    if (e.dataset.cwahl === 'knopf') { K.einst.schreiben({ knopfAus: !e.checked }); return knopfZeichnen(); }
    if (e.dataset.cwahl === 'rueckfragen') { K.einst.schreiben({ rueckfragen: e.checked }); return; }
    if (e.dataset.cgrenze) { const g = { ...K.einst.lesen().grenzen }; g[e.dataset.cgrenze] = Number(e.value); K.einst.schreiben({ grenzen: g }); return; }
    if (e.dataset.cfund !== undefined) { K.maske.fund(e.dataset.cfund, e.checked, hierDok()); return zeichnen(); }
    if (e.dataset.cmaske === 'haken') { K.maske.haken(e.closest('[data-zeile]').dataset.zeile, e.checked, hierDok()); return zeichnen(); }
    if (e.dataset.cmaske === 'text') {   // gespeichert sofort; neu gezeichnet erst, wenn kein Feld mehr den Fokus hat – sonst ginge der nächste Tipp verloren
      const z = e.closest('[data-zeile]'), neu = K.maske.text(z.dataset.zeile, e.value); if (neu) { z.dataset.zeile = neu; e.dataset.merk = 'z-' + neu; } else e.value = (K.maske.zeilen(hierDok()).find(x => x.id === z.dataset.zeile) || { text: e.value }).text;
      setTimeout(() => { const a = document.activeElement; if (Z.tafel === 'profil' && !(a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && a.type === 'text' && $('cp-mitte').contains(a))) zeichnen(); }, 250); return; }
    if (e.id === 'cp-seiten-text') { const o = ort(); Z.seiten = { docId: o.docId, nrs: seitenLesen(e.value, o.seiten) }; e.value = seitenText(Z.seiten.nrs); return seitenZeigen(o); }
  }
  function laufend(ev) { const e = ev.target; if (!e.dataset || !e.dataset.claut) return; const k = e.dataset.claut;
    SP.setzen(k, k === 'auto' ? e.checked : k === 'stimme' || k === 'sprache' ? e.value : Number(e.value)); const o = e.parentElement && e.parentElement.querySelector('output'); if (o) o.textContent = e.value; if (k === 'sprache') zeichnen(); }
  async function absenden(ev) {
    const f = ev.target; ev.preventDefault();
    if (f.matches('[data-cform=profil]')) { const w = f.wert.value.trim(); if (w.length >= 2) K.maske.neu(w); f.wert.value = ''; return zeichnen(); }
    if (!f.matches('[data-cform=schluessel]')) return;
    const a = anbieter();
    if (!a.eu && f.eu && !f.eu.checked) { Z.meld = T('s_haken'); $('cp-meld').textContent = Z.meld; return; }
    const roh = f.schluessel.value;
    if (!roh.trim() && Z.schluessel && Z.schluessel.da) { K.einst.schreiben({ euOk: true }); Z.tafel = null; return zeichnen(); }
    const r = await K.schluessel.speichern(roh);
    f.schluessel.value = '';
    if (!r.ok) { Z.meld = r.grund; $('cp-meld').textContent = Z.meld; return; }
    K.einst.schreiben({ euOk: true }); Z.schluessel = await K.schluessel.stand(); Z.tafel = null; Z.meld = ''; zeichnen();
  }

  /* Wechselt die Ansicht (Dokument auf/zu, Stapel prüfen, Einstellungen), ändert sich nur die Zeile im Kopf und die kurzen Wege. */
  let letzterOrt = '';
  const ortNeu = () => { if (G && !document.querySelector('.cp-vorschau-ebene') && Z.n.some(m => (m.karten || []).some(nr => { const k = G.karte(nr); return k && k.stand === 'offen' && k.vorschau && (k.vorschau.rechtecke || k.vorschau.stapel != null); }))) vorschauZeichnen();
    if (!Z.auf || !$('cp')) return; const z = ort().zeile; if (z === letzterOrt) return; letzterOrt = z; Z.ohneOffen = false;
    if (Z.rechnet || Z.tafel || Z.weg !== 'direkt' || Z.groesse === 'klein') { const o = $('cp-ort'); if (o) o.textContent = z; } else { const f = document.activeElement; zeichnen(); if (f && f.id === 'cp-feld') f.focus(); } };
  let ortGeplant = false;
  const ortBald = () => { if (ortGeplant) return; ortGeplant = true; requestAnimationFrame(() => { ortGeplant = false; ortNeu(); }); };
  const beobachter = new MutationObserver(muts => { if (muts.every(m => m.target.closest && m.target.closest('#cp, #cp-stern, .cp-vorschau-ebene'))) return; if (!Z.auf && !G) return; ortBald(); });
  const start = () => { beobachter.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] }); knopfZeichnen(); };
  addEventListener('scroll', ortBald, { passive: true, capture: true });
  new MutationObserver(() => { if ($('cp-stern')) knopfZeichnen(); if (Z.auf) zeichnen(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  window.WPPCopilot = { auf, zu, ort, get zustand() { return { auf: Z.auf, groesse: Z.groesse, weg: Z.weg, tafel: Z.tafel, umfang: Z.umfang, mehr: [...Z.mehr], rechnet: Boolean(Z.rechnet), geladen: Boolean(K) }; },
    /** Für die Erweiterungen (Sprache, Vorschläge): Neuzeichnen und Zugriff auf Feld und Fenster. */ neu: () => zeichnen(), get ki() { return K; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
