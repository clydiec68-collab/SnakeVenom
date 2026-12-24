// On-screen facts for the sample. Every figure comes from dist/data.js.
const S = window.SPECIES, d = S.find(s => s.sci === 'Daboia russelii'), $ = q => document.querySelector(q);
const ease = k => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3), show = (q, t, a, b, from = 26) => { const i = ease((t - a) / 0.7), o = Math.min(1, Math.max(0, (b - t) / 0.4)), e = typeof q === 'string' ? $(q) : q; e.style.opacity = i * o; e.style.transform = `translateY(${(1 - i) * from}px)`; };
// place in a list; equal values share a place
const place = (k, low) => { const v = S.map(s => s[k]).filter(x => typeof x === 'number'), n = v.filter(x => low ? x < d[k] : x > d[k]).length + 1, tie = v.filter(x => x === d[k]).length > 1; return { n, tie, of: v.length }; };
const nth = n => n + '<sup>' + (['', 'st', 'nd', 'rd'][n] || 'th') + '</sup>', grades = { A: 'Named, peer-reviewed study', B: 'Expert database', C: 'Second-hand source, method not stated', D: 'No traceable source' };
const ld = place('ld50', true); $('#name i').textContent = d.sci; $('#tox b').innerHTML = nth(ld.n); $('#tox p').innerHTML = `most toxic venom of ${ld.of} species<br><small>LD50 ${d.ld50} mg/kg, tested in mice</small>`;
$('#grade').innerHTML = `<b>Data grade ${d.ldTier}</b>${grades[d.ldTier]}`;
$('#enc .dots').innerHTML = '<u></u>'.repeat(d.encRaw); $('#enc p').textContent = `${d.encRaw} out of 10. Our estimate, not a measurement.`;
fetch('/photos/photos.json').then(r => r.json()).then(j => { $('#photo p').innerHTML = `<b>The real snake</b><br>Photo: ${j[d.sci].attribution.replace(', some rights reserved', '')}, iNaturalist`; });
const MEASURES = [['LD50', 'ld50', true], ['Yield', 'yieldMax'], ['Venom Hazard', 'vh'], ['Encounter', 'enc'], ['Bite propensity', 'bite'], ['Onset', 'ons'], ['Antivenom access', 'acc'], ['Human Risk', 'hr'], ['Combined', 'comb']];
const top = MEASURES.map(([label, k, low]) => ({ label, ...place(k, low) })).filter(m => m.n <= 5);
$('#again h2').textContent = `In the top five on ${top.length} of ${MEASURES.length} measures`;
$('#again div').innerHTML = top.map(m => `<span><b>${m.tie ? 'Joint ' : ''}${nth(m.n).replace(/<\/?sup>/g, '')}</b>${m.label}</span>`).join('');
const V = 0.9; // the voice starts 0.9 s in
window.overlay = t => {
  show('#name', t, V, 7.6); show('#tox', t, V + 4.3, 7.6); show('#grade', t, V + 4.7, 11.7);
  $('#scrim').style.opacity = Math.min(1, Math.max(0, (t - V - 11) / 0.6));
  show('#enc', t, V + 11.1, V + 15.1); show('#photo', t, V + 12.0, V + 15.9);
  show('#again', t, V + 15.4, 21.9); document.querySelectorAll('#again span').forEach((e, i) => show(e, t, V + 16.6 + i * 0.42, 30, 18));
};
