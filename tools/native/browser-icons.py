#!/usr/bin/env python3
"""Symbole der Browser-App „Workflow PDF“ aus dem roten Floh des Kerns (Klaus, 28.12.2026: weißer Grund, kein roter Rahmen).
Der Rahmen ist alles Farbige, das mit dem Bildrand zusammenhängt; er wird weiß. Die Figur passt in den Kreis um MITTE mit RADIUS (Punkte im
512er-Bild); dieser Kreis steht mittig: 80 % der Kante für „maskable“, 96 % sonst. Braucht Pillow und numpy, nur zum Erzeugen; geprüft wird
das Ergebnis in tools/native/test-browser-app.mjs.   python3 tools/native/browser-icons.py"""
from pathlib import Path
import numpy as np
from PIL import Image
WURZEL = Path(__file__).resolve().parents[2]
QUELLE, ZIEL = WURZEL / 'upstream/workflow-pdf/icons/icon-512.png', WURZEL / 'native/web/icons-browser'
MITTE, RADIUS = (242.1, 264.0), 246.8

roh = Image.open(QUELLE).convert('RGBA')
bild = np.asarray(Image.alpha_composite(Image.new('RGBA', roh.size, 'white'), roh).convert('RGB')).copy()
farbig = bild.min(axis=2) < 255
rand = np.zeros_like(farbig); rand[[0, -1], :] = True; rand[:, [0, -1]] = True
rahmen = rand & farbig
while True:                                   # vom Rand her wachsen, solange Farbiges anschließt
    g = np.pad(rahmen, 1); n = np.zeros_like(rahmen)
    for dy in (0, 1, 2):
        for dx in (0, 1, 2): n |= g[dy:dy + 512, dx:dx + 512]
    n &= farbig
    if n.sum() == rahmen.sum(): break
    rahmen = n
bild[rahmen] = 255
ys, xs = np.nonzero(bild.min(axis=2) < 250)
weit = np.hypot(xs + .5 - MITTE[0], ys + .5 - MITTE[1]).max()
print(f'Rahmen {rahmen.sum()} Punkte, Figur x {xs.min()}–{xs.max()}, y {ys.min()}–{ys.max()}, weitester Punkt {weit:.1f} (Kreis {RADIUS})')
figur = Image.fromarray(bild)
def symbol(name, kante, anteil):
    f = 2 * RADIUS / (kante * anteil)         # Punkte der Quelle je Punkt des Symbols
    x, y = MITTE[0] - kante / 2 * f, MITTE[1] - kante / 2 * f
    gross = Image.new('RGB', (1024, 1024), 'white'); gross.paste(figur, (256, 256))
    b = np.asarray(gross.resize((kante, kante), Image.LANCZOS, box=(x + 256, y + 256, x + 256 + kante * f, y + 256 + kante * f))).copy()
    b[b.min(axis=2) >= 248] = 255             # Schleier des Verkleinerns: der Grund ist ganz weiß
    Image.fromarray(b).save(ZIEL / name, optimize=True)
for name, kante, anteil in (('icon-512.png', 512, .96), ('icon-192.png', 192, .96), ('apple-touch-icon.png', 180, .96), ('favicon-64.png', 64, .96), ('favicon-32.png', 32, .96),
                            ('icon-512-maskable.png', 512, .80), ('icon-192-maskable.png', 192, .80)): symbol(name, kante, anteil)
