// Drehbuch des Erklärvideos Workflow PDF Pro. Jede Szene ist eine Funktion; die Reihenfolge ist die des Films.
export const SZENEN = {};
const TITEL = `<div class="floh hopst"></div><h1 class="auf">Workflow <span>PDF Pro</span></h1>
  <p class="auf">Scannen, ausfüllen, prüfen, ablegen — alles auf deinem Gerät</p>`;

// Vor der Aufnahme: Ordner „Alle“ zeigen, Hinweise abwarten
export async function VORHER(S) {
  const { app } = S;
  await app.click('#wppOrdnerWahl'); await S.fest(400);
  await app.click(await S.knopf('body', /^Alle\s*\d*$/)); await S.fest(600);
  await app.waitForFunction(() => !document.querySelector('#toast.an, .toast.an, .toast.zeigen'), null, { timeout: 8000 }).catch(() => {});
  await S.fest(2500);
}

SZENEN.anfang = async S => {
  await S.karte(TITEL, 'blende', null, 2600);
  await S.kartenWeg('fliessen');
};

// Eröffnung (Klaus 2027-01-01): „Was kann diese App? … die einzelnen Punkte fließen lassen. Ein Punkt, dann der nächste“ —
// sieben Punkte in der Reihenfolge, wie man arbeitet, jeder allein und groß; am Ende alle sieben ruhig als Übersicht.
export const PUNKTE = [
  ['📷', 'Scannen', 'Foto, Scanner oder ein ganzer Stapel', 'wisch'],
  ['🔎', 'Durchsuchen', 'Texterkennung auf dem Gerät', 'schieben'],
  ['🖍️', 'Bearbeiten', 'markieren, Text ändern, Seiten ordnen', 'blaettern'],
  ['✍️', 'Ausfüllen', 'Formulare ausfüllen und unterschreiben', 'wischHoch'],
  ['🌍', 'Übersetzen', 'auch dicke Handbücher, Teil für Teil', 'wisch'],
  ['🛡️', 'Prüfen', 'versteckte Anweisungen finden', 'schieben'],
  ['🔒', 'Sichern', 'im Tresor auf deinem Gerät, ohne Cloud', 'blaettern'],
];
SZENEN.ueberblick = async S => {
  await S.text(''); await S.kapitel('', '');
  for (let i = 0; i < PUNKTE.length; i++) {
    const [sym, t, u, art] = PUNKTE[i];
    await S.karte(`<div class="punktnr">${i + 1} von 7</div><div class="frage auf">Was kann Workflow PDF Pro?</div><div class="sym auf" style="font-size:190px">${sym}</div><h1 class="auf" style="font-size:118px">${t}</h1><p class="auf" style="font-size:52px;max-width:90%">${u}</p>`, i ? art : 'blende', null, 2400, 'folie');
    await S.foto('punkt' + (i + 1));
  }
  await S.karte(`<h1 class="auf">Was kann Workflow PDF Pro?</h1><div class="raster">${PUNKTE.map(p => `<div class="auf"><div class="z">${p[0]}</div><b>${p[1]}</b></div>`).join('')}</div>`, 'blende', null, 5200, 'uebersicht');
  await S.foto('uebersicht');
  await S.kartenWeg('fliessen');
};

