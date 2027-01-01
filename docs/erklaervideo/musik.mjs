// Musikspur in Filmlänge (Klaus 2027-01-01): zwei Stücke hintereinander, Wechsel an Kapitelgrenzen.
//   A = neues Stück (234,06 s, 104 Schläge/min, Takt 2,3077 s ab 0) · W = Musik des Werbevideos (188,06 s, 128 Schläge/min)
//   MUSIK_A=/pfad/A.mp3 MUSIK_W=/pfad/W.mp3 node docs/erklaervideo/musik.mjs quer   → _roh/quer/musik.wav
//   MUSIK_A=/pfad/A.mp3 node docs/erklaervideo/musik.mjs kurz                       → _roh/kurz/musik.wav
// Danach: MUSIK=_roh/<name>/musik.wav MUSIK_LAUT=1 MUSIK_SCHLEIFE=aus node schnitt.mjs <name>
// Die Musikdateien liegen in keinem Depot. Gemessen (nicht gehört): A −13,3 LUFS, W −13,8 LUFS; im Film sollen es
// −17,5 LUFS sein (so lag die frühere Musik unter den Klicks), darum A −4,2 dB und W −3,7 dB.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const HIER = path.dirname(fileURLToPath(import.meta.url)), NAME = process.argv[2] || 'quer', ROH = path.join(HIER, '_roh', NAME);
const FF = process.env.FFMPEG || 'ffmpeg', A = process.env.MUSIK_A, W = process.env.MUSIK_W;
if (!A || !fs.existsSync(A)) { console.error('MUSIK_A=/pfad/A.mp3 fehlt'); process.exit(2); }
const Z = JSON.parse(fs.readFileSync(path.join(ROH, 'zeiten.json'), 'utf8')), t0 = Z.bilder[0].t;
const L = Z.bilder[Z.bilder.length - 1].t - t0 + 0.04, sz = n => Z.szenen.find(x => x.n === n).t - t0;
const F = 'aformat=sample_rates=44100:channel_layouts=stereo', TAKT = 60 / 104 * 4, A_DB = -4.2, W_DB = -3.7;
const ziel = path.join(ROH, 'musik.wav'), ff = a => execFileSync(FF, ['-y', '-hide_banner', '-loglevel', 'error', ...a], { stdio: 'inherit' });

