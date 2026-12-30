# Erfundene Prüfdateien für test-text-aendern.mjs (nur erfundene Namen). Die PDFs liegen fertig daneben, die Probe braucht dieses Skript nicht.
# Braucht LibreOffice, reportlab, Pillow, numpy, poppler, Liberation- und Carlito-Schriften: python3 erzeugen.py
import subprocess
import numpy as np
from PIL import Image, ImageFilter
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
F = '/usr/share/fonts/truetype/liberation/Liberation'
for n, p in [('Sans', 'Sans-Regular'), ('SansB', 'Sans-Bold'), ('Serif', 'Serif-Regular'), ('SerifB', 'Serif-Bold'), ('SerifI', 'Serif-Italic')]: pdfmetrics.registerFont(TTFont(n, F + p + '.ttf'))
html = '''<html><meta charset=utf-8><style>@page{size:A4;margin:2.5cm}body{font-family:Carlito;font-size:11pt}p{text-align:justify}</style><body>
<p>Erfundene Hausverwaltung Musterhof</p><p>Betreff: <b>Nebenkosten 2026</b></p><p>Sehr geehrte Frau Testfeld,</p>
<p>die Abrechnung für das Jahr 2026 liegt bei. Bitte überweisen Sie den Betrag von 84,20 Euro bis zum 15. Januar 2027 auf das angegebene Konto. Bei Fragen erreichen Sie uns werktags zwischen neun und zwölf Uhr.</p>
<table border=1 cellspacing=0><tr><td>Position</td><td>Betrag</td></tr><tr><td>Wasser</td><td>41,10 Euro</td></tr><tr><td>Heizung</td><td>43,10 Euro</td></tr></table>
<p>Freundliche Grüße</p><p><i>Hausverwaltung Musterhof</i></p></body></html>'''
kyr = html.replace('Erfundene Hausverwaltung Musterhof', 'Вымышленная компания').replace('Sehr geehrte Frau Testfeld,', 'Уважаемая госпожа Тестова,').replace('Freundliche Grüße', 'С уважением').replace('Carlito', 'Liberation Serif')
for n, h in (('word', html), ('kyrillisch', kyr)):
    open(n + '.html', 'w').write(h)
    subprocess.run(['soffice', '--headless', '--convert-to', 'docx:MS Word 2007 XML', '--infilter=HTML (StarWriter)', n + '.html'])
    subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', n + '.docx'])
def brief(c):
    c.setFont('SansB', 14); c.drawString(60, 770, 'Amt für erfundene Angelegenheiten'); c.setFont('Sans', 10)
    c.drawRightString(535, 740, 'Musterstadt, 3. Dezember 2026'); c.setFont('Sans', 11); y = 690
    for z in ['Sehr geehrte Damen und Herren,', '', 'Ihr Antrag vom 12. November 2026 ist bei uns eingegangen.', 'Bitte reichen Sie die fehlenden Unterlagen bis zum 15.01.2027 nach.', '', 'Freundliche Grüße', 'Im Auftrag Mara Testfeld']:
        c.drawString(60, y, z); y -= 18
    c.setLineWidth(.7); c.line(60, y + 14, 300, y + 14)
c = canvas.Canvas('behoerde.pdf', pagesize=A4); brief(c); c.save()
c = canvas.Canvas('farbe.pdf', pagesize=A4)
c.linearGradient(0, 0, 0, 842, [(0.98, .9, .7), (.55, .75, .95)]); c.setFillColorRGB(.1, .25, .5); c.rect(50, 650, 495, 60, fill=1, stroke=0); c.setFillColorRGB(1, 1, 1); c.setFont('SansB', 20); c.drawString(65, 672, 'Sommerfest im Musterhof')
c.setFillColorRGB(.6, .1, .1); c.setFont('Serif', 13); c.drawString(65, 600, 'Freundliche Grüße vom Festkomitee'); c.setFont('SerifI', 12); c.setFillColorRGB(0, 0, 0); c.drawString(65, 570, 'Beginn um 14 Uhr, Eintritt frei'); c.line(60, 566, 400, 566); c.save()
c = canvas.Canvas('gedreht.pdf', pagesize=(842, 595)); c.setPageRotation(90); c.setFont('Serif', 12)
c.saveState(); c.translate(842, 0); c.rotate(90); c.drawString(60, 700, 'Gedrehte Seite mit erfundenem Text'); c.drawString(60, 670, 'Freundliche Grüße aus der Beispielstadt'); c.restoreState(); c.save()
def zeichnen(pdf, dpi): subprocess.run(['pdftoppm', '-r', str(dpi), '-png', '-singlefile', pdf, '_x']); return Image.open('_x.png').convert('RGB')
def rauschen(im, papier, verlauf, s, seed):
    a = np.asarray(im).astype(float); np.random.seed(seed); return Image.fromarray((a * papier * verlauf + np.random.normal(0, s, a.shape[:2] + (1,))).clip(0, 255).astype('uint8'))
