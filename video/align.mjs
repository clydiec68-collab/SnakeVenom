// Turns the narration takes into audio/voice.json: every sentence with its start, end and word times.
// Two takes came back without word times; those are matched to the pauses in the recording.
import fs from 'node:fs'; import { execFileSync, spawnSync } from 'node:child_process';
const dir = new URL('audio/vo/', import.meta.url).pathname, out = {};
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
  const d = JSON.parse(fs.readFileSync(dir + f)), id = f.slice(0, -5), sents = d.text.match(/[^.?!]+[.?!]+/g).map(s => s.trim()), dur = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', dir + id + '.mp3']);
  let list;
  if (d.words.length) { let i = 0; list = sents.map(s => { const n = s.split(/\s+/).length, w = d.words.slice(i, i + n); i += n; if (w.map(x => x[0]).join(' ') !== s) console.log('mismatch', id, s, '|', w.map(x => x[0]).join(' ')); return { text: s, a: w[0][1], b: w[n - 1][2], words: w }; }); }
  else {
    const log = spawnSync('ffmpeg', ['-hide_banner', '-i', dir + id + '.mp3', '-af', 'silencedetect=noise=-38dB:d=0.16', '-f', 'null', '-']).stderr.toString(), P = [...log.matchAll(/silence_start: ([\d.]+)[\s\S]*?silence_end: ([\d.]+)/g)].map(m => [+m[1], +m[2]]).filter(p => p[1] < dur - 0.1);
    const spoken = s => s.replace(/2005 to 2015/, 'two thousand and five to two thousand and fifteen').length + 4, speech = dur - P.reduce((s, p) => s + p[1] - p[0], 0), rate = speech / sents.reduce((s, x) => s + spoken(x), 0);
    const talk = (a, b) => b - a - P.filter(p => p[0] > a && p[1] < b).reduce((s, p) => s + p[1] - p[0], 0), n = sents.length, m = P.length, best = Array.from({ length: n + 1 }, () => new Array(m + 2).fill(1e9)), from = best.map(r => r.slice()); best[0][0] = 0;
    const st = j => j ? P[j - 1][1] : 0, en = j => j <= m && j ? P[j - 1][0] : dur; // boundary j = pause j; 0 = start; m+1 = end
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m + 1; j++) for (let k = 0; k < j; k++) { const e = talk(st(k), en(j)) - spoken(sents[i - 1]) * rate, gapBonus = j <= m ? -0.25 * Math.min(0.6, P[j - 1][1] - P[j - 1][0]) : 0, c = best[i - 1][k] + e * e + gapBonus; if (c < best[i][j]) { best[i][j] = c; from[i][j] = k; } }
    let j = m + 1; const cut = [j]; for (let i = n; i > 0; i--) { j = from[i][j]; cut.unshift(j); }
    list = sents.map((s, i) => { const a = st(cut[i]), b = en(cut[i + 1]), w = s.split(/\s+/), tot = s.length + 1; let c = 0; return { text: s, a, b, words: w.map(x => { const t0 = a + (b - a) * c / tot; c += x.length + 1; return [x, +t0.toFixed(2), +(a + (b - a) * (c - 1) / tot).toFixed(2)]; }) }; });
    console.log(id); for (const s of list) console.log(' ', s.a.toFixed(2), s.b.toFixed(2), ((s.b - s.a) / s.text.length * 1000).toFixed(0), s.text);
  }
  out[id] = { dur, sents: list };
}
fs.writeFileSync(new URL('audio/voice.json', import.meta.url), JSON.stringify(out)); console.log(Object.entries(out).map(([k, v]) => k + ':' + v.sents.length + ':' + v.dur).join(' '), Object.values(out).reduce((s, v) => s + v.dur, 0));