if (NAME === 'kurz') {
  // Nur A: der Anfang, dann in ganzen Takten weiter mit dem Schlussteil, sodass der Ausklang mit dem Film endet.
  // (Der Takt Pause bei 190,5 s liegt im übersprungenen Stück.)
  const ENDE = 233.5, ab2 = Math.ceil(193.1 / TAKT) * TAKT;                 // erster Taktanfang nach der Pause: 193,85
  const naht = Math.round((L + 0.2 - (ENDE - ab2)) / TAKT) * TAKT;             // Naht auf einem Taktanfang des Anfangsteils
  ff(['-i', A, '-i', A, '-filter_complex', `[0:a]atrim=0:${(naht + 0.125).toFixed(3)},asetpts=PTS-STARTPTS,${F}[k1];[1:a]atrim=${(ab2 - 0.125).toFixed(3)}:${ENDE},asetpts=PTS-STARTPTS,${F}[k2];[k1][k2]acrossfade=d=0.25:c1=tri:c2=tri,volume=${A_DB}dB[a]`, '-map', '[a]', '-c:a', 'pcm_s16le', ziel]);
  console.log(`kurz: A 0–${naht.toFixed(2)} s, dann A ab ${ab2.toFixed(2)} s bis zum Schluss · Film ${L.toFixed(1)} s, Musik ${(naht + ENDE - ab2).toFixed(1)} s`);
} else {
  if (!W || !fs.existsSync(W)) { console.error('MUSIK_W=/pfad/W.mp3 fehlt'); process.exit(2); }
  const K1 = sz('textaendern'), K2 = sz('uebersetzen');
  // A ohne den Takt Pause bei 190,5 s (2,3 s fast still; im Film klänge das wie ein Aussetzer)
  const A2 = path.join(ROH, 'musik-a2.wav');
  ff(['-i', A, '-i', A, '-filter_complex', `[0:a]atrim=0:190.47,asetpts=PTS-STARTPTS,${F}[p1];[1:a]atrim=192.7377,asetpts=PTS-STARTPTS,${F}[p2];[p1][p2]acrossfade=d=0.04:c1=tri:c2=tri[a]`, '-map', '[a]', '-c:a', 'pcm_s16le', A2]);
  // W: setzt 0,5 s nach K1 ein (dann steht das neue Schild) und soll mit seinem eigenen Schluss (letzter Schlag bis 186,5 s)
  // kurz vor K2 enden. Voll da ist W ab 20,885 s; ist der Abschnitt länger, beginnt W entsprechend früher in seinem
  // leisen Vorlauf (auf dem Schlagraster 0,26 + n · 0,46875), ist er kürzer, wird W vor K2 ausgeblendet.
  const ein2 = K1 + 0.5, W_VOLL = 20.885, W_ENDE = 186.7, SCHLAG = 60 / 128;
  let wAb = W_ENDE - (K2 + 0.3 - ein2); wAb = 0.26 + Math.round((wAb - 0.26) / SCHLAG) * SCHLAG;
  let wAus = '';
  if (wAb > W_VOLL) { wAb = W_VOLL; wAus = `,afade=t=out:st=${(K2 - ein2 - 1.4).toFixed(3)}:d=1.6`; }
  if (wAb < 0.26) wAb = 0.26;
  const wBis = wAus ? wAb + (K2 - ein2) + 0.2 : 188.0, wEnde = ein2 + (wAus ? K2 - ein2 + 0.2 : W_ENDE - wAb);
  // A zum Schluss: sein Ausklang (231,19 s in A2) fällt auf das Filmende; Start auf einem Taktanfang, Einsatz kurz nach W
  const A2_ENDE = 231.19; let ein3 = Math.max(K2 + 0.3, wEnde + 0.3), a3 = A2_ENDE - (L - ein3);
  // Einsatz bleibt dicht hinter W (kein Loch); Start auf dem Taktanfang davor, dann reicht A sicher bis zum Filmende
  // (was übersteht, nimmt die Ausblende des Schnitts weg).
  a3 = Math.floor(a3 / TAKT) * TAKT;
  // Ist der erste Abschnitt länger als A (voll bis 224 s), wiederholt A vor dem 35. Takt (80,77 s) eine Gruppe von
  // vier Takten so oft wie nötig: Sprung zurück auf einen Taktanfang, 0,1 s überblendet.
  let A1 = A2, wdh = 0;
  if (ein2 + 0.1 > 224) {
    wdh = Math.ceil((ein2 + 0.1 - 224) / TAKT / 4) * 4; const naht = 35 * TAKT; A1 = path.join(ROH, 'musik-a1.wav');
    ff(['-i', A2, '-i', A2, '-filter_complex', `[0:a]atrim=0:${(naht + 0.05).toFixed(3)},asetpts=PTS-STARTPTS[q1];[1:a]atrim=${(naht - wdh * TAKT - 0.05).toFixed(3)},asetpts=PTS-STARTPTS[q2];[q1][q2]acrossfade=d=0.1:c1=tri:c2=tri[a]`, '-map', '[a]', '-c:a', 'pcm_s16le', A1]);
  }
  const ms = s => Math.round(s * 1000);
  ff(['-i', A1, '-i', W, '-i', A2, '-filter_complex',
    `[0:a]atrim=0:${(ein2 + 0.1).toFixed(3)},asetpts=PTS-STARTPTS,volume=${A_DB}dB,afade=t=out:st=${(ein2 - 1.7).toFixed(3)}:d=1.8[s1];`
    + `[1:a]atrim=${wAb.toFixed(3)}:${wBis.toFixed(3)},asetpts=PTS-STARTPTS,${F},volume=${W_DB}dB,afade=t=in:d=0.05${wAus},adelay=${ms(ein2)}|${ms(ein2)}[s2];`
    + `[2:a]atrim=${a3.toFixed(3)}:${A2_ENDE},asetpts=PTS-STARTPTS,volume=${A_DB}dB,afade=t=in:d=0.05,adelay=${ms(ein3)}|${ms(ein3)}[s3];`
    + `[s1][s2][s3]amix=inputs=3:normalize=0:duration=longest,atrim=0:${(L + 0.7).toFixed(3)}[a]`, '-map', '[a]', '-c:a', 'pcm_s16le', ziel]);
  console.log(`quer: Film ${L.toFixed(1)} s · A 0–${(ein2 + 0.1).toFixed(1)}${wdh ? ` (${wdh} Takte vor 80,8 s wiederholt)` : ''} · W ab ${wAb.toFixed(3)} von ${ein2.toFixed(1)} bis ${wEnde.toFixed(1)}${wAus ? ' (ausgeblendet)' : ' (eigener Schluss)'} · A ab ${a3.toFixed(2)} von ${ein3.toFixed(2)} bis Ende`);
}
console.log(ziel);
