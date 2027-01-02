/* Native export/share adapters; no modification of PDF output or source event handlers. */
(() => {
  'use strict';
  if (!window.Capacitor?.isNativePlatform?.()) return;
  const api = Capacitor.Plugins.WorkflowFiles, blobs = new Map();
  if (typeof api?.begin !== 'function') throw new Error('WorkflowFiles native bridge unavailable');
  const create = URL.createObjectURL.bind(URL), revoke = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = blob => { const url = create(blob); blobs.set(url, blob); return url; };
  URL.revokeObjectURL = url => { blobs.delete(url); revoke(url); };
  const words = {
    back: ['Zurück', 'Back', 'Назад', 'رجوع'], print: ['Drucken', 'Print', 'Печать', 'طباعة'],
    save: ['Speichern unter …', 'Save as …', 'Сохранить как …', 'حفظ باسم …'],
    // Je Aktion eine klare Meldung (Abnahme HS-WPP 21.12.2026): was nicht geklappt hat, ohne Fachsatz
    printFail: ['Drucken hat nicht geklappt.', 'Printing did not work.', 'Не удалось напечатать.', 'تعذّرت الطباعة.'],
    shareFail: ['Teilen hat nicht geklappt.', 'Sharing did not work.', 'Не удалось поделиться.', 'تعذّرت المشاركة.'],
    saveFail: ['Speichern hat nicht geklappt.', 'Saving did not work.', 'Не удалось сохранить.', 'تعذّر الحفظ.'],
    showFail: ['Anzeigen hat nicht geklappt.', 'Showing the document did not work.', 'Не удалось показать документ.', 'تعذّر عرض المستند.'],
    linkFail: ['Link öffnen hat nicht geklappt.', 'Opening the link did not work.', 'Не удалось открыть ссылку.', 'تعذّر فتح الرابط.'],
    saved: ['Datei gespeichert und geprüft.', 'File saved and verified.', 'Файл сохранён и проверен.', 'تم حفظ الملف والتحقق منه.'],
    shared: ['Teilen-Fenster geöffnet. Eine Zustellung an andere Apps wird nicht bestätigt.', 'Share window opened. Delivery to another app is not confirmed.', 'Окно отправки открыто. Доставка в другое приложение не подтверждается.', 'فُتحت نافذة المشاركة. لا يُؤكَّد التسليم إلى تطبيق آخر.']
  };
  const t = key => words[key][Math.max(0, ['de', 'en', 'ru', 'ar'].indexOf(document.documentElement.lang))];
  function notify(text) {
    let line = document.getElementById('nativeFileStatus');
    if (!line) { line = document.createElement('p'); line.id = 'nativeFileStatus'; line.setAttribute('role', 'status'); document.body.append(line); }
    line.textContent = text;
    // Neues Design (Abnahme 21.12.2026): nur EIN Hinweis im Stil des Kerns – „Datei gespeichert und geprüft.“ ersetzt dort „PDF gespeichert“;
    // die Zeile bleibt als Statusquelle (role=status) im Dokument, aber unsichtbar. Ohne Kern-Hinweis wie bisher die gelbe Zeile.
    const toast = window.__wfpdf?.dlg?.toast;
    if (toast && document.documentElement.classList.contains('wpp-neu')) { line.hidden = true; toast(text); return; }
    line.hidden = false;
    clearTimeout(notify.timer); notify.timer = setTimeout(() => { line.hidden = true; }, 8000);
  }
  const fail = key => error => { if (error?.name !== 'AbortError') notify(t(key)); };   // Abbrechen durch den Nutzer ist kein Fehler
  const encode = bytes => { let text = ''; for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(text); };
  async function transfer(blob, name) {
    const { id } = await api.begin({ name: name || blob.name || 'Dokument.pdf', mime: blob.type || 'application/octet-stream' });
    try {
      for (let offset = 0; offset < blob.size; offset += 262144) {
        const bytes = new Uint8Array(await blob.slice(offset, offset + 262144).arrayBuffer());
        await api.append({ id, offset, data: encode(bytes) });
      }
      await api.finish({ id, size: blob.size }); return id;
    } catch (error) { await api.abort({ id }).catch(() => {}); throw error; }
  }
  async function save(blob, name) {
    const id = await transfer(blob, name);
    // Ziel im Tresor-Ordner: Android fragt nach (TresorSchutz.java); abgelehnt → Hinweis statt stiller Stille.
    try { const result = await api.save({ id, language: document.documentElement.lang || 'de' }); if (result.saved) notify(t('saved')); else if (result.imTresor) notify(window.WFPWoLiegtWas?.text('imTresor') || t('saveFail')); return result; }
    finally { await api.abort({ id }).catch(() => {}); }
  }
  let sharing = false;
  const canShare = data => {
    const possible=Boolean(data && (Array.isArray(data.files) ? data.files.length && data.files.every(file => file instanceof Blob) : data.url || data.text));
    if(possible&&data.files)window.WFPProTransfers?.capture(data.files);
    return possible;
  };
  Object.defineProperty(navigator, 'canShare', { configurable: true, value: canShare });
  Object.defineProperty(navigator, 'share', { configurable: true, value: async data => {
    if (!canShare(data)) throw new TypeError('Unsupported share data');
    if (sharing) throw new DOMException('Share already active', 'InvalidStateError');
    sharing = true; const ids = []; let opened = false;
    try {
      if(await window.WFPProVerbund?.offer(data.files))return;
      if(await window.WFPWindowsShare?.(data)){notify(t('shared'));return;}
      for (const file of data.files || []) ids.push(await transfer(file, file.name));
      const result = await api.share({ ids, title: data.title || '', text: data.text || '', url: data.url || '' });
      opened = result.opened === true;
      if(opened&&result.deliveryConfirmed===false)setTimeout(()=>notify(t('shared')),0);
    } catch (error) {
      // Der Kern schluckt diesen Fehler still: hier sagen. Abbrechen ist kein Fehler. „wppGemeldet“: Aufrufer meldet nicht noch einmal.
      if (error?.name !== 'AbortError') { notify(t('shareFail')); try { error.wppGemeldet = true; } catch { /* nur Vermerk */ } }
      throw error;
    } finally {
      // A receiving app may read after the chooser returns. Keep shared tickets until cache cleanup.
      if (!opened) for (const id of ids) await api.abort({ id }).catch(() => {});
      sharing = false;
    }
  } });
  const nativeClick = HTMLAnchorElement.prototype.click;
  function download(anchor) {
    if (!anchor.hasAttribute('download')) return false;
    const blob = blobs.get(anchor.href);
    if (!blob) return false;
    void save(blob, anchor.download).catch(fail('saveFail')); return true;
  }
  HTMLAnchorElement.prototype.click = function () { if (!download(this)) return nativeClick.call(this); };
  document.addEventListener('click', event => {
    const anchor = event.target.closest?.('a');
    if (anchor && download(anchor)) { event.preventDefault(); event.stopImmediatePropagation(); }
  }, true);

  let viewer = null;
  async function preview(blob) {
    viewer?.close();
    const name = (String(window.__wfpdf?.S.doc?.name || 'Dokument').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'Dokument') + '.pdf';
    const panel = document.createElement('section'); panel.className = 'native-pdf-view';
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true');
    const row = document.createElement('nav'), pages = document.createElement('div');
    const button = (label, click) => { const b = document.createElement('button'); b.className = 'knopf'; b.textContent = label; b.onclick = click; row.append(b); return b; };
    let pdf, observer, closed = false;
    const close = () => { closed = true; observer?.disconnect(); void pdf?.destroy(); panel.remove(); if (viewer === panel) viewer = null; };
    panel.close = close; viewer = panel;
    button(t('back'), close);
    button(t('print'), () => { void transfer(blob, name).then(id => api.print({ id })).catch(fail('printFail')); });
    button(t('save'), () => { void save(blob, name).catch(fail('saveFail')); });
    panel.append(row, pages); document.body.append(panel);
    try {
      pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
      if (closed) { await pdf.destroy(); return; }
      observer = new IntersectionObserver(entries => {
        for (const entry of entries) if (entry.isIntersecting) {
          observer.unobserve(entry.target);
          void (async () => {
            const page = await pdf.getPage(Number(entry.target.dataset.page)); if (closed) return;
            const viewport = page.getViewport({ scale: 1 });
            const scale = Math.min(2, devicePixelRatio || 1) * Math.min(1280, Math.max(280, pages.clientWidth - 24)) / viewport.width;
            const view = page.getViewport({ scale }); const canvas = entry.target;
            canvas.width = Math.ceil(view.width); canvas.height = Math.ceil(view.height);
            await page.render({ canvasContext: canvas.getContext('2d'), viewport: view }).promise;
          })().catch(() => { if (!closed) notify(t('showFail')); });
        }
      }, { root: pages, rootMargin: '400px' });
      for (let page = 1; page <= pdf.numPages; page++) {
        const canvas = document.createElement('canvas'); canvas.dataset.page = page;
        canvas.setAttribute('aria-label', String(page)); pages.append(canvas); observer.observe(canvas);
      }
    } catch { close(); notify(t('showFail')); }
  }
  const open = window.open.bind(window);
  window.open = (url, target, features) => {
    const blob = blobs.get(String(url));
    if (blob?.type === 'application/pdf') { void preview(blob); return { close: () => viewer?.close(), focus() {} }; }
    try {
      const link = new URL(url, location.href);
      if (['http:', 'https:', 'mailto:', 'tel:'].includes(link.protocol) && link.origin !== location.origin) {
        void api.openLink({ url: link.href }).catch(fail('linkFail')); return { close() {}, focus() {} };
      }
    } catch { /* Original behavior for URLs not handled by a native adapter. */ }
    return open(url, target, features);
  };
  /* Windows: ein Link mit target="_blank" geht an window.open vorbei, WebView2 macht daraus ein nacktes zweites Fenster statt des Browsers
     („Im Browser öffnen“ im Video-Fenster, Schlüsselseite im Copilot). Darum hier derselbe Weg wie oben. Android lenkt solche Links selbst hinaus. */
  if (Capacitor.getPlatform?.() === 'windows') {
    const aussen = (event, mitte) => { const link = event.target.closest?.(mitte ? 'a[href]' : 'a[href][target="_blank"]');
      return link && event.button === (mitte ? 1 : 0) && ['http:', 'https:', 'mailto:', 'tel:'].includes(link.protocol) && link.origin !== location.origin ? link : null; };
    const hinaus = (event, link) => { if (event.defaultPrevented) return; event.preventDefault(); void api.openLink({ url: link.href }).catch(fail('linkFail')); };
    window.addEventListener('click', event => { const link = aussen(event); if (link) hinaus(event, link); });
    window.addEventListener('auxclick', event => { const link = aussen(event, true); if (link) hinaus(event, link); });   // mittlere Maustaste: öffnete auch ohne target ein zweites Fenster
    // Webadressen in Formularfeldern halten den Klick an (Kern, linkFeld): dann am Link selbst, nach dessen eigenem Zuhörer
    window.addEventListener('click', event => { const link = aussen(event); link?.addEventListener('click', e => { if (e === event && e.cancelBubble) hinaus(e, link); }, { once: true }); }, true);
  }
  window.WFPNativeNavigation = { back() {
    const nativeDialog=[...document.querySelectorAll('dialog[open]')].at(-1);
    if(nativeDialog){if(nativeDialog.dispatchEvent(new Event('cancel',{cancelable:true})))nativeDialog.close();return true;}
    if (viewer) { viewer.close(); return true; }
    const dialogs = [...document.querySelectorAll('#modals .dlg-grund')];
    if (dialogs.length) {
      // Unterblatt aus den Einstellungen: Zurück = ‹ (in die Liste), nicht × (native-einstellungen.js)
      const top = dialogs.at(-1), cancel = top.querySelector('.wpp-ub[data-wpp-ub-liste] > .wpp-ub-kopf .wpp-ub-zurueck, #wppSprache .wpp-sr-blatt:not([hidden]) .wpp-sr-rund, #wppSprache .wpp-sr-test:not([hidden]) .wpp-sr-rund')
        || top.querySelector('[data-n],[data-abbruch],[data-x],[data-zurueck]');
      if (cancel) cancel.click(); else top.click();
      return true;
    }
    if (document.getElementById('sc-ed')?.classList.contains('on')) { document.getElementById('edZurueck').click(); return true; }
    return false;
  } };
  window.WFPNativeFiles = Object.freeze({ save, transfer });
})();