SZENEN.bibliothek = async S => {
  const { app, page, tippe, zeige, text, warte, kapitel } = S;
  await kapitel('1', 'Bibliothek');
  await text('Alle Dokumente auf einen Blick — <b>jede Kachel zeigt die erste Seite</b>');
  await warte(2200);
  // große Kachel: die Maus ruht, die Kachel wächst an Ort und Stelle
  await text('Zeiger oder Finger darauf: <b>die Kachel wächst</b> und zeigt alles Weitere');
  const k = await S.dok(/Kontoauszug/);
  const r = await S.rect(k + ' .dok-bild');
  await S.handZu(r.x + r.w / 2, r.y + r.h * 0.6); await page.mouse.move(r.x + r.w / 2, r.y + r.h * 0.6); await S.fest(700);
  await warte(2600);
  await page.mouse.move(40, 1000); await S.handWeg(); await S.fest(500);
  // Ordner
  await text('Ordner stehen oben — <b>ein Tipp</b> zeigt nur, was darin liegt');
  await tippe(await S.knopf('#wppOrdnerZeile', /^Wohnen$/), { nachher: 1600 });
  await tippe('#wppOrdnerWahl', { nachher: 900 });
  await tippe(await S.knopf('body', /^Alle\s*\d*$/), { nachher: 900 });
  // Sortieren
  await text('Sortieren nach <b>Datum, Brief, Name, Größe</b> — in einem kleinen Menü');
  await tippe('#wppSort', { nachher: 1000 });
  await tippe('[data-wpp-sort="seiten"]', { nachher: 1400 });
  await app.evaluate(() => { const w = window.__wfpdf; w.EINST.sortierung = 'name'; w.einstSpeichern(); w.suche.zeichneBibliothek(); });
  await page.keyboard.press('Escape');
  // Suche
  await text('Suchen nach <b>Name oder Inhalt</b> — auch mitten im Text');
  await S.tippeText('#bibSuche', 'Abschlag', { rollen: false });
  await page.keyboard.press('Enter'); await S.fest(1200);
  await warte(2400);
  await app.evaluate(() => { const f = document.getElementById('bibSuche'); f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true })); f.form.requestSubmit?.(); window.scrollTo(0, 0); document.scrollingElement.scrollTop = 0; });
  await S.fest(700);
  // Sprechen statt tippen: ein einziger Treffer öffnet gleich das Dokument an der Fundstelle
  await text('Oder einfach <b>fragen</b> — mit dem Mikrofon');
  await tippe('#bibMic', { nachher: 500, rollen: false });
  await S.handWeg();
  await app.evaluate(() => window.__ereignis('speechstart'));
  for (const t of ['Nach', 'Nachzah', 'Nachzahlung']) { await app.evaluate(t => window.__sag(t, false), t); await S.fest(S.dev ? 60 : 380); }
  await app.evaluate(() => { window.__sag('Nachzahlung', true); window.__ereignis('speechend'); });
  await text('Die App zeigt, <b>wo es steht</b>');
  await app.waitForSelector('#dokGitter .dok [data-fundzeilen], #sc-ed.on .seite .fund', { timeout: 30000 });
  await warte(1400);
  if (!(await app.$('#sc-ed.on'))) await tippe('#dokGitter .dok [data-fundzeilen]', { nachher: 300 });
  await app.waitForSelector('#sc-ed.on .seite .fund', { timeout: 30000 });
  await S.handWeg();
  await S.fest(800);
  { const f = await S.rect('#sc-ed .seite .fund'); await S.zoom(S.pad(f, 40), 1.8); await warte(2800); await S.zoom(null); await warte(1000); }
  await S.zurBibliothek();
  await app.evaluate(() => { const f = document.getElementById('bibSuche'); f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true })); f.form.requestSubmit?.(); window.scrollTo(0, 0); document.scrollingElement.scrollTop = 0; });
  await S.fest(500);
  // Ordnen: mehrere wählen und auf den Ordner ziehen
  await text('Ordnen: <b>mehrere wählen</b> — und auf den Ordner ziehen');
  const a = await S.dok(/Nebenkostenabrechnung/), b = await S.dok(/Hausratversicherung/);   // beide liegen in „Wohnen“: die Zahl im Hinweis stimmt mit der Auswahl
  await tippe(a + ' [data-haken]', { nachher: 400 });
  await tippe(b + ' [data-haken]', { nachher: 700 });
  { const r = await S.rect(b + ' .dok-bild'); const x = r.x + r.w / 2, y = r.y + r.h / 2;
    await S.handZu(x, y); await warte(250); await page.evaluate(() => B.druck()); await page.mouse.move(x, y); await page.mouse.down();
    await page.mouse.move(x - 20, y + 12, { steps: 6 }); await S.handZu(x - 20, y + 12, 120, true); await S.fest(500);
    const z = await S.rect(await S.knopf('body', /^🗂️?\s*Finanzen\s*\d*$/));
    const zx = z.x + z.w * 0.5, zy = z.y + z.h / 2;
    // Zügig ziehen: wer beim Ziehen 250 ms auf einer Karte verweilt, nimmt sie mit (so will es die App).
    // Die Hand gleitet in einem Zug, die Maus folgt in derselben Zeit; erst senkrecht aus dem Gitter, dann zum Ordner.
    const t0 = Date.now(); page.evaluate(([x, y]) => B.handZu(x, y, 520, true), [zx, zy]).catch(() => {});
    for (let i = 1; i <= 13; i++) { const e = i / 13, nx = x - 20 + (zx - x + 20) * e, ny = y + 12 + (zy - y - 12) * e; await page.mouse.move(nx, ny); await page.waitForTimeout(Math.max(0, t0 + i * 40 - Date.now())); }
    await S.handZu(zx, zy, 60, true);
    if (S.dev) console.log('Ordnen: gewählt', await app.evaluate(() => document.querySelector('[data-wahl-zahl]')?.dataset.wahlZahl));
    await S.fest(S.dev ? 300 : 700); await S.foto('ueberOrdner'); await page.mouse.up(); await S.fest(900); }
  if (S.dev) console.log('Ordnen:', await app.evaluate(() => document.querySelector('.toast')?.textContent));
  await S.handWeg(); await S.foto('verschoben');
  if (await app.$('[data-wahl-ende]')) await tippe('[data-wahl-ende]', { nachher: 600 });
  await warte(1200);
};

SZENEN.lesen = async S => {
  const { app, page, tippe, zeige, text, warte, kapitel } = S;
  await kapitel('3', 'Lesen');
  await S.zurBibliothek();
  await text('Ein <b>gescannter Brief</b>: nur ein Bild, kein Text zum Suchen');
  await warte(900);
  await tippe(await S.dok(/Krankenkasse/) + ' .dok-bild', { nachher: 600 });
  await app.waitForSelector('#sc-ed.on .seite canvas', { timeout: 60000 });
  await S.handWeg();
  await app.waitForSelector('.wpp-text-stand[data-stand="gelesen"]', { timeout: 90000 });
  await text('Die App liest ihn selbst — <b>auf dem Gerät</b>, ohne Internet');
  await zeige('.wpp-text-stand', { halten: 500 });
  await S.zoom(S.pad(await S.rect('#wppDokKopf .wpp-dok-titel'), 60), 1.7); await warte(2400); await S.zoom(null); await warte(900);
  await text('Jetzt findet die Suche <b>jedes Wort</b> — auch im Scan');
  await S.tippeText('#edSuche', 'Bonus');
  await page.keyboard.press('Enter'); await S.fest(900);
  await S.handWeg(); await warte(2200);
  await S.foto('suche');
  await text('Das Lämpchen <b>OCR</b> oben: grün heißt, neue Scans werden gelesen');
  await zeige('#wppOcrKnopf', { halten: 2200 });
  await text('Der Punkt daneben: <b>geprüft auf versteckte Anweisungen</b>');
  await tippe('[data-dok-zustand]', { nachher: 1200 });
  await S.foto('zustand');
  await warte(1800);
  if (await app.$('[data-dok-zustand][aria-expanded="true"]')) await tippe('[data-dok-zustand]', { nachher: 600 });
};

