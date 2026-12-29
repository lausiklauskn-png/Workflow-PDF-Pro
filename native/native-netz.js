/* „Im Netz antworten“ in Workflow PDF Pro (Pro-Umbau 14 A3, Klaus' Antwort 5, 2026-10-31: „WPP antwortet im Netz wie BookLedgerPro“).
   Seit 1.0.39 nach der Bauregel „Netz und Inhalte“ (Sage docs/BAUREGEL_NETZ_UND_INHALTE.md): Dateinamen und Seitentext sind persönlich.
   Geantwortet wird NUR im eigenen Netz (Chefcode); öffentlich steht allein die Beschreibung der App (die Karte des Kerns), nie ein Dateiname.
     • ohne „Mit Ausschnitt“: verglichen und geantwortet wird nur mit dem Dateinamen.
     • mit „Mit Ausschnitt“: verglichen wird der ganze Seitentext in Abschnitten (Anfang und immer die letzten drei = Briefende),
       eine Zeile je Dokument, dazu ein Ausschnitt um die Suchwörter (≤ 200 Zeichen). Die Vektoren stammen aus der Suche nach
       Bedeutung des Kerns (Fach „vektoren“, dasselbe Modell wie Modul 03); nichts wird neu gerechnet, kein Vektor geht hinaus.
   Ob gerade geantwortet werden darf, entscheidet allein darf(): eingeschaltet, eigenes Netz, Ablage offen. Gefragt wird beim Einschalten,
   bei jeder Frage und nach der Suche (waechter), dazu von Modul 23 selbst vor der Suche und direkt vor dem Senden (canAnswer).
   Der Riegel gilt ab dem Laden, nicht erst mit dem Schalter: sonst antwortete der Knopf im Mycel-Fenster ohne ihn.
   Der Bestand geht je Frage an die Suche (options.corpus von Modul 04), nie über setLocalCorpus: dort läse ihn auch Modul 05, das über das
   Relais auf öffentliche Fragen antwortet. Jede Frage liest den aktuellen Stand, neue Dokumente sind sofort dabei.
   Die Datenbank des Kerns (WorkflohPDF1) wird nur gelesen: nie mit Version geöffnet, nie angelegt, sofort wieder geschlossen.
   Vorbild: BookLedgerPro src/sbkim/netz.js + src/domain/ueberall.js (antwortFilter, abschnitteWaehlen). */
