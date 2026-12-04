// Renders the sections from PAGE (data.js). No external libraries.

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

// ---- Video loading -------------------------------------------------------------------------------
// A video's file is requested only when it is about to scroll into view, and it plays only while it is on
// screen, so the page never downloads or decodes all of its videos at once.
const inView = new WeakSet();
function tryPlay(v) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
function loadNow(v) {
  if (v.dataset.src) { v.src = v.dataset.src; delete v.dataset.src; v.load(); }
}
const loadObserver = new IntersectionObserver(entries => {
  entries.forEach(e => { if (e.isIntersecting) { loadNow(e.target); loadObserver.unobserve(e.target); } });
}, { rootMargin: "800px" });
const playObserver = new IntersectionObserver(entries => {
  entries.forEach(e => {
    const v = e.target;
    if (e.isIntersecting) {
      inView.add(v); loadNow(v);
      if (!v._sync && !v._userPaused) tryPlay(v);
    } else {
      inView.delete(v);
      if (!v._sync) { v._autoPause = true; v.pause(); }
    }
  });
}, { rootMargin: "50px" });
function lazy(v, src) {
  v.muted = true; v.setAttribute("playsinline", ""); v.preload = "auto";   // nothing is requested before src is set
  v.dataset.src = src;
  v.poster = src.replace(/\.mp4$/, ".poster.jpg");                               // first frame, shown until the video has loaded
  v.addEventListener("error", () => {                                      // one retry, e.g. after a dropped connection
    if (v._retried) { v._dead = true; return; }
    v._retried = true;
    const t = v.currentTime || 0;
    setTimeout(() => { v.src = src; v.load(); if (t) v.currentTime = t; }, 1000);
  });
  loadObserver.observe(v); playObserver.observe(v);
}
// Stop the downloads of videos that are being removed from the page.
function clearMedia(node) {
  node.querySelectorAll("video").forEach(v => {
    loadObserver.unobserve(v); playObserver.unobserve(v);
    v.pause(); delete v.dataset.src; v.removeAttribute("src"); v.load();
  });
  node.innerHTML = "";
}

function videoBox(v, wide) {
  const box = el("div", "video-box" + (wide ? " wide" : ""));
  if (v && v.aspect) box.style.aspectRatio = v.aspect;
  if (v && v.src) {
    const video = document.createElement("video");
    video.loop = true; video.controls = true;
    lazy(video, v.src);
    // A pause made by the visitor is kept when the video scrolls out of view and back.
    video.addEventListener("pause", () => { if (video._autoPause) video._autoPause = false; else if (!video.ended && !video.seeking) video._userPaused = true; });
    video.addEventListener("play", () => { video._userPaused = false; });
    video.addEventListener("canplay", () => { if (inView.has(video) && video.paused && !video._userPaused) tryPlay(video); });
    box.appendChild(video);
  } else {
    box.appendChild(el("div", "placeholder", (v && v.placeholder) || "Video to be added"));
  }
  return box;
}

function videoCard(v, wide) {
  const card = el("div", "video-card");
  if (v && v.title) card.appendChild(el("div", "video-title", v.title));
  card.appendChild(videoBox(v, wide));
  if (v && v.caption) card.appendChild(el("div", "video-caption", v.caption));
  return card;
}