SZENEN.pruefen = async S => {
  const { app, page, tippe, zeige, text, warte, kapitel } = S;
  await kapitel('4', 'Prüfen');
  await S.zurBibliothek();
  await text('Der <b>orange Punkt</b> an der Kachel heißt: noch nicht geprüft');
  await zeige(await S.dok(/Steuerbescheid/) + ' .wpp-dok-offen', { halten: 1800, fy: 0.5 });
  await text('Alle auf einmal: oben rechts aufklappen, dann <b>Prüfen</b>');
  await tippe('#wppMehr', { nachher: 900 });
  await tippe('#wppFeld [data-wpp-k="pruefen"]', { nachher: 1000 });
  await tippe('#pruefAlle [data-pruef-alle-los]', { nachher: 900 });
  await tippe(await S.knopf('.dlg, dialog[open]', /^Alle prüfen$/), { nachher: 200 });
  await S.handWeg();
  await S.fest(700); await S.foto('laeuft');
  { const r = await S.rect('#pruefAlle'); await S.zoom(S.pad({ x: r.x, y: r.y, w: Math.min(r.w, 520), h: r.h }, 20), 2.4); }
  await text('Eins nach dem anderen — <b>mit Fortschritt</b>, jederzeit abbrechbar');
  await app.waitForFunction(() => !window.__wfpdf.eingang.ALLE.an, null, { timeout: 180000 });
  await warte(1600); await S.zoom(null); await warte(1100);
  await text('Punkt weg: <b>nichts Verstecktes gefunden</b>. Sonst steht ein ⚠ an der Kachel');
  await warte(2600);
  await S.foto('fertig');
};

SZENEN.uebersetzen = async S => {
  const { app, page, tippe, zeige, text, warte, kapitel } = S;
  await kapitel('10', 'Übersetzen');
  await S.zurBibliothek();
  await text('Formular in fremder Sprache? <b>Übersetzen — mit Aufbau</b>');
  await tippe('#wppMehr', { nachher: 900 });
  await tippe('#wppFeld [data-wpp-k="ueb"]', { nachher: 900 });
  await app.waitForSelector('.dlg [data-dok]', { timeout: 60000 });
  // nur das eben ausgefüllte Formular: anhaken bzw. die anderen abwählen (nicht im Bild nötig, aber ehrlich getippt)
  const umschalten = await app.evaluate(() => [...document.querySelectorAll('.dlg [data-dok]')].filter(c => c.checked !== /Amtsformular/.test(c.parentNode.textContent)).map(c => c.dataset.dok));
  for (const id of umschalten.slice(0, 3)) await tippe(`.dlg [data-dok="${id}"]`, { vorher: 80, nachher: 200 });
  for (const id of umschalten.slice(3)) await app.click(`.dlg [data-dok="${id}"]`);
  await app.waitForSelector('.dlg [data-weg="browser"]:not([disabled])', { timeout: 60000 });
  await tippe('.dlg [data-nach]', { nachher: 200 });
  await app.selectOption('.dlg [data-nach]', 'en');
  await warte(400);
  if (await app.isChecked('.dlg [data-rueck]')) await tippe('.dlg [data-rueck]', { nachher: 200 });
  await text('Deutsch · English · Русский — <b>auf dem Gerät</b>');
  await S.foto('dialog');
  await tippe('.dlg [data-weg="browser"]', { nachher: 300 });
  await S.handWeg();
  await app.waitForSelector('.dlg [data-oeffne]', { timeout: 120000 });
  await warte(700);
  await tippe('.dlg [data-oeffne]', { nachher: 300 });
  await app.waitForSelector('#sc-ed.on .seite canvas', { timeout: 60000 });
  await S.handWeg(); await S.fest(1200);
  const r = await S.rect('#sc-ed .seite canvas');
  await text('Gleiches Blatt, <b>neue Sprache</b> — die Felder kommen mit');
  await S.zoom({ x: r.x, y: r.y, w: r.w, h: 420 }, 1.35);
  await warte(3400); await S.feldMessen('englisch'); await S.foto('englisch');
  await S.zoom(null); await warte(1000);
  // Rückweg: auf Englisch ausfüllen, die Einträge gehen in eine Kopie des deutschen Originals
  await text('Auf Englisch ausfüllen — <b>Einträge zurück ins deutsche Original</b>');
  { const hw = await S.kaestchen(8.4, 66.8); /* erstes Kästchen der beigefügten Unterlagen */  await S.insBild(hw); await tippe(hw, { nachher: 500 }); await S.foto('englisch-getippt'); }
  await tippe('#wppDokKopf [data-dok-pdf]', { nachher: 900 });
  await S.warteAuf('.dlg [data-rueckweg]'); await S.insBild('.dlg [data-rueckweg]');
  await S.foto('rueckweg-wahl');
  await tippe('.dlg [data-rueckweg]', { nachher: 500 });
  await app.waitForSelector('.dlg [data-weg="browser"]:not([disabled])', { timeout: 30000 });
  await S.foto('rueckweg-dialog');
  await tippe('.dlg [data-weg="browser"]', { nachher: 300 });
  await S.handWeg();
  await app.waitForFunction(() => window.__wfpdfRueckweg, null, { timeout: 90000 });
  if (S.dev) console.log('Rückweg:', await app.evaluate(() => JSON.stringify(window.__wfpdfRueckweg)), await app.evaluate(() => document.querySelector('#edName')?.value || document.querySelector('#edName')?.textContent));
  for (let i = 0; i < 3 && await app.$('.dlg [data-oeffne]'); i++) await tippe('.dlg [data-oeffne]', { nachher: 400 });
  await app.waitForSelector('#sc-ed.on .seite canvas', { timeout: 60000 });
  await S.fest(1500);
  await text('Eine <b>Kopie des Originals</b> — mit deinen Einträgen, wieder auf Deutsch');
  await S.feldMessen('Kopie auf Deutsch');
  { const r = await S.rect('#sc-ed .seite canvas'); await S.zoom({ x: r.x, y: r.y, w: r.w, h: 420 }, 1.35); await warte(3200); await S.foto('rueckweg'); await S.zoom(null); await warte(900); }
  // dickes Handbuch
  await S.zurBibliothek();
  await text('Ein <b>dickes Handbuch</b>? Auch das geht');
  const [wahl] = await Promise.all([page.waitForEvent('filechooser'), tippe('#wppLeiste [data-wpp-k="pdf"]', { nachher: 200 })]);
  await wahl.setFiles(S.FOTO.replace(/foto\.jpg$/, 'Handbuch Gartenpumpe GP-40.pdf'));
  await S.handWeg();
  await S.warteAuf('.dlg [data-n]');
  await text('84 Seiten: die App <b>fragt erst</b>, bevor sie lange rechnet');
  await warte(2200);
  await tippe('.dlg [data-n]', { nachher: 800 });
  await S.zurBibliothek();
  await tippe('#wppMehr', { nachher: 900 });
  await tippe('#wppFeld [data-wpp-k="ueb"]', { nachher: 900 });
  await app.waitForSelector('.dlg [data-dok]', { timeout: 60000 });
  const um = await app.evaluate(() => [...document.querySelectorAll('.dlg [data-dok]')].filter(c => c.checked !== /Handbuch/.test(c.parentNode.textContent)).map(c => c.dataset.dok));
  for (const id of um) { await app.evaluate(id => document.querySelector(`.dlg [data-dok="${id}"]`).scrollIntoView({ block: 'center' }), id); await app.click(`.dlg [data-dok="${id}"]`); }
  await S.warteAuf('.dlg [data-teilen]');
  await S.insBild('.dlg [data-teilen]');
  await text('Die App rechnet vor: <b>84 Seiten = 3 Teile</b> — Stück für Stück übersetzen');
  { const r = await S.rect('.dlg [data-rechnung]'); await S.zoom(S.pad(r, 70), 1.7); await warte(3600); await S.zoom(null); await warte(1000); }
  await tippe('.dlg [data-teilen]', { nachher: 1500 });
  await S.fest(2500); await S.foto('geteilt');
  await text('Danach fügt <b>„Ordner ausgeben“</b> die Teile wieder zu einem Buch zusammen');
  await S.handWeg(); await warte(3000);
  for (let i = 0; i < 4 && await app.$('.dlg'); i++) { await page.keyboard.press('Escape'); await S.fest(300); }
  await S.fest(600); await S.foto('danach');
};