(() => {
  'use strict';
  if (window.WFPDemo?.aktiv) return; // Demo-Modus: nicht angeschlossen (native/native-demo.js)
  if (window.WPPNetz) return;
  const DB_NAME = 'WorkflohPDF1';
  const JE_DOK = 60, GESAMT = 4000, ENDE = 3, DOKS_MAX = 300, LABEL_MAX = 200;
  const SPEICHER = 'wpp_netz_v1';   // nur: an/aus und mit Ausschnitt (nie Inhalt)
  const W = window;
  /* Wörter des Kastens und der Gründe: de · en · ru · ar */
  const TX = {
    titel: ['Im Netz antworten', 'Answer in the network', 'Отвечать в сети', 'الإجابة في الشبكة'],
    info: ['Andere Arbeitsplätze in deinem eigenen Netz (Chefcode) dürfen fragen. Workflow PDF Pro antwortet mit dem Dateinamen, auf Wunsch auch mit einem kurzen Ausschnitt aus dem Seitentext. Im öffentlichen Netz antwortet es nie; dort steht nur die Beschreibung der App. Die Dateien selbst gehen nie hinaus. Diese Funktion ist noch im Test.',
      'Other workplaces in your own network (boss code) may ask. Workflow PDF Pro answers with the file name and, if you wish, with a short excerpt of the page text. In the public network it never answers; only the description of the app is shown there. The files themselves never leave the device. This feature is still being tested.',
      'Другие рабочие места в вашей собственной сети (код руководителя) могут спрашивать. Workflow PDF Pro отвечает именем файла, а по желанию и коротким отрывком текста страниц. В открытой сети оно никогда не отвечает; там видно только описание приложения. Сами файлы никогда не передаются. Эта функция ещё проходит проверку.',
      'يمكن لأماكن العمل الأخرى في شبكتك الخاصة (رمز المدير) أن تسأل. يجيب Workflow PDF Pro باسم الملف، وعند الرغبة بمقتطف قصير من نص الصفحات أيضًا. في الشبكة العامة لا يجيب أبدًا؛ هناك يظهر وصف التطبيق فقط. الملفات نفسها لا تخرج أبدًا. هذه الوظيفة ما زالت قيد الاختبار.'],
    an: ['Anderen antworten (Test)', 'Answer others (test)', 'Отвечать другим (тест)', 'الإجابة للآخرين (اختبار)'],
    ausschnitt: ['Mit Ausschnitt antworten (Test)', 'Answer with an excerpt (test)', 'Отвечать с отрывком (тест)', 'الإجابة مع مقتطف (اختبار)'],
    standAus: ['○ Antwortet nicht', '○ Not answering', '○ Не отвечает', '○ لا يجيب'],
    standOeffentlich: ['○ Antwortet nicht · geht nur im eigenen Netz (Chefcode)', '○ Not answering · only works in your own network (boss code)', '○ Не отвечает · только в своей сети (код руководителя)', '○ لا يجيب · يعمل فقط في شبكتك الخاصة (رمز المدير)'],
    standAusschnitt: ['● Antwortet im eigenen Netz mit Ausschnitt · {n} Dokument(e)', '● Answering in your own network with excerpts · {n} document(s)', '● Отвечает в своей сети с отрывком · документов: {n}', '● يجيب في شبكتك الخاصة مع مقتطف · المستندات: {n}'],
    standNamen: ['● Antwortet im eigenen Netz mit Dateinamen · {n} Dokument(e)', '● Answering in your own network with file names · {n} document(s)', '● Отвечает в своей сети именами файлов · документов: {n}', '● يجيب في شبكتك الخاصة بأسماء الملفات · المستندات: {n}'],
    ohneModell: [' · ohne Sprachmodell geht keine Antwort hinaus, bis es geladen ist', ' · without the language model no answer is sent until it is loaded', ' · без языковой модели ответы не отправляются, пока она не загрузится', ' · بدون النموذج اللغوي لا تُرسل أي إجابة حتى يُحمَّل'],
    keinMycel: ['Das Mycel ist nicht geladen.', 'The mycelium is not loaded.', 'Мицелий не загружен.', 'الميسيليوم غير محمّل.'],
    keinMatch: ['Modul 04 (Treffer) ist nicht geladen.', 'Module 04 (matches) is not loaded.', 'Модуль 04 (совпадения) не загружен.', 'الوحدة 04 (المطابقات) غير محمّلة.'],
    keinModell: ['Erst in der Bibliothek „Suche nach Bedeutung“ einschalten (Sprachmodell laden). Ohne Modell kann diese App keine Fragen vergleichen.', 'First turn on “Search by meaning” in the library (loads the language model). Without the model this app cannot compare questions.', 'Сначала включите в библиотеке «Поиск по смыслу» (загрузится языковая модель). Без модели приложение не может сравнивать вопросы.', 'فعّل أولًا «البحث بالمعنى» في المكتبة (تنزيل النموذج اللغوي). من دون النموذج لا يستطيع التطبيق مقارنة الأسئلة.'],
    nurEigen: ['Antworten geht nur im eigenen Netz. Richte oben zuerst den Chefcode ein.', 'Answering only works in your own network. First set up the boss code above.', 'Отвечать можно только в своей сети. Сначала настройте выше код руководителя.', 'الإجابة ممكنة فقط في شبكتك الخاصة. أعدّ أولًا رمز المدير أعلاه.'],
    gesperrt: ['Die Ablage ist gesperrt. Entsperre sie zuerst.', 'The storage is locked. Unlock it first.', 'Хранилище заблокировано. Сначала разблокируйте его.', 'المخزن مقفل. افتح قفله أولًا.'],
    keineKennung: ['Dieses Gerät hat im Netz noch keine eigene Kennung. Öffne die Kachel „Siegel“, erzeuge dort die Identität und signiere sie. Danach geht das Antworten.', 'This device has no ID of its own in the network yet. Open the “Seal” tile, create the identity there and sign it. Then answering works.', 'У этого устройства ещё нет собственного идентификатора в сети. Откройте плитку «Печать», создайте там идентичность и подпишите её. После этого можно отвечать.', 'ليس لهذا الجهاز معرّف خاص به في الشبكة بعد. افتح مربع «ختم» وأنشئ الهوية هناك ووقّعها. بعد ذلك تعمل الإجابة.'],
    anmelden: ['Anmelden im Netz fehlgeschlagen.', 'Signing in to the network failed.', 'Не удалось войти в сеть.', 'فشل تسجيل الدخول إلى الشبكة.'],
    nichtAn: ['Antworten ließ sich nicht einschalten.', 'Answering could not be turned on.', 'Не удалось включить ответы.', 'تعذّر تفعيل الإجابة.']
  };
  const t = k => TX[k][Math.max(0, ['de', 'en', 'ru', 'ar'].indexOf(String((W.document && document.documentElement.lang) || 'de').slice(0, 2)))];
  const rdv = () => W.SbkimRendezvous || null;
  /* Nur was Modul 23 jetzt wirklich benutzt, zählt – nicht, was gespeichert ist oder gerade erst abgeleitet wird (darum nicht ProChefcode.imEigenenNetz). */
  const lage = () => { try { return String(rdv()._meta.network || ''); } catch { return ''; } };
  const eigen = () => lage() === 'eigen';
  const txt = v => (v === undefined || v === null || typeof v === 'object' ? '' : String(v));   // ein beschädigtes Dokument kann einen Namen in falscher Form tragen

  // ---------- reine Logik (ohne DOM, ohne Datenbank; in tools/native/test-netz.mjs geprüft) ----------
  /** Höchstens `max` Abschnitte: die ersten und immer die letzten ENDE (Briefende). */
  function abschnitteWaehlen(a, max = JE_DOK) {
    a = Array.isArray(a) ? a : [];
    if (max <= 0) return [];
    if (a.length <= max) return a.slice();
    const e = Math.min(ENDE, max);
    return [...a.slice(0, max - e), ...a.slice(a.length - e)];
  }
  const titel = d => txt(d && d.name).replace(/\.[a-z0-9]{2,5}$/i, '').slice(0, 150) || 'Dokument';
  const label = d => 'Dokument · ' + titel(d);
  const fold = s => txt(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');
  const woerter = frage => fold(frage).split(/[^\p{L}\p{N}]+/u).filter(w => w.length >= 3);
  /** Ausschnitt um das erste Suchwort, höchstens `max` Zeichen. */
  function ausschnitt(text, frage, max) {
    const t = txt(text).replace(/\s+/g, ' ').trim();
    if (!t) return '';
    const f = fold(t); let pos = -1;
    for (const w of woerter(frage)) { const i = f.indexOf(w); if (i >= 0 && (pos < 0 || i < pos)) pos = i; }
    const start = Math.max(0, (pos < 0 ? 0 : pos) - Math.floor(max / 3));
    let s = t.slice(start, start + max);
    if (start > 0) s = '…' + s.slice(1);
    if (start + max < t.length) s = s.slice(0, -1) + '…';
    return s;
  }
  function ausschnittLabel(l, text, frage, max = LABEL_MAX) {
    l = txt(l).slice(0, max);
    const rest = max - l.length - 3;
    if (!txt(text).trim() || rest < 40) return l;
    const a = ausschnitt(text, frage, rest);
    return a ? (l + ' — ' + a).slice(0, max) : l;
  }
  const vek = v => (v instanceof Float32Array ? v : (v && typeof v.length === 'number' ? Float32Array.from(v) : null));
  /**
   * Korpus mit Ausschnitt aus Dokumenten und gespeicherten Abschnitten.
   * @param {object[]} docs  Einträge des Fachs „docs“ ({id,name,createdAt})
   * @param {Map<string,{page,text,v}[]>} stuecke  Abschnitte je Dokument (lückenlos aus „vektoren“)
   * @returns {{eintraege:object[], texte:Map<string,string>}}
   */
  function korpusMitAusschnitt(docs, stuecke) {
    const aus = [], texte = new Map();
    let budget = GESAMT;
    const sortiert = (docs || []).filter(d => d && d.id).slice().sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0)).slice(0, DOKS_MAX);
    for (const d of sortiert) {
      if (budget <= 0) break;
      const st = (stuecke.get(d.id) || []).filter(x => x && x.text && vek(x.v));
      if (!st.length) continue;
      const teile = abschnitteWaehlen(st, Math.max(1, Math.min(JE_DOK, budget)));
      const anchorId = 'dok:' + d.id, l = label(d);
      texte.set(d.id, st.map(x => x.text).join(' '));
      for (const x of teile) aus.push({ label: l, text: l + ' · ' + x.text, anchorId, passageVec: vek(x.v) });
      budget -= teile.length;
    }
    return { eintraege: aus, texte };
  }
  /** Korpus ohne Ausschnitt: nur Dateinamen (Vektor aus Modul 03, nur aus dem Namen; gemerkt je Name). */
  async function korpusNamen(docs, embed, cache) {
    const aus = [];
    const sortiert = (docs || []).filter(d => d && d.id).slice().sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0)).slice(0, DOKS_MAX);
    for (const d of sortiert) {
      const l = label(d);
      let v = cache.get(l);
      if (!v) { v = vek(await embed(l)); if (!v) continue; cache.set(l, v); }
      aus.push({ label: l, text: l, anchorId: 'dok:' + d.id, passageVec: v });
    }
    return aus;
  }
  /** Wächter für Modul 23: darf gerade nicht geantwortet werden, kommt gar keine Antwort – auch kein Dateiname und keine leere Antwort.
      Geprüft wird vor der Suche und noch einmal danach: gesperrt oder ins öffentliche Netz gewechselt wird vielleicht mitten in einer Antwort.
      „Keine Antwort“ = das Versprechen bleibt offen, Modul 23 gibt dann nichts hinaus (es schickte sonst auch eine leere Trefferliste). */
  function waechter(echt, darfJetzt) {
    const w = Object.create(echt || null), nie = () => new Promise(() => {});
    w.queryLocal = async (frage, k, opts) => { if (!darfJetzt()) return nie(); const h = await echt.queryLocal(frage, k, opts); return darfJetzt() ? h : nie(); };
    return w;
  }
  /** Modul 04 mit eigenem Bestand je Frage, ohne ihn anzumelden (setLocalCorpus gälte für jeden, der fragt). */
  function mitBestand(echt, holen) {
    const w = Object.create(echt || null);
    w.queryLocal = async (frage, k, opts) => echt.queryLocal(frage, k, { ...opts, corpus: await holen() });
    return w;
  }
  /** Je Dokument ein Treffer mit Ausschnitt; außerhalb eines eigenen Netzes nichts. */
  function antwortFilter(echt, { istEigen, texte }) {
    const f = Object.create(echt || null);
    f.queryLocal = async (frage, k, opts) => {
      if (typeof istEigen !== 'function' || !istEigen()) return [];
      const kk = Number.isInteger(k) && k > 0 ? k : 5;
      const hits = await echt.queryLocal(frage, kk * 4, opts);
      const gesehen = new Set();
      return (Array.isArray(hits) ? hits : []).filter(h => {
        const a = txt(h && h.anchorId); if (!a) return true;
        if (gesehen.has(a)) return false; gesehen.add(a); return true;
      }).slice(0, kk).map(h => {
        const id = txt(h && h.anchorId).startsWith('dok:') ? txt(h.anchorId).slice(4) : '';
        const t = id ? texte().get(id) : '';
        return { ...h, label: ausschnittLabel(h && h.label, t, frage) };
      });
    };
    f.__wppAusschnitt = true;
    return f;
  }

  /** Mit dem Modell eingeordnet, das jetzt rechnet? Vektoren zweier Modelle sind nicht vergleichbar (Bauregel Bedeutungssuche § 11 Nr. 7; Kennung im Kern ab 1.2.21). */
  function selbesModell(sig) {
    const B = W.WFP && W.WFP.Bedeutung; if (!B || typeof B.modellVon !== 'function' || typeof B.kennung !== 'function') return true;
    try { return B.modellVon(sig) === B.kennung(W.SbkimEmbedding); } catch { return false; }
  }
  /** Gesperrt, gestört, wird gerade gesperrt oder noch nicht geöffnet? Ohne Tresor-Hülle nie. */
  const zu = () => { const g = W.WFPNativeVault && W.WFPNativeVault.gate; return !!g && !!(g.blocked || g.fault || g.pausing); };
  // ---------- Datenbank des Kerns: nur lesen, nur bei offener Ablage ----------
  async function lesen() {
    if (!W.indexedDB || zu()) return { docs: [], stuecke: new Map() };
    try { if (typeof indexedDB.databases === 'function' && !(await indexedDB.databases()).some(x => x.name === DB_NAME)) return { docs: [], stuecke: new Map() }; } catch { /* weiter */ }
    const db = await new Promise((ok, no) => {
      const r = indexedDB.open(DB_NAME);   // ohne Version: nie ein Versionssprung von hier (Lehre V3 #34)
      r.onupgradeneeded = () => { try { r.transaction.abort(); } catch { /* nicht anlegen */ } };
      r.onsuccess = () => { const d = r.result; d.onversionchange = () => d.close(); ok(d); };
      r.onerror = () => no(r.error);
    });
    try {
      const alle = name => new Promise(ok => {
        if (!db.objectStoreNames.contains(name)) return ok([]);
        const q = db.transaction(name).objectStore(name).getAll(); q.onsuccess = () => ok(q.result || []); q.onerror = () => ok([]);
      });
      const docs = await alle('docs'), roh = await alle('vektoren');
      const koepfe = new Map(), bloecke = new Map();
      for (const r of roh) {
        const i = txt(r.id).indexOf('#');
        if (i < 0) koepfe.set(r.id, r);
        else { const id = r.id.slice(0, i); if (!bloecke.has(id)) bloecke.set(id, new Map()); bloecke.get(id).set(+r.id.slice(i + 1), r.st || []); }
      }
      const stuecke = new Map();
      for (const [id, k] of koepfe) {
        if (!k.sig || !k.n || !selbesModell(k.sig)) continue;
        const st = [], bs = bloecke.get(id) || new Map();
        for (let b = 0; bs.has(b); b++) st.push(...bs.get(b));   // nur lückenlos, wie der Kern
        if (st.length) stuecke.set(id, st.slice(0, k.n));
      }
      return { docs, stuecke };
    } finally { try { db.close(); } catch { /* fail-soft */ } }
  }

  // ---------- Antworten an/aus ----------
  let lauf = { an: false, beginnt: false, mitAusschnitt: false, anzahl: 0 };
  let texteLive = new Map();
  const namenCache = new Map();
  const embed = () => W.SbkimEmbedding;

  /** Die eine Stelle, die entscheidet, ob gerade etwas hinausgehen darf. */
  const darf = () => (lauf.an || lauf.beginnt) && eigen() && !zu();

  /** Der Bestand für die aktuelle Lage, bei jeder Frage neu gelesen; außerhalb des eigenen Netzes leer. */
  async function korpus() {
    if (!darf()) return [];
    const { docs, stuecke } = await lesen();
    if (lauf.mitAusschnitt) {
      const k = korpusMitAusschnitt(docs, stuecke);
      texteLive = k.texte; lauf.anzahl = new Set(k.eintraege.map(e => e.anchorId)).size;
      return k.eintraege;
    }
    const e = embed();
    const k = await korpusNamen(docs, t => e.embedPassage(t), namenCache);
    lauf.anzahl = k.length;
    return k;
  }

  /** Der Riegel von Modul 23 (configure({ canAnswer }), gefragt vor der Suche und direkt vor dem Senden). Eine Fassung ohne ihn lehnt die Angabe
      ab oder übergeht sie; dicht ist es auch dann (waechter). Eigener Aufruf, damit das Ablehnen den Rest nicht verhindert. */
  function riegeln() { const r = rdv(); if (!r || typeof r.configure !== 'function') return false; try { r.configure({ canAnswer: darf }); } catch { /* kennt ihn nicht */ } return true; }
  /** Wird das eigene Netz gerade erst abgeleitet (gleich nach dem Start oder nach einem neuen Code), kurz darauf warten. */
  async function eigenAbwarten() { for (let i = 0; i < 50 && lage() === 'wird-abgeleitet'; i++) await new Promise(g => setTimeout(g, 100)); return eigen(); }

  async function an({ mitAusschnitt = false } = {}) {
    const r = rdv(), m = W.SbkimMatch, e = embed();
    if (!r || typeof r.enableAnswering !== 'function') return { ok: false, grund: t('keinMycel') };
    if (!(await eigenAbwarten())) { aus(); return { ok: false, grund: t('nurEigen') }; }
    if (zu()) return { ok: false, grund: t('gesperrt') };
    if (!m || typeof m.queryLocal !== 'function') return { ok: false, grund: t('keinMatch') };
    if (!e || typeof e.embedPassage !== 'function' || typeof e.embedQuery !== 'function')
      return { ok: false, grund: t('keinModell') };
    // Ohne eigene Kennung kann Modul 23 nichts anmelden. Angelegt wird sie nur von der Person im Siegel, nie von hier
    if (W.SbkimSpore && typeof W.SbkimSpore.getOwnSpore === 'function') { let s = null; try { s = await W.SbkimSpore.getOwnSpore(); } catch { /* keine */ } if (!s || !s.id) { aus(); return { ok: false, grund: t('keineKennung') }; } }
    aus();
    const dieser = lauf = { an: false, beginnt: true, mitAusschnitt: !!mitAusschnitt, anzahl: 0 };
    const nein = grund => { if (lauf === dieser) aus(); return { ok: false, grund }; };
    try {
      riegeln();
      // Der Kern lädt nur, was auf dem Gerät liegt, nie ungefragt aus dem Netz (ab 1.2.21)
      if (W.WFP && typeof W.WFP.modellBereit === 'function') { try { await W.WFP.modellBereit(); } catch (x) { return nein(x && x.code === 'modell_nicht_auf_dem_geraet' ? t('keinModell') : String((x && x.message) || x)); } }
      else if (typeof e.ladeVomGeraet === 'function') { if (!await e.ladeVomGeraet()) return nein(t('keinModell')); }
      else if (typeof e.init === 'function') await e.init({ nurVomGeraet: true });
      await korpus();   // einmal vorab: Fehler früh melden, Namen eingebettet
      if (!darf() || lauf !== dieser) return nein(t(eigen() ? 'nichtAn' : 'nurEigen'));
      const suche = mitBestand(m, korpus);
      r.configure({ prepareCorpus: null, match: waechter(dieser.mitAusschnitt ? antwortFilter(suche, { istEigen: eigen, texte: () => texteLive }) : suche, darf) });
      const ann = typeof r.connectAndAnnounce === 'function' ? await r.connectAndAnnounce({}).catch(x => ({ ok: false, reason: String((x && x.message) || x) })) : { ok: true };
      if (ann && ann.ok === false) return nein(ann.reason || t('anmelden'));
      if (!darf() || lauf !== dieser) return nein(t(eigen() ? 'nichtAn' : 'nurEigen'));   // inzwischen ausgeschaltet, gesperrt oder das Netz gewechselt
      const res = await r.enableAnswering({}).catch(x => ({ ok: false, reason: String((x && x.message) || x) }));
      if (lauf !== dieser) return { ok: false, grund: t('nichtAn') };
      if (!res || !res.ok || !eigen()) return nein((res && res.reason) || t(eigen() ? 'nichtAn' : 'nurEigen'));
      dieser.an = true; dieser.beginnt = false; dieser.ohneModell = !!res.ohneModell;   // Modul 23 (Sage 13f6fa28): zuhören geht, Treffer gibt es erst mit Modell
      return { ok: true, anzahl: dieser.anzahl, mitAusschnitt: dieser.mitAusschnitt, ohneModell: ohneModell() };
    } catch (x) { return nein(String((x && x.message) || x)); }
  }
  /** Aus. Riegel und Wächter bleiben stehen und sagen jetzt nein: ohne sie dürfte Modul 23 antworten, wenn es jemand anderes einschaltet. */
  function aus() {
    const r = rdv(), m = W.SbkimMatch;
    lauf = { an: false, beginnt: false, mitAusschnitt: false, anzahl: 0 }; texteLive = new Map();
    try { if (r && typeof r.disableAnswering === 'function') r.disableAnswering(); } catch { /* fail-soft */ }
    try { if (r && typeof r.configure === 'function') r.configure({ prepareCorpus: null, match: m && typeof m.queryLocal === 'function' ? waechter(m, darf) : null }); } catch { /* fail-soft */ }
    riegeln();
    return { ok: true };
  }
  /** Ist das eigene Netz weg (Chefcode entfernt oder ungültig), ist auch das Antworten aus und bleibt es: ein neuer Code schaltet es nicht von selbst wieder ein. */
  function nachsehen() {
    if (!lauf.an || !['oeffentlich', 'raum', 'ungueltig'].includes(lage())) return;
    aus(); merken({ an: false });
  }
  const ohneModell = () => { const e = embed(); return !!lauf.ohneModell && !(e && typeof e.isReady === 'function' && e.isReady()); };
  const stand = () => ({ ohneModell: ohneModell(), an: lauf.an && eigen() && rdv()._meta.answering !== false, mitAusschnitt: lauf.mitAusschnitt, anzahl: lauf.anzahl, eigen: eigen() });

  // ---------- Kasten in den Einstellungen (unter dem Chefcode) ----------
  const merken = v => { try { localStorage.setItem(SPEICHER, JSON.stringify(v)); } catch { /* fail-soft */ } };
  const gemerkt = () => { try { return JSON.parse(localStorage.getItem(SPEICHER) || '{}') || {}; } catch { return {}; } };
  function kasten() {
    const B = W.ProBedienung;
    const k = B.kasten('wpp-netz', t('titel'), { erklaerung: t('info') });
    const el = k.element; el.id = 'wppNetz'; el.dataset.keinUe = '';
    const rumpf = el.querySelector('.pro-kasten-rumpf') || el;
    const zeile = document.createElement('p'); zeile.className = 'pro-zustand'; zeile.dataset.netzStand = '';
    const schalter = (name, text) => { const l = document.createElement('label'); l.className = 'pro-schalter'; const c = document.createElement('input'); c.type = 'checkbox'; c.dataset[name] = ''; l.append(c, ' ' + text); return { l, c }; };
    const s1 = schalter('netzAn', t('an')), s2 = schalter('netzAusschnitt', t('ausschnitt'));
    const meldung = document.createElement('p'); meldung.className = 'hinweis'; meldung.dataset.netzMeldung = ''; meldung.setAttribute('role', 'status');
    rumpf.append(zeile, s1.l, s2.l, meldung);
    const zeichnen = () => {
      const s = stand();
      s1.c.checked = s.an; s2.c.checked = s.an && s.mitAusschnitt; s1.c.disabled = s2.c.disabled = !s.eigen;
      zeile.textContent = s.an ? t(s.mitAusschnitt ? 'standAusschnitt' : 'standNamen').replace('{n}', String(s.anzahl)) + (s.ohneModell ? t('ohneModell') : '') : t(s.eigen ? 'standAus' : 'standOeffentlich');
      return JSON.stringify([s.an, s.eigen, s.mitAusschnitt, s.ohneModell]);
    };
    // Der Chefcode steht im Kasten darüber und wird bei offenen Einstellungen geändert: nachsehen und nur bei einer Änderung neu zeichnen.
    let zuletzt = '';
    const folgen = () => { if (!el.isConnected) return; nachsehen(); if (!laeuft) { const s = stand(), jetzt = JSON.stringify([s.an, s.eigen, s.mitAusschnitt, s.ohneModell]); if (jetzt !== zuletzt) zuletzt = zeichnen(); } setTimeout(folgen, 700); };
    let laeuft = false;
    const schalten = async () => {
      meldung.textContent = '';
      if (!s1.c.checked) { aus(); merken({ an: false }); zeichnen(); return; }
      laeuft = true;
      const r = await an({ mitAusschnitt: s2.c.checked }).finally(() => { laeuft = false; });
      if (!r.ok) { meldung.textContent = r.grund; s1.c.checked = false; merken({ an: false }); }
      else merken({ an: true, mitAusschnitt: r.mitAusschnitt });
      zeichnen();
    };
    s1.c.addEventListener('change', schalten);
    s2.c.addEventListener('change', () => { if (s1.c.checked) schalten(); });
    zuletzt = zeichnen(); setTimeout(folgen, 700);
    return el;
  }
  function einsetzen() {
    if (!W.ProBedienung || document.getElementById('wppNetz')) return;
    const nach = document.getElementById('wppChefcode');
    if (!nach) return;
    nach.after(kasten());
  }
  new MutationObserver(einsetzen).observe(document.documentElement, { childList: true, subtree: true });

  // Gemerkt „an“: nach dem Start wieder einschalten, sobald eigenes Netz, Mycel und Modell da sind (das Modell lädt nur der Kern, nie diese Datei).
  // Bis 1.0.38 galt der Schalter auch öffentlich. Steht kein eigenes Netz in der Einstellung, wird darum nichts verbunden und das Gemerkte gelöscht.
  let versuche = 0;
  const netzGespeichert = () => { try { return !!rdv().readNetwork().present; } catch { return false; } };
  const wieder = () => {
    const g = gemerkt();
    if (!g.an || lauf.an) return;
    if (zu()) { setTimeout(wieder, 3000); return; }   // erst nach dem Entsperren, das zählt nicht als Versuch
    if (versuche++ > 40) return;
    if (rdv() && lage() && !eigen() && lage() !== 'wird-abgeleitet' && !netzGespeichert()) { merken({ an: false }); return; }
    if (eigen() && W.SbkimMatch && embed()) { an({ mitAusschnitt: !!g.mitAusschnitt }); return; }
    setTimeout(wieder, 3000);
  };
  // Der Riegel steht, sobald Modul 23 geladen ist, auch ohne Schalter; danach sieht alle 5 s jemand nach, ob das eigene Netz noch da ist.
  const wachen = () => { if (riegeln()) { setInterval(nachsehen, 5000); return; } setTimeout(wachen, 200); };
  wachen();
  addEventListener('load', () => setTimeout(wieder, 2000));

  W.WPPNetz = Object.freeze({ abschnitteWaehlen, ausschnittLabel, korpusMitAusschnitt, korpusNamen, antwortFilter, waechter, mitBestand, darf, lesen, an, aus, stand, einsetzen,
    JE_DOK, GESAMT, ENDE, LABEL_MAX });
})();
