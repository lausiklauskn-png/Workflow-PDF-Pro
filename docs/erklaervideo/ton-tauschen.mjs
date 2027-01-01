// Nur den Ton eines fertigen Films tauschen: das Bild bleibt Bit für Bit (‑c:v copy), darunter kommt eine neue
// Musikspur, darüber die Tipp-Geräusche an den gemerkten Zeitpunkten. Braucht KEINE Einzelbilder, nur den Film
// (z. B. die abgelegte 1080p-Fassung von der Videoseite, aus ihren Teilen zusammengesetzt) und die Zeiten-Datei.
//   MUSIK=/pfad/musik-in-filmlaenge.wav node ton-tauschen.mjs <film.mp4> <zeiten-….json> <neu.mp4>
// Die Musik wird so genommen, wie sie ist (Lautheit vorher einstellen, bei uns rund −17,5 LUFS), 1 s Einblende,
// 2,5 s Ausblende. Zeiten-Datei: { dauer, klicks: [Sekunden im Film …] } (schreibt schnitt.mjs neben den Film).
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFileSync } from 'node:child_process';
const [film, zeiten, aus] = process.argv.slice(2), MUSIK = process.env.MUSIK, FF = process.env.FFMPEG || 'ffmpeg';
if (!film || !zeiten || !aus || !MUSIK || !fs.existsSync(MUSIK)) { console.error('MUSIK=… node ton-tauschen.mjs <film.mp4> <zeiten.json> <neu.mp4>'); process.exit(2); }
const Z = JSON.parse(fs.readFileSync(zeiten, 'utf8')), dauer = Z.dauer, klicks = (Z.klicks || []).filter(k => k >= 0 && k < dauer);
// Tipp-Geräusch wie in schnitt.mjs (kurzer Holz-„Tock“, selbst erzeugt)
const RATE = 44100, n = Math.round(RATE * 0.07), pcm = Buffer.alloc(44 + n * 2);
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + n * 2, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22);
pcm.writeUInt32LE(RATE, 24); pcm.writeUInt32LE(RATE * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(n * 2, 40);
let saat = 7; const zufall = () => ((saat = (saat * 16807) % 2147483647) / 2147483647) * 2 - 1;
for (let i = 0; i < n; i++) { const t = i / RATE, v = (Math.sin(2 * Math.PI * 1650 * t) * 0.55 + Math.sin(2 * Math.PI * 820 * t) * 0.35 + zufall() * 0.25 * Math.exp(-t * 400)) * Math.exp(-t * 90); pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 30000), 44 + i * 2); }
const KLICK = path.join(os.tmpdir(), `klick-${process.pid}.wav`); fs.writeFileSync(KLICK, pcm);
const eing = ['-i', film, '-i', MUSIK]; klicks.forEach(() => eing.push('-i', KLICK));
let fil = `[1:a]atrim=0:${dauer.toFixed(3)},asetpts=PTS-STARTPTS,aformat=sample_rates=44100:channel_layouts=stereo,afade=t=in:d=1,afade=t=out:st=${Math.max(0, dauer - 2.5).toFixed(3)}:d=2.5[m]`;
const mix = ['[m]']; klicks.forEach((k, i) => { fil += `;[${i + 2}:a]adelay=${Math.round(k * 1000)}|${Math.round(k * 1000)},volume=${Z.klickLaut ?? 0.9}[k${i}]`; mix.push(`[k${i}]`); });
fil += `;${mix.join('')}amix=inputs=${mix.length}:normalize=0:duration=first[a]`;
execFileSync(FF, ['-y', '-hide_banner', '-loglevel', 'error', ...eing, '-filter_complex', fil, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-t', dauer.toFixed(3), aus], { stdio: 'inherit' });
fs.rmSync(KLICK, { force: true });
console.log(`${aus}: Bild unverändert, ${klicks.length} Tipp-Geräusche, Musik ${path.basename(MUSIK)}`);
