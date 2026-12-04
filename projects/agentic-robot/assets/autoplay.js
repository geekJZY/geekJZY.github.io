/* Safari (and kiosk browsers with auto-play off) refuse video.play() until the page has been touched: the boards then sit on one frame.
   Remember every play() that was refused, show a "tap to start" hint, and replay them on the first pointer/keyboard gesture. */
(() => {
  const pending = new Set(), play = HTMLMediaElement.prototype.play, pause = HTMLMediaElement.prototype.pause;
  HTMLMediaElement.prototype.play = function () { const p = play.call(this); if (p && p.then) p.then(() => pending.delete(this), e => { if (e && e.name === 'NotAllowedError') { pending.add(this); hint(true); } }); return p; };
  HTMLMediaElement.prototype.pause = function () { pending.delete(this); return pause.call(this); };
  function hint(on) { let h = document.getElementById('tapplay'); if (!h && on) { h = document.createElement('button'); h.id = 'tapplay'; h.textContent = '▶  tap anywhere to start the videos'; document.body.appendChild(h); } if (h) h.style.display = on ? 'block' : 'none'; }
  function retry() { pending.forEach(v => { if (v.isConnected) play.call(v).catch(() => {}); }); pending.clear(); hint(false); }
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, retry, { capture: true, passive: true }));
  // probe once, as soon as any clip has metadata: if a muted play() is refused, the hint shows before the board reaches its first video
  let probed = false; addEventListener('loadedmetadata', e => { const v = e.target; if (probed || !(v instanceof HTMLMediaElement) || !v.paused) return; probed = true; play.call(v).then(() => { if (!pending.has(v)) pause.call(v); }, err => { if (err && err.name === 'NotAllowedError') { pending.add(v); hint(true); } }); }, true);
})();
/* A clip whose download failed (dropped connection, a 404 that a CDN served for a moment) is requested again, twice at most,
   and continues from where it was. The boards skip a clip that still has an error after 3 s, so they never wait on this. */
addEventListener('error', e => {
  const v = e.target; if (!(v instanceof HTMLMediaElement) || !(v.currentSrc || v.getAttribute('src'))) return;
  v._retries = (v._retries || 0) + 1; if (v._retries > 2) return;
  const t = v.currentTime, want = !v.paused;
  setTimeout(() => {
    if (!v.isConnected || !v.error) return;   /* the page moved on to another clip meanwhile */
    v.load();
    if (t) v.addEventListener('loadedmetadata', () => { v.currentTime = t; }, { once: true });
    if (want) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
  }, 1200);
}, true);
