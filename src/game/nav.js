// Navigation: Gitter 0,5 m, Flussfeld zum Spieler (Dijkstra mit Eimern, über Frames verteilt), A*-Pfade.
const C = .5, INF = 65535, SQ = 7, ST = 5;           // Kosten gerade 5, diagonal 7
const NB = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function createNav(level, col, { radius = .36, budget = 5000 } = {}) {
  const b = level.bounds || level.map.bounds;
  const x0 = b.x0, z0 = b.z0, nx = Math.ceil((b.x1 - b.x0) / C), nz = Math.ceil((b.z1 - b.z0) / C), N = nx * nz;
  const free = new Uint8Array(N), pen = new Uint8Array(N);
  let cur = new Uint16Array(N).fill(INF), next = new Uint16Array(N).fill(INF);
  const step = NB.map(([i, j]) => j * nx + i);
  const cx = i => x0 + (i % nx + .5) * C, cz = i => z0 + (Math.floor(i / nx) + .5) * C;
  const cell = (x, z) => { const i = Math.floor((x - x0) / C), j = Math.floor((z - z0) / C); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i; };

  function build() {
    for (let i = 0; i < N; i++) free[i] = col.circleFree(cx(i), cz(i), radius) ? 1 : 0;
    for (let j = 0; j < nz; j++) { free[j * nx] = free[j * nx + nx - 1] = 0; } for (let i = 0; i < nx; i++) { free[i] = free[N - 1 - i] = 0; }
    for (let i = 0; i < N; i++) if (free[i]) { let p = 0; for (let k = 0; k < 8; k++) if (!free[i + step[k]]) { p = 3; break; } pen[i] = p; }
  }
  const canStep = (i, k) => {
    const t = i + step[k]; if (!free[t]) return false;
    return k < 4 || (free[i + NB[k][0]] && free[i + NB[k][1] * nx]);
  };
  const snapR = 5;
  function snap(i) {                                     // nächste freie Zelle
    if (i < 0) return -1; if (free[i]) return i;
    const X = i % nx, Z = (i / nx) | 0; let best = -1, bd = 1e9;
    for (let dz = -snapR; dz <= snapR; dz++) for (let dx = -snapR; dx <= snapR; dx++) {
      const x = X + dx, z = Z + dz; if (x < 1 || z < 1 || x >= nx - 1 || z >= nz - 1) continue;
      const t = z * nx + x, d = dx * dx + dz * dz; if (free[t] && d < bd) { bd = d; best = t; }
    }
    return best;
  }

  // ------------------------------------------------------------ Eimerschlange (max. Kantenkosten 10)
  const NBK = 16, qb = Array.from({ length: NBK }, () => new Int32Array(N)), qn = new Int32Array(NBK);
  let target = -1, pend = -1, running = false, d0 = 0, left = 0, version = 0;
  function start(t) {
    next.fill(INF); qn.fill(0); d0 = 0; left = 1; running = true; pend = t; next[t] = 0; qb[0][0] = t; qn[0] = 1;
  }
  function run(max) {
    let done = 0;
    while (left > 0) {
      const q = d0 % NBK;
      while (qn[q] > 0) {
        const i = qb[q][--qn[q]]; left--;
        if (next[i] !== d0) continue;
        for (let k = 0; k < 8; k++) if (canStep(i, k)) {
          const t = i + step[k], nd = d0 + (k < 4 ? ST : SQ) + pen[t];
          if (nd < next[t] && nd < INF) { next[t] = nd; const qq = nd % NBK; if (qn[qq] < N) { qb[qq][qn[qq]++] = t; left++; } }
        }
        if (++done >= max) return false;
      }
      d0++;
    }
    running = false; const c = cur; cur = next; next = c; target = pend; version++; return true;
  }
  let wantDirty = false;
  /** jeden Frame aufrufen; rechnet nur bei Zellwechsel des Spielers, verteilt über Frames */
  function update(px, pz, max = budget) {
    if (!running) { const t = snap(cell(px, pz)); if (t < 0 || (t === target && !wantDirty)) return; wantDirty = false; start(t); }
    run(max);
  }
  function setTarget(px, pz) { const t = snap(cell(px, pz)); if (t < 0) return; wantDirty = false; start(t); run(1e9); }

  const lineFree = (a, bb) => {                          // Gitterlinie frei (Supercover)
    let x = a % nx, z = (a / nx) | 0; const X = bb % nx, Z = (bb / nx) | 0; const dx = Math.abs(X - x), dz = Math.abs(Z - z), sx = X > x ? 1 : -1, sz = Z > z ? 1 : -1; let e = dx - dz;
    for (let n = dx + dz; n >= 0; n--) { if (!free[z * nx + x]) return false; if (x === X && z === Z) return true; if (e > 0) { x += sx; e -= 2 * dz; } else if (e < 0) { z += sz; e += 2 * dx; } else { if (!free[z * nx + x + sx] || !free[(z + sz) * nx + x]) return false; x += sx; z += sz; e += 2 * dx - 2 * dz; n--; } }
    return true;
  };
  const chain = new Int32Array(8);
  /** Laufrichtung zum Spieler, normiert, in out.x/out.y (Vector2) bzw. out.z falls vorhanden. false = kein Weg */
  function dir(x, z, out) {
    let i = cell(x, z); let ox = 0, oz = 0, ok = false;
    if (i >= 0 && !free[i]) i = snap(i);
    if (i >= 0 && cur[i] < INF) {
      let n = 0, c = i;
      for (; n < 7;) {
        let bk = -1, bd = cur[c]; for (let k = 0; k < 8; k++) if (canStep(c, k) && cur[c + step[k]] < bd) { bd = cur[c + step[k]]; bk = k; }
        if (bk < 0) break; c += step[bk]; chain[n++] = c;
      }
      let g = i; for (let k = n - 1; k >= 0; k--) if (k === 0 || lineFree(i, chain[k])) { g = chain[k]; break; }
      ox = cx(g) - x; oz = cz(g) - z; const l = Math.hypot(ox, oz); if (l > .02) { ox /= l; oz /= l; ok = true; } else { ox = oz = 0; ok = n === 0; }
    }
    out.x = ox; if (out.isVector3 || (out.z !== undefined && out.y !== undefined)) { out.z = oz; } else out.y = oz;
    return ok;
  }

  // ------------------------------------------------------------ A* (selten, z.B. Bosse, Rückzug)
  const gs = new Float32Array(N), from = new Int32Array(N), mark = new Uint32Array(N); let gen = 0;
  const heap = new Int32Array(N), key = new Float32Array(N); let hn = 0;
  const hpush = i => { let k = hn++; while (k) { const p = (k - 1) >> 1; if (key[heap[p]] <= key[i]) break; heap[k] = heap[p]; k = p; } heap[k] = i; };
  const hpop = () => { const r = heap[0], l = heap[--hn]; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= hn) break; if (c + 1 < hn && key[heap[c + 1]] < key[heap[c]]) c++; if (key[heap[c]] >= key[l]) break; heap[k] = heap[c]; k = c; } heap[k] = l; return r; };
  function path(ax, az, bx, bz) {
    const s = snap(cell(ax, az)), t = snap(cell(bx, bz)); if (s < 0 || t < 0) return null;
    gen++; hn = 0; const tx = t % nx, tz = (t / nx) | 0; const H = i => { const dx = Math.abs(i % nx - tx), dz = Math.abs(((i / nx) | 0) - tz); return ST * Math.max(dx, dz) + (SQ - ST) * Math.min(dx, dz); };
    gs[s] = 0; from[s] = -1; mark[s] = gen; key[s] = H(s); hpush(s); let found = false, guard = N * 4;
    while (hn && guard--) {
      const i = hpop(); if (i === t) { found = true; break; }
      for (let k = 0; k < 8; k++) if (canStep(i, k)) {
        const q = i + step[k], g = gs[i] + (k < 4 ? ST : SQ) + pen[q]; if (mark[q] === gen && gs[q] <= g) continue;
        mark[q] = gen; gs[q] = g; from[q] = i; key[q] = g + H(q); if (hn < N) hpush(q);
      }
    }
    if (!found) return null;
    const c = []; for (let i = t; i >= 0; i = from[i]) c.push(i); c.reverse();
    const out = []; let a = 0; while (a < c.length - 1) { let k = c.length - 1; while (k > a + 1 && !lineFree(c[a], c[k])) k--; out.push({ x: cx(c[k]), z: cz(c[k]) }); a = k; }
    if (!out.length) out.push({ x: bx, z: bz }); return out;
  }

  const nav = {
    update, setTarget, dir, path,
    reachable(x, z) { const i = snap(cell(x, z)); return i >= 0 && cur[i] < INF; },
    /** Wegstrecke zum Spieler in Metern (Infinity = unerreichbar) */
    dist(x, z) { const i = snap(cell(x, z)); return i < 0 || cur[i] === INF ? Infinity : cur[i] / ST * C; },
    isFree(x, z) { const i = cell(x, z); return i >= 0 && free[i] === 1; },
    /** nächster begehbarer Punkt */
    nearest(x, z, out) { const i = snap(cell(x, z)); if (i < 0) return false; out.x = cx(i); out.z = cz(i); return true; },
    rebuild() { build(); running = false; wantDirty = true; },
    get version() { return version; }, get computing() { return running; },
    grid: { nx, nz, x0, z0, c: C, free, get dist() { return cur; } },
  };
  build(); level.nav = nav;
  if (level.zones) for (const z of level.zones) if (z.x !== undefined) { const o = {}; for (const r of [0, 3, 5]) { if (nav.nearest(z.x + r, z.z + r, o)) { z.x = o.x; z.z = o.z; break; } } } // Teleportpunkte frei machen
  return nav;
}