SZENEN.markieren = async S => {
  const { app, page, tippe, zeige, text, warte, kapitel } = S;
  await kapitel('5', 'Markieren');
  if (!(await app.$('#sc-ed.on'))) { await tippe(await S.dok(/Krankenkasse/) + ' .dok-bild'); await app.waitForSelector('.wpp-text-stand[data-stand="gelesen"]', { timeout: 90000 }); }
  await app.evaluate(() => { const f = document.getElementById('edSuche'); f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true })); });
  await text('Rechts schwebt die <b>Werkzeugleiste</b> — sieben Gruppen');
  await zeige('#wppWzLeiste [data-gruppe="markieren"]', { halten: 1500 });
  await tippe('#wppWzLeiste [data-gruppe="markieren"]', { nachher: 900 });
  await S.foto('unter');
  await text('Mit dem Finger über die Zeile streichen — <b>schon ist sie markiert</b>');
  const c = await S.rect('#sc-ed .seite canvas');
  // Zeile „Ihre Bonuskarte 2026“: Lage in Anteilen der sichtbaren Seite
  await S.zieheVon(c.x + c.w * 0.145, c.y + c.w * 0.452, c.w * 0.37, 0, { n: 26, halt: 300 });
  await S.fest(900);
  await text('Gleich an der Stelle: <b>Farbe wechseln, unterstreichen, Notiz</b>');
  await tippe('#pmBlatt [data-pm-farbe="Grün"]', { nachher: 1100 });
  await tippe('#pmBlatt [data-pm-notiz-auf]', { nachher: 900 });
  await S.foto('notiz');
  for (const z of 'Bis 31.12. prüfen') { await page.keyboard.type(z); await page.waitForTimeout(S.dev ? 5 : 55); }
  await warte(700);
  await S.foto('notiz2');
  await tippe(await S.knopf('#pmBlatt', /fertig|✓/), { nachher: 1200 }).catch(e => console.log('  ?', e.message));
  await S.handWeg(); await warte(1800);
  await tippe('#wppWzLeiste [data-gruppe="markieren"]', { nachher: 500 });
};

SZENEN.textaendern = async S => {
  const { app, page, tippe, zeige, text, warte, kapitel } = S;
  await kapitel('6', 'Text ändern');
  await S.zurBibliothek();
  await text('Ein Tippfehler im Brief? <b>Text ändern</b> — direkt im PDF');
  await tippe(await S.dok(/Praxis/) + ' .dok-bild', { nachher: 600 });
  await app.waitForSelector('#sc-ed.on .seite canvas', { timeout: 60000 }); await S.fest(1500);
  const z = await S.zeile(/wir bestätigen Ihren Termin/);
  await text('<b>Doppeltipp</b> auf die Zeile — und sie lässt sich schreiben');
  await S.handZu(z.x + z.w * 0.8, z.y + z.h * 0.6); await warte(300);
  await page.evaluate(() => B.druck()); await page.mouse.dblclick(z.x + z.w * 0.8, z.y + z.h * 0.5); await S.fest(1500);
  await S.handWeg();
  await page.keyboard.press('End');
  for (let i = 0; i < 10; i++) { await page.keyboard.press('Backspace'); await page.waitForTimeout(S.dev ? 5 : 70); }
  for (const z of '10:15 Uhr.') { await page.keyboard.type(z); await page.waitForTimeout(S.dev ? 5 : 90); }
  await warte(700);
  await text('Haken — und der <b>alte Text ist wirklich weg</b>, nicht nur überdeckt');
  await tippe('[data-ta-ok]', { nachher: 800 });
  await S.fest(2500); await S.handWeg();
  await S.zoom(S.pad(await S.zeile(/10:15|09:30/), 90), 1.6); await warte(2400); await S.zoom(null); await warte(900);
};

