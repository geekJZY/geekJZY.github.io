/* ============================================================================
   Minimal board engine (Self-Evolution: Task / Robot, Discovery). Same shape as Harness-VLA: videos on top, the process bed below.
   A page provides window.MINI = { tasks:[...] }. A task:
     ribbon, sub, title
     videos: [{ label, clip, tag, rate?, ok? }]           the clips shown on top, left → right (before … after)
     steps:  [{ name, glyph?, text?, quiet?, anim?, typing?, box? }]  the process nodes in the bed (the cycle); box:false = only in the cycle ring
                                                           (its beats light shared memory instead), on api pages box:true = also a box, after the API
     memory: [ 'lines already in shared memory' ]        what shared memory holds at the start (strings; prefix ✓ ✗ + for colour)
     skills: [{ name, pct }]                               skill library at the start
     seq:    [ {v:i, node?:j} | {s:j, dur?, mem?:'line', skill?:{name,pct,from?} or [{name,pct},…], text?, typing?, flows?:[[from,to,label,tone?]]} ]   the sequence of beats
   Beats run once through, then the page stops (▶ replays); a video beat ends when its clip ends, a step beat after `dur` (max 2.5 s). The videos never wait for text.
   Exposes window.boardAPI (setTask, go, next, resume, tasks, task, beats, idx) and dispatches 'boardbeat' for assets/tour.js.
   ============================================================================ */