// Three videos (external large on the left, head and gripper on the right) under one controller.
// They share one clock, the external video's. All three play only when every one of them has enough data,
// so a video that is still buffering holds the others instead of falling behind and being re-seeked.
const syncedPlayers = new Set();
function syncedPlayer(src) {
  const wrap = el("div", "");
  const grid = el("div", "rr-grid"), side = el("div", "rr-side");
  const vids = [["_ext", "External camera"], ["_head", "Head camera"], ["_grip", "Gripper camera"]].map(([sfx, name], k) => {
    const f = el("div", "rr-frame" + (k === 0 ? " rr-main" : ""));
    const v = document.createElement("video");
    v._sync = true; v.loop = false;
    lazy(v, src + sfx + ".mp4");
    f.appendChild(v); f.appendChild(el("div", "rr-label", name));
    (k === 0 ? grid : side).appendChild(f);
    return v;
  });
  grid.appendChild(side);
  const lead = vids[0], rest = vids.slice(1);
  const ctl = el("div", "rr-ctl");
  const btn = el("button", "", "&#10074;&#10074;"), bar = document.createElement("input"), time = el("span", "", "0:00");
  bar.type = "range"; bar.min = 0; bar.max = 1000; bar.value = 0; bar.setAttribute("aria-label", "Position");
  btn.setAttribute("aria-label", "Play or pause");
  [btn, bar, time].forEach(x => ctl.appendChild(x));
  const fmt = t => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
  let want = true;                 // the visitor wants it playing
  const atEnd = v => v.ended || (v.duration && v.currentTime >= v.duration - 0.05);
  const usable = v => !v._dead;   // a camera whose file cannot be loaded is left out
  const seekAll = t => vids.forEach(v => { if (v.readyState >= 1) v.currentTime = Math.min(t, (v.duration || t)); });
  const tick = () => {
    if (!wrap.isConnected) { syncedPlayers.delete(tick); return; }
    btn.innerHTML = want ? "&#10074;&#10074;" : "&#9654;";
    if (lead.duration) {
      if (!bar._dragging) bar.value = lead.currentTime / lead.duration * 1000;
      time.textContent = fmt(lead.currentTime) + " / " + fmt(lead.duration);
    }
    const live = vids.filter(usable);
    if (!want || !inView.has(lead) || document.hidden) { vids.forEach(v => { if (!v.paused) v.pause(); }); return; }
    if (!usable(lead)) { rest.filter(usable).forEach(v => { v.loop = true; if (v.paused) tryPlay(v); }); return; }
    if (atEnd(lead)) { seekAll(0); return; }                                   // loop: all restart together
    // followers that drifted (or were just seeked) are put back on the leader's time
    rest.filter(usable).forEach(v => {
      if (v.readyState >= 1 && !v.seeking && !atEnd(v) && Math.abs(v.currentTime - lead.currentTime) > 0.3) v.currentTime = Math.min(lead.currentTime, v.duration || lead.currentTime);
    });
    const waiting = live.some(v => !atEnd(v) && (v.readyState < 3 || v.seeking));
    live.forEach(v => {
      if (waiting) { if (!v.paused) v.pause(); }
      else if (v.paused && !atEnd(v)) tryPlay(v);
    });
  };
  vids.forEach(v => {
    ["canplay", "waiting", "seeked", "ended", "loadeddata", "stalled"].forEach(ev => v.addEventListener(ev, tick));
    v.addEventListener("error", tick);
  });
  btn.addEventListener("click", () => { want = !want; tick(); });
  bar.addEventListener("pointerdown", () => { bar._dragging = true; });
  ["pointerup", "pointercancel", "change", "blur"].forEach(ev => bar.addEventListener(ev, () => { bar._dragging = false; }));
  bar.addEventListener("input", () => { if (lead.duration) { seekAll(bar.value / 1000 * lead.duration); tick(); } });
  syncedPlayers.add(tick);
  wrap.appendChild(grid); wrap.appendChild(ctl);
  return wrap;
}
setInterval(() => syncedPlayers.forEach(f => f()), 200);
document.addEventListener("visibilitychange", () => syncedPlayers.forEach(f => f()));

// Real robot: task tabs on the left, run buttons (2 successes, 1 failure) on the right; one run in view.
// All text is under the videos, one labelled line each (Task, Instruction / Prompt, Configuration, Result ...).
function renderRealRobot(root) {
  const tasks = PAGE.realRobot;
  let ti = 0, ri = 0;
  const bar = el("div", "rr-bar");
  const taskStrip = el("div", "tab-strip"), runStrip = el("div", "tab-strip rr-runs");
  bar.appendChild(taskStrip); bar.appendChild(runStrip);
  const media = el("div", "rr-media"), text = el("div", "explanation-text rr-text");
  [bar, media, text].forEach(x => root.appendChild(x));
  const show = () => {
    const t = tasks[ti], r = t.runs[ri];
    taskStrip.innerHTML = ""; runStrip.innerHTML = "";
    tasks.forEach((x, k) => {
      const b = el("button", k === ti ? "active" : "", x.tab);
      b.addEventListener("click", () => { ti = k; ri = 0; show(); }); taskStrip.appendChild(b);
    });
    t.runs.forEach((x, k) => {
      const b = el("button", (x.fail ? "fail " : "") + (k === ri ? "active" : ""), x.label);
      b.addEventListener("click", () => { ri = k; show(); }); runStrip.appendChild(b);
    });
    text.innerHTML = t.lines.concat(r.lines).map(([k, v]) => `<p><b>${k}:</b> ${v}</p>`).join("");
    clearMedia(media); media.appendChild(syncedPlayer(r.src));
    applySpeed();
  };
  show();
}

