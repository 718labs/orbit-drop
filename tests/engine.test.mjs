import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dailyConfig, dailySeed, simulate, scoreDrop, titleFor, makeSatellite, stepSat } from "../src/engine.js";

const cfg = dailyConfig("2026-12-24");

test("daily config deterministic and in range", () => {
  assert.deepEqual(dailyConfig("2026-12-24"), cfg);
  assert.notEqual(dailySeed("2026-12-24"), dailySeed("2026-12-25"));
  assert.ok(cfg.planetR >= 52 && cfg.planetR <= 65);
  assert.ok(cfg.mu >= 2300000 && cfg.mu <= 2900000);
});
test("slow drop crashes into planet", () => {
  const { events } = simulate(cfg, 0, 40);
  assert.ok(events.includes("crash"), events.join(","));
});
test("well-timed drop near-misses and orbits", () => {
  const { events, sat } = simulate(cfg, -100, 90);
  assert.ok(events.includes("nearmiss"), events.join(","));
  assert.ok(events.includes("orbit"), events.join(","));
  assert.ok(sat.minR > cfg.planetR && sat.minR < cfg.planetR + 34);
});
test("fast drop escapes without crashing", () => {
  const { events } = simulate(cfg, -200, 150);
  assert.ok(events.includes("escape"), events.join(","));
  assert.ok(!events.includes("crash"));
});
test("gravity bends path toward planet", () => {
  const sat = makeSatellite(-200, -200, 90, 0);
  for (let i = 0; i < 240; i++) stepSat(sat, cfg, 1 / 240);
  assert.ok(sat.vy > 0, "pulled downward toward planet");
});
test("scoring and titles", () => {
  assert.equal(scoreDrop({ escaped: true }, 1), 100);
  assert.equal(scoreDrop({ escaped: true, nearMiss: true, gate: true }, 3), 100 + 150 + 75);
  assert.equal(scoreDrop({ orbit: true }, 1), 200);
  assert.equal(titleFor(2600), "Flight Director");
  assert.equal(titleFor(0), "Ground Crew");
});
test("pwa shell, icons, tutorial, install section", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /How it works/);
  assert.match(html, /Tap anywhere/);
  assert.match(html, /Install on your phone/);
  assert.match(html, /manifest\.webmanifest/);
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  assert.match(sw, /skipWaiting/); assert.match(sw, /clients\.claim/);
  for (const f of ["icon-192.png","icon-512.png","maskable-512.png","apple-touch-icon.png","favicon-32.png","favicon.ico"])
    assert.ok(existsSync(new URL("../" + f, import.meta.url)), f);
  const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
  assert.match(app, /pointerdown/); assert.match(app, /Space/);
});