(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const M = window.MINI, HOLD_MAX = 2.5, MIN_HOLD = 4;   // every beat (and its caption) stays up at least MIN_HOLD s: a clip that ends sooner holds on its last frame (user 2026-09-27)
  const stepDur = b => Math.max(MIN_HOLD, Math.min(b.dur || 2, b.render ? 6 : HOLD_MAX));
  const done = i => { if (beats[idx].v !== i) return; beats[idx].vidEnded = true; };   // the clip's end completes the 'video' spotlight (see spots)
  let task, beats = [], idx = 0, playing = true, t0 = 0, spot = 0, spotT0 = 0;
  /* ONE HIGHLIGHT AT A TIME (user 2026-09-28): each beat lights its parts one after another, each for at least SPOT_MIN s —
     the step (its box + ring node + arrow in) → the video (until the clip ends) → the playbook / unified API → evidence → skill library (each change shown once: no end-of-page summary, user 2026-09-29) */
  const SPOT_MIN = 1.5;   /* user 2026-09-28: 1.5 s per highlight (was 2) */
  function spotsFor(b) { const T = task, node = b.s != null ? b.s : (b.node != null ? b.node : -1), out = [], S = node > 0 ? T.steps[node] : null;
    const boxless = !!S && (T.api ? !S.box : S.box === false);   /* user 2026-09-29: an Update step with no box of its own skips the whole-memory highlight — its evidence / skill / API highlights show the update */
    if (node >= 0 && b.v == null && !(boxless && (b.api || b.mem || b.skill))) out.push('stage');   /* a video beat highlights its video from the first frame (user 2026-09-28) */
    if (b.v != null) out.push(b.render ? 'render' : 'video');
    if (b.api) out.push('api');
    if (b.mem || b.skill) out.push('mem');   /* evidence first … */
    if (b.skill) out.push('skill');          /* … then the skill library it updates */
    if (b.skill && b.flows) out.push('flow');   /* … then the skill flies to where it is reused — after its confidence update (user 2026-09-29) */
    return out.length ? out : ['stage']; }
  const spotDur = b => { const n = b.spots.filter(k => k !== 'video').length || 1; return Math.max(SPOT_MIN, (b.render ? stepDur(b) : 0), MIN_HOLD / n); };
  const vids = () => $$('#vids video');

  function build() { const T = task;
    $('#ribbons').innerHTML = M.tasks.map((t, i) => `<button class="ribbon ${t === T ? 'on' : ''}" data-i="${i}"><b>${t.ribbon}</b><span>${t.sub || ''}</span></button>`).join('');
    $('#tasktitle').textContent = '';
    T.videos.forEach(v => { if (!v.clips) v.clips = [{ clip: v.clip, tag: v.tag, caption: v.caption, result: v.result, ok: v.ok, rate: v.rate }]; });
    $('#vids').innerHTML = T.videos.map((v, i) => `<div class="panel vbox vp" data-v="${i}"><h3>${v.label || ''} <b>${i === 0 ? 'BEFORE' : i === T.videos.length - 1 ? 'AFTER' : ''}</b></h3><video muted playsinline preload="auto" src="media/${v.clips[0].clip}.mp4"></video><div class="render"><div class="rsch">${SCHOLAR}<div class="typing"></div></div></div><div class="step"></div><div class="vover"></div><div class="realtag"></div></div>`).join('');
    const boxes = T.steps.map((s, i) => [s, i]).filter(([s]) => T.api ? s.box : s.box !== false);
    const cols = (T.api ? 'minmax(0,1.35fr) 20px ' : '') + boxes.map(([s]) => `minmax(0,${s.wide || .8}fr) 20px`).join(' ') + (T.api ? ' minmax(0,1.5fr) 172px' : ' minmax(0,2.15fr) 168px');
    $('#bedrow').style.gridTemplateColumns = cols;
    $('#bedrow').innerHTML = (T.api ? `<div class="node api" id="apinode"><small>Playbook · Unified API <em id="apiver"></em></small><div class="apibody" id="apibody"></div></div><div class="arr" data-a="api">→</div>` : '') + boxes.map(([s, i]) => `<div class="node" data-s="${i}"><small>${T.api ? '' : (i + 1) + ' · '}${s.name}</small><div class="big" id="sbody${i}"></div></div><div class="arr" data-a="${i}">→</div>`).join('') +
      `<div class="node mem" id="memnode"><small>Shared memory</small><div class="memgrid"><div class="evbox"><small>Evidence · run logs</small><div class="mlines" id="mlines"></div></div><div class="skbox" id="sknode"><small>Skill library</small><div class="skrows" id="skrows"></div></div></div></div><div class="ring" id="ring"></div>`;   /* the cycle sits at the very end, bottom right */
    $('#ring').innerHTML = ringSVG(T.steps.map(s => s.name));
    $('#runs').innerHTML = T.videos.map((v, i) => `<button data-v="${i}" title="${v.label}">${i + 1}</button>`).join('');
    $$('#ribbons .ribbon').forEach(b => b.onclick = () => setTask(+b.dataset.i));
    $$('#runs button').forEach(b => b.onclick = () => go(beats.findIndex(x => x.v === +b.dataset.v)));
    $$('#vids .vp').forEach(p => p.onclick = () => go(beats.findIndex(x => x.v === +p.dataset.v)));
    const jumpStep = k => { let j = beats.findIndex((x, n) => n > idx && (x.s === k || x.node === k)); if (j < 0) j = beats.findIndex(x => x.s === k || x.node === k); if (j >= 0) go(j); };
    $$('#bedrow .node[data-s]').forEach(n => n.onclick = () => jumpStep(+n.dataset.s));
    $$('#ring .cy').forEach(g => g.onclick = () => jumpStep(+g.dataset.k));
    vids().forEach((v, i) => { v.addEventListener('ended', () => done(i)); v.addEventListener('timeupdate', () => { if (playing && beats[idx].v === i && v.duration && v.currentTime >= v.duration - .08) done(i); }); }); }
  function ringSVG(names) { const n = names.length, C = 90, R = 60; return `<svg viewBox="0 0 180 180"><circle cx="${C}" cy="${C}" r="${R}" fill="none" stroke="#d9e0ea" stroke-width="4"/>` +
    names.map((nm, i) => { const a = (-90 + i * 360 / n) * Math.PI / 180, x = C + R * Math.cos(a), y = C + R * Math.sin(a); return `<g class="cy" data-k="${i}"><title>jump to ${nm}</title><circle cx="${x}" cy="${y}" r="26"/><text x="${x}" y="${y + 4}" text-anchor="middle">${nm.slice(0, 8)}</text></g>`; }).join('') + `</svg>`; }

  // state = replay of the sequence up to i: shared memory lines + skill percentages
  function stateAt(i) { const T = task, st = { mem: (T.memory || []).map(t => ({ t, cur: false, init: true })), sk: (T.skills || []).map(s => ({ ...s, pct0: s.pct, cur: false })), api: JSON.parse(JSON.stringify(T.api || [])), apiChanged: {} };
    for (let j = 0; j <= i; j++) { const b = beats[j]; if (b.mem) st.mem.push({ t: b.mem, cur: j === i }); if (b.skill) [].concat(b.skill).forEach(k => { const s = st.sk.find(x => x.name === k.name); if (s) { s.prev = s.pct; s.pct = k.pct; s.cur = j === i; } else st.sk.push({ ...k, pct0: 0, prev: 0, cur: j === i }); });   /* skill may be one {name,pct} or a list */
      if (b.api) [].concat(b.api).forEach(u => { const f = st.api.find(x => x.fn === u.fn); if (!f) return; const was = f.impl[u.robot]; f.impl[u.robot] = u.to; f.ver = f.ver || {}; f.ver[u.robot] = (f.ver[u.robot] || 1) + 1; st.apiChanged[u.fn + '@' + u.robot] = { from: u.from || was, fresh: j === i }; }); }
    return st; }
  const cls = t => { const m = t.match(/[✓✗+]/); const c = m ? m[0] : ''; return c === '✓' ? 'ok' : c === '✗' ? 'bad' : c === '+' ? 'rule' : ''; };   // status mark may follow a robot icon

  function paint() { const T = task, b = beats[idx], st = stateAt(idx), S = b.s != null ? T.steps[b.s] : null, node = b.s != null ? b.s : (b.node != null ? b.node : -1);
    $$('#runs button').forEach((x, i) => x.classList.toggle('on', i === b.v));
    // videos
    $$('#vids .vp').forEach((p, i) => { const prev = beats.slice(0, idx).reverse().find(x => x.v === i && !x.render), seenBefore = !!prev; p.classList.toggle('act', b.v === i); p.classList.toggle('done', b.v !== i && seenBefore);
      const V = T.videos[i], v = V.clips[(b.v === i && !b.render ? b.c : prev ? prev.c : 0) || 0], rendering = b.v === i && b.render; $('.render', p).style.display = rendering || (b.v === i && v.overlay != null) ? 'flex' : 'none'; $('.render', p).classList.toggle('over', !rendering && b.v === i && v.overlay != null); $('.render', p).classList.toggle('shown', !!rendering); $('video', p).style.visibility = rendering ? 'hidden' : 'visible'; $('.realtag', p).textContent = rendering ? 'RENDER · research' : (v.tag || '');
      if (b.v === i && v.overlay != null) { const el = $('.typing', p); if (el && !el.dataset.t) el.textContent = ''; }
      $('.vover', p).className = 'vover ' + (b.v === i ? (rendering ? 'sim' : 'run') : seenBefore ? (v.ok === false ? 'bad' : v.ok ? 'ok' : 'hold') : 'hold'); $('.vover', p).textContent = rendering ? '🔭 researching…' : b.v === i ? '▶ ' + (v.caption || V.label) : seenBefore ? (v.ok === false ? '✗ ' : v.ok ? '✓ ' : '') + (v.result || V.label) : V.label;
      $('.step', p).style.display = b.v === i && node >= 0 ? 'block' : 'none'; $('.step', p).textContent = node >= 0 ? T.steps[node].name : ''; });
    // nodes
    $$('#bedrow .node[data-s]').forEach(n => { const i = +n.dataset.s, done = beats.slice(0, idx).some(x => x.s === i || x.node === i); n.classList.toggle('act', node === i); n.classList.toggle('done', done && node !== i);
      const s = T.steps[i], body = $('#sbody' + i); if (!body) return; const shown = node === i || done; if (!shown) { body.innerHTML = ''; return; }
      const cur = beats.slice(0, idx + 1).reverse().find(x => !x.disc && (x.s === i || (x.node === i && x.glyph))) || {}, text = s.quiet ? '' : cur.text || s.text || '';   /* quiet: glyph only, no small text; a video beat's glyph says what the box is running */
      /* Discovery box inside the Playbook box (user 2026-09-29), like the skill library inside shared memory: beats with 'disc' show (and light) only there */
      const dsc = s.disc ? beats.slice(0, idx + 1).reverse().find(x => x.disc && (x.s === i || x.node === i)) : null, discHTML = s.disc ? `<div class="disc"><small>🔭 Discovery</small>${dsc ? `<span class="s ${dsc.kind || ''}">${dsc.glyph || ''}</span><div class="tiny">${dsc.disc}</div>` : '<div class="idle">—</div>'}</div>` : '';
      if (s.anim && node === i) body.innerHTML = `<span class="s">🔭 searching · reading · testing</span>` + (cur.typing ? `<div class="tiny" id="typing"></div>` : '');   /* a beat's typing text appears under it */
      else { const main = (cur.glyph || s.glyph ? `<span class="s ${cur.kind || s.kind || ''}">${cur.glyph || s.glyph}</span>` : '') + (text ? `<div class="tiny">${text}</div>` : '');
        body.classList.toggle('split', !!s.disc); body.innerHTML = s.disc ? `<div class="pbmain"><small>Runs</small>${main}</div>` + discHTML : main; } });
    $$('#bedrow .arr').forEach(a => a.classList.toggle('on', a.dataset.a === String(node) || (a.dataset.a === 'api' && (!!b.api || !!b.mem)) || (a.dataset.a === 'm' && !!b.skill)));
    $('#memnode').classList.toggle('act', !!b.mem || !!b.skill || (!!S && S.box === false)); 
    $('#mlines').innerHTML = st.mem.slice(-4).reverse().map(m => `<div class="ml ${cls(m.t)} ${m.cur ? 'cur' : ''}">${m.t}</div>`).join('') || '<div class="idle">empty</div>';
    $('#sknode').classList.toggle('act', !!b.skill); $('#skrows').innerHTML = st.sk.map(s => { const d = s.pct - (s.prev ?? s.pct0), show = s.cur && d !== 0;   /* the +N shows once, on the beat that changes it */
      return `<div class="skr ${s.cur ? 'cur' : ''} ${show ? (d > 0 ? 'new' : 'down') : ''}"><span>${s.name}${show ? `<em class="${d > 0 ? '' : 'dn'}">${d > 0 ? '+' : '−'}${Math.abs(d)}</em>` : ''}${s.from ? `<small class="from">↺ from ${s.from}</small>` : ''}</span><i><u style="width:${s.pct}%"></u></i><b>${s.pct}%</b></div>`; }).join('') || '<div class="idle">nothing yet</div>';
    if (T.api) { const act = b.robot ? [b.robot] : [];
      $('#apinode').classList.toggle('act', !!b.api); $('#apiver').style.display = 'none';
      $('#apibody').innerHTML = st.api.map(f => `<div class="afn"><b>${f.fn}()</b><small>same call · different inside</small>` + Object.entries(f.impl).map(([r, code]) => { const c = st.apiChanged[f.fn + '@' + r], R = T.robots[r];
        return `<div class="aimpl ${act.includes(r) ? 'on' : ''} ${c ? (c.fresh ? 'fresh' : 'chg') : ''}"><i>${R.icon}</i><span>${R.name}<em>v${(f.ver || {})[r] || 1}</em></span><code>${c && c.fresh ? `<s>${c.from}</s> ` : ''}${code}</code></div>`; }).join('') + '</div>').join(''); }
    $$('#ring .cy').forEach((g, k) => g.classList.toggle('on', k === node));
    $('#prog i').style.width = (idx + 1) / beats.length * 100 + '%';
    applySpot();
    const cap = $('#tasktitle'); if (cap.textContent !== (b.cap || '')) { cap.textContent = b.cap || ''; cap.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 350, easing: 'ease-out' }); } }

  // strip every highlight paint() set, then light only the current spotlight
  let mark = {};
  function applySpot() { const b = beats[idx], k = (b.spots || ['stage'])[spot] || 'stage', node = b.s != null ? b.s : (b.node != null ? b.node : -1), S = node >= 0 ? task.steps[node] : null;
    if (!b.painted) { mark = { ml: $$('#mlines .ml.cur, #mlines .ml.new'), skc: $$('#skrows .skr.cur'), skn: $$('#skrows .skr.new'), skd: $$('#skrows .skr.down') }; b.painted = true; }
    $$('#vids .vp.act, #bedrow .node.act, #sknode.act, #memnode.final').forEach(e => e.classList.remove('act', 'final'));
    $$('#bedrow .arr.on, #ring .cy.on').forEach(e => e.classList.remove('on'));
    $$('#mlines .ml').forEach(e => e.classList.remove('cur', 'new')); $$('#skrows .skr').forEach(e => e.classList.remove('cur', 'new', 'down'));
    $$('#bedrow .disc.act').forEach(e => e.classList.remove('act'));
    if (k === 'stage') { $$('#ring .cy').forEach(g => g.classList.toggle('on', +g.dataset.k === node)); const box = $(`#bedrow .node[data-s="${node}"]`), dbox = b.disc && box && $('.disc', box); if (dbox) dbox.classList.add('act'); else if (box) box.classList.add('act'); else if (node === 0 && $('#apinode')) $('#apinode').classList.add('act'); else $('#memnode').classList.add('act');   /* no box of its own: Playbook = the playbook/API box, Update = shared memory */
      const a = $(`#bedrow .arr[data-a="${node - 1}"]`) || (box && box.previousElementSibling && box.previousElementSibling.classList.contains('arr') ? box.previousElementSibling : null); if (a) a.classList.add('on'); }
    if (node >= 0 && b.v == null && k !== 'stage' && !b.spots.includes('stage')) $$('#ring .cy').forEach(g => g.classList.toggle('on', +g.dataset.k === node));
    if (k === 'video' || k === 'render') { const p = $(`#vids .vp[data-v="${b.v}"]`); if (p) p.classList.add('act'); }
    if (k === 'api') { const n = $('#apinode'); if (n) n.classList.add('act'); }
    $$('#memnode .evbox.act').forEach(e => e.classList.remove('act'));
    if (k === 'mem') { const ev = $('#memnode .evbox'); if (ev) ev.classList.add('act'); mark.ml.forEach(e => e.isConnected && e.classList.add('cur')); }
    if (k === 'skill') { $('#sknode').classList.add('act'); mark.skc.forEach(e => e.isConnected && e.classList.add('cur')); mark.skn.forEach(e => e.isConnected && e.classList.add('new')); mark.skd.forEach(e => e.isConnected && e.classList.add('down')); }
    if (k === 'flow') { $('#sknode').classList.add('act'); flows(b); } }
  function advanceSpot(now) { const b = beats[idx]; if (spot + 1 < b.spots.length) { spot++; spotT0 = now; applySpot(); } else if (idx + 1 < beats.length) go(idx + 1); else finish(); }
  /* user 2026-09-29: a page plays once, then stops on its last beat; ▶ plays it again (the autoplay tour moves on to the next page) */
  let finished = false;
  function setPlaying(p) { playing = p; $('#play').textContent = p ? '❚❚' : '▶'; }
  function finish() { finished = true; setPlaying(false); vids().forEach(v => v.pause()); if (window.StepBar) StepBar.update(1); }

  // ---------- transport ----------
  function go(i) { idx = Math.max(0, Math.min(beats.length - 1, i)); t0 = spotT0 = performance.now(); spot = 0; const b = beats[idx], T = task; b.wait = false; b.vidEnded = false; b.painted = false; b.spots = spotsFor(b); paint();
    vids().forEach((v, k) => { if (b.v !== k || b.render) { const prev = beats.slice(0, idx).reverse().find(x => x.v === k && !x.render), c = T.videos[k].clips[prev ? (prev.c || 0) : 0], src = 'media/' + c.clip + '.mp4'; if (!v.src.endsWith(src)) { v.src = src; v.load(); } }
      if (b.v === k && !b.render) { const c = T.videos[k].clips[b.c || 0], src = 'media/' + c.clip + '.mp4'; if (!v.src.endsWith(src)) { v.src = src; v.load(); } v.playbackRate = c.rate || 1; if (v.currentTime >= (v.duration || 1) - .1 || !beats.slice(0, idx).some(x => x.v === k && x.c === b.c && !x.render)) v.currentTime = 0; if (playing) v.play().catch(() => {}); } else v.pause(); });
    flows(b.spots.includes('flow') ? {} : b);
    if (window.StepBar) StepBar.update(idx / beats.length);
    dispatchEvent(new CustomEvent('boardbeat', { detail: { idx, r: 0, step: b.s ?? 0, last: idx === beats.length - 1, dur: b.v != null && !b.render ? 0 : b.spots.length * spotDur(b) } })); }
  // flying packets between bed elements (like the Compliance/Retraining pages): beat.flows = [[from, to, label, tone?], …]
  // targets: n0…n3 = loop nodes · mem = shared-memory lines · sk = skill library · sk:<name> = one skill row · v0/v1 = video panels
  const tgt = k => k === 'disc' ? $('#bedrow .disc') : k === 'mem' ? $('#mlines') : k === 'sk' ? $('#sknode') : k.startsWith('sk:') ? ($$('#skrows .skr').find(r => r.textContent.startsWith(k.slice(3))) || $('#sknode'))
    : k.startsWith('v') ? $(`#vids .vp[data-v="${k.slice(1)}"]`) : k.startsWith('n') ? $(`#bedrow .node[data-s="${k.slice(1)}"]`) : null;
  function fly(a, b, label, tone) { const A = tgt(a), B = tgt(b); if (!A || !B) return; const ra = A.getBoundingClientRect(), rb = B.getBoundingClientRect();
    const p = document.createElement('div'); p.className = 'pkt ' + (tone || ''); p.textContent = label; document.body.appendChild(p);
    p.animate([{ left: ra.left + ra.width / 2 + 'px', top: ra.top + ra.height / 2 + 'px', opacity: 0 }, { opacity: 1, offset: .12 }, { opacity: 1, offset: .85 }, { left: rb.left + rb.width / 2 + 'px', top: rb.top + rb.height / 2 + 'px', opacity: 0 }],
      { duration: 1300, easing: 'cubic-bezier(.45,.05,.35,1)' }).onfinish = () => p.remove(); }
  let flyTimers = [];
  function flows(b) { flyTimers.forEach(clearTimeout); flyTimers = (b.flows || []).map(([a, c, label, tone], k) => setTimeout(() => fly(a, c, label, tone), 350 + k * 650)); }
  function next() { go(idx + 1 < beats.length ? idx + 1 : 0); }
  function tick(now) { const b = beats[idx], k = (b.spots || [])[spot];
    if (playing && k) { const inSpot = now - spotT0;
      if (k === 'video') { const v = vids()[b.v]; if ((b.vidEnded || (v && (v.error || !v.src) && inSpot > 3000)) && inSpot >= SPOT_MIN * 1000) advanceSpot(now); }
      else if (inSpot >= spotDur(b) * 1000) advanceSpot(now);
      /* run bar (assets/stepbar.js): through this beat's highlights, the video one by its clip's time */
      if (window.StepBar && beats[idx] === b) { const v = vids()[b.v], f = k === 'video' ? (v && v.duration ? v.currentTime / v.duration : 0) : Math.min(1, inSpot / (spotDur(b) * 1000)); StepBar.update((idx + (spot + f) / b.spots.length) / beats.length); } }
    const ov = b.v != null && !b.render ? (task.videos[b.v].clips[b.c || 0] || {}).overlay : null;
    if (ov != null) { const p = $(`#vids .vp[data-v="${b.v}"]`), v = $('video', p), on = v.currentTime >= ov;
      $('.render', p).classList.toggle('shown', on);
      if (on && b.typing) { const el = $('.typing', p), k = Math.min(1, (v.currentTime - ov) / Math.max(.5, (v.duration || ov + 3) - ov - .4)); el.textContent = b.typing.slice(0, Math.floor(k * b.typing.length)); } }
    if (b.typing != null && (b.render || ov == null)) { const el = b.render ? $(`#vids .vp[data-v="${b.v}"] .typing`) : $('#typing'); if (el) { const n = Math.floor(Math.min(1, (now - t0) / (Math.min(b.dur || 2, b.render ? 6 : HOLD_MAX) * 1000 * .8)) * b.typing.length); el.textContent = b.typing.slice(0, n); } } }
  function loop(now) { tick(now); requestAnimationFrame(loop); }
  setInterval(() => { if (document.hidden) tick(performance.now()); }, 250);
  function setTask(i) { task = M.tasks[i]; beats = task.seq.map(b => ({ ...b })); finished = false; setPlaying(true); build();
    if (window.StepBar) StepBar.set(beats.map((b, k) => ({ at: k / beats.length, label: b.cap || '', major: b.v != null })), k => { if (finished) { finished = false; setPlaying(true); } go(k); });   /* a dot per beat; big dots where a clip plays */
    go(0); }
  $('#play').onclick = () => { if (finished) { finished = false; setPlaying(true); go(0); return; } setPlaying(!playing); t0 = spotT0 = performance.now(); const b = beats[idx]; vids().forEach((v, k) => { if (playing && b.v === k) v.play().catch(() => {}); else v.pause(); }); };
  $('#prev').onclick = () => go(idx - 1); $('#nextb').onclick = () => next();
  addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); $('#play').click(); } if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft') go(idx - 1); });
  const SCHOLAR = `<svg viewBox="0 6 260 112"><g transform="translate(22 14)"><rect x="0" y="20" width="60" height="52" rx="12" fill="#fff" stroke="#6b4fc8" stroke-width="3"/><circle cx="19" cy="42" r="4.5" fill="#6b4fc8"/><circle cx="41" cy="42" r="4.5" fill="#6b4fc8"/><path d="M18 58h24" stroke="#6b4fc8" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M-6 22 L30 6 L66 22 L30 38 Z" fill="#16324f"/><rect x="18" y="26" width="24" height="8" fill="#16324f"/></g>
    <path d="M92 60 H180" stroke="#c9d1dc" stroke-width="3" stroke-dasharray="5 6"/><circle cx="92" cy="60" r="6" fill="#6b4fc8"><animate attributeName="cx" values="92;180;92" dur="1.4s" repeatCount="indefinite"/></circle>
    ${[0, 1, 2].map(i => `<g transform="translate(${98 + i * 30} 22)"><rect width="20" height="26" rx="3" fill="#fff" stroke="#1f6fd1" stroke-width="2"/><path d="M4 8h12M4 13h12M4 18h8" stroke="#c9d1dc" stroke-width="1.6"/></g>`).join('')}
    <g transform="translate(0 5)"><circle cx="216" cy="55" r="34" fill="#fff" stroke="#1f6fd1" stroke-width="3"/><ellipse cx="216" cy="55" rx="14" ry="34" fill="none" stroke="#1f6fd1" stroke-width="2"/><path d="M182 55h68M188 38h56M188 72h56" stroke="#1f6fd1" stroke-width="2"/></g></svg>`;
  window.boardAPI = { setTask, go, next, tasks: M.tasks, get task() { return task; }, get beats() { return beats; }, get idx() { return idx; }, resume() { if (!playing) $('#play').click(); } };
  setTask(0); requestAnimationFrame(loop);
})();
