/* Unlesbares Inhaltsverzeichnis im gemeinsamen Pro-Tresor (26.12.2026): Endete eine App mitten im Schreiben oder ist die Datei beschädigt, nimmt der
   Tresor den Stand davor (Java, TresorOrdner.standLesen) und legt einen Hinweis in jede Antwort (tresorHinweise). Hier wird er gezeigt, nie still.
   Dazu „Dateien ohne Eintrag“: ansehen und wieder eintragen, unter ihrer alten Kennung; gelöscht wird nie etwas. Android und Windows gleich. */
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
    suchen: ['Dateien ohne Eintrag suchen', 'Find files without an entry', 'Найти файлы без записи', 'البحث عن ملفات بلا إدخال'],
    sucht: ['Sucht …', 'Searching …', 'Поиск …', 'جارٍ البحث …'],
    keine: ['Keine Dateien ohne Eintrag gefunden.', 'No files without an entry found.', 'Файлов без записи не найдено.', 'لا توجد ملفات بلا إدخال.'],
    liste: ['Diese Dateien liegen im Tresor, stehen aber in keinem Inhaltsverzeichnis. Sie können auch von einer anderen App stammen, die gerade etwas weitergibt.', 'These files are in the vault but in no table of contents. They may also come from another app that is passing something on right now.', 'Эти файлы лежат в сейфе, но их нет ни в одном оглавлении. Они могут быть и от другого приложения, которое сейчас что-то передаёт.', 'هذه الملفات موجودة في الخزنة لكنها ليست في أي فهرس. قد تكون أيضاً من تطبيق آخر يمرّر شيئاً الآن.'],
    eintragen: ['Wieder eintragen', 'Enter again', 'Внести снова', 'إدراج من جديد'],
    eingetragen: ['Wieder eingetragen.', 'Entered again.', 'Снова внесено.', 'أُدرج من جديد.'],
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
      note.textContent = items.length ? t('liste') : t('keine');
      const ul = el('ul'); ul.className = 'native-pro-list';
      for (const m of items) {
        const li = el('li'), name = String(m.verweis || '').split('/')[1] || m.id;
        li.append(el('span', m.ordner + ' · ' + name + ' · ' + Math.max(1, Math.round((m.groesse || 0) / 1024)) + ' KB' + (m.lesbar === false ? ' · ' + t('unlesbar') : m.quittiert ? ' · ' + t('quittiert') : '') + ' '));
        if (m.lesbar !== false) {
          const b = knopf(t('eintragen'), async () => {
            b.disabled = true;
            try { await api.tresorUebergabe({ vaultId: z.kennung, aktion: 'wiederaufnehmen', ziel: m.ziel, verweis: m.verweis }); b.replaceWith(el('span', t('eingetragen'))); }
            catch (e) { b.disabled = false; note.textContent = fehlerText(e); }
          }, 'eintragen');
          li.append(b);
        }
        ul.append(li);
      }
      if (items.length) liste.append(ul);
    } catch (e) { note.textContent = fehlerText(e); }
    finally { s.disabled = false; }
  }
  /** Jede Antwort der Tresor-Brücke geht hier durch; steht ein Hinweis darin, wird er gezeigt. Gibt die Antwort unverändert zurück. */
  function melden(r) {
    const neu = Array.isArray(r?.tresorHinweise) ? r.tresorHinweise : []; if (!neu.length) return r;
    const texte = fenster().querySelector('[data-texte]'); texte.querySelector('[data-stand]')?.remove();
    for (const h of neu) { const p = el('p', t(h.art === 'veraendert' ? 'veraendert' : 'abgeschnitten', { ordner: h.ordner || h.fach, app: APPS[h.schreiber] || h.schreiber })); p.dataset.hinweis = h.art; texte.append(p); }
    const s = el('p', t('stand')); s.dataset.stand = ''; texte.append(s); return r;
  }
  window.WPPTresorBefund = Object.freeze({ melden, knopf: box => box.append(knopf(t('suchen'), () => { const p = fenster(); void suchen(p); }, 'oeffnen')) });
})();
