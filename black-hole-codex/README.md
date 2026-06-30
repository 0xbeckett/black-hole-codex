# Black Hole Codex

An original, from-first-principles real-time black hole simulation rendered in a
hand-written GLSL fragment shader (vanilla WebGL, no frameworks, no build step).

Open `index.html` in any modern browser — that's it.

## What it simulates

Light rays are integrated as **null geodesics** through the Schwarzschild metric
(units where the Schwarzschild radius `rs = 1`). Each pixel's ray is stepped with
a velocity-Verlet integrator under the spatial photon acceleration

```
a = -1.5 · h² · r⃗ / |r⃗|⁵          (h = |r⃗ × v⃗|, conserved)
```

which is the well-known reduction of `d²u/dφ² + u = 1.5·rs·u²` (u = 1/r) — derived,
not copied. From that single equation the renderer produces, as emergent results:

- **Gravitational lensing** — background stars/nebula bend around the mass.
- **Event-horizon shadow** — rays that fall inside `r < rs` are captured (pure black).
- **Photon ring** — light that skims the unstable photon sphere wraps the shadow.
- **Accretion disk** — a thin Keplerian disk (`~2.4–9 rs`) with `r^-3/4` temperature
  profile, turbulent spiral emission, and blackbody-style colouring.
- **Relativistic light distortion** — per-element orbital velocity drives
  **relativistic doppler beaming** (`δ³` intensity, approaching side brightens &
  blueshifts) plus **gravitational redshift** (`√(1 − rs/r)`).

## Performance & responsiveness

- Adaptive integration-step count and resolution scale keep a smooth ~60fps;
  an FPS watchdog auto-adjusts quality if a device falls behind.
- Full-bleed dark design, responsive from phone to ultrawide.
- Drag / touch to orbit, scroll to zoom, or let it auto-orbit.

Everything is hand-written in `index.html` (shader + UI) and `main.js` (WebGL driver,
camera, adaptive quality).