SZENEN.ausfuellen = async S => {
  const { app, page, tippe, zeige, text, warte, kapitel } = S;
  await kapitel('7', 'Ausfüllen');
  await S.zurBibliothek();
  await text('Ein Formular als PDF? <b>Einlesen</b> — mit dem roten Knopf');
  const [wahl] = await Promise.all([page.waitForEvent('filechooser'), tippe('#wppLeiste [data-wpp-k="pdf"]', { nachher: 200 })]);
  await wahl.setFiles(S.WURZEL + '/www/beispiele/Beispiel-Amtsformular-Bewohnerparkausweis.pdf');
  await S.handWeg();
  await app.waitForSelector('#sc-ed.on .seite canvas', { timeout: 60000 }); await S.fest(2200);
  await text('Die App <b>findet die Felder</b> — ohne Internet');
  await tippe('#wppWzLeiste [data-gruppe="ausfuellen"]', { nachher: 900 });
  await tippe('#wppUnter [data-werkzeug="erkennen"]', { nachher: 900 });
  // Gestellt (Klaus 2027-01-01): das Feld „Familienname“ sitzt vom ersten Augenblick an 14 Bildpunkte zu tief, damit die
  // Hand es später an die richtige Stelle schieben kann. Die App hatte es richtig erkannt.
  await app.evaluate(() => { window.__filmFeld = setInterval(() => {
    const d = window.__wfpdf.S.doc, f = d && d.fields.find(x => /^Familienname/.test(x.label || ''));
    const el = f && document.querySelector(`.feld[data-id="${f.id}"]`); if (!el) return;
    if (!f.__film) { f.__film = true; f.y += 14 / el.parentElement.getBoundingClientRect().height * 100; }
    el.style.top = f.y + '%';
  }, 8); });
  await tippe('.dlg [data-off]', { nachher: 300 });
  await S.handWeg();
  await app.waitForFunction(() => window.__wfpdf.S.doc.fields.some(f => !f.geprueft), null, { timeout: 60000 });
  await app.waitForFunction(() => !document.querySelector('.fortschritt'));
  await S.fest(1200); await warte(1600);
  await text('Passt alles? <b>Ein Tipp</b> übernimmt die Vorschläge');
  await tippe('#vorschlagBand [data-alle]', { nachher: 1200 });
  await S.foto('felder');
  await text('Beschriftung falsch erkannt? <b>Feldart einfach umstellen</b>');
  await tippe('#wppUnter [data-werkzeug="bearbeiten"]', { nachher: 700 });
  const us = await S.feld(/Ich versichere/, { x: 49 });
  await S.insBild(us);
  await tippe(us, { nachher: 700 });
  await S.foto('feldwahl');
  await tippe('#eigTyp', { nachher: 300 });
  await app.selectOption('#eigTyp', 'unterschrift');
  await warte(500);
  await tippe('#eigLabel', { nachher: 200 });
  await page.keyboard.press('Control+A');
  for (const z of 'Unterschrift') { await page.keyboard.type(z); await page.waitForTimeout(S.dev ? 5 : 55); }
  await warte(900);
  await S.foto('typ');
  await app.evaluate(() => clearInterval(window.__filmFeld));
  await text('Feld sitzt zu tief? <b>Mit dem Finger schieben</b> — es rastet am Nachbarfeld ein');
  { const fn = await S.feld(/^Familienname/); await S.insBild(fn); await S.foto('vor-schieben');
    await tippe(fn, { nachher: 600 });                       // erst wählen (das erste Anfassen wählt nur)
    await S.ziehe(fn, 0, -14, { n: 28, halt: S.dev ? 300 : 1100 }); await warte(900);
    await S.feldMessen('nach dem Schieben'); await S.foto('verschoben'); }
  await text('Jetzt <b>ausfüllen</b>: Feld antippen und schreiben');
  await tippe('#wppUnter [data-werkzeug="ausfuellen"]', { nachher: 900 });
  await S.tippeText(await S.feld(/^Familienname/) + ' input', 'Brennwald');
  await S.tippeText(await S.feld(/^Vorname/) + ' input', 'Elvira');
  await text('Datum mit <b>Kalender</b>, E-Mail wird zum <b>Link</b>');
  const gd = await S.feld(/^Geburtsdatum/) + ' input';
  await tippe(gd, { nachher: 300 });
  await page.keyboard.type('24051978', { delay: S.dev ? 5 : 90 });
  await warte(600);
  await S.tippeText(await S.feld(/^E-Mail/) + ' input', 'elvira@beispiel.example');
  await app.evaluate(() => document.activeElement && document.activeElement.blur());
  await warte(700);
  await text('Kästchen: <b>ein Tipp</b>');
  if (S.dev) console.log('Kästchen:', await app.evaluate(() => JSON.stringify(window.__wfpdf.S.doc.fields.filter(f => f.type === 'check' && f.page === 0).map(f => [f.label, +f.x.toFixed(1), +f.y.toFixed(1)]))));
  await tippe(await S.kaestchen(60.4, 45.2), { nachher: 500 });    // das Kästchen vor „Hauptwohnsitz“
  await tippe(await S.kaestchen(23.4, 57.3), { nachher: 600 });    // das Kästchen vor „auf mich zugelassen“
  await S.feldMessen('ausgefüllt'); await S.foto('gefuellt');
  await text('Und <b>unterschreiben</b> — direkt auf dem Bildschirm');
  await tippe(await S.feld(/^Unterschrift$/), { nachher: 700 });
  await S.warteAuf('#usFlaeche');
  const r = await S.rect('#usFlaeche');
  const x0 = r.x + r.w * 0.15, y0 = r.y + r.h * 0.6;
  await S.handZu(x0, y0); await warte(200);
  await page.evaluate(() => B.art('tippen'));
  await page.mouse.move(x0, y0); await page.mouse.down();
  const n = 26;
  for (let i = 1; i <= n; i++) {
    const t = i / n, x = x0 + r.w * 0.7 * t, y = y0 - Math.sin(t * Math.PI * 5) * r.h * 0.22 - t * r.h * 0.1;
    await S.handZu(x, y, 25, true); await page.mouse.move(x, y);
  }
  await page.mouse.up(); await warte(500);
  await tippe('.dlg [data-ok]', { nachher: 600 });
  await S.handWeg(); await warte(1600);
  await S.foto('unterschrieben');
  await text('Fertig? <b>Als PDF ausgeben</b> — fest, ausfüllbar oder als leere Vorlage');
  await tippe('#wppDokKopf [data-dok-pdf]', { nachher: 900 });
  await S.foto('ausgabe');
  if (S.dev) await S.liste('.dlg button, .dlg [data-m], .dlg label', 30);
  for (const m of ['fest', 'ausfuellbar', 'vorlage']) if (await app.$(`.dlg [data-m="${m}"]`)) await zeige(`.dlg [data-m="${m}"]`, { halten: 700, fx: 0.2 });
  for (let i = 0; i < 4 && await app.$('.dlg'); i++) { await page.keyboard.press('Escape'); await S.fest(250); }
  await text('Oder direkt <b>teilen</b> und <b>drucken</b>');
  await tippe('#wppWzLeiste [data-gruppe="ausgabe"]', { nachher: 900 });
  for (const w of ['teilen', 'weiterleiten', 'drucken']) await zeige(`#wppUnter [data-werkzeug="${w}"]`, { halten: 650 });
  await tippe('#wppWzLeiste [data-gruppe="ausgabe"]', { nachher: 400 });
};

