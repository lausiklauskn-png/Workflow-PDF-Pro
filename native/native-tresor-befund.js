/* Unlesbares Inhaltsverzeichnis im gemeinsamen Pro-Tresor (26.12.2026): Endete eine App mitten im Schreiben oder ist die Datei beschädigt, nimmt der
   Tresor den Stand davor (Java, TresorOrdner.standLesen) und legt einen Hinweis in jede Antwort (tresorHinweise). Hier wird er gezeigt, nie still.
   Zentral: Jede Antwort der Tresor-Brücke läuft durch melden() (Android: hier umhüllt, Windows: windows/bridge/capacitor-tauri.js). Java wiederholt
   den Hinweis in jeder Antwort; das Fenster kommt einmal je Stand, danach steht eine ruhige Zeile da (zeile()), bis die andere App neu geschrieben hat. Von selbst fragt diese Datei nie nach: Windows bearbeitet nur eine Anfrage zugleich
   (TRESOR_BELEGT), eine eigene stieße mit der Aktion des Nutzers zusammen. Dazu „Dateien ohne Eintrag“: nur nennen. Noch einmal senden
   lässt sich, was im eigenen Ausgang steht; von wem eine andere stammt, ist ihr nicht anzusehen. Gelöscht wird nie etwas. */
(() => {
  'use strict';
  if (window.WFPDemo?.aktiv) return; // Demo-Modus: nicht angeschlossen (native/native-demo.js)
  if (!window.Capacitor?.isNativePlatform?.()) return;
  const api = Capacitor.Plugins.WorkflowVault;
  if (typeof api?.tresorUebergabe !== 'function') return;
  const words = {
    titel: ['Pro-Tresor: Inhaltsverzeichnis', 'Pro vault: table of contents', 'Pro-сейф: оглавление', 'خزنة Pro: الفهرس'],
    abgeschnitten: ['„{ordner}“, geschrieben von {app}: Das neueste Inhaltsverzeichnis ist abgeschnitten. Die App wurde wohl beim Schreiben beendet.', '“{ordner}”, written by {app}: the newest table of contents is cut off. The app was probably closed while writing.', '«{ordner}», записано {app}: последнее оглавление обрывается. Вероятно, приложение закрылось во время записи.', '«{ordner}»، كتبه {app}: أحدث فهرس مقطوع. يبدو أن التطبيق أُغلق أثناء الكتابة.'],
    veraendert: ['„{ordner}“, geschrieben von {app}: Das neueste Inhaltsverzeichnis wurde nachträglich verändert oder ist beschädigt.', '“{ordner}”, written by {app}: the newest table of contents was changed afterwards or is damaged.', '«{ordner}», записано {app}: последнее оглавление было изменено позже или повреждено.', '«{ordner}»، كتبه {app}: أحدث فهرس تغيّر لاحقاً أو تالف.'],
    stand: ['Benutzt wird der Stand davor. Die letzte Änderung kann darin fehlen. Es wurde nichts gelöscht.', 'The previous version is used. The last change may be missing. Nothing was deleted.', 'Используется предыдущая версия. Последнего изменения в ней может не быть. Ничего не удалено.', 'يُستخدم الإصدار السابق. قد ينقصه آخر تغيير. لم يُحذف شيء.'],
    schluessel: ['„{ordner}“: Die Schlüsseldatei dieses neuen Fachs war abgeschnitten, eine App wurde beim Anlegen beendet. Das Fach war leer und wurde neu angelegt. Es ging nichts verloren.', '“{ordner}”: the key file of this new section was cut off because an app was closed while creating it. The section was empty and has been created again. Nothing was lost.', '«{ordner}»: файл ключа этого нового раздела обрывался, приложение закрылось при его создании. Раздел был пуст и создан заново. Ничего не потеряно.', '«{ordner}»: كان ملف مفتاح هذا القسم الجديد مقطوعاً لأن تطبيقاً أُغلق أثناء إنشائه. كان القسم فارغاً وأُنشئ من جديد. لم يضِع شيء.'],
    zeile: ['„{ordner}“: Ein Inhaltsverzeichnis von {app} ist unlesbar, benutzt wird das davor. Bitte {app} aktualisieren, öffnen und dort einmal etwas weitergeben; dann schreibt sie es neu.', '“{ordner}”: a table of contents from {app} is unreadable, the previous one is used. Please update {app}, open it and pass something on there once; it then writes a new one.', '«{ordner}»: оглавление от {app} не читается, используется предыдущее. Обновите {app}, откройте и один раз передайте там что-нибудь; тогда оно запишет новое.', '«{ordner}»: فهرس من {app} غير قابل للقراءة ويُستخدم السابق. يرجى تحديث {app} وفتحه وتمرير شيء منه مرة واحدة، فيكتب فهرساً جديداً.'],
    suchen: ['Dateien ohne Eintrag suchen', 'Find files without an entry', 'Найти файлы без записи', 'البحث عن ملفات بلا إدخال'],
    sucht: ['Sucht …', 'Searching …', 'Поиск …', 'جارٍ البحث …'],
    keine: ['Keine Dateien ohne Eintrag gefunden.', 'No files without an entry found.', 'Файлов без записи не найдено.', 'لا توجد ملفات بلا إدخال.'],
    liste: ['Diese Dateien liegen im Tresor, stehen aber in keinem Inhaltsverzeichnis. Sie können auch von einer anderen App stammen, die gerade etwas weitergibt. Noch einmal senden geht nur, was im Ausgang dieser App steht.', 'These files are in the vault but in no table of contents. They may also come from another app that is passing something on right now. Only files from this app’s own outbox can be sent again.', 'Эти файлы лежат в сейфе, но их нет ни в одном оглавлении. Они могут быть и от другого приложения, которое сейчас что-то передаёт. Отправить снова можно только то, что есть в исходящих этого приложения.', 'هذه الملفات موجودة في الخزنة لكنها ليست في أي فهرس. قد تكون أيضاً من تطبيق آخر يمرّر شيئاً الآن. يمكن إعادة إرسال ما في صادر هذا التطبيق فقط.'],
    senden: ['Noch einmal senden', 'Send again', 'Отправить снова', 'إرسال مرة أخرى'],
    gesendet: ['Wieder eingetragen.', 'Entered again.', 'Снова внесено.', 'أُدرج من جديد.'],
    unklar: ['Herkunft unklar', 'origin unknown', 'происхождение неизвестно', 'المصدر غير معروف'],
    quittiert: ['schon übernommen', 'already taken over', 'уже принято', 'تم استلامه'],
    unlesbar: ['nicht lesbar', 'not readable', 'не читается', 'غير قابل للقراءة'],
    schliessen: ['Schließen', 'Close', 'Закрыть', 'إغلاق'],
    fehler: ['Nicht geklappt. Code: ', 'Did not work. Code: ', 'Не получилось. Код: ', 'لم ينجح. الرمز: ']
  };
  const lang = () => Math.max(0, ['de', 'en', 'ru', 'ar'].indexOf(document.documentElement.lang));
  const t = (k, v = {}) => words[k][lang()].replace(/\{(\w+)\}/g, (_, x) => String(v[x] ?? ''));
  const APPS = { 'workflow-pdf-pro': 'Workflow PDF Pro', familienakte: 'Familienakte', 'private-brain': 'Private Brain Pro', 'private-brain-v3': 'Private Brain V3', bookledgerpro: 'BookLedgerPro', 'private-akte': 'Private Akte', 'datei-organizer': 'Datei-Organizer' };
  const el = (tag, text) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; return n; };
  const knopf = (label, tun, id) => { const b = el('button', label); b.type = 'button'; b.className = 'knopf klein'; if (id) b.dataset.tresorBefund = id; b.onclick = tun; return b; };
  const fehlerText = e => window.WFPWoLiegtWas?.meldung(String(e?.code || e?.message || '')) || t('fehler') + String(e?.code || e?.message || '');
  function fenster() {
    const alt = document.getElementById('nativeTresorBefund'); if (alt) return alt;
    const p = el('dialog'); p.id = 'nativeTresorBefund'; p.className = 'native-vault-dialog native-pro-dialog'; p.dataset.keinUe = '';
    const texte = el('div'), liste = el('div'), note = el('p'), fuss = el('div');
    texte.dataset.texte = ''; liste.dataset.liste = ''; note.dataset.note = ''; note.setAttribute('role', 'status');
    const s = knopf(t('suchen'), () => void suchen(p), 'suchen'), zu = knopf(t('schliessen'), () => p.close(), 'close'); zu.dataset.proAction = 'close';
    fuss.className = 'pro-knoepfe'; fuss.append(s, zu); p.append(el('h2', t('titel')), texte, liste, note, fuss);
    document.body.append(p); p.addEventListener('close', () => p.remove(), { once: true }); p.showModal(); return p;
  }
  async function suchen(p) {
    const note = p.querySelector('[data-note]'), liste = p.querySelector('[data-liste]'), s = p.querySelector('[data-tresor-befund=suchen]');
    s.disabled = true; note.textContent = t('sucht'); liste.replaceChildren();
    try {
      const z = await api.tresorZustand({}); if (!z.offen) throw Error('TRESOR_GESPERRT');
      const items = (await api.tresorUebergabe({ vaultId: z.kennung, aktion: 'ohneEintrag' }))?.items || [];
      const T = window.WFPProTransfers, ausgang = T && items.length ? await T.outbox() : [];
      note.textContent = items.length ? t('liste') : t('keine');
      const ul = el('ul'); ul.className = 'native-pro-list';
      for (const m of items) {
        const li = el('li'), name = String(m.verweis || '').split('/')[1] || m.id;
        li.append(el('span', m.ordner + ' · ' + name + ' · ' + Math.max(1, Math.round((m.groesse || 0) / 1024)) + ' KB' + (m.lesbar === false ? ' · ' + t('unlesbar') : m.quittiert ? ' · ' + t('quittiert') : '')));
        const auftrag = ausgang.find(x => x.vertrag.id === name && x.vertrag.ziel === m.ziel && x.vaultId === z.kennung && x.stand !== 'im-eingang');
        if (m.lesbar !== false && !m.quittiert && !auftrag) li.append(el('span', ' · ' + t('unklar')));
        if (m.lesbar !== false && auftrag) {
          const b = knopf(t('senden'), async () => {
            b.disabled = true;
            try { await T.retry(auftrag.id); b.replaceWith(el('span', ' ' + t('gesendet'))); }
            catch (e) { b.disabled = false; note.textContent = fehlerText(e); }
          }, 'senden');
          li.append(' ', b);
        }
        ul.append(li);
      }
      if (items.length) liste.append(ul);
    } catch (e) { note.textContent = fehlerText(e); }
    finally { s.disabled = false; }
  }
  // Das Fenster kommt je Gerät einmal für jeden Stand (Schlüssel mit Dateiname); ein neuer unlesbarer Stand zeigt es wieder.
  const MERK = 'wpp_tresor_befund_v1', gesehen = () => { try { const l = JSON.parse(localStorage.getItem(MERK)); return Array.isArray(l) ? l : []; } catch { return []; } };
  let kennung = null, offen = []; // offen: was noch gilt, für die ruhige Zeile
  function geschlossen(schluessel) {
    try { localStorage.setItem(MERK, JSON.stringify([...new Set([...gesehen(), ...schluessel])].slice(-200))); } catch { /* ohne Merker noch einmal */ }
  }
  const gezeigt = new Set(); // im offenen Fenster oder eben geschlossen
  function zeigen(neu) {
    neu = neu.filter(h => h?.schluessel && !gezeigt.has(h.schluessel) && !gesehen().includes(h.schluessel)); if (!neu.length) return;
    const p = fenster(), texte = p.querySelector('[data-texte]'); texte.querySelector('[data-stand]')?.remove();
    if (!p.dataset.meldet) { p.dataset.meldet = '1'; p.addEventListener('close', () => geschlossen([...p.querySelectorAll('[data-hinweis]')].map(x => x.dataset.schluessel)), { once: true }); }
    for (const h of neu) {
      gezeigt.add(h.schluessel);
      const z = el('p', t(h.art === 'schluessel' ? 'schluessel' : h.art === 'veraendert' ? 'veraendert' : 'abgeschnitten', { ordner: h.ordner || h.fach, app: APPS[h.schreiber] || h.schreiber })); z.dataset.hinweis = h.art; z.dataset.schluessel = h.schluessel; texte.append(z);
    }
    if (texte.querySelector('[data-hinweis]:not([data-hinweis=schluessel])')) { const s = el('p', t('stand')); s.dataset.stand = ''; texte.append(s); }
  }
  function zeileFuellen(box) {
    const soll = offen.map(h => t('zeile', { ordner: h.ordner || h.fach, app: APPS[h.schreiber] || h.schreiber }));
    if (JSON.stringify([...box.children].map(x => x.textContent)) !== JSON.stringify(soll)) box.replaceChildren(...soll.map(x => el('p', x)));
    box.hidden = !soll.length;
  }
  const zeilenFuellen = () => { for (const box of document.querySelectorAll('[data-tresor-zeile]')) zeileFuellen(box); };
  /** Platz für die ruhige Zeile; füllt sich mit jeder Antwort neu. */
  const zeile = eltern => { const b = el('div'); b.dataset.tresorZeile = ''; b.dataset.keinUe = ''; zeileFuellen(b); eltern.append(b); return b; };
  /** Jede Antwort der Tresor-Brücke geht hier durch; steht ein Hinweis darin, wird er gezeigt. Gibt die Antwort unverändert zurück. */
  function melden(r) {
    if (r && typeof r === 'object') try {
      if (r.offen === false || r.offen === true && r.kennung !== kennung) gezeigt.clear(); // neu geöffnet oder ein anderer Tresor
      if (r.offen === true) kennung = r.kennung;
      // Fehlt der Teil in einer Antwort des offenen Tresors, gilt nichts mehr. Andere Antworten (Eingangsteil, Fehler) sagen darüber nichts.
      if (Array.isArray(r.tresorHinweise) || r.offen === true) { offen = r.offen === false ? [] : (r.tresorHinweise || []).filter(h => h?.schluessel && !h.beiseite && h.schreiber !== 'workflow-pdf-pro'); zeilenFuellen(); }
      if (Array.isArray(r.tresorHinweise)) zeigen(r.tresorHinweise);
    } catch (e) { console.error(e); }
    return r;
  }
  // Android stellt die Brücke als gewöhnliches Objekt bereit: jede Tresor-Methode einmal umhüllen, damit kein Aufrufer einen Hinweis verwerfen kann.
  if (!Object.isFrozen(api)) for (const m of Object.keys(api)) if (/^tresor/.test(m) && typeof api[m] === 'function') { const ruf = api[m]; api[m] = (...a) => { const p = ruf.apply(api, a); return p && typeof p.then === 'function' ? p.then(melden) : p; }; }
  window.WPPTresorBefund = Object.freeze({ melden, zeile, knopf: box => box.append(knopf(t('suchen'), () => { const p = fenster(); void suchen(p); }, 'oeffnen')) });
})();
