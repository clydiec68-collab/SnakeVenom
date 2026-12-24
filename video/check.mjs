// One still per scene, near its end (or at a fraction): node check.mjs <outdir> <fraction> [from] [to]
import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import { timeline } from './src/scenes.js';
const [, , dir, f = '0.9', a = 0, b = 999] = process.argv, tl = timeline(JSON.parse(fs.readFileSync('audio/voice.json'))); fs.mkdirSync(dir, { recursive: true });
const args = tl.scenes.filter(s => s.k >= +a && s.k <= +b).flatMap(s => [(s.t0 + Math.min(s.dur - 0.35, s.dur * +f)).toFixed(2), `${dir}/${String(s.k).padStart(3, '0')}.jpg`]);
console.log(execFileSync('node', ['render.mjs', 'still', ...args], { env: { ...process.env, PAGE: 'film.html' }, encoding: 'utf8' }).split('\n').filter(l => !/ ms$|clip frame missing|404/.test(l)).join('\n'));
