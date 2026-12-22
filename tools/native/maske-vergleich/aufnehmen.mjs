// Nimmt auf, was die Maske einer veröffentlichten Fassung im Zufallskorpus lesbar ließ (Vergleich in test-copilot-maske.mjs, Teil S).
// node tools/native/maske-vergleich/aufnehmen.mjs <Ordner mit native/ der Fassung 1.0.32> – z. B. aus „git archive v1.0.32 native | tar x -C <Ordner>“.
import { cp, mkdtemp, readFile, writeFile } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { dirname, join } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import vm from 'node:vm';
import { korpus, lesbar } from './korpus.mjs';
const quelle = process.argv[2]; if (!quelle) throw new Error('Ordner der alten Fassung fehlt'); const dir = await mkdtemp(join(tmpdir(), 'maske-alt-')); await cp(join(quelle, 'native'), join(dir, 'native'), { recursive: true });
const ki = join(dir, 'native/pro-copilot-ki.mjs'), alt = join(dir, 'native/alt.mjs'); await writeFile(alt, `${await readFile(ki, 'utf8')}\nexport { torBauen as __tor, mitFreigabe as __mf };\n`);   // 1.0.32 hatte die Rechnung noch im Anschluss
globalThis.window = globalThis; globalThis.localStorage ??= { getItem: () => null, setItem() {} }; globalThis.document ??= { querySelector: () => null, addEventListener() {}, documentElement: { lang: 'de' } }; globalThis.addEventListener ??= () => {};
vm.runInThisContext(await readFile(join(dir, 'native/ki-kern/25_pseudonym.js'), 'utf8')); const M = await import(pathToFileURL(alt).href);
const zahlen = korpus().map((x) => { const r = M.__mf(M.__tor(globalThis.SbkimPseudonym, { personen: [], stellen: [], nieVerdecken: [], werte: [], dateinamen: [] }), []).verdecken(x.text), l = lesbar(r, x.geheim); return x.geheim.reduce((n, g, i) => n + (l.includes(g) ? 2 ** i : 0), 0); });
await writeFile(join(dirname(fileURLToPath(import.meta.url)), 'lesbar-1.0.32.json'), JSON.stringify({ fassung: '1.0.32', texte: zahlen.length, lesbar: zahlen }) + '\n'); console.log(zahlen.length, 'Texte aufgenommen,', zahlen.filter(Boolean).length, 'mit lesbaren Stellen');
