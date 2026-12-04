// chapter buttons: jump the video, and highlight the chapter that is playing
document.querySelectorAll('[data-player]').forEach(p => { const v = p.querySelector('video'), bs = [...p.querySelectorAll('.chapters button')];
  bs.forEach(b => b.addEventListener('click', () => { v.currentTime = Math.max(0, +b.dataset.t - .5); v.play(); }));
  v.addEventListener('timeupdate', () => { let k = 0; bs.forEach((b, i) => { if (v.currentTime >= +b.dataset.t - .6) k = i; }); bs.forEach((b, i) => b.classList.toggle('on', i === k)); }); });
// looping clips only play while on screen
const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? e.target.play().catch(() => {}) : e.target.pause()), { threshold: .25 });
document.querySelectorAll('.clip video').forEach(v => io.observe(v));

// ---- skill confidence: current table + confidence-over-runs line chart (data embedded in the page) ----
(function () {
  const src = document.getElementById('conf-data'); if (!src) return;
  const D = JSON.parse(src.textContent), NAMES = { move_near_object:'Reach', position_gripper_for_grasp:'Line up', grasp_box_like:'Grasp', lift_object:'Lift', move_above_target:'Carry', align_above_target:'Align', lower_onto_target:'Place', release_gripper:'Release' };
  const PAL = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#4a3aa7', '#e34948'];   // fixed order, one hue per skill, never recycled
  const ids = Object.keys(D.series), col = Object.fromEntries(ids.map((k, i) => [k, PAL[i]])), pct = v => Math.round(v * 100) + '%';
  document.getElementById('conf-when').textContent = D.generated.replace('T', ' ').slice(0, 16);
  // table
  document.getElementById('conf-table').innerHTML = `<table class="ctab"><thead><tr><th>Skill</th><th></th><th class="num">Confidence</th><th class="num">Succ / trials</th><th>Status</th></tr></thead><tbody>` +
    D.skills.map(s => `<tr><td class="nm"><span class="dot" style="background:${col[s.name]}"></span>${NAMES[s.name] || s.name}</td>
      <td><div class="cbar"><u style="width:${s.confidence * 100}%;background:${col[s.name]}"></u></div></td><td class="num"><b>${pct(s.confidence)}</b></td><td class="num">${s.real_successes} / ${s.real_trials}</td>
      <td><span class="pill ${s.status === 'real_verified' ? 'ok' : 'draft'}">${s.status === 'real_verified' ? '✓ verified' : '▲ draft'}</span></td></tr>`).join('') + '</tbody></table>';
  document.getElementById('conf-legend').innerHTML = ids.map(k => `<span><i class="dot" style="background:${col[k]}"></i>${NAMES[k]}</span>`).join('');
  // chart
  const box = document.getElementById('conf-chart'), n = D.runs.length, W = 760, H = 380, ml = 46, mr = 86, mt = 12, mb = 44, iw = W - ml - mr, ih = H - mt - mb;
  const x = i => ml + i / (n - 1) * iw, y = v => mt + ih - v * ih, day = r => new Date(+r.slice(0, 4), +r.slice(4, 6) - 1, +r.slice(6, 8)).toLocaleDateString('en-US', { month:'short', day:'numeric' });
  let g = [0, .25, .5, .75, 1].map(v => `<line x1="${ml}" x2="${ml + iw}" y1="${y(v)}" y2="${y(v)}" stroke="#e3e8ef"/><text x="${ml - 8}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="#8493a6">${v * 100}%</text>`).join('');
  let ticks = ''; [0, 9, 19, 29, n - 1].forEach(i => { ticks += `<line x1="${x(i)}" x2="${x(i)}" y1="${mt + ih}" y2="${mt + ih + 5}" stroke="#b5c0ce"/><text x="${x(i)}" y="${mt + ih + 20}" font-size="12" fill="#8493a6" text-anchor="middle">run ${i + 1}</text>`; });
  const paths = ids.map(k => `<path d="${D.series[k].map((v, i) => v == null ? '' : `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="${col[k]}" stroke-width="2" stroke-linejoin="round"/>`).join('');
  const ends = ids.map(k => ({ k, y: y(D.series[k][n - 1]) })).sort((a, b) => a.y - b.y); for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
  const labels = ends.map(e => `<line x1="${x(n - 1) + 3}" x2="${x(n - 1) + 9}" y1="${e.y}" y2="${e.y}" stroke="${col[e.k]}" stroke-width="2"/><text x="${x(n - 1) + 13}" y="${e.y + 4}" font-size="12.5" fill="#4d5f75">${NAMES[e.k]}</text>`).join('');
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Skill confidence across ${n} real-robot runs">${g}${ticks}<text x="${ml + iw / 2}" y="${H - 4}" font-size="12.5" fill="#8493a6" text-anchor="middle">${n} real-robot runs · ${day(D.runs[0])} → ${day(D.runs[n - 1])}</text>
    <line id="xh" y1="${mt}" y2="${mt + ih}" stroke="#8493a6" stroke-dasharray="3 3" opacity="0"/>${paths}${labels}<g id="xd"></g><rect x="${ml}" y="${mt}" width="${iw}" height="${ih}" fill="transparent" id="hit"/></svg><div class="tip"></div>`;
  const svg = box.querySelector('svg'), tip = box.querySelector('.tip'), xh = box.querySelector('#xh'), xd = box.querySelector('#xd');
  box.querySelector('#hit').addEventListener('mousemove', e => { const r = svg.getBoundingClientRect(), sx = (e.clientX - r.left) / r.width * W, i = Math.max(0, Math.min(n - 1, Math.round((sx - ml) / iw * (n - 1))));
    xh.setAttribute('x1', x(i)); xh.setAttribute('x2', x(i)); xh.setAttribute('opacity', 1);
    xd.innerHTML = ids.map(k => D.series[k][i] == null ? '' : `<circle cx="${x(i)}" cy="${y(D.series[k][i])}" r="4" fill="${col[k]}" stroke="#fff" stroke-width="1.5"/>`).join('');
    const rid = D.runs[i]; tip.innerHTML = `<b>Run ${i + 1} · ${day(rid)} ${rid.slice(9, 11)}:${rid.slice(11, 13)}</b>` + ids.map(k => ({ k, v: D.series[k][i] })).filter(o => o.v != null).sort((a, b) => b.v - a.v).map(o => `<div><span><i style="background:${col[o.k]}"></i>${NAMES[o.k]}</span><span>${pct(o.v)}</span></div>`).join('');
    const px = x(i) / W * r.width; tip.style.left = (px > r.width * .6 ? px - 196 : px + 16) + 'px'; tip.style.top = '8px'; tip.style.opacity = 1; });
  box.addEventListener('mouseleave', () => { tip.style.opacity = 0; xh.setAttribute('opacity', 0); xd.innerHTML = ''; });
})();

// ---- clickable diagram parts on content pages: [data-info] + window.INFO -> info drawer ----
(function () { const dr = document.getElementById('drawer'); if (!dr || !window.INFO) return;
  document.querySelectorAll('[data-info]').forEach(g => g.addEventListener('click', e => { e.stopPropagation(); const v = window.INFO[g.dataset.info]; if (!v) return;
    dr.style.setProperty('--c', v[0]); dr.querySelector('h4').textContent = v[1]; dr.querySelector('p').textContent = v[2]; dr.classList.add('on'); }));
  dr.querySelector('button').onclick = () => dr.classList.remove('on'); document.addEventListener('click', e => { if (!dr.contains(e.target)) dr.classList.remove('on'); }); })();

// ---- one-screen navigation: #id opens that section full-screen; Esc / "All sections" goes back; arrows step through ----
(function () { const views = [...document.querySelectorAll('.view')]; if (!views.length) return;
  function route() { const id = location.hash.slice(1); views.forEach(v => { const on = v.id === id; if (!on && v.classList.contains('on')) v.querySelectorAll('video').forEach(x => x.pause()); v.classList.toggle('on', on); });
    const dr = document.getElementById('drawer'); if (dr) dr.classList.remove('on'); }
  addEventListener('hashchange', route); route();
  addEventListener('keydown', e => { const cur = views.find(v => v.classList.contains('on')); if (!cur) return;
    if (e.key === 'Escape') location.hash = ''; if (e.key === 'ArrowRight') cur.querySelector('.nx').click(); if (e.key === 'ArrowLeft') cur.querySelector('.pv').click(); }); })();

// ---- framework first: a page opened without a #section shows its framework, then hands over to the video ----
(function () { const id = document.body.dataset.intro; if (!id || location.hash) return; const v = document.getElementById(id); if (!v) return;
  const SECS = 8; let t0 = performance.now(), raf = 0, live = true;
  v.classList.add('intro'); location.hash = '#' + id;
  const bar = v.querySelector('.prog i'), cnt = v.querySelector('.cnt');
  function stop(pausedUi) { if (!live) return; live = false; cancelAnimationFrame(raf); if (pausedUi) v.classList.add('paused'); else v.classList.remove('intro'); }
  function tick(now) { if (!live) return; const f = Math.min(1, (now - t0) / (SECS * 1000)); bar.style.width = f * 100 + '%'; cnt.textContent = Math.max(0, Math.ceil(SECS * (1 - f)));
    if (f >= 1) { stop(false); location.hash = '#video'; const vid = document.querySelector('#video video'); if (vid) { vid.currentTime = 0; vid.play().catch(() => {}); } return; } raf = requestAnimationFrame(tick); }
  raf = requestAnimationFrame(tick);
  v.querySelector('.stay').addEventListener('click', e => { e.preventDefault(); stop(true); });
  v.querySelector('.play').addEventListener('click', () => { stop(false); setTimeout(() => { const vid = document.querySelector('#video video'); if (vid) { vid.currentTime = 0; vid.play().catch(() => {}); } }, 60); });
  v.querySelectorAll('[data-info]').forEach(g => g.addEventListener('click', () => stop(true)));           // exploring the diagram pauses the countdown
  addEventListener('hashchange', () => { if (location.hash !== '#' + id) stop(false); }); })();
// when the story video ends, go back to the board so the other sections are one click away
document.querySelectorAll('#video video').forEach(v => v.addEventListener('ended', () => { if (location.hash === '#video') location.hash = ''; }));
