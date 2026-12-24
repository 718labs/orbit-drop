// Orbit Drop — pure physics + scoring engine (no DOM).
export const WORLD = { planetR: 58, mu: 2600000, escapeR: 460, nearMissBand: 34, runSeconds: 60 };

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function dailySeed(dateStr) {
  let h = 2166136261;
  for (const c of "orbit-drop:" + dateStr) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
// Daily config: same planet + gate ring for everyone that day.
export function dailyConfig(dateStr) {
  const rng = mulberry32(dailySeed(dateStr));
  return {
    planetR: 52 + Math.floor(rng() * 14),          // 52–65
    mu: 2300000 + Math.floor(rng() * 600000),       // gravity varies daily
    gateAngle: rng() * Math.PI * 2,                // bonus gate position
    gateR: 150 + Math.floor(rng() * 70),
    launchSpeed: 150 + Math.floor(rng() * 50),
  };
}
export function makeSatellite(x, y, vx, vy) {
  return { x, y, vx, vy, angleTravel: 0, lastAngle: Math.atan2(y, x), minR: Math.hypot(x, y), alive: true, scored: false, nearMiss: false, gateHit: false, trail: [] };
}
// One physics step. Returns event: null | 'crash' | 'escape' | 'nearmiss' | 'gate'
export function stepSat(sat, cfg, dt) {
  if (!sat.alive) return null;
  const r2 = sat.x * sat.x + sat.y * sat.y;
  const r = Math.sqrt(r2);
  const a = -cfg.mu / (r2 * r);
  sat.vx += a * sat.x * dt;
  sat.vy += a * sat.y * dt;
  sat.x += sat.vx * dt;
  sat.y += sat.vy * dt;
  const nr = Math.hypot(sat.x, sat.y);
  sat.minR = Math.min(sat.minR, nr);
  const ang = Math.atan2(sat.y, sat.x);
  let d = ang - sat.lastAngle;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  sat.angleTravel += Math.abs(d);
  sat.lastAngle = ang;
  sat.trail.push([sat.x, sat.y]);
  if (sat.trail.length > 90) sat.trail.shift();
  if (nr <= cfg.planetR + 4) { sat.alive = false; return "crash"; }
  // Bonus gate: pass near the gate point.
  if (!sat.gateHit && cfg.gateAngle !== undefined) {
    const gx = Math.cos(cfg.gateAngle) * cfg.gateR, gy = Math.sin(cfg.gateAngle) * cfg.gateR;
    if (Math.hypot(sat.x - gx, sat.y - gy) < 26) { sat.gateHit = true; return "gate"; }
  }
  if (!sat.nearMiss && nr < cfg.planetR + WORLD.nearMissBand && sat.angleTravel > 0.6) {
    sat.nearMiss = true; return "nearmiss";
  }
  if (nr > WORLD.escapeR && sat.angleTravel > 1.2) { sat.alive = false; return "escape"; }
  if (sat.angleTravel > Math.PI * 2 && !sat.scored) { sat.scored = true; return "orbit"; }
  return null;
}
// Simulate a drop headlessly (tests + trajectory preview).
export function simulate(cfg, x, vx, seconds = 14) {
  const sat = makeSatellite(x, -200, vx, 0);
  const events = [];
  const dt = 1 / 240;
  for (let t = 0; t < seconds; t += dt) {
    const ev = stepSat(sat, cfg, dt);
    if (ev) events.push(ev);
    if (!sat.alive) break;
  }
  return { sat, events };
}
export function scoreDrop({ nearMiss, gate, orbit, escaped }, combo) {
  let pts = 0;
  if (escaped || orbit) pts += 100;
  if (nearMiss) pts += 50 * Math.max(1, combo);
  if (gate) pts += 75;
  if (orbit) pts += 100;
  return pts;
}
export function titleFor(score) {
  if (score >= 2500) return "Flight Director";
  if (score >= 1600) return "Slingshot Ace";
  if (score >= 1000) return "Orbital Pro";
  if (score >= 550) return "Mission Specialist";
  if (score >= 250) return "Cadet";
  return "Ground Crew";
}