function renderRealCollab(root) {
  const d = PAGE.realCollab;
  root.appendChild(el("div", "explanation-text", d.text));
  const wrap = el("div", "", "");
  wrap.style.maxWidth = "960px"; wrap.style.margin = "0 auto";
  wrap.appendChild(videoCard(d.video, true));
  root.appendChild(wrap);
}

// Tabs: one button per item; render(item, container) fills the panel.
function renderTabs(root, items, label, render) {
  if (!items.length) { root.appendChild(el("div", "explanation-text", "Examples to be added.")); return; }
  const strip = el("div", "tab-strip");
  const panel = el("div", "");
  items.forEach((it, k) => {
    const b = el("button", k === 0 ? "active" : "", label(it));
    b.addEventListener("click", () => {
      strip.querySelectorAll("button").forEach(x => x.classList.remove("active"));
      b.classList.add("active");
      clearMedia(panel); render(it, panel); applySpeed();
    });
    strip.appendChild(b);
  });
  root.appendChild(strip); root.appendChild(panel);
  render(items[0], panel);
}

// Simulation / cross-embodiment: one item at a time (Official | Shift side by side, or one video); the thumbnail strip below picks the task,
// with prev/next buttons and dots as in the example page's carousel.
function renderSimCarousel(root, items) {
  let cur = 0;
  const media = el("div", "sim-active");
  const nav = el("div", "carousel-nav");
  const prev = el("button", "carousel-btn", "&lsaquo;");
  const next = el("button", "carousel-btn", "&rsaquo;");
  const track = el("div", "thumb-track");
  const dots = el("div", "carousel-dots");
  nav.appendChild(prev); nav.appendChild(track); nav.appendChild(next);
  root.appendChild(media); root.appendChild(nav); root.appendChild(dots);
  const show = k => {
    cur = (k + items.length) % items.length;
    const t = items[cur];
    clearMedia(media);
    const head = el("div", "sim-head");
    head.appendChild(el("h3", "", t.name));
    head.appendChild(el("p", "", t.instruction));
    media.appendChild(head);
    const vids = t.videos || [t.official, t.custom];
    const row = el("div", "sim-pair" + (vids.length === 1 ? " sim-single" : ""));
    vids.forEach(v => row.appendChild(videoCard(v)));
    media.appendChild(row);
    track.querySelectorAll(".thumb-card").forEach((c, i) => c.classList.toggle("current", i === cur));
    dots.querySelectorAll("button").forEach((d, i) => d.classList.toggle("is-active", i === cur));
    applySpeed();
  };
  items.forEach((t, i) => {
    const c = el("button", "thumb-card");
    const img = el("div", "thumb-img");
    const im = document.createElement("img"); im.src = t.poster; im.alt = t.name; im.loading = "lazy";
    img.appendChild(im); c.appendChild(img);
    c.appendChild(el("span", "", t.name));
    c.addEventListener("click", () => show(i));
    track.appendChild(c);
    const d = el("button", ""); d.setAttribute("aria-label", t.name);
    d.addEventListener("click", () => show(i)); dots.appendChild(d);
  });
  prev.addEventListener("click", () => show(cur - 1));
  next.addEventListener("click", () => show(cur + 1));
  show(0);
}

// Explainer: one large video, beside it a title, one line and a few short facts.
function renderExplainer(x, panel) {
  const g = el("div", "explainer");
  g.appendChild(videoCard(x.video, true));
  const f = el("div", "facts");
  f.appendChild(el("h4", "", x.title));
  if (x.line) f.appendChild(el("p", "one-line", x.line));
  const ul = el("div", "fact-list");
  (x.facts || []).forEach(([k, v]) => {
    const row = el("div", "fact");
    row.appendChild(el("span", "fact-k", k)); row.appendChild(el("span", "fact-v", v));
    ul.appendChild(row);
  });
  f.appendChild(ul);
  g.appendChild(f);
  panel.appendChild(g);
}

let currentSpeed = 1.0;
function applySpeed() { document.querySelectorAll("video").forEach(v => { v.playbackRate = currentSpeed; }); }

document.addEventListener("DOMContentLoaded", () => {
  renderRealRobot(document.getElementById("real-robot-body"));
  renderRealCollab(document.getElementById("real-collab-body"));
  renderSimCarousel(document.getElementById("sim-tasks-body"), PAGE.simTasks);
  renderSimCarousel(document.getElementById("cross-emb-body"), PAGE.crossEmb);
  renderTabs(document.getElementById("challenger-body"), PAGE.challenger, x => x.tab, renderExplainer);
  renderTabs(document.getElementById("exec-loop-body"), PAGE.execLoop, x => x.tab, renderExplainer);

});