SZENEN.seiten = async S => {
  const { app, page, tippe, zeige, text, warte, kapitel } = S;
  await kapitel('8', 'Seiten');
  await S.zurBibliothek();
  await text('Ein Vertrag mit sechs Seiten — <b>alle Seiten auf einmal</b>');
  await tippe(await S.dok(/Mietvertrag/) + ' .dok-bild', { nachher: 600 });
  await app.waitForSelector('#sc-ed.on .seite canvas', { timeout: 60000 }); await S.fest(1500);
  await tippe('#wppWzLeiste [data-gruppe="seiten"]', { nachher: 1400 });
  await text('Drehen, löschen — oder <b>mit dem Finger umsortieren</b>');
  await tippe('[data-seite-karte="1"] [data-seite-drehen]', { nachher: 1000 });
  for (let i = 0; i < 3; i++) await tippe('[data-seite-karte="1"] [data-seite-drehen]', { vorher: 80, nachher: 260 });
  await S.zieheZu('[data-seite-karte="5"] .wpp-seite-bild', '[data-seite-karte="0"] .wpp-seite-bild', { halt: 700 });
  await S.fest(800); await S.foto('gezogen');
  await text('<b>Fertig</b> übernimmt — und „Rückgängig“ holt alles zurück');
  await tippe('[data-seiten-ok]', { nachher: 1500 });
  await S.fest(2500); await S.foto('fertig');
  await tippe(await S.knopf('.toast, #toast', /Rückgängig/), { nachher: 1800 });
  await S.fest(2500);
};

SZENEN.stapel = async S => {
  const { app, page, tippe, zeige, text, warte, kapitel } = S;
  await kapitel('9', 'Stapel prüfen');
  await S.zurBibliothek();
  await text('Ein ganzer Stoß Post in <b>einem</b> Scan? Dafür gibt es <b>Stapel prüfen</b>');
  await tippe('#wppLeiste [data-wpp-k="stapel"]', { nachher: 1200 });
  const fs = await import('node:fs'); const st = S.FOTO.replace(/foto\.jpg$/, 'Scan Post Dezember.pdf'); fs.copyFileSync(S.DEMO + '/stapel-3-briefe.pdf', st);
  const [wahl] = await Promise.all([page.waitForEvent('filechooser'), tippe('.wpp-stapel-wahl label.rot', { nachher: 200 })]);
  await wahl.setFiles(st);
  await S.handWeg();
  await text('Die App liest Seite für Seite und <b>findet die Brief-Anfänge</b>');
  await app.waitForSelector('[data-stapel-pruefen-oeffnen]', { timeout: 120000 });
  await warte(1200);
  await tippe('[data-stapel-pruefen-oeffnen]', { nachher: 1500 });
  await S.handWeg();
  await text('<b>Drei Briefe</b> gefunden — die Trennstellen sind eingezeichnet');
  await warte(1800);
  await app.evaluate(() => { const r = document.querySelector('.wpp-stapel-kopf').parentElement; const roll = [r, ...r.querySelectorAll('*')].find(e => e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY)); if (roll) roll.scrollBy({ top: 560, behavior: 'smooth' }); });
  await S.fest(1500); await S.foto('spalt');
  await warte(1600);
  await text('Stimmt die Trennung? Dann <b>weiter zum Einordnen</b>');
  await tippe('[data-trennung-stimmt]', { nachher: 1500 });
  await S.foto('einordnen');
  await text('Die App schlägt <b>Titel, Datum, Absender und Ordner</b> vor');
  await warte(2600);
  await tippe('[data-alle-bestaetigen]', { nachher: 1500 });
  await S.foto('bestaetigt');
  await text('Bestätigen, <b>Ablegen</b> — fertig sind drei einzelne Briefe');
  await tippe('[data-ablegen]', { nachher: 1500 });
  await app.waitForSelector('[data-stapel-weiter]', { timeout: 60000 });
  await S.handWeg(); await warte(2600);
  await tippe('[data-stapel-weiter]', { nachher: 1200 });
  await S.fest(1200);
};

