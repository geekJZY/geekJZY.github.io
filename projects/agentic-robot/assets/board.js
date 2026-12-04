/* ============================================================================
   Live board engine. The LAYOUT never changes; only the contents of each component change as a run is replayed.
   A page provides window.BOARD = { options, tasks:[...] } and this script drives:
   ribbons (task switch) · left panel (playbook / unified API) · video · skill-decomposition line · bottom-left (evo-cycle or embodiments)
   · verifier (+ critique) · memory (evidence, skills) · flow arrows.
   options: { left:'Playbook', bottomLeft:'cycle'|'robots'|null, critique:true|false }
   run:     { label, short?, robot?, env?, color?, clip|null (null = "video to come"), segs, failAt, failText, critique[], solution, updates[], ground{'fn.param':value}, sim?: true = after the failure, show a "practise in sim first" beat }
   task extras (optional): skillRobot[] = robot key per decomposition step (the chain can repeat: G1's pass, then Stretch's) · memSkills[] + skillMem[] = memory rows + step→row map
            prior = { version, logs[], evidence[{who,sk,ok,kind,text}], skills{name:[ok,bad]}, rules{name:[..]} } = what memory already holds when the task starts · embodiments[] = robots panel entries
   ============================================================================ */
(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const B = window.BOARD; const O = Object.assign({ left: 'Playbook', bottomLeft: 'cycle', critique: true }, B.options || {}), board = $('#board');
  const CYCLE = (B.options && B.options.cycle) || [['Run', 'execute one skill'], ['Verify', 'if bad → practise in sim'], ['Critique', 'reason · compare'], ['Update', 'playbook + memory'], ['Save', 'evidence → memory']];
  let task, beats, idx = 0, playing = true, t0 = 0;
  const glabel = (T, k) => T.skillGroup ? T.skillGroup[k] : T.skillRobot ? T.robots[T.skillRobot[k]].name : '', who = (T, k) => glabel(T, k) ? glabel(T, k) + ' · ' : '', mrow = (T, k) => T.skillMem ? T.skillMem[k] : k, memSkills = T => T.memSkills || T.skills;
  document.body.classList.toggle('no-bl', !O.bottomLeft); document.body.classList.toggle('no-critique', !O.critique);
  $('#lefttitle').textContent = O.left; if ($('#bltitle')) $('#bltitle').textContent = O.bottomLeft === 'robots' ? 'Embodiments' : 'Evo-cycle';

  // ---------- beats: run → verify per skill; on failure: (sim) → critique+solution → update → save ----------
  function expand(T) { const out = [];
    T.runs.forEach((R, r) => { const last = R.failAt >= 0 ? R.failAt : T.skills.length - 1;
      for (let k = 0; k <= last; k++) { const ok = R.failAt !== k;
        out.push({ r, step: 0, skill: k, seg: R.segs[k], flows: ['plan', 'trace'] });
        out.push({ r, step: 1, skill: k, ok, text: (ok ? '✓ ' : '✗ ') + who(T, k) + T.skills[k] + ' — ' + (ok ? (R.okText?.[k] || 'verified') : R.failText), dur: ok ? 1.0 : 2.6, flows: ['judge'] }); }
      if (R.failAt >= 0 && O.critique) { if (R.sim && O.bottomLeft === 'cycle') out.push({ r, step: 1, skill: R.failAt, sim: true, text: '↻ Too risky to retry blind on the real robot — practising this step in simulation first', dur: 2.6, flows: ['judge'] });
        out.push({ r, step: 2, skill: R.failAt, lines: R.critique, solution: R.solution, dur: 4.6, flows: ['explain'] });
        out.push({ r, step: 3, skill: R.failAt, updates: R.updates || [], solution: R.solution, dur: 4.2, flows: ['update', 'solve'] }); }
      out.push({ r, step: 4, skill: last, dur: 3.4, flows: ['fold', 'distil'] }); });
    return out; }

  // ---------- state = replay of all beats up to i ----------
  function stateAt(i) { const T = task, P = T.prior || {}, MS = memSkills(T), st = { pb: JSON.parse(JSON.stringify(T.playbook)), changed: {}, version: P.version || 1, evidence: (P.evidence || []).map(e => ({ r: -1, skill: -1, prior: true, ...e })),
      ab: MS.map(n => { const [a, b] = (P.skills || {})[n] || [0, 0]; return [1.5 + a, .5 + b]; }), tries: MS.map(n => { const [a, b] = (P.skills || {})[n] || [0, 0]; return a + b; }), rules: MS.map(n => ((P.rules || {})[n] || []).map(t => ({ text: t, fresh: false }))), verifier: [], critique: [], solution: null, updates: [], runState: T.runs.map(() => '') };
    for (let j = 0; j <= i; j++) { const b = beats[j], R = T.runs[b.r];
      if (j === 0 || beats[j - 1].r !== b.r) { st.verifier = []; st.critique = []; st.updates = []; st.solution = null;
        Object.entries(R.ground || {}).forEach(([key, v]) => { const [fn, pm] = key.split('.'); st.pb.find(f => f.fn === fn).params[pm] = v; st.changed[key] = { ground: true }; }); }
      if (b.step === 1) { st.verifier.push({ text: b.text, ok: b.ok, sim: b.sim, cur: j === i }); if (!b.sim) { st.evidence.push({ r: b.r, skill: b.skill, who: R.short || 'R' + (b.r + 1), sk: who(T, b.skill) + T.skills[b.skill], ok: b.ok, kind: 'verifier', text: (b.ok ? (R.okText?.[b.skill] || 'verified') : R.failText), cur: j === i }); st.ab[mrow(T, b.skill)][b.ok ? 0 : 1] += 1; st.tries[mrow(T, b.skill)]++; if (!b.ok) st.runState[b.r] = 'bad'; } }
      if (b.step === 2) { st.critique = b.lines.map(l => ({ text: l, cur: j === i })); st.solution = { text: b.solution, cur: j === i }; st.evidence.push({ r: b.r, skill: b.skill, who: R.short || 'R' + (b.r + 1), sk: who(T, b.skill) + T.skills[b.skill], ok: false, kind: 'critique', text: b.lines[b.lines.length - 1], cur: j === i }); }
      if (b.step === 3) { st.updates = b.updates; b.updates.forEach(u => { const f = st.pb.find(f => f.fn === u.fn); if (u.robot) { f.impl[u.robot] = u.to; f.ver = f.ver || {}; f.ver[u.robot] = (f.ver[u.robot] || 1) + 1; st.changed[u.fn + '@' + u.robot] = { from: u.from, fresh: j === i }; } else { f.params[u.param] = u.to; st.changed[u.fn + '.' + u.param] = { from: u.from, fresh: j === i }; } }); st.version++; if (b.solution) st.rules[mrow(T, b.skill)].push({ text: b.solution, fresh: j === i }); }
      if (b.step === 4 && !st.runState[b.r]) st.runState[b.r] = 'ok'; }
    return st; }

  // ---------- skeleton per task (layout itself never changes) ----------
  function build() { const T = task;
    $('#ribbons').innerHTML = B.tasks.map((t, i) => `<button class="ribbon ${t === T ? 'on' : ''}" data-i="${i}"><b>${t.ribbon}</b><span>${t.robot}</span></button>`).join('');
    $('#runs').innerHTML = T.runs.map((r, i) => `<button data-r="${i}">${r.short || 'Run ' + (i + 1)}</button>`).join('');
    $('#decomp').innerHTML = T.skills.map((s, i) => { const rk = T.skillRobot?.[i], g = glabel(T, i), lab = g && (i === 0 || glabel(T, i - 1) !== g) ? `<span class="dg"${rk ? ` style="color:${T.robots[rk].color}"` : ''}>${g}</span>` : '';
      return lab + `<button class="sk" data-k="${i}" title="jump the video to ${who(T, i)}${s}"${rk ? ` style="--rc:${T.robots[rk].color}"` : ''}><span>${s}</span></button>`; }).join('');
    $('#decomp').classList.toggle('many', T.skills.length > 6);
    $('#phases').innerHTML = (T.phases || []).map((p, i) => `<span class="phase" data-p="${i}">${p}</span>`).join('');
    $('#tasktitle').textContent = T.title;
    if (O.bottomLeft === 'cycle') $('#cycle').innerHTML = cycleSVG();
    if (O.bottomLeft === 'robots') $('#cycle').innerHTML = '<div id="robots">' + (T.embodiments ? T.embodiments.map((e, i) => `<button class="rb" data-e="${e.key}"><i style="background:${T.robots[e.key].color}"></i><span><b>${e.robot}</b><small>${e.env}</small></span><em></em></button>`)
      : T.runs.map((r, i) => `<button class="rb" data-r="${i}"><i style="background:${r.color || '#8493a6'}"></i><span><b>${r.robot}</b><small>${r.env}</small></span><em></em></button>`)).join('') + '</div>';
    $$('#ribbons .ribbon').forEach(b => b.onclick = () => setTask(+b.dataset.i));
    $$('#runs button, #robots .rb[data-r]').forEach(b => b.onclick = () => go(beats.findIndex(x => x.r === +b.dataset.r)));
    $$('#robots .rb[data-e]').forEach(b => b.onclick = () => { const k = T.skillRobot.indexOf(b.dataset.e); if (k >= 0) go(beats.findIndex(x => x.step === 0 && x.skill === k)); });
    $$('#decomp .sk').forEach(b => b.onclick = () => { const r = beats[idx].r; let j = beats.findIndex(x => x.r === r && x.step === 0 && x.skill === +b.dataset.k); if (j < 0) j = beats.findIndex(x => x.step === 0 && x.skill === +b.dataset.k); if (j >= 0) go(j); });
    $$('#cycle .cy').forEach(g => g.onclick = () => { const k = +g.dataset.k, r = beats[idx].r; let j = beats.findIndex((x, n) => n > idx && x.r === r && x.step === k); if (j < 0) j = beats.findIndex(x => x.r === r && x.step === k); if (j < 0) j = beats.findIndex(x => x.step === k); if (j >= 0) go(j); }); }
  function cycleSVG() { const C = 150, R = 104; return `<svg viewBox="0 0 300 300"><circle cx="${C}" cy="${C}" r="${R}" fill="none" stroke="#d9e0ea" stroke-width="5"/><circle id="cyarc" cx="${C}" cy="${C}" r="${R}" fill="none" stroke="var(--accent)" stroke-width="5" stroke-linecap="round" stroke-dasharray="0 999" transform="rotate(-90 ${C} ${C})"/>` +
    CYCLE.map(([n], i) => { const a = (-90 + i * (360 / CYCLE.length)) * Math.PI / 180, x = C + R * Math.cos(a), y = C + R * Math.sin(a); return `<g class="cy" data-k="${i}"><circle cx="${x}" cy="${y}" r="35"/><text x="${x}" y="${y - 2}" text-anchor="middle" class="n">${i + 1}</text><text x="${x}" y="${y + 14}" text-anchor="middle" class="t">${n}</text></g>`; }).join('') +
    `<text id="cyname" x="${C}" y="${C - 4}" text-anchor="middle"></text><text id="cysub" x="${C}" y="${C + 16}" text-anchor="middle"></text></svg>`; }

  // ---------- render beat ----------
  function paint() { const T = task, b = beats[idx], st = stateAt(idx), R = T.runs[b.r];
    $$('#runs button').forEach((x, i) => x.classList.toggle('on', i === b.r));
    $('#runlabel').innerHTML = `<b>${R.label}</b>`; $$('#phases .phase').forEach((x, i) => x.classList.toggle('on', R.phase === i));
    $('#pbver').textContent = 'v' + st.version;
    const act = T.skillRobot ? [T.skillRobot[b.skill]] : (R.keys || []);
    $('#pbbody').innerHTML = st.pb.map(f => `<div class="fn ${(f.skills || [f.skill]).includes(T.skills[b.skill].toLowerCase()) ? 'cur' : ''}"><b>${f.fn}()</b>${f.impl ? '<small class="same">same call · different inside</small>' : ''}` +
      (f.impl ? Object.entries(f.impl).map(([k, code]) => { const c = st.changed[f.fn + '@' + k], rb = T.robots[k]; return `<div class="impl ${act.includes(k) ? 'on' : ''} ${c ? (c.fresh ? 'fresh' : 'chg') : ''}"><i style="background:${rb.color}"></i><span class="rn">${rb.name}<em>v${(f.ver || {})[k] || 1}</em></span><code>${c && c.fresh ? `<s>${c.from}</s> ` : ''}${code}</code></div>`; }).join('') : '') + Object.entries(f.params || {}).map(([k, v]) => { const c = st.changed[f.fn + '.' + k];
      return `<div class="pm ${c ? (c.ground ? 'grd' : c.fresh ? 'fresh' : 'chg') : ''}"><span>${k}</span><span>${c && c.from ? `<s>${c.from}</s> ` : ''}<em>${v}</em></span></div>`; }).join('') + '</div>').join('');
    $$('#decomp .sk').forEach((x, k) => { const done = st.evidence.filter(e => e.r === b.r && e.skill === k).pop(); x.className = 'sk' + (k === b.skill ? ' cur' : '') + (done ? (done.ok ? ' ok' : ' bad') : ''); });
    if (O.bottomLeft === 'cycle') { $$('#cycle .cy').forEach((g, k) => g.classList.toggle('on', k === b.step)); $('#cyarc').setAttribute('stroke-dasharray', `${(b.step + .5) / CYCLE.length * 2 * Math.PI * 104} 999`);
      $('#cyname').textContent = b.sim ? 'Practise in sim' : CYCLE[b.step][0]; $('#cysub').textContent = b.sim ? 'before the next real try' : CYCLE[b.step][1]; }
    if (O.bottomLeft === 'robots' && T.embodiments) $$('#robots .rb').forEach(x => { const e = x.dataset.e, ks = T.skillRobot.map((r, k) => r === e ? k : -1).filter(k => k >= 0), last = ks[ks.length - 1], done = st.evidence.find(v => v.r === b.r && v.skill === last), on = T.skillRobot[b.skill] === e;
      x.className = 'rb' + (on ? ' on' : '') + (done ? (done.ok ? ' ok' : ' bad') : ''); x.querySelector('em').textContent = done ? (done.ok ? '✓' : '✗') : on ? '▶' : ''; });
    else if (O.bottomLeft === 'robots') $$('#robots .rb').forEach((x, i) => { x.className = 'rb' + (i === b.r ? ' on' : '') + (st.runState[i] ? ' ' + st.runState[i] : ''); x.querySelector('em').textContent = st.runState[i] === 'ok' ? '✓' : st.runState[i] === 'bad' ? '✗' : i === b.r ? '▶' : ''; });
    $('#verifier').innerHTML = st.verifier.map(v => `<div class="ln ${v.sim ? 'sim' : v.ok ? 'ok' : 'bad'} ${v.cur ? 'cur' : ''}">${v.text}</div>`).join('') || '<div class="idle">waiting for a skill to finish…</div>';
    if (O.critique) $('#critique').innerHTML = (st.critique.map(c => `<div class="ln ${c.cur ? 'cur' : ''}">${c.text}</div>`).join('') + (st.solution ? `<div class="ln sol ${st.solution.cur ? 'cur' : ''}"><b>Solution</b> ${st.solution.text}</div>` : '') +
      st.updates.map(u => `<div class="ln up ${b.step === 3 ? 'cur' : ''}">→ ${u.fn}()${u.robot ? ' for ' + T.robots[u.robot].name : '.' + u.param}: <s>${u.from}</s> <em>${u.to}</em></div>`).join('')) || `<div class="idle">${R.failAt < 0 ? 'nothing to fix on this run' : 'only speaks when a check fails'}</div>`;
    $('#vc').className = 'panel vc' + (b.step === 1 ? ' v-on' : '') + (b.step === 2 || b.step === 3 ? ' c-on' : '');
    $('#evidence').innerHTML = st.evidence.slice(-7).map(e => `<div class="evl ${e.kind} ${e.ok ? 'ok' : 'bad'} ${e.cur ? 'cur' : ''} ${e.prior ? 'prior' : ''}"><i>${e.kind}</i><b>${e.who} · ${e.sk}</b><span>${e.ok ? '✓ ' : '✗ '}${e.text}</span></div>`).join('') || '<div class="idle">no evidence yet</div>';
    const h = n => ((Math.sin(n * 12.9898 + idx) * 43758.5453) % 1 + 1) % 1;
    const oldLogs = ((T.prior || {}).logs || []).map(l => `<span class="lg old">${l}</span>`).join('');
    $('#logs').innerHTML = oldLogs + (b.step === 0 ? `<span class="lg">t=${(h(1)*9).toFixed(1)}s ${T.skills[b.skill].toLowerCase()} · joints ${[2,3,4,5].map(n=>(h(n)*2-1).toFixed(2)).join(' ')} · gripper ${h(6).toFixed(2)}</span><span class="lg">camera frames · contact forces · verifier inputs …</span>` : `<span class="lg dim">runtime log ${b.step === 4 ? '→ folded into evidence ↓' : 'paused'}</span>`);
    $('#memory').classList.toggle('folding', b.step === 4);
    $('#skills').innerHTML = memSkills(T).map((s, k) => { const [a, be] = st.ab[k], c = a / (a + be), rl = st.rules[k]; return `<div class="srow ${b.step === 4 && st.tries[k] ? 'pulse' : ''} ${mrow(T, b.skill) === k ? 'cur' : ''}"><span>${s}</span><i><u style="width:${c * 100}%"></u></i><b>${Math.round(c * 100)}%</b><small>${st.tries[k] ? st.ab[k][0] - 1.5 + '/' + st.tries[k] : '–'}</small>` +
      rl.map(x => `<div class="rule ${x.fresh ? 'fresh' : ''}">+ ${x.text}</div>`).join('') + '</div>'; }).join('');
    $('#memory').classList.toggle('saving', b.step === 4); $('#memory').classList.toggle('solving', b.step === 3); $('#pb').classList.toggle('updating', b.step === 3);
    const ov = $('#vover'); ov.className = 'vover ' + (b.step === 0 ? 'run' : b.sim ? 'sim' : b.step === 1 ? (b.ok ? 'ok' : 'bad') : 'hold');
    ov.textContent = b.step === 0 ? `▶ ${T.skills[b.skill]}` : b.sim ? 'Practising this step in simulation…' : b.step === 1 ? (b.ok ? '✓ verified' : '✗ check failed') : b.step === 2 ? 'Why did it fail — and what would fix it?' : b.step === 3 ? 'Writing the solution to playbook + memory' : 'Saving to memory';
    $('#vph').style.display = R.clip ? 'none' : 'flex'; $('#vph span').textContent = R.placeholder || 'video to come'; $('#realtag').textContent = R.clip ? (R.env === 'SIM' ? 'SIM' : 'REAL · sped up') : 'PLACEHOLDER';
    drawArrows(b.flows); }

  // ---------- video ----------
  const vid = $('#vid'); let segEnd = 0;
  function playSeg(b) { const R = task.runs[b.r]; if (!R.clip) { vid.pause(); vid.removeAttribute('src'); vid.load(); segEnd = 0; return; } const src = 'media/' + R.clip + '.mp4';
    const run = () => { const d = vid.duration || 1, a = b.seg[0] * d, e = b.seg[1] * d; segEnd = 0;
      vid.playbackRate = window.BOARD_RATE || 1;
      if (vid.currentTime >= a - .05 && vid.currentTime < e - .15) { segEnd = e; if (playing) vid.play().catch(() => {}); return; }   /* already inside this skill's stretch: keep rolling */
      if (vid.currentTime >= e - .15 && vid.currentTime > a) { segEnd = 0; if (playing) setTimeout(next, 0); return; }   /* this stretch already played out during the previous hold: no replay */
      vid.currentTime = a; const arm = () => { segEnd = e; }; vid.addEventListener('seeked', arm, { once: true }); setTimeout(arm, 400); if (playing) vid.play().catch(() => {}); };
    if (!vid.src.endsWith(src)) { vid.src = src; vid.onloadedmetadata = run; } else run(); }
  vid.addEventListener('timeupdate', () => { if (segEnd && vid.currentTime >= segEnd - .04) { vid.pause(); if (beats[idx].step === 0 && playing) next(); } });
  function holdFrame(b) { const R = task.runs[b.r]; if (!R.clip) return; const src = 'media/' + R.clip + '.mp4', f = R.segs[b.skill][1];
    const nxt = b.step === 1 && b.ok && !b.sim && R.segs[b.skill + 1];
    if (nxt && vid.src.endsWith(src)) { segEnd = nxt[1] * (vid.duration || 1); if (playing) vid.play().catch(() => {}); return; }   /* no pause between one skill and the next */ const set = () => { vid.pause(); vid.currentTime = Math.max(0, f * (vid.duration || 1) - .06); }; if (!vid.src.endsWith(src)) { vid.src = src; vid.onloadedmetadata = set; } else set(); }

  // ---------- flow arrows ----------
  const FLOWS = { plan: ['#pb', 'r', '#video', 'l'], trace: ['#decomp .sk.cur', 't', '#logbox', 'l'], fold: ['#logbox', 'b', '#evbox', 't'], judge: ['#decomp .sk.cur', 'b', '#verifierbox', 't'], explain: ['#verifierbox', 'r', '#critiquebox', 'l'], update: ['#critiquebox', 'b', '#pb', 'b'], solve: ['#vc', 'r', '#skbox', 'l'], distil: ['#evbox', 'b', '#skbox', 't'], drive: ['#cyclebox', 't', '#pb', 'b'] };
  function anchor(sel, side) { const e = $(sel); if (!e || !e.offsetParent) return null; const r = e.getBoundingClientRect(), o = board.getBoundingClientRect(), x = r.left - o.left, y = r.top - o.top; return { t: [x + r.width / 2, y], b: [x + r.width / 2, y + r.height], l: [x, y + r.height / 2], r: [x + r.width, y + r.height / 2] }[side]; }
  function pathFor(k) { if ((k === 'explain' || k === 'update' || k === 'solve') && !O.critique) return ''; if (k === 'drive' && !O.bottomLeft) return '';
    const [a, sa, c, sc] = FLOWS[k], p = anchor(a, sa), q = anchor(c, sc); if (!p || !q) return ''; const o = board.getBoundingClientRect();
    if (k === 'update') { const pr = $('#pb').getBoundingClientRect(), yb = o.height - 8, gx = pr.right - o.left + 9, qx = pr.right - o.left - 40, qy = pr.bottom - o.top; return `M${p[0]},${p[1]} V${yb} H${gx} V${qy + 9} H${qx} V${qy + 1}`; }
    if (k === 'trace') { const m = $('#memory').getBoundingClientRect(), gx = m.left - o.left - 9, gy = p[1] - 6; return `M${p[0]},${p[1]} V${gy} H${gx} V${q[1]} H${q[0]}`; }
    if (k === 'fold' || k === 'distil') return `M${p[0]},${p[1]} V${q[1]}`;
    if (k === 'drive') return `M${p[0] - 60},${p[1]} V${q[1] + 1}`;
    const dx = (q[0] - p[0]) / 2, dy = (q[1] - p[1]) / 2; return sa === 'r' || sa === 'l' ? `M${p[0]},${p[1]} C${p[0] + dx},${p[1]} ${q[0] - dx},${q[1]} ${q[0]},${q[1]}` : `M${p[0]},${p[1]} C${p[0]},${p[1] + dy} ${q[0]},${q[1] - dy} ${q[0]},${q[1]}`; }
  function drawArrows(active) { const o = board.getBoundingClientRect(), svg = $('#flows'); svg.setAttribute('viewBox', `0 0 ${o.width} ${o.height}`);
    svg.innerHTML = `<defs><marker id="fa" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="context-stroke"/></marker></defs>` +
      Object.keys(FLOWS).map(k => { const d = pathFor(k); return d ? `<path id="f-${k}" class="${active.includes(k) ? 'on' : ''}" d="${d}" marker-end="url(#fa)"/>` : ''; }).join('') + '<g id="pulses"></g>'; }
  function pulses(now) { const g = $('#pulses'); if (!g) return; let h = ''; beats[idx].flows.forEach(k => { const p = $('#f-' + k); if (!p) return; const L = p.getTotalLength(); for (let n = 0; n < 3; n++) { const pt = p.getPointAtLength((((now / 1100) + n / 3) % 1) * L); h += `<circle cx="${pt.x}" cy="${pt.y}" r="5.5"/>`; } }); g.innerHTML = h; }

  // ---------- transport ----------
  function go(i) { idx = Math.max(0, Math.min(beats.length - 1, i)); t0 = performance.now(); const b = beats[idx]; paint(); if (b.step === 0) playSeg(b); else holdFrame(b); $('#prog i').style.width = (idx + 1) / beats.length * 100 + '%';
    dispatchEvent(new CustomEvent('boardbeat', { detail: { idx, r: b.r, step: b.step, last: idx === beats.length - 1, dur: hold(b) } })); }   // hook for assets/tour.js
  function next() { go(idx + 1 < beats.length ? idx + 1 : 0); }
  const HOLD_MAX = 2.5, hold = b => Math.min(b.dur || 0, HOLD_MAX) * (window.BOARD_TEMPO || 1);
  function tick(now) { const b = beats[idx], R = task.runs[b.r]; const lim = b.step === 0 ? (R.clip ? 16000 : 1500) : hold(b) * 1000; if (playing && now - t0 > lim) next(); }
  function loop(now) { pulses(now); tick(now); requestAnimationFrame(loop); }
  setInterval(() => { if (document.hidden) tick(performance.now()); }, 250);   /* background tab: rAF stops, timers don't */
  function setTask(i) { task = B.tasks[i]; beats = expand(task); build(); go(0); }
  $('#play').onclick = () => { playing = !playing; $('#play').textContent = playing ? '❚❚' : '▶'; if (playing) { t0 = performance.now(); if (beats[idx].step === 0) vid.play().catch(() => {}); } else vid.pause(); };
  $('#prev').onclick = () => go(idx - 1); $('#nextb').onclick = () => next();
  addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); $('#play').click(); } if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft') go(idx - 1); });
  addEventListener('resize', () => drawArrows(beats[idx].flows));
  window.boardAPI = { setTask, go, next, tasks: B.tasks, get task() { return task; }, get beats() { return beats; }, get idx() { return idx; }, resume() { if (!playing) $('#play').click(); } };   // used by assets/tour.js
  setTask(0); requestAnimationFrame(loop);
})();