im = zeichnen('behoerde.pdf', 170).filter(ImageFilter.GaussianBlur(.5)); im = rauschen(im, np.array([246, 241, 228]) / 255, np.linspace(1, .93, im.width)[None, :, None], 2, 1); im.save('_scan.jpg', quality=80)
im.convert('CMYK').save('_cmyk.jpg', quality=35)
c = canvas.Canvas('scan.pdf', pagesize=A4)
for _ in range(2): c.drawImage('_scan.jpg', 0, 0, *A4); c.showPage()
c.save()
c = canvas.Canvas('cmyk.pdf', pagesize=A4); c.drawImage('_cmyk.jpg', 0, 0, *A4); c.save()
c = canvas.Canvas('_t.pdf', pagesize=A4); c.setFillColorRGB(.80, .90, .80); c.rect(50, 560, 495, 220, fill=1, stroke=0); c.setFillColorRGB(0, 0, .45); c.setFont('SerifB', 16); c.drawString(65, 750, 'Rechnung Nr. 4711 vom Musterbetrieb'); c.setFillColorRGB(0, 0, 0); c.setFont('Serif', 12); c.setLineWidth(.8)
for k, (a, b) in enumerate([('Leistung', 'Betrag'), ('Gartenpflege im Mai', '120,00 Euro'), ('Heckenschnitt', '85,50 Euro')]):
    y = 700 - k * 20; c.rect(65, y - 6, 220, 20); c.rect(285, y - 6, 120, 20); c.drawString(70, y, a); c.drawString(290, y, b)
c.drawString(65, 600, 'Vielen Dank für Ihren Auftrag und freundliche Grüße'); c.line(65, 597, 330, 597); c.save()
im = zeichnen('_t.pdf', 200).rotate(.7, fillcolor=(250, 248, 240), resample=Image.BICUBIC).filter(ImageFilter.GaussianBlur(.6)); rauschen(im, 1, np.linspace(1, .9, im.height)[:, None, None], 3, 2).save('schief.pdf', resolution=200, quality=72)
# Rechnung (Fassung 1.0.42): einmal digital in einer breiten Schrift, einmal eingescannt (Seite 1 wie Arial, Seite 2 wie Verdana, Seite 3 in einer Schrift, die die App nicht hat)
D = '/usr/share/fonts/truetype/dejavu/DejaVu'
for n, p in [('Breit', 'Sans.ttf'), ('BreitB', 'Sans-Bold.ttf'), ('Fremd', 'Serif.ttf'), ('FremdB', 'Serif-Bold.ttf')]: pdfmetrics.registerFont(TTFont(n, D + p))
def rechnung(c, n, f):
    def t(x, y, s, sz=10.5, fo=n, r=False): c.setFont(fo, sz); (c.drawRightString if r else c.drawString)(x, 841.9 - y, s)
    t(60, 70, 'Tischlerei Holzmann', 20, f); t(60, 88, 'Birkenweg 4 · 20095 Musterstadt', 9); t(60, 250, 'Rechnung Nr. 2026-118', 15, f); t(535, 250, 'Datum: 12.11.2026', r=True)
    t(60, 280, 'Sehr geehrte Frau Beispiel,'); t(60, 300, 'für die Arbeiten vom 3. bis 7. November berechnen wir Ihnen wie besprochen:')
    c.setFillGray(.9); c.rect(60, 841.9 - 345, 475, 20, fill=1, stroke=0); c.setFillGray(0); t(65, 339, 'Pos.', 10, f); t(130, 339, 'Leistung', 10, f); t(400, 339, 'Menge', 10, f, True); t(530, 339, 'Betrag', 10, f, True)
    for k, (a, m, b) in enumerate([('Eichentür liefern und einbauen', '1', '1.280,00 €'), ('Arbeitsstunden Geselle', '14,5', '812,00 €'), ('Kleinmaterial, Schrauben, Leim', '1', '46,90 €')]):
        y = 362 + k * 20; t(65, y, str(k + 1)); t(130, y, a); t(400, y, m, r=True); t(530, y, b, r=True); c.setStrokeGray(.8); c.line(60, 841.9 - y - 6, 535, 841.9 - y - 6)
    t(400, 440, 'Gesamtbetrag', 11, f, True); t(530, 440, '2.138,90 €', 11, f, True); t(60, 480, 'Bitte überweisen Sie den Betrag innerhalb von 14 Tagen auf unser Konto.')
    t(60, 495, 'Es gelten unsere Allgemeinen Geschäftsbedingungen in der Fassung vom Januar 2026.'); t(60, 540, 'Mit freundlichen Grüßen')
