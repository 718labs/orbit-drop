# Orbit Drop — SPEC
Original 718labs game. Client-only PWA, no server, no account.
- Canvas gravity physics: central planet, semi-implicit Euler, pure engine in src/engine.js (tested headlessly).
- One-thumb: satellite launcher slides across top; tap/click/Space/DROP releases it with current speed.
- 60-second runs; crash into planet ends run immediately.
- Scoring: escape 100, full orbit +200 total, near-miss (atmosphere skim) 50×combo (combo grows per near-miss, resets on plain escape, cap ×8), gold gate 75.
- Daily planet: date-seeded planet size, gravity, gate position — same for everyone; daily streak/best in localStorage.
- Clear tutorial overlay + How-it-works box + scoring panel; install section permanent.
- Mobile-first responsive, Pointer Events mouse/trackpad/touch, sounds (WebAudio, mutable), 3 themes, stats local.
- PWA: manifest, 192/512/maskable + Apple touch + favicon PNG/ICO, SW precache, network-first navigation, skipWaiting/clients.claim, versioned assets ?v=YYYYMMDD-odNNNNN bumped with SW cache.