SZENEN.scannen = async S => {
  const { app, page, tippe, zeige, text, warte, kapitel } = S;
  await kapitel('2', 'Scannen');
  await S.zurBibliothek();
  await text('Ein Blatt auf Papier? <b>Einfach fotografieren.</b>');
  await tippe('#wppLeiste [data-wpp-k="scan"]', { nachher: 1200 });
  await S.warteAuf('.scan [data-kamera]');
  const [wahl] = await Promise.all([page.waitForEvent('filechooser'), tippe('.scan [data-kamera]', { nachher: 200 })]);
  await wahl.setFiles(S.FOTO);
  await S.handWeg();
  await text('Die App <b>findet das Blatt</b> auf dem Foto von selbst');
  await app.waitForFunction(() => window.__wfpdfScan && window.__wfpdfScan.seiten[0] && window.__wfpdfScan.seiten[0].erkennung, null, { timeout: 90000 });
  await S.fest(1500);
  await warte(1500);
  await text('Passt eine Ecke nicht, <b>zieht man sie nach</b>');
  await S.ziehe('.scan .scan-griff[data-ecke="0"]', -22, -16);
  await S.ziehe('.scan .scan-griff[data-ecke="0"]', 22, 16, { n: 12, halt: 200 });
  await tippe('[data-scan-passt]', { nachher: 1800 });
  await text('Gerade gezogen — jetzt <b>Filter „Dokument“</b>: Schatten weg, Schrift klar');
  await tippe('#wppWzLeiste [data-gruppe="bild"]', { nachher: 1000 });
  await tippe('[data-scan-filter="dokument"]', { nachher: 1800 });
  await S.handWeg(); await warte(1800);
  await text('<b>Ausgabe</b>: Name, Seitengröße und Schärfe wählen');
  await tippe('#wppWzLeiste [data-gruppe="ausgabe"]', { nachher: 1400 });
  // Ohne den Haken „Durchsuchbar“: das kleine Testfoto wird ungenau gelesen, und die App meldet dann ehrlich ihren eigenen
  // Scan als „Verdächtiger Inhalt: unsichtbarer Text“ (gemessen 2027-01-01). Die Texterkennung zeigt das nächste Kapitel.
  await app.evaluate(() => { const h = document.querySelector('[data-scan-durch]'); if (h && h.checked) h.click(); });
  await zeige('[data-scan-dpi="200"]', { halten: 1100 });
  await tippe('[data-scan="fertig"]', { nachher: 400 });
  await app.waitForSelector('#sc-ed.on .seite canvas', { timeout: 90000 });
  await S.handWeg();
  await text('Ein Tipp — und das Foto ist ein <b>sauberes PDF</b>');
  await S.fest(2500); await warte(2200);
};

SZENEN.copilot = async S => {
  const { app, page, tippe, zeige, text, warte, kapitel } = S;
  await kapitel('11', 'Copilot ✦');
  await S.zurBibliothek();
  await tippe(await S.dok(/Nebenkosten/) + ' .dok-bild', { nachher: 600 });
  await app.waitForSelector('#sc-ed.on .seite canvas', { timeout: 60000 }); await S.fest(1500);
  await text('Fragen zum Brief? Der <b>Copilot ✦</b> hilft — wenn du willst');
  await tippe('#wppWzLeiste [data-gruppe="ki"]', { nachher: 2500 });
  await S.warteAuf('#cp');
  await S.fest(1500);
  if (await app.$('#cp [data-c="tafel-zu"]')) await tippe('#cp [data-c="tafel-zu"]', { nachher: 800 });
  await S.foto('auf');
  await text('Vorher zeigt das <b>Auge</b>, was hinausginge — <b>Namen und Nummern verdeckt</b>');
  await tippe('#cp [data-c="t-gesehen"]', { nachher: 2500 });
  await S.fest(1500); await S.handWeg();
  // Kamerafahrt auf das Fenster: so weit heran, dass es von der obersten Zeile bis zum Eingabefeld ganz im Bild bleibt
  { const r = await S.rect('#cp'); await S.zoom(r, Math.min(1.45, 900 / r.h)); await S.fest(1300); await S.foto('zoom'); await warte(4200); await S.zoom(null); await warte(900); }
  await tippe('#cp [data-c="tafel-zu"]', { nachher: 900 });
  await text('Gefragt wird nur mit <b>deinem eigenen Schlüssel</b> — ohne ihn geht nichts hinaus');
  await S.handWeg(); await warte(3000);
  await tippe('#cp [data-c="zu"]', { nachher: 700 });
};

SZENEN.einstellungen = async S => {
  const { app, page, tippe, zeige, text, warte, kapitel } = S;
  await kapitel('12', 'Tresor & Sicherung');
  await S.zurBibliothek();
  await text('Alles Weitere steckt hinter dem <b>Pfeil oben rechts</b>');
  await tippe('#wppMehr', { nachher: 1400 });
  await zeige('#wppFeld [data-wpp-k="sichern"]', { halten: 1200 });
  await text('Die <b>Diskette</b>: rot heißt „bitte sichern“ — auf Karte oder USB');
  await warte(2200);
  await tippe(await S.knopf('#wppFeld', /^Einstellungen/), { nachher: 1500 });
  await text('<b>Einstellungen</b> als kurze Liste — rechts steht der Zustand');
  await warte(2200);
  await tippe('#wppEs-ablage', { nachher: 1200 });
  await text('<b>Tresor</b>: deine Dokumente liegen verschlüsselt in deinem Ordner');
  await warte(2600);
  await tippe('#wppEs-spracherk', { nachher: 1200 });
  await text('Diktieren mit Google, Android — oder ganz <b>auf dem Gerät</b>');
  await warte(2600);
  await tippe('.wpp-es-zu', { nachher: 800 });
  await S.handWeg();
};

