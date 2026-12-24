import { WORLD, dailyConfig, makeSatellite, stepSat, scoreDrop, titleFor, mulberry32 } from "./engine.js?v=20261224-od00001";

const $ = (id) => document.getElementById(id);
const canvas = $("game"), ctx = canvas.getContext("2d");
const W = 640, CX = W / 2, CY = W / 2 + 30;
let cfg = dailyConfig(new Date().toISOString().slice(0, 10));
let sats = [], particles = [], stars = [];
let running = false, daily = false, score = 0, combo = 1, timeLeft = WORLD.runSeconds;
let launcherX = -180, launcherDir = 1, launchSpeed = 95, cooldown = 0, lastTs = 0, drops = 0, nearMisses = 0;
let soundOn = localStorage.getItem("orbit-drop-sound") !== "0";
let audio = null;
const rng = mulberry32(42);
for (let i = 0; i < 130; i++) stars.push([rng() * W, rng() * W, rng() * 1.6 + .4]);

function beep(freq, dur = .12, type = "sine", gain = .12) {
  if (!soundOn) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(.001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
  } catch {}
}
function stats() { try { return JSON.parse(localStorage.getItem("orbit-drop-stats")) || {}; } catch { return {}; } }
function saveStats(patch) {
  const s = { ...stats(), ...patch };
  try { localStorage.setItem("orbit-drop-stats", JSON.stringify(s)); } catch {}
  renderStats();
}
function renderStats() {
  const s = stats();
  $("best").textContent = s.best || 0;
  $("stats").textContent = s.runs ? `Runs ${s.runs} · Best ${s.best || 0} · Near-misses ${s.nearMisses || 0} · Daily streak ${s.dailyStreak || 0}` : "";
}
function msg(t) { $("msg").textContent = t; }
function hud() {
  $("score").textContent = score;
  $("time").textContent = Math.max(0, Math.ceil(timeLeft));
  $("combo").textContent = "×" + combo;
}
function start(isDaily) {
  daily = isDaily;
  const today = new Date().toISOString().slice(0, 10);
  cfg = isDaily ? dailyConfig(today)
    : { ...dailyConfig(today + ":" + Math.random()), gateAngle: Math.random() * Math.PI * 2 };
  sats = []; particles = []; score = 0; combo = 1; drops = 0; nearMisses = 0;
  timeLeft = WORLD.runSeconds; cooldown = 0; running = true;
  $("overlay").hidden = true;
  msg(isDaily ? "Daily planet — same gravity and gate for everyone today." : "Tap to drop!");
  hud(); beep(660, .15);
}
function endRun(reason) {
  running = false;
  const s = stats();
  const patch = { runs: (s.runs || 0) + 1, best: Math.max(s.best || 0, score), nearMisses: (s.nearMisses || 0) + nearMisses };
  if (daily) {
    const today = new Date().toISOString().slice(0, 10);
    if (s.dailyDate !== today) {
      const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
      patch.dailyStreak = s.dailyDate === y ? (s.dailyStreak || 0) + 1 : 1;
      patch.dailyDate = today;
    }
    patch.dailyBest = Math.max(s.dailyBest || 0, score);
  }
  saveStats(patch);
  $("overlay-title").textContent = reason === "crash" ? "💥 Crash!" : "⏱️ Time!";
  $("overlay-steps").hidden = true;
  const r = $("overlay-result");
  r.hidden = false;
  r.innerHTML = `<strong>${score} pts — ${titleFor(score)}</strong><br>${drops} drops · ${nearMisses} near-misses${daily ? " · Daily planet" : ""}`;
  $("start-btn").textContent = "↻ Play again";
  $("overlay").hidden = false;
  beep(reason === "crash" ? 120 : 880, .35, "sawtooth", .08);
}
function drop() {
  if (!running || cooldown > 0) return;
  cooldown = .45; drops++;
  sats.push(makeSatellite(launcherX, -200, launchSpeed * launcherDir, 0));
  beep(440, .08);
}
function burst(x, y, color) {
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 160;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: .8, color });
  }
}
function onEvent(ev, sat) {
  if (ev === "crash") { burst(sat.x, sat.y, "#F87171"); msg("Crash! Run over."); endRun("crash"); }
  else if (ev === "nearmiss") {
    nearMisses++;
    const pts = 50 * combo; score += pts;
    msg(`🔥 Near-miss! +${pts} (combo ×${combo})`);
    combo = Math.min(8, combo + 1); beep(990, .14);
  } else if (ev === "gate") { score += 75; msg("⭐ Gold gate! +75"); beep(1320, .16); }
  else if (ev === "orbit") { score += scoreDrop({ orbit: true, escaped: false }, combo); msg("🛰️ Full orbit! +200"); beep(784, .2); }
  else if (ev === "escape") {
    score += 100; msg("🚀 Escaped orbit! +100");
    if (!sat.nearMiss) combo = 1;
    beep(587, .15);
  }
  hud();
}
function frame(ts) {
  const dt = Math.min(.033, (ts - lastTs) / 1000 || .016);
  lastTs = ts;
  if (running) {
    timeLeft -= dt; cooldown = Math.max(0, cooldown - dt);
    launcherX += launcherDir * 150 * dt;
    if (launcherX > 210) { launcherX = 210; launcherDir = -1; }
    if (launcherX < -210) { launcherX = -210; launcherDir = 1; }
    launchSpeed = 95 + 45 * Math.sin(ts / 1400);
    const steps = 4;
    for (const sat of sats) for (let i = 0; i < steps && running; i++) {
      const ev = stepSat(sat, cfg, dt / steps);
      if (ev) onEvent(ev, sat);
    }
    sats = sats.filter((s) => s.alive && s.angleTravel < Math.PI * 4);
    if (timeLeft <= 0 && running) endRun("time");
    hud();
  }
  particles = particles.filter((p) => (p.life -= dt) > 0);
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; }
  draw();
  requestAnimationFrame(frame);
}
function drawSat(x, y, angle) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = "#E2E8F0"; ctx.fillRect(-5, -5, 10, 10);
  ctx.fillStyle = "#38BDF8"; ctx.fillRect(-16, -3, 9, 6); ctx.fillRect(7, -3, 9, 6);
  ctx.fillStyle = "#F59E0B"; ctx.beginPath(); ctx.arc(0, 0, 3, 0, 7); ctx.fill();
  ctx.restore();
}
function draw() {
  ctx.clearRect(0, 0, W, W);
  const g = ctx.createRadialGradient(CX, CY, 40, CX, CY, 460);
  g.addColorStop(0, "#172554"); g.addColorStop(1, "#020617");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, W);
  ctx.fillStyle = "#F8FAFC";
  for (const [x, y, r] of stars) { ctx.globalAlpha = .5 + r / 3; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
  // Gold gate
  const gx = CX + Math.cos(cfg.gateAngle) * cfg.gateR, gy = CY + Math.sin(cfg.gateAngle) * cfg.gateR;
  ctx.strokeStyle = "#FBBF24"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(gx, gy, 22, 0, 7); ctx.stroke();
  ctx.fillStyle = "#FBBF24"; ctx.font = "bold 13px system-ui"; ctx.textAlign = "center";
  ctx.fillText("+75", gx, gy - 30);
  // Atmosphere near-miss band
  ctx.strokeStyle = "rgba(52,211,153,.35)"; ctx.setLineDash([6, 8]); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(CX, CY, cfg.planetR + WORLD.nearMissBand, 0, 7); ctx.stroke();
  ctx.setLineDash([]);
  // Planet
  const pg = ctx.createRadialGradient(CX - 20, CY - 24, 10, CX, CY, cfg.planetR);
  pg.addColorStop(0, "#6EE7B7"); pg.addColorStop(.55, "#0EA5E9"); pg.addColorStop(1, "#1E3A8A");
  ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(CX, CY, cfg.planetR, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.font = "bold 14px system-ui";
  ctx.fillText("don't crash", CX, CY + 5);
  // Trails + satellites
  for (const sat of sats) {
    ctx.strokeStyle = sat.nearMiss ? "rgba(251,191,36,.8)" : "rgba(125,211,252,.55)";
    ctx.lineWidth = 2; ctx.beginPath();
    sat.trail.forEach(([x, y], i) => i ? ctx.lineTo(CX + x, CY + y) : ctx.moveTo(CX + x, CY + y));
    ctx.stroke();
    drawSat(CX + sat.x, CY + sat.y, Math.atan2(sat.vy, sat.vx));
  }
  for (const p of particles) { ctx.fillStyle = p.color; ctx.fillRect(CX + p.x, CY + p.y, 3, 3); }
  // Launcher
  if (running) {
    ctx.strokeStyle = "rgba(248,250,252,.25)"; ctx.setLineDash([4, 6]);
    ctx.beginPath(); ctx.moveTo(CX - 230, CY - 200); ctx.lineTo(CX + 230, CY - 200); ctx.stroke(); ctx.setLineDash([]);
    drawSat(CX + launcherX, CY - 200, launcherDir > 0 ? 0 : Math.PI);
    ctx.fillStyle = "#F8FAFC"; ctx.font = "bold 14px system-ui";
    ctx.fillText("tap to drop ↓", CX, 34);
  }
}
canvas.addEventListener("pointerdown", (e) => { e.preventDefault(); if (running) drop(); });
$("drop-btn").addEventListener("click", drop);
$("start-btn").addEventListener("click", () => start(false));
$("daily-btn").addEventListener("click", () => start(true));
window.addEventListener("keydown", (e) => {
  if (e.code === "Space") { e.preventDefault(); running ? drop() : start(false); }
});
$("sound-btn").addEventListener("click", () => {
  soundOn = !soundOn;
  localStorage.setItem("orbit-drop-sound", soundOn ? "1" : "0");
  $("sound-btn").textContent = soundOn ? "🔊 Sound" : "🔇 Muted";
  $("sound-btn").setAttribute("aria-pressed", String(soundOn));
});
if (!soundOn) $("sound-btn").textContent = "🔇 Muted";
const themes = ["", "theme-nebula", "theme-dawn"];
let themeIdx = Math.max(0, themes.indexOf(localStorage.getItem("orbit-drop-theme") || ""));
document.body.className = themes[themeIdx];
$("theme-btn").addEventListener("click", () => {
  themeIdx = (themeIdx + 1) % themes.length;
  document.body.className = themes[themeIdx];
  localStorage.setItem("orbit-drop-theme", themes[themeIdx]);
});
renderStats(); hud();
requestAnimationFrame(frame);
