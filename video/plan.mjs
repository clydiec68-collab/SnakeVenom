import fs from 'node:fs'; import { timeline, plates } from './src/scenes.js';
const tl = timeline(JSON.parse(fs.readFileSync(new URL('audio/voice.json', import.meta.url)))), p = plates(tl);
if (process.argv[2] === 'plates') console.log(Object.entries(p).map(([k, v]) => k + ' ' + (Math.ceil(v * 30) / 30).toFixed(3)).join('\n'));
else { for (const s of tl.scenes) console.log(s.t0.toFixed(1).padStart(6), s.dur.toFixed(1).padStart(5), s.m || '', s.type, s.sp || '', s.plate || ''); console.log('film', tl.end.toFixed(1), 's; plates', Object.keys(p).length, Object.values(p).reduce((a, b) => a + b, 0).toFixed(0), 's'); }
