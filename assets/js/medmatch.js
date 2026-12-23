// Medicine Match prototype. All records are made up. The checks below really run on them;
// the "read as" step (free text to structured fields) is pre-written. No AI model is called.
(function () {
  var TODAY = '2026-12-18';
  var SRC = { h: 'Hospital', p: 'Pharmacy', s: 'Patient' };
  var KIND = { h: 'prescribed', p: 'filled', s: 'says they take' };

  // drug = active ingredient. form: ir = immediate release, er = extended release. mg per dose, n doses a day.
  var MEDS = [
    { id: 'losartan', name: 'Losartan', use: 'Blood pressure and heart',
      rec: {
        h: { raw: 'losartan 50 mg tab, 1 daily', drug: 'losartan', form: 'tablet', mg: 50, n: 1, on: '2026-12-18' },
        p: { raw: 'COZAAR 50MG TAB #30', drug: 'losartan', brand: 'Cozaar', form: 'tablet', mg: 50, n: 1, on: '2026-12-06', days: 30 },
        s: { raw: '“My pressure tablet, one every morning.”', drug: 'losartan', n: 1, on: '2026-12-18' } },
      opts: [
        { t: 'Confirm: one medicine', out: 'keep', line: 'Losartan 50 mg, once a day', why: 'Cozaar is the brand name for losartan' },
        { t: 'Ask the patient', ask: 'Can you read me the name on the box?', reply: '“It says Cozaar, 50.”' }] },
    { id: 'metoprolol', name: 'Metoprolol', use: 'Heart',
      rec: {
        h: { raw: 'metoprolol succinate ER 100 mg, 1 daily', drug: 'metoprolol', salt: 'succinate', form: 'extended release', mg: 100, n: 1, on: '2026-12-18' },
        p: { raw: 'METOPROLOL TART 50MG TAB #60', drug: 'metoprolol', salt: 'tartrate', form: 'immediate release', mg: 50, n: 2, on: '2026-11-27', days: 30 },
        s: { raw: '“The heart one, twice a day.”', drug: 'metoprolol', n: 2, on: '2026-12-18' } },
      opts: [
        { t: 'Use the hospital version, stop the old one', out: 'change', line: 'Metoprolol succinate ER 100 mg, once a day', stop: 'Metoprolol tartrate 50 mg, twice a day', why: 'New form replaces the old one' },
        { t: 'Keep the pharmacy version', out: 'keep', line: 'Metoprolol tartrate 50 mg, twice a day', stop: 'Metoprolol succinate ER 100 mg (new hospital prescription)', why: 'Pharmacist kept the earlier form' },
        { t: 'Ask the hospital doctor', ask: 'Did you mean to switch from tartrate to succinate, and should the old tablets stop?', reply: '“Yes, a planned switch. Please stop the old tablets.”' }] },
    { id: 'metformin', name: 'Metformin', use: 'Diabetes', labs: true,
      rec: {
        h: { raw: 'metformin 500 mg tab, 1 BID', drug: 'metformin', form: 'tablet', mg: 500, n: 2, on: '2026-12-18' },
        p: { raw: 'METFORMIN 1000MG TAB #60', drug: 'metformin', form: 'tablet', mg: 1000, n: 2, on: '2026-12-02', days: 30 },
        s: { raw: '“Sugar tablet, two a day.”', drug: 'metformin', n: 2, on: '2026-12-18' } },
      opts: [
        { t: 'Use the lower hospital dose', out: 'change', line: 'Metformin 500 mg, twice a day', stop: 'Metformin 1000 mg tablets at home', why: 'Dose lowered in hospital' },
        { t: 'Keep the pharmacy dose', out: 'keep', line: 'Metformin 1000 mg, twice a day', why: 'Pharmacist kept the earlier dose' },
        { t: 'Ask the hospital doctor', ask: 'Was the metformin dose lowered on purpose?', reply: '“Yes, because of the kidney result. Please recheck it in a week.”' }] },
    { id: 'atorvastatin', name: 'Atorvastatin', use: 'Cholesterol',
      rec: {
        h: { raw: 'atorvastatin 40 mg tab, 1 nightly', drug: 'atorvastatin', form: 'tablet', mg: 40, n: 1, on: '2026-12-18' },
        p: { raw: 'ATORVASTATIN 40MG TAB #90', drug: 'atorvastatin', form: 'tablet', mg: 40, n: 1, on: '2026-05-14', days: 90 },
        s: { raw: '“Yes, I still take that one.”', drug: 'atorvastatin', on: '2026-12-18' } },
      opts: [
        { t: 'Ask the patient', ask: 'When did you last take it, and where did you get it?', reply: '“I ran out in the summer. I thought I was finished with it.”' },
        { t: 'Continue, with a new supply', out: 'change', line: 'Atorvastatin 40 mg, once a night (restart, new supply needed)', why: 'Still prescribed, but supply has run out' },
        { t: 'Mark as stopped', out: 'stop', stop: 'Atorvastatin 40 mg', why: 'Pharmacist marked it as stopped' }] },
    { id: 'ibuprofen', name: 'Ibuprofen', use: 'Pain, bought without a prescription',
      rec: { h: null, p: null,
        s: { raw: '“Something for my knees. Ibuprofen, most days.”', drug: 'ibuprofen', on: '2026-12-18' } },
      opts: [
        { t: 'Stop, and offer another option', out: 'stop', stop: 'Ibuprofen', why: 'Pharmacist to discuss other pain relief' },
        { t: 'Add to the list', out: 'keep', line: 'Ibuprofen, as the patient reports', why: 'Recorded as taken without a prescription' },
        { t: 'Ask the patient', ask: 'What strength is it, and how often do you take it?', reply: '“400, usually after lunch. Maybe five days a week.”' }] }
  ];

  function day(s) { return Date.parse(s + 'T00:00:00Z') / 864e5; }
  function nice(s) { return new Date(s + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }); }

  // The rules. Returns a flag; it never picks a winner. Order runs from most to least serious.
  function check(m) {
    var h = m.rec.h, p = m.rec.p, s = m.rec.s;
    if (!h && !p) return { k: 'gap', tag: 'No record', head: 'Only the patient mentioned this.', body: 'No prescription and no pharmacy record. It may have been bought without one. Pharmacist: check it against the heart failure, the kidney result and losartan.' };
    if (h && p) {
      if (h.drug !== p.drug) return { k: 'diff', tag: 'Different drug', head: 'These are different drugs.', body: 'Kept as separate entries.' };
      if (h.form !== p.form || h.salt !== p.salt) return { k: 'diff', tag: 'Different form', head: 'Same drug name, different form.',
        body: 'Hospital: ' + h.salt + ', ' + h.form + '. Pharmacy: ' + p.salt + ', ' + p.form + '. The daily total is ' + (h.mg * h.n === p.mg * p.n ? 'the same (' + h.mg * h.n + ' mg)' : 'different') + ', but they are not interchangeable. If both stay on the list, the patient could take both.' };
      if (h.mg * h.n !== p.mg * p.n) return { k: 'diff', tag: 'Different dose', head: 'The daily dose doesn’t match.', body: 'Hospital: ' + h.mg * h.n + ' mg a day. Pharmacy: ' + p.mg * p.n + ' mg a day. The patient has the ' + p.mg + ' mg tablets at home.' };
      var over = day(TODAY) - (day(p.on) + p.days);
      if (over > 14) return { k: 'gap', tag: 'Supply gap', head: 'The last supply should have run out ' + over + ' days ago.', body: 'That doesn’t prove they stopped. They may have used another pharmacy. The patient says they still take it, so ask.' };
    }
    return { k: 'same', tag: 'Same medicine', head: 'These look like one medicine.', body: p && p.brand ? p.brand + ' is a brand of ' + p.drug + '. Drug, dose and form all agree.' : 'Drug, dose and form all agree.' };
  }

  // Creatinine: 1 mg/dL = 88.4 µmol/L
  function toMg(umol) { return Math.round(umol / 88.4 * 10) / 10; }

  if (typeof module !== 'undefined') { module.exports = { MEDS: MEDS, check: check, toMg: toMg }; return; }

  var root = document.getElementById('mm'); if (!root) return;
  var cur = 1, state = {}, log = [];   // state[id] = { done: opt } or { wait: opt, reply: bool }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function readAs(r) {
    var a = [r.drug + (r.salt ? ' ' + r.salt : '')];
    a.push(r.mg ? r.mg + ' mg' : '<u>strength not given</u>');
    if (r.form) a.push(r.form);
    a.push(r.n ? (r.n === 1 ? 'once' : 'twice') + ' a day' : '<u>how often not given</u>');
    return a.join(' · ');
  }
  function rowTag(m) {
    var st = state[m.id], f = check(m);
    if (st && st.done) return '<span class="mm-tag ok">Settled</span>';
    if (st && st.wait && !st.reply) return '<span class="mm-tag wait">Waiting</span>';
    return '<span class="mm-tag ' + f.k + '">' + f.tag + '</span>';
  }
  function left() { return MEDS.filter(function (m) { return !(state[m.id] && state[m.id].done); }).length; }

  function render(focus) {
    var m = MEDS[cur], f = check(m), st = state[m.id] || {}, n = left();
    var list = MEDS.map(function (x, i) {
      return '<li><button type="button" id="mm-r' + i + '" data-go="' + i + '"' + (i === cur ? ' aria-current="true"' : '') + '><b>' + x.name + '</b>' + rowTag(x) + '</button></li>';
    }).join('');
    var recs = ['h', 'p', 's'].map(function (k) {
      var r = m.rec[k];
      return '<div class="mm-rec' + (r ? '' : ' none') + '"><small><b>' + SRC[k] + '</b> ' + KIND[k] + '</small>' +
        (r ? '<p class="raw">' + esc(r.raw) + '</p><p class="as">Read as: ' + readAs(r) + '</p><span>' + (k === 'p' ? 'Filled ' : k === 'h' ? 'Written ' : 'Asked ') + nice(r.on) + (r.days ? ', ' + r.days + '-day supply' : '') + '</span>'
           : '<p class="raw">Nothing found</p>') + '</div>';
    }).join('');
    var labs = m.labs ? '<div class="mm-lab"><small>Related kidney result (creatinine)</small><p><span>Clinic, 9 Sep <b>106 µmol/L</b> <i>= ' + toMg(106) + ' mg/dL</i></span><span>Hospital, 16 Dec <b>1.6 mg/dL</b></span></p><p>The two labs use different units. Converted, the result went <b>up by about a third</b>.</p></div>' : '';
    var act;
    if (st.done) act = '<div class="mm-done"><p><b>You decided:</b> ' + esc(st.done.t) + '</p><button type="button" data-undo>Undo</button>' + (n ? '<button type="button" class="go" data-next>Next to settle</button>' : '<button type="button" class="go" data-sum>See the final list</button>') + '</div>';
    else {
      act = '';
      if (st.wait) act += '<div class="mm-ask"><small>Your question</small><p>' + esc(st.wait.ask) + '</p>' + (st.reply ? '<small>Sample reply</small><p>' + esc(st.wait.reply) + '</p>' : '<button type="button" id="mm-reply" data-reply>Show a sample reply</button>') + '</div>';
      act += '<p class="mm-q" id="mm-q">What should the list say?</p><div class="mm-opts" role="group" aria-labelledby="mm-q">' + m.opts.map(function (o, i) { return st.wait === o ? '' : '<button type="button" data-opt="' + i + '">' + esc(o.t) + '</button>'; }).join('') + '</div>';
    }
    root.innerHTML =
      '<div class="mm-bar"><p><b>Meera R., 67</b> <span>Going home 18 Dec · heart failure, type 2 diabetes · made-up patient</span></p><p class="mm-count" role="status">' + (n ? n + ' of ' + MEDS.length + ' to settle' : 'All settled') + '</p></div>' +
      '<div class="mm-main"><ul class="mm-list" aria-label="Medicines">' + list + '</ul>' +
      '<div class="mm-det"><h3 id="mm-h" tabindex="-1">' + m.name + ' <span>' + m.use + '</span></h3><div class="mm-recs">' + recs + '</div>' +
      '<div class="mm-flag ' + f.k + '"><b>' + f.head + '</b><p>' + f.body + '</p></div>' + labs + act + '</div></div>' + summary(n);
    if (focus) { var el = root.querySelector(focus); if (el) { el.focus({ preventScroll: true }); if (focus === '#mm-h') el.scrollIntoView({ block: 'nearest' }); } }
  }

  function summary(n) {
    if (n) return '<div class="mm-sum off"><p><b>The final list stays locked.</b> It opens when a person has settled every medicine.</p>' + '</div>';
    var take = [], stop = [];
    MEDS.forEach(function (m) { var o = state[m.id].done; if (o.line) take.push([o.line, o.why, o.out]); if (o.stop) stop.push([o.stop, o.why]); });
    function li(a) { return '<li><b>' + esc(a[0]) + '</b>' + (a[2] === 'change' ? ' <em>Changed</em>' : '') + '<span>' + esc(a[1]) + '</span></li>'; }
    return '<div class="mm-sum" id="mm-sum" tabindex="-1"><h3>Meera’s final list</h3><div class="mm-two"><div><small>Take</small><ul>' + (take.map(li).join('') || '<li>None</li>') + '</ul></div><div><small>Don’t take</small><ul>' + (stop.map(li).join('') || '<li>None</li>') + '</ul></div></div>' +
      '<details><summary>Who decided what (' + log.length + ')</summary><ol>' + log.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ol></details><button type="button" data-reset>Start again</button></div>';
  }

  root.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var m = MEDS[cur], d = b.dataset;
    if ('go' in d) { cur = +d.go; render(matchMedia('(max-width: 900px)').matches ? '#mm-h' : '#mm-r' + cur); }
    else if ('opt' in d) {
      var o = m.opts[+d.opt];
      if (o.ask) { state[m.id] = { wait: o }; log.push(m.name + ': you asked “' + o.ask + '”'); render('[data-reply]'); }
      else { state[m.id] = { done: o }; log.push(m.name + ': you chose “' + o.t + '”'); render(left() ? '[data-next]' : '[data-sum]'); }
    }
    else if ('reply' in d) { state[m.id].reply = true; log.push(m.name + ': reply received'); render('[data-opt]'); }
    else if ('undo' in d) { delete state[m.id]; log.push(m.name + ': you undid the decision'); render('[data-opt]'); }
    else if ('next' in d) { for (var i = 1; i <= MEDS.length; i++) { var j = (cur + i) % MEDS.length; if (!(state[MEDS[j].id] && state[MEDS[j].id].done)) { cur = j; break; } } render('#mm-h'); }
    else if ('sum' in d) { var s = document.getElementById('mm-sum'); s.scrollIntoView({ block: 'nearest' }); s.focus({ preventScroll: true }); }
    else if ('reset' in d) { state = {}; log = []; cur = 1; render('#mm-h'); }
  });
  render();
})();
