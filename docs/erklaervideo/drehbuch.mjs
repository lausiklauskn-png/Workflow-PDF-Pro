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

SZENEN.markieren = async S => {
  const { app, page, tippe, zeige, text, warte, kapitel } = S;
  await kapitel('4', 'Markieren');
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
  await kapitel('5', 'Text ändern');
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
  await kapitel('6', 'Ausfüllen');
  await S.zurBibliothek();
  await text('Ein Formular als PDF? <b>Einlesen</b> — mit dem roten Knopf');
  const fs = await import('node:fs'); const form = S.FOTO.replace(/foto\.jpg$/, 'Antrag Bewohnerparken.pdf'); fs.copyFileSync(S.DEMO + '/formular-bewohnerparken-leer.pdf', form);
  const [wahl] = await Promise.all([page.waitForEvent('filechooser'), tippe('#wppLeiste [data-wpp-k="pdf"]', { nachher: 200 })]);
  await wahl.setFiles(form);
  await S.handWeg();
  await app.waitForSelector('#sc-ed.on .seite canvas', { timeout: 60000 }); await S.fest(2200);
  await text('Werkzeug <b>Ausfüllen</b>: Feld antippen und schreiben');
  await tippe('#wppWzLeiste [data-gruppe="ausfuellen"]', { nachher: 900 });
  await tippe('#wppUnter [data-werkzeug="ausfuellen"]', { nachher: 700 });
  await S.tippeText(await S.feld(/^name$/) + ' input', 'Brennwald, Elvira');
  await S.tippeText(await S.feld(/^anschrift$/) + ' input', 'Amselweg 7, 12345 Musterstadt');
  await S.tippeText(await S.feld(/^kennzeichen$/) + ' input', 'MU-EB 2027');
  await app.evaluate(() => document.activeElement && document.activeElement.blur());
  await text('Kästchen: <b>ein Tipp</b>');
  await tippe(await S.feld(/^zone$/), { nachher: 900 });
  await S.foto('gefuellt');
  await text('Und <b>unterschreiben</b> — direkt auf dem Bildschirm');
  await tippe('#wppUnter [data-werkzeug="unterschrift"]', { nachher: 900 });
  const vorher = await app.evaluate(() => window.__wfpdf.S.doc.fields.length);
  const z = await S.zeileInsBild(/Ort, Datum, Unterschrift/, 420);
  await S.handZu(z.x + z.w * 0.62, z.y + z.h * 0.3); await warte(300);
  await page.evaluate(() => B.druck()); await page.mouse.click(z.x + z.w * 0.62, z.y + z.h * 0.1);
  await S.fest(800); await S.foto('us2');
  console.log('  Felder', vorher, '→', await app.evaluate(() => JSON.stringify(window.__wfpdf.S.doc.fields.slice(-2).map(f => [f.label, f.type, f.x, f.y, f.w, f.h]))));
  await tippe('#wppUnter [data-werkzeug="ausfuellen"]', { nachher: 700 });
  const us = await app.evaluate(() => { const f = window.__wfpdf.S.doc.fields.filter(f => f.type === 'unterschrift').pop(); return f && f.id; });
  await tippe(`.feld[data-id="${us}"]`, { nachher: 700 });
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
  await S.foto('us3');
  await tippe('.dlg [data-ok]', { nachher: 600 });
  await S.handWeg(); await warte(1600);
  await text('Fertig? <b>Teilen, drucken oder als PDF ausgeben</b>');
  await tippe('#wppWzLeiste [data-gruppe="ausgabe"]', { nachher: 900 });
  for (const w of ['teilen', 'weiterleiten', 'drucken', 'pdf']) await zeige(`#wppUnter [data-werkzeug="${w}"]`, { halten: 650 });
  await warte(600);
  await tippe('#wppWzLeiste [data-gruppe="ausgabe"]', { nachher: 400 });
};

SZENEN.seiten = async S => {
  const { app, page, tippe, zeige, text, warte, kapitel } = S;
  await kapitel('7', 'Seiten');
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
  await kapitel('8', 'Stapel prüfen');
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
  await kapitel('9', 'Copilot ✦');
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
  await kapitel('10', 'Tresor & Sicherung');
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
  await S.kapitel('11', 'Und noch mehr');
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
export const FOLGE = ['anfang', 'bibliothek', 'scannen', 'lesen', 'markieren', 'textaendern', 'ausfuellen', 'seiten', 'stapel', 'copilot', 'einstellungen', 'diaschau', 'schluss'];
