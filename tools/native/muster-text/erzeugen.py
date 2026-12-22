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
