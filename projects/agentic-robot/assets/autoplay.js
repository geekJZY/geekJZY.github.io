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
