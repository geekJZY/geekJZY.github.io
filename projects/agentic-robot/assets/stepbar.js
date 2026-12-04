/* Run bar just above the caption line: ONE continuous track with a dot for every point the page steps through (every beat / phase),
   big dots where a new step starts. The fill runs smoothly as the page plays; click a dot (or anywhere on the track) to jump there,
   hover a dot to see its caption. The page engine drives it:
     StepBar.set([{ at, label, major }], k => jump to point k)   when a task is (re)built; at = position 0…1 along the track
     StepBar.update(p)                                          p = how far the page has played, 0…1 (call it every frame)
   Used by mini.js (Self-Evolution, Cross-Embodiment, Discovery) and harness-vla.html. */
(() => {
  const css = document.createElement('style'); css.textContent = `
    body.nobar #mboard{grid-template-rows:minmax(0,1fr) auto auto minmax(230px,32%);grid-template-areas:"vids" "bar" "cap" "bed"}
    body.nobar #hboard{grid-template-rows:minmax(0,1fr) auto auto minmax(220px,25%);grid-template-areas:"va vh" "bar bar" "cap cap" "bed bed"}
    #stepbar{grid-area:bar;position:relative;height:26px;margin:0 12px;cursor:pointer}
    #stepbar .trk{position:absolute;left:0;right:0;top:50%;height:6px;margin-top:-3px;border-radius:3px;background:#dfe5ee}
    #stepbar .fill{position:absolute;left:0;top:0;bottom:0;width:0;border-radius:3px;background:var(--accent)}
    #stepbar .dot{position:absolute;top:50%;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:#fff;border:2.5px solid #c3ccd8;padding:0;cursor:pointer;transition:transform .15s,border-color .2s,background .2s}
    #stepbar .dot.major{width:18px;height:18px;margin:-9px 0 0 -9px}
    #stepbar .dot.done{border-color:var(--accent);background:var(--accent)}
    #stepbar .dot.cur{border-color:var(--accent);background:#fff;transform:scale(1.35);box-shadow:0 0 0 4px color-mix(in srgb,var(--accent) 25%,transparent)}
    #stepbar .dot:hover{transform:scale(1.45)}
    #stepbar .dot span{display:none;position:absolute;bottom:22px;left:50%;transform:translateX(-50%);white-space:nowrap;font-size:13px;font-weight:700;color:#fff;background:rgba(15,27,45,.9);padding:5px 10px;border-radius:7px;pointer-events:none}
    #stepbar .dot:first-child span{left:0;transform:none} #stepbar .dot:last-child span{left:auto;right:0;transform:none}
    #stepbar .dot:hover span{display:block}`;
  document.head.appendChild(css);
  let bar = null, pts = [], jumpTo = () => {}, last = -1;
  function mount() { if (bar) return bar; const cap = document.getElementById('tasktitle'); if (!cap) return null;
    bar = document.createElement('nav'); bar.id = 'stepbar'; bar.setAttribute('aria-label', 'Run');
    bar.onclick = e => { const d = e.target.closest('.dot'); if (d) return jumpTo(+d.dataset.k);
      const r = bar.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; let k = 0; pts.forEach((p, j) => { if (p.at <= x + .005) k = j; }); jumpTo(k); };   // the track: the point at or before the click
    cap.parentNode.insertBefore(bar, cap); return bar; }
  window.StepBar = {
    set(points, jump) { const b = mount(); if (!b) return; pts = points; jumpTo = jump; last = -1;
      b.innerHTML = '<div class="trk"><i class="fill"></i></div>' + points.map((p, k) => `<button class="dot ${p.major ? 'major' : ''}" data-k="${k}" style="left:${(p.at * 100).toFixed(2)}%" aria-label="${p.label.replace(/"/g, '&quot;')}"><span>${p.label}</span></button>`).join(''); },
    update(p) { if (!bar || !pts.length) return; p = Math.max(0, Math.min(1, p)); if (Math.abs(p - last) < .0005) return; last = p;
      bar.querySelector('.fill').style.width = (p * 100).toFixed(2) + '%';
      let cur = 0; pts.forEach((q, j) => { if (q.at <= p + 1e-6) cur = j; });
      bar.querySelectorAll('.dot').forEach((d, j) => { d.classList.toggle('cur', j === cur); d.classList.toggle('done', j < cur); }); }
  };
})();
