/* Auto tour: the site plays itself as one continuous sequence, starting on the Overview.
   Overview (highlight the Execution loop) → Execution · Apple placing → Self-Evolution · Lunch tray (first real run, then the last) →
   Cross-Embodiment → Harness-VLA · Packing a pencil box on the real robot → Discovery → back to the Overview.
   A persistent "Autoplay" button (in the header, next to the brand) shows whether the tour is running. Any click / key / scroll elsewhere hands the page to the
   visitor (button turns OFF, the page behaves normally); pressing the button again resumes the tour from where that page is.
   Opening index.html always starts the tour (index.html?stay does not); the other pages continue it when reached with ?tour. */
(() => {
  /* user 2026-09-28: no second bar on the boards — the task buttons sit at the very end of the header row (the ‹ ▶ › bar is hidden; keys still work) */
  { const hw = document.querySelector('header.nav .wrap'), rb = document.getElementById('ribbons');
    if (hw && rb && (document.getElementById('mboard') || document.getElementById('hboard'))) { const slot = document.createElement('div'); slot.id = 'hdrtasks'; hw.appendChild(slot); slot.appendChild(rb); document.body.classList.add('nobar');
      const tp = document.querySelector('#top .tp'), cap = document.getElementById('tasktitle'); if (tp && cap) { tp.classList.add('captp'); cap.parentNode.insertBefore(tp, cap.nextSibling); } } }   /* ‹ ▶ › at the right end of the caption line (user 2026-09-28) */
  const ORDER = ['self-evolution.html', 'cross-embodiment.html', 'discovery.html', 'harness-vla.html'];   /* nav order (user 2026-09-28) */   /* same order as the demo films (user 2026-09-27) */
  const page = (location.pathname.split('/').pop() || 'index.html').toLowerCase(), q = new URLSearchParams(location.search);
  let on = false; const timers = new Set();
  const later = (f, ms) => { const t = setTimeout(() => { timers.delete(t); if (on) f(); }, ms); timers.add(t); return t; };
  const every = (f, ms) => { const t = setInterval(() => { if (on) f(); }, ms); timers.add(t); return t; };
  const clear = () => { timers.forEach(t => { clearTimeout(t); clearInterval(t); }); timers.clear(); };

  // ---------- styles, button, caption ----------
  const css = document.createElement('style'); css.textContent = `
    #tourbtn{position:fixed;left:266px;top:15px;z-index:60;display:flex;align-items:center;gap:9px;font:inherit;font-size:12.5px;font-weight:800;letter-spacing:.03em;color:#fff;background:rgba(22,50,79,.82);border:0;padding:7px 12px;border-radius:999px;cursor:pointer;backdrop-filter:blur(4px);box-shadow:0 6px 18px rgba(0,0,0,.18)}
    #tourbtn i{width:9px;height:9px;border-radius:50%;background:#8493a6} #tourbtn.on i{background:#7ee07e;animation:tourblink 1.2s ease-in-out infinite} #tourbtn:hover{background:rgba(22,50,79,.95)}
    #tourbtn.on{background:rgba(18,146,74,.9)} #tourbtn.inbar{position:static;flex:none;margin-right:4px} #tourbtn.incap{position:relative;left:auto;top:auto;grid-area:cap;justify-self:start;align-self:center;z-index:3} @keyframes tourblink{50%{opacity:.25}}
    body.touring .loop:not(.tour-exec){opacity:.32;transition:opacity .7s} body.touring .bandlbl{opacity:.32;transition:opacity .7s}
    .tour-exec .ring{stroke-width:8!important;filter:drop-shadow(0 0 12px rgba(238,138,29,.9))}
    .tour-exec .flow{stroke:#fff!important;stroke-width:4!important;stroke-dasharray:14 18!important;animation:tourflow .55s linear infinite!important;opacity:1!important}
    @keyframes tourflow{to{stroke-dashoffset:-32}}
    .tour-exec .lbl{font-size:31px!important} .tour-exec circle{filter:drop-shadow(0 0 10px rgba(238,138,29,.8))}
    #tourcap{position:fixed;left:50%;top:70px;transform:translateX(-50%);z-index:60;font-size:19px;font-weight:800;color:#fff;background:#ee8a1d;padding:10px 22px;border-radius:999px;box-shadow:0 10px 30px rgba(238,138,29,.35);pointer-events:none;animation:tourpop .5s ease}
    @keyframes tourpop{from{opacity:0;transform:translate(-50%,-12px)}}`;
  document.head.appendChild(css);
  const btn = document.createElement('button'); btn.id = 'tourbtn'; btn.title = 'Autoplay: the site plays itself page by page. Click anywhere else to take over; click here to resume from this page.'; const cap = document.querySelector('#tasktitle.capstrip'), tp = document.querySelector('#top .tp');
  if (cap && document.body.classList.contains('nobar')) { btn.classList.add('incap'); cap.parentNode.insertBefore(btn, cap.nextSibling); }   /* left end of the caption line */
  else if (tp) { btn.classList.add('inbar'); tp.parentNode.insertBefore(btn, tp); } else document.body.appendChild(btn);
  function draw() { btn.classList.toggle('on', on);   /* keep 'inbar' */ btn.innerHTML = `<i></i>Autoplay ${on ? 'on' : 'off'}`; document.body.classList.toggle('touring', on); }
  btn.addEventListener('click', e => { e.stopPropagation(); if (on) stop(); else start(true); });

  // ---------- start / stop ----------
  function stop() { if (!on) return; on = false; clear(); document.querySelectorAll('.tour-exec').forEach(e => e.classList.remove('tour-exec')); const c = document.getElementById('tourcap'); if (c) c.remove(); draw(); }
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => addEventListener(ev, e => { const t = e.target; if (t && (t.id === 'tapplay' || (t.closest && t.closest('#tourbtn')))) return; stop(); }, { capture: true, passive: true }));
  function nextPage() { if (!on) return; on = false; clear(); const i = ORDER.indexOf(page); location.href = (i < 0 ? ORDER[0] : ORDER[(i + 1) % ORDER.length]) + '?tour=1'; }
  // Safari: a muted <video autoplay> may start on its own where a bare play() is refused
  const markAuto = () => document.querySelectorAll('video').forEach(v => { v.muted = true; v.autoplay = true; v.setAttribute('autoplay', ''); });
  function start(resume) { on = true; draw(); markAuto(); later(markAuto, 300); (plans[page] || nextPage)(resume); }

  // ---------- per-page plans (resume = carry on from where the page is instead of restarting it) ----------
  const plans = {
    'index.html'() { later(nextPage, 4200); },   // the whole picture, no single loop highlighted
    'execution.html'(resume) { boardTour('Apple placing', { resume }); },   // only if someone opens it with ?tour
    'self-evolution.html'(resume) { boardTour('Lunch tray', { resume }); },
    'cross-embodiment.html'(resume) { boardTour('Stacking', { resume }); },   // one example only
    'harness-vla.html'(resume) { if (!resume) { const T = typeof TASKS !== 'undefined' ? TASKS : [], i = T.findIndex(t => t.name === 'Packing a pencil box'); if (i >= 0 && typeof setMode === 'function') setMode(i); }
      if (typeof playing !== 'undefined' && !playing) document.getElementById('play').click();
      const v = document.getElementById('finvid'); let seen = 0; every(() => { if (!v || !v.duration) return; if (v.currentTime > seen) seen = v.currentTime; if (seen >= v.duration - .35 || v.currentTime < seen - 1) nextPage(); }, 150); },
    'discovery.html'(resume) { boardTour(0, { resume }); }
  };
  // board.js pages: pick the task, play from the start (or carry on), leave when the last beat has been shown
  function boardTour(which, opt = {}) { const A = window.boardAPI; if (!A) return later(() => boardTour(which, opt), 100);
    window.BOARD_RATE = opt.rate || 1; window.BOARD_TEMPO = opt.tempo || 1;
    const ti = typeof which === 'number' ? which : A.tasks.findIndex(t => t.ribbon === which);
    if (!opt.resume) { if (ti >= 0 && A.tasks[ti] !== A.task) A.setTask(ti); else A.go(0); } else A.resume();
    const lastRun = (A.task.runs || []).length - 1; let armed = false;   // mini-engine tasks have no runs[]
    const onBeat = e => { if (!on) { removeEventListener('boardbeat', onBeat); return; } const d = e.detail;
      if (opt.firstThenLast && d.r > 0 && d.r < lastRun) { A.go(A.beats.findIndex(b => b.r === lastRun)); return; }   // first real run, then straight to the last
      if (d.last && !armed) { armed = true; later(nextPage, Math.max(4000, (d.dur || 3.4) * 1000));  /* the last caption also gets its full 4 s */ } };
    addEventListener('boardbeat', onBeat); }

  draw();
  if (page === 'index.html' ? !q.has('stay') : q.has('tour')) start(false);
})();
