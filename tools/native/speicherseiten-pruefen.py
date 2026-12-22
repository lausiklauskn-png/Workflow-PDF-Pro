#!/usr/bin/env python3
"""16-KB-Speicherseiten (Android 15+, Pflicht auf manchen neuen Geräten): jede mitgelieferte 64-Bit-Bibliothek muss passen.
Geprüft je .so in arm64-v8a und x86_64: Ausrichtung aller LOAD-Abschnitte (ELF) >= 16384 und, falls unkomprimiert in der APK, ihre Lage.
Ohne Android-Werkzeuge, für jede APK jeder App: speicherseiten-pruefen.py <APK>   Selbstprobe: speicherseiten-pruefen.py --gegenprobe"""
import io, struct, sys, zipfile
SEITE = 16384

def load_ausrichtung(b):
    if b[:4] != b'\x7fELF' or b[4] != 2: raise ValueError('keine 64-Bit-ELF-Datei')
    phoff, = struct.unpack_from('<Q', b, 32); groesse, anzahl = struct.unpack_from('<HH', b, 54)
    werte = [struct.unpack_from('<Q', b, phoff + i * groesse + 48)[0] for i in range(anzahl) if struct.unpack_from('<I', b, phoff + i * groesse)[0] == 1]
    if not werte: raise ValueError('kein LOAD-Abschnitt')
    return min(werte)

def pruefe(datei):
    zeilen, schlecht = [], 0
    with zipfile.ZipFile(datei) as z:
        roh = z.fp
        for i in z.infolist():
            if not i.filename.endswith('.so') or not i.filename.startswith(('lib/arm64-v8a/', 'lib/x86_64/')): continue
            a = load_ausrichtung(z.read(i)); gut = a >= SEITE; lage = 'gepackt'
            if i.compress_type == zipfile.ZIP_STORED:
                roh.seek(i.header_offset + 26); n, e = struct.unpack('<HH', roh.read(4)); start = i.header_offset + 30 + n + e
                lage = 'Lage gut' if start % SEITE == 0 else f'Lage {start % SEITE} daneben'; gut = gut and start % SEITE == 0
            schlecht += not gut; zeilen.append(f"{'gut ' if gut else 'ROT '} {i.filename}  LOAD {a}  {lage}")
    return zeilen, schlecht

def gegenprobe():
    def apk(ausrichtung):
        elf = bytearray(64 + 56); elf[:5] = b'\x7fELF\x02'; struct.pack_into('<Q', elf, 32, 64); struct.pack_into('<HH', elf, 54, 56, 1); struct.pack_into('<I', elf, 64, 1); struct.pack_into('<Q', elf, 64 + 48, ausrichtung)
        b = io.BytesIO()
        with zipfile.ZipFile(b, 'w', zipfile.ZIP_DEFLATED) as z: z.writestr('lib/arm64-v8a/libprobe.so', bytes(elf))
        return b
    assert pruefe(apk(16384))[1] == 0, 'Kontrolle'; assert pruefe(apk(4096))[1] == 1, '4-KB-Bibliothek entgangen'; print('Gegenprobe: 4 KB gefangen, 16 KB gut')

if sys.argv[1] == '--gegenprobe': gegenprobe()
else:
    zeilen, schlecht = pruefe(sys.argv[1]); print('\n'.join(zeilen) or 'Keine mitgelieferten 64-Bit-Bibliotheken'); print(f'{len(zeilen)} Bibliotheken, {schlecht} nicht passend')
    print('::notice title=16-KB-Seiten::' + '%0A'.join(zeilen)); sys.exit(1 if schlecht else 0)