def grauscan(pdf, jpg, dpi, seed, q): a = np.asarray(zeichnen(pdf, dpi).convert('L').filter(ImageFilter.GaussianBlur(.5))).astype(float); np.random.seed(seed); Image.fromarray((a * .95 + np.random.normal(0, 1.5, a.shape)).clip(0, 255).astype('uint8')).save(jpg, quality=q)
c = canvas.Canvas('rechnung.pdf', pagesize=A4); rechnung(c, 'Breit', 'BreitB'); c.save()
for k, (n, f) in enumerate([('Sans', 'SansB'), ('Breit', 'BreitB'), ('Fremd', 'FremdB')]): c = canvas.Canvas('_t.pdf', pagesize=A4); rechnung(c, n, f); c.save(); grauscan('_t.pdf', f'_r{k}.jpg', 150 if k == 2 else 200, 5 + k, 70)
c = canvas.Canvas('rechnung-scan.pdf', pagesize=A4)
for k in range(3): c.drawImage(f'_r{k}.jpg', 0, 0, *A4); c.showPage()
c.save()
# Durchsuchbare Scans, wie sie andere Programme liefern: ein Bild, zehn Arten, den Text dazu zu verstecken (je Seite eine, Reihenfolge = ARTEN)
Z = [(60, 760, 'Erfundener Lieferschein Musterhof'), (60, 700, 'Anzahl der Pakete: vier'), (60, 680, 'Abgabe im Lager Nordtor'), (60, 640, 'Freundliche Grüße')]
c = canvas.Canvas('_t.pdf', pagesize=A4); c.setFont('Sans', 12)
for x, y, s in Z: c.drawString(x, y, s)
c.save(); grauscan('_t.pdf', '_s.jpg', 150, 3, 60); c = canvas.Canvas('schichten.pdf', pagesize=A4)
def bild(): c.drawImage('_s.jpg', 0, 0, *A4)
def text(tr=0, alpha=None, weiss=False):
    c.saveState(); c.setFillAlpha(alpha) if alpha is not None else None; c.setFillGray(1) if weiss else None; c.setFont('Helvetica', 12)
    for x, y, s in Z: o = c.beginText(x, y); o.setTextRenderMode(tr); o.textOut(s); c.drawText(o)
    c.restoreState()
def form(n, f): c.beginForm(n, 0, 0, *A4); f(); c.endForm()
def durchsichtige_form(): bild(); form('fd', text); c.saveState(); c.setFillAlpha(0); c.doForm('fd'); c.restoreState()
ARTEN = [lambda: (bild(), text(3)), lambda: (text(3), bild()), lambda: (bild(), text(0, 0)), lambda: (text(), bild()), lambda: (form('fa', text), c.doForm('fa'), bild()), lambda: (form('fb', bild), text(), c.doForm('fb')),
         durchsichtige_form, lambda: (bild(), text(weiss=True)), lambda: (text(weiss=True), bild()), lambda: (bild(), text(7))]
for f in ARTEN: f(); c.showPage()
c.save()
# Beträge im Scan (170 dpi), Seite 1 mit Serifen, 2 Festbreite, 3 ohne Füßchen: frei stehend, mit „€“, in einer Tabelle mit senkrechten Linien
pdfmetrics.registerFont(TTFont('Mono', F + 'Mono-Regular.ttf')); GR = (320, 180); c2 = canvas.Canvas('betraege.pdf', pagesize=GR)
for k, n in enumerate(['Serif', 'Mono', 'Sans']):
    c = canvas.Canvas('_t.pdf', pagesize=GR); c.setFont(n, 11)
    for y, s, e in [(30, '12.000,00', 0), (50, '1.234,56', 1), (70, '88,10', 0), (100, '310,40', 0), (120, '7,95', 1), (140, '13.641,01', 0)]:
        c.drawString(30, 180 - y, 'Summe'); c.drawRightString(250, 180 - y, s)
        if e: c.drawString(250 + pdfmetrics.stringWidth(' ', n, 11), 180 - y, '€')
    c.setLineWidth(.6); [c.line(x, 180 - 87, x, 180 - 147) for x in (180, 270)]; [c.line(180, 180 - y, 270, 180 - y) for y in (87, 107, 127, 147)]
    c.save(); grauscan('_t.pdf', f'_b{k}.jpg', 170, 11 + k, 75); c2.drawImage(f'_b{k}.jpg', 0, 0, *GR); c2.showPage()
c2.save()
