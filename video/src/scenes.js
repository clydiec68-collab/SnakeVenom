// The film, scene by scene. `at` = the sentence the scene starts on; `hold` = extra seconds of quiet
// after a given sentence of the scene (index: seconds). `plate` = [snake, shot, start offset].
const rank = (n, sp, plate, at, hold = 1.5, o = {}) => ({ type: 'rank', n, sp, plate, at, hold: { last: hold }, ...o });
export const SCENES = [
  { clip: 'c01', type: 'open', plate: ['russells', 4], at: 'Which snake', hold: { last: 1.3 } },

  { clip: 'c02', type: 'two', at: 'First, the measures' },
  { type: 'ld50', at: 'One is toxicity', hold: { last: 1.6 } },
  { type: 'yield', at: 'The other is yield', hold: { last: 2.2 } },
  { type: 'human', at: 'The second score', hold: { last: 1.0 } },
  { type: 'average', at: 'Average the two', hold: { last: 1.2 } },
  { type: 'grades', at: 'One warning', hold: { last: 1.0 } },

  { clip: 'c03', m: 'ld50', type: 'title', at: 'Measure one', hold: { last: 0.7 } },
  { type: 'table', at: 'These are the ten', hold: { 0: 5 } },
  rank(5, 'brown', ['brown', 1], 'Number five'),
  rank(4, 'mamba', ['mamba', 0], 'Number four', 1),
  rank(3, 'dubois', ['dubois', 0], 'Number three', 0.8),
  rank(2, 'russells', ['russells', 0], 'Number two'),
  rank(1, 'inland', ['inland', 0], 'And number one', 0.5),
  rank(1, 'inland', ['inland', 1], 'By this measure', 1.4, { more: true }),

  { clip: 'c04', m: 'yield', type: 'title', at: 'Measure two', hold: { last: 0.3 } },
  { type: 'table', at: 'And the list changes', hold: { last: 5.6 } },
  rank(3, 'monocled', ['monocled', 0], 'Four snakes share', 1.3),
  rank(3, 'mulga', ['mulga', 0], 'The mulga', 1.3),
  rank(3, 'westdb', ['westdb', 0], 'The western', 1.8),
  rank(3, 'gaboon', ['gaboon', 0], 'And the Gaboon', 1.3),
  rank(2, 'eastdb', ['eastdb', 0], 'Number two', 0.9),
  rank(1, 'forest', ['forest', 0], 'And number one', 0.9),
  { type: 'issue', plate: ['forest', 1], at: 'The problem here', head: 'Most yield figures are second-hand', body: ['Grade C: quoted by one source, not traced to the study that measured it.', 'For the forest cobra, sources differ by 2.2 times.'], hold: { last: 1.4 } },

  { clip: 'c05', m: 'vh', type: 'versus', sides: ['ld50', 'yield'], at: 'Now put them', hold: { 2: 1.6, last: 1.6 } },
  { type: 'table', at: 'So what happens', hold: { last: 5.2 } },
  rank(5, 'gaboon', ['gaboon', 1], 'Five.', 1.6),
  rank(4, 'inland', ['inland', 2], 'Four.', 1.6),
  rank(3, 'coastal', ['coastal', 0], 'Three.', 1.6),
  rank(2, 'forest', ['forest', 0, 3], 'Two.', 1.6),
  rank(1, 'russells', ['russells', 1], 'And number one', 1.6),
  { type: 'origin', at: 'Two of them came', hold: { last: 2.4 } },
  { type: 'drop', sp: 'dubois', plate: ['dubois', 1], at: 'And the catch', hold: { last: 1.4 } },
  { type: 'issue', bg: 'dubois', at: 'Sixteen snakes', head: '16 of 94 snakes have no Venom Hazard', body: ['We found no yield figure for them.', 'We leave the score blank. We do not guess.'], hold: { last: 1.6 } },

  { clip: 'c06a', m: 'enc', type: 'four', at: 'But venom is only half', hold: { last: 0.6 } },
  { type: 'title', at: 'First, encounter', hold: { last: 0.3 } },
  { type: 'table', at: 'Four snakes score', hold: { last: 4.8 } },
  rank(1, 'sawscaled', ['sawscaled', 0], 'The saw-scaled', 2),
  rank(1, 'krait', ['krait', 0], 'The common Indian', 2),
  rank(1, 'indian', ['indian', 0], 'The Indian', 2),
  rank(1, 'russells', ['russells', 2], "And Russell's", 1.8),
  rank(5, 'brown', ['brown', 2], 'Three more share', 0.8),
  rank(0, 'inland', ['inland', 0, 2.5], 'And the inland', 0.8),
  { type: 'issue', bg: 'krait', at: 'The problem with', head: 'Encounter is our own estimate', body: ['It is based on where the snake lives and how common it is near people.', 'It is not a measurement. Two snakes have no estimate.'], hold: { last: 1.2 } },

  { clip: 'c06b', m: 'bite', type: 'title', at: 'Second, bite', hold: { last: 0.3 } },
  { type: 'table', at: 'Five snakes get', hold: { last: 4.8 } },
  rank(1, 'rough', ['rough', 0], 'The rough-scaled', 1.4),
  rank(1, 'terciopelo', ['terciopelo', 0], 'The terciopelo', 1.2),
  rank(1, 'sawscaled', ['sawscaled', 1], 'The saw-scaled', 2),
  rank(1, 'brown', ['brown', 3], 'The eastern', 2),
  rank(1, 'russells', ['russells', 0, 3], "And Russell's", 1.8),
  { type: 'issue', bg: 'terciopelo', at: 'The problem with', head: 'Bite propensity is a judgement', body: ['It comes from written descriptions of how each snake behaves.', 'Five snakes are left blank. We do not guess.'], hold: { last: 1.2 } },

  { clip: 'c06c', m: 'ons', type: 'title', at: 'Third, onset', hold: { last: 0.3 } },
  { type: 'table', at: 'Only four snakes', hold: { last: 4.6 } },
  rank(1, 'philippine', ['philippine', 0], 'The Philippine', 2),
  rank(1, 'inland', ['inland', 1, 2.5], 'The inland', 2),
  rank(1, 'mamba', ['mamba', 1], 'The black', 2),
  rank(1, 'brown', ['brown', 1, 2], 'And the eastern', 1.8),
  rank(5, 'monocled', ['monocled', 1], 'After that', 1.2),
  { type: 'issue', bg: 'mamba', at: 'The problem with', head: 'Onset has only five levels', body: ['So big ties are normal: 27 snakes share fifth place.', 'Three snakes have no rating.'], hold: { last: 1.0 } },
  { type: 'quote', plate: ['russells', 2, 4], at: 'And a slow bite', lines: ['A slow bite is not a safe bite.', 'People wait. And waiting kills.'], cue: [0, 2], hold: { last: 1.4 } },

  { clip: 'c06d', m: 'acc', type: 'title', at: 'Fourth, antivenom', hold: { last: 0.2 } },
  { type: 'table', at: 'Here, a high', hold: { last: 4.8 } },
  rank(1, 'birdsnake', ['birdsnake', 0], 'One snake stands', 0.6),
  rank(1, 'birdsnake', ['birdsnake', 1], 'It is the only', 0.9, { more: true }),
  rank(2, 'caspian', ['caspian', 0], 'Then, eighteen', 1.0),
  { type: 'issue', bg: 'birdsnake', at: 'The problem with', head: 'An antivenom existing is not the same as reaching it', body: ['This rates whether an antivenom exists in the region.', 'It does not say if you could get to it in time.'], hold: { last: 1.4 } },

  { clip: 'c07', m: 'hr', type: 'weights', at: 'Put all four', hold: { last: 3.0 } },
  { type: 'table', silent: 6 },
  rank(5, 'terciopelo', ['terciopelo', 1], 'Five.', 1.6),
  rank(2, 'krait', ['krait', 1], 'Then, three', 1.3),
  rank(2, 'indian', ['indian', 1], 'The Indian', 2),
  rank(2, 'russells', ['russells', 1, 2], "And Russell's", 1.8),
  rank(1, 'brown', ['brown', 0], 'And number one', 1.0),
  { type: 'grid', at: 'What dropped out', hold: { 0: 1.5, last: 3.2 } },

  { clip: 'c08a', m: 'comb', type: 'versus', sides: ['vh', 'hr'], at: 'Now, everything', hold: { last: 1.8 } },
  { type: 'table', at: 'So we average', hold: { last: 5.6 } },
  rank(5, 'caspian', ['caspian', 1], 'Five.', 1.6),
  rank(4, 'monocled', ['monocled', 0, 3], 'Four.', 1.6),
  rank(3, 'mamba', ['mamba', 2], 'Three.', 1.6),
  rank(2, 'brown', ['brown', 2, 3], 'Two.', 1.6),
  rank(1, 'russells', ['russells', 3], 'And number one', 2.0),
  { type: 'scatter', at: 'Now look at three', hold: { last: 3.4 } },

  { clip: 'c08b', m: 'deaths', type: 'check', at: 'So, were we right', hold: { last: 0.8 } },
  { type: 'deaths', sp: 'russells', plate: ['russells', 2, 1], then: ['russells', 1, 0, 8], at: "Russell's viper", hold: { last: 1.6 } },
  { type: 'deaths', sp: 'brown', plate: ['brown', 3, 0], then: ['brown', 0, 0, 7.5], at: 'The eastern brown', hold: { last: 1.6 } },
  { type: 'deaths', sp: 'monocled', plate: ['monocled', 1, 1], at: 'The monocled', hold: { last: 1.6 } },
  { type: 'deaths', sp: 'mamba', plate: ['mamba', 1, 1.5], at: 'And the black mamba', hold: { last: 1.6 } },
  { type: 'verdict', at: 'So here is the honest', hold: { last: 0.4 } },
  { type: 'quote', plate: ['brown', 0, 2], at: 'Because our score', lines: ['Our score measures how dangerous a snake is.', 'It does not count how many people live beside it, or how far they are from a hospital.'], cue: [0, 1], hold: { last: 1.6 } },

  { clip: 'c09', m: 'end', type: 'ask', plate: ['russells', 3, 2], at: 'So, which snake' },
  { type: 'answer', label: 'Most toxic venom', sp: 'inland', plate: ['inland', 1], at: 'The most toxic', hold: { last: 0.4 } },
  { type: 'answer', label: 'Most venom', sp: 'forest', plate: ['forest', 1], at: 'The most venom', hold: { last: 0.4 } },
  { type: 'answer', label: 'Highest risk to people', sp: 'brown', plate: ['brown', 0, 1], at: 'The highest risk', hold: { last: 0.4 } },
  { type: 'answer', label: 'All of it together', sp: 'russells', plate: ['russells', 1, 1], at: 'And all of it', hold: { last: 0.8 } },
  { type: 'summary', at: 'Four different answers', hold: { last: 1.6 } },
  { type: 'advice', plate: ['inland', 2, 2], at: 'And if you are ever', hold: { last: 1.6 } },
  { type: 'end', plate: ['russells', 4, 3], at: 'This was', hold: { last: 3.0 } },
  { type: 'credits', silent: 12 },
];