const FOLIEN = [
  ['🗣️', 'Vier Sprachen', 'Deutsch · English · Русский · العربية', 'wisch'],
  ['🎤', 'Diktieren', 'Spracherkennung auch auf dem Gerät, ohne Internet', 'schieben'],
  ['🧪', 'Demo-Modus', 'alles gefahrlos ausprobieren — mit erfundenen Dokumenten', 'blaettern'],
  ['📱', 'Android und Windows', 'Workflow PDF Pro: die App mit Tresor', 'wischHoch'],
  ['🌐', 'Workflow PDF', 'ohne „Pro“: kostenlos im Browser, ohne Tresor', 'iris'],
];
SZENEN.diaschau = async S => {
  await S.text('');
  await S.kapitel('13', 'Und noch mehr');
  for (let i = 0; i < FOLIEN.length; i++) {
    const [sym, t, u, art] = FOLIEN[i];
    await S.karte(`<div class="sym auf">${sym}</div><h1 class="auf">${t}</h1><p class="auf">${u}</p><div class="zaehler">${i + 1} / ${FOLIEN.length}</div>`, art, null, 2300, 'folie');
    await S.foto('folie' + i);
  }
  await S.kartenWeg('blende');
};

SZENEN.schluss = async S => {
  await S.text('');
  await S.kapitel('', '');
  await S.karte(`<div class="floh winkt"></div><h1 class="auf">Workflow <span>PDF Pro</span></h1>
    <p class="auf">ohne Konto · ohne Cloud · deine Dokumente bleiben auf deinem Gerät</p>
    <div class="adresse auf">family-projekt.de</div>`, 'irisMitte', null, 4200);
};

// Reihenfolge im Film
// Schilder der Kurzfassung: die Ausschnitte tragen im Bild das Schild der Langfassung („3 Lesen“). kurz.mjs legt
// darüber einen Streifen Hintergrund mit dem Schild der Kurzfassung (1 bis 7, Wörter der Eröffnung).
//   node aufnahme.mjs --dev --nur=kurzschilder   → _roh/schilder/1.png … 7.png und lage.json
SZENEN.kurzschilder = async S => {
  const fs = await import('node:fs'), path = await import('node:path');
  const ziel = path.join(S.WURZEL, 'docs/erklaervideo/_roh/schilder'); fs.mkdirSync(ziel, { recursive: true });
  await S.text(''); await S.handWeg();
  const mass = async (nr, t) => { await S.kapitel(nr, t); await S.fest(900); return S.page.evaluate(() => { const r = document.getElementById('kapitel').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }); };
  const alle = [['12', 'Tresor & Sicherung'], ['10', 'Übersetzen'], ['7', 'Ausfüllen'], ...PUNKTE.map((p, i) => [String(i + 1), p[1]])];
  let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0;
  for (const [nr, t] of alle) { const r = await mass(nr, t); x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.h); }
  const clip = { x: Math.max(0, Math.floor(x0 - 8)), y: Math.max(0, Math.floor(y0 - 8)), width: Math.ceil(x1 - x0 + 16), height: Math.ceil(y1 - y0 + 16) };
  for (let i = 0; i < PUNKTE.length; i++) { await mass(String(i + 1), PUNKTE[i][1]); await S.page.screenshot({ path: path.join(ziel, `${i + 1}.png`), clip }); }
  fs.writeFileSync(path.join(ziel, 'lage.json'), JSON.stringify(clip));
  console.log('Schilder:', JSON.stringify(clip));
  await S.kapitel('', '');
};
// Schlusskarte der Kurzfassung (kurz.mjs hängt sie an die Ausschnitte): node aufnahme.mjs --nur=kurzschluss
SZENEN.kurzschluss = async S => {
  await S.text(''); await S.kapitel('', '');
  await S.karte(`<div class="floh winkt"></div><h1 class="auf">Workflow <span>PDF Pro</span></h1>
    <p class="auf">Das ganze Handbuch: 9 Minuten, mit Kapiteln</p>
    <div class="adresse auf">family-projekt.de</div>`, 'irisMitte', null, 5200);
};
export const FOLGE = ['anfang', 'ueberblick', 'bibliothek', 'scannen', 'lesen', 'pruefen', 'markieren', 'textaendern', 'ausfuellen', 'seiten', 'stapel', 'uebersetzen', 'copilot', 'einstellungen', 'diaschau', 'schluss'];

// Kurztitel für die Kapitelleiste des Abspielers (Klaus 2027-01-01: „wie ein Handbuch als Video“); schnitt.mjs schreibt
// daraus kapitel.json mit den Startsekunden im fertigen Film.
export const KAPITEL = { anfang: 'Titel', ueberblick: 'Überblick', bibliothek: 'Bibliothek', scannen: 'Scannen', lesen: 'Lesen', pruefen: 'Prüfen', markieren: 'Markieren',
  textaendern: 'Text ändern', ausfuellen: 'Ausfüllen', seiten: 'Seiten', stapel: 'Stapel prüfen', uebersetzen: 'Übersetzen', copilot: 'Copilot', einstellungen: 'Tresor', diaschau: 'Noch mehr', schluss: 'Schluss' };
