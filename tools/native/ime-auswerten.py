import re, sys, collections
v, ime, log = sys.argv[1:]
t = open(ime, errors='replace').read(); L = open(log, errors='replace').read().split('\n')
ein = {}
for m in re.finditer(r'StartInput #(\d+):\n((?:.*\n){1,9}?)(?=\s*StartInput #|\s*\n|\S)', t): ein[int(m[1])] = m[2]
if not ein: print('ROH', '\n'.join(t.split('\n')[:0])); i = t.find('tartInput'); print('ROH', t[max(0, i-200):i+2500])
gruende = collections.Counter(re.search(r'reason=(\w+)', x)[1] if re.search(r'reason=(\w+)', x) else '?' for x in ein.values())
neu = collections.Counter('restarting=' + (re.search(r'restarting=(\w+)', x) or [0, '?'])[1] for x in ein.values())
schritte = sum('--- ' in l and 'WFP-Geraete' in l for l in L); dreh = sum('--- ' in l and 'gedreht' in l for l in L)
print('IME', v, 'Tasten', schritte, 'davon Drehen', dreh, 'Eingabe-Starts', len(ein), dict(gruende), dict(neu), 'LatinIME Starting input', sum('Starting input' in l for l in L))
for n in sorted(ein)[20:24]: print('BEISPIEL', v, n, re.sub(r'\s+', ' ', ein[n])[:420])
n = [i for i, l in enumerate(L) if '--- ' in l and 'gedreht' in l][6:8]
for i in n:
    for l in L[i:i+400]:
        if re.search(r'--- |TASTE|Starting input|ImeTracker|InputMethodManager|resize|Config|cr_', l): print('FOLGE', v, l[6:230])