const GAP = 0.8, LEAD = 0.22, PACE = 0.74; // PACE scales every hold
export function timeline(voice) {
  let T = 0.8, clip, list, i = 0, shift = 0, m; const out = [], audio = [], subs = [];
  SCENES.forEach((s, k) => {
    if (s.clip) { if (clip) { if (i !== list.length) throw new Error(clip + ' has unused sentences from: ' + list[i].text); T += GAP; } clip = s.clip; list = voice[clip].sents; i = 0; shift = T - list[0].a; }
    m = s.m || m; const sc = { ...s, k, m, cues: [] };
    if (s.silent) { sc.t0 = T; T += s.silent; shift += s.silent; out.push(sc); return; }
    if (!list.slice(i).map(x => x.text).join(' ').startsWith(s.at)) throw new Error('scene ' + k + ' "' + s.at + '" does not match: ' + list[i].text);
    const next = SCENES[k + 1]; sc.t0 = Math.max(k ? 0 : 0, list[i].a + shift - LEAD); let j = i;
    const done = () => j >= list.length || (next && !next.clip && !next.silent && j > i && list.slice(j).map(x => x.text).join(' ').startsWith(next.at)) || (next?.silent && j > i && list.slice(j).map(x => x.text).join(' ').startsWith(SCENES[k + 2].at));
    const from = i; while (!done()) j++;
    for (; i < j; i++) { const x = list[i], n = i - from, h = PACE * ((s.hold?.[n] || 0) + (i === j - 1 ? s.hold?.last || 0 : 0)), pa = i ? (list[i - 1].b + x.a) / 2 : 0, pb = i < list.length - 1 ? (x.b + list[i + 1].a) / 2 : voice[clip].dur;
      sc.cues.push(x.a + shift); audio.push({ clip, a: pa, b: pb, at: pa + shift }); subs.push({ text: x.text, words: x.words.map(w => [w[0], w[1] + shift, w[2] + shift]) }); T = x.b + shift + h; shift += h; }
    out.push(sc);
  });
  out[0].t0 = 0; T += 0.3; out.forEach((s, k) => { s.t1 = k < out.length - 1 ? out[k + 1].t0 : T; s.dur = s.t1 - s.t0; });
  return { scenes: out, end: T, audio, subs };
}
export function plates(tl) { const need = {}; const add = (p, d) => { const k = p[0] + '_' + p[1]; need[k] = Math.max(need[k] || 0, (p[2] || 0) + d + 0.15); };
  for (const s of tl.scenes) if (s.plate) { add(s.plate, s.then ? s.then[3] : s.dur); if (s.then) add(s.then, s.dur - s.then[3]); } return need; }
