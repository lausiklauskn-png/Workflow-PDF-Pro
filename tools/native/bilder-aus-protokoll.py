#!/usr/bin/env python3
"""Bilder aus einem CI-Protokoll zurückholen (run-tastenleiste.sh): gh api …/jobs/<id>/logs | bilder-aus-protokoll.py <Ordner>"""
import base64, os, re, sys
ziel = sys.argv[1]; os.makedirs(ziel, exist_ok=True); name = None; teile = []
for zeile in sys.stdin:
    if m := re.search(r'BILD-ANFANG ([A-Za-z0-9._-]+\.jpg)\s*$', zeile): name, teile = m[1], []
    elif 'BILD-ENDE' in zeile and name:
        open(os.path.join(ziel, os.path.basename(name)), 'wb').write(base64.b64decode(''.join(teile))); print(name); name = None
    elif name and (m := re.search(r'BILD ([A-Za-z0-9+/=]+)\s*$', zeile)): teile.append(m[1])
