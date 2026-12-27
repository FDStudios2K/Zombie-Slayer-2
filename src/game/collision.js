// Kollision auf der Bodenebene. Keine three-Abhängigkeit, läuft headless in node.
// Körper: gedrehte Boxen und Kreise in einem 2-m-Raster. Keine Allokationen in moveCircle/raycast/los.
const CELL = 2;
export const BULLET_H = 1.2;   // Schusshöhe
export const EYE_H = 1.5;      // Sichthöhe

// ---------------------------------------------------------------- Kartendaten -> Körper
/** Wand in Stücke zerlegen. Liefert [{x0,z0,x1,z1 (Mittellinie), h, t, style, from, kind:'wall'|'sill'|'lintel', ref}] */
export function wallPieces(map) {
  const out = [];
  map.walls.forEach((w, wi) => {
    const ax = w.a[0], az = w.a[1], horiz = Math.abs(w.b[0] - ax) > Math.abs(w.b[1] - az);
    const len = horiz ? w.b[0] - ax : w.b[1] - az;
    const ops = [];
    const add = (o, kind) => {
      const on = horiz ? Math.abs(o.z - az) < .05 && o.x > ax && o.x < w.b[0] : Math.abs(o.x - ax) < .05 && o.z > az && o.z < w.b[1];
      if (on) ops.push({ c: horiz ? o.x - ax : o.z - az, w: o.w, h: o.h, sill: o.sill || 0, kind, id: o.id });
    };
    for (const d of map.doors) if ((d.axis === 'x') === horiz) add(d, 'door');
    for (const o of map.windows) if ((Math.abs(Math.sin(o.yaw)) < .5) === horiz) add(o, 'window');
    ops.sort((p, q) => p.c - q.c);
    const piece = (s, e, y0, y1, kind, ref) => {
      if (e - s < .01 || y1 - y0 < .01) return;
      const ea = s < .01 && kind === 'wall' ? w.t / 4 : 0, eb = e > len - .01 && kind === 'wall' ? w.t / 4 : 0; s -= ea; e += eb; // Ecken schließen
      out.push({ wall: wi, x0: horiz ? ax + s : ax, z0: horiz ? az : az + s, x1: horiz ? ax + e : ax, z1: horiz ? az : az + e, y0, y1, h: w.h, t: w.t, style: w.style, kind, ref: ref || null, horiz });
    };
    let s = 0;
    for (const o of ops) {
      piece(s, o.c - o.w / 2, 0, w.h, 'wall');
      if (o.sill) piece(o.c - o.w / 2, o.c + o.w / 2, 0, o.sill, 'sill', o.id);
      piece(o.c - o.w / 2, o.c + o.w / 2, o.h, w.h, 'lintel', o.id);
      s = o.c + o.w / 2;
    }
    piece(s, len, 0, w.h, 'wall');
  });
  return out;
}

const STYLE_MAT = { zaun: 'metal', fliesen: 'tile' };
/** Alle festen Körper der Karte: {type:'box'|'circle', x,z,hw,hd,c,s,r,h,rayH,mat,ref,doorId,windowId,on} */
export function mapSolids(map) {
  const out = [];
  const box = (x, z, w, d, yaw, h, mat, extra) => out.push(Object.assign({ type: 'box', x, z, hw: w / 2, hd: d / 2, c: Math.cos(yaw), s: Math.sin(yaw), r: Math.hypot(w, d) / 2, h, rayH: h, mat, ref: null, doorId: null, windowId: null, soft: false, on: true }, extra));
  const circle = (x, z, r, h, mat, extra) => out.push(Object.assign({ type: 'circle', x, z, hw: r, hd: r, c: 1, s: 0, r, h, rayH: h, mat, ref: null, doorId: null, windowId: null, soft: false, on: true }, extra));
  for (const p of wallPieces(map)) {
    if (p.kind === 'lintel') continue;
    const cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2;
    const l = Math.abs(p.x1 - p.x0) + Math.abs(p.z1 - p.z0);
    box(cx, cz, p.horiz ? l : p.t, p.horiz ? p.t : l, 0, p.y1, STYLE_MAT[p.style] || 'concrete',
      { ref: 'wall', windowId: p.kind === 'sill' ? p.ref : null, rayH: p.style === 'zaun' ? .4 : p.y1 });
  }
  for (const d of map.doors) box(d.x, d.z, d.axis === 'x' ? d.w : .3, d.axis === 'x' ? .3 : d.w, 0, d.h, 'metal', { ref: 'door', doorId: d.id, rayH: d.kind === 'gitter' ? .4 : d.h });
  for (const p of map.pools || []) { const r = p.rect; box((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, r[2] - r[0], r[3] - r[1], 0, p.rail, 'water', { ref: p.id, pool: true }); }
  for (const s of map.stations) if (s.solid) box(s.x, s.z, s.solid[0], s.solid[1], s.yaw, s.solid[2], 'metal', { ref: s.id });
  for (const p of map.props) {
    const t = map.propTypes[p.k]; if (!t || t.col === false) continue;
    const r = p.r || 0, sc = p.s || 1, c = Math.cos(r), s = Math.sin(r);
    for (const b of t.boxes || []) box(p.x + (b[0] * c + b[1] * s) * sc, p.z + (-b[0] * s + b[1] * c) * sc, b[2] * sc, b[3] * sc, r, b[4] * sc, t.mat, { ref: p.k, soft: !!t.soft });
    for (const b of t.circles || []) circle(p.x + (b[0] * c + b[1] * s) * sc, p.z + (-b[0] * s + b[1] * c) * sc, b[2] * sc, b[3] * sc, t.mat, { ref: p.k, soft: !!t.soft });
  }
  return out;
}

/** Sichtblocker [x1,z1,x2,z2,h,doorId?] für Sichtpolygon/Schatten. */
export function mapSegments(map) {
  const segs = [];
  for (const p of wallPieces(map)) if (p.kind === 'wall' && p.style !== 'zaun') segs.push([p.x0, p.z0, p.x1, p.z1, p.y1]);
  for (const d of map.doors) if (d.kind !== 'gitter') segs.push(d.axis === 'x' ? [d.x - d.w / 2, d.z, d.x + d.w / 2, d.z, d.h, d.id] : [d.x, d.z - d.w / 2, d.x, d.z + d.w / 2, d.h, d.id]);
  for (const b of mapSolids(map)) {
    if (b.ref === 'wall' || b.ref === 'door' || b.pool || b.rayH < 1.6) continue;
    if (b.type === 'circle') {
      let px = b.x + b.r * .85, pz = b.z;
      for (let i = 1; i <= 8; i++) { const a = i * Math.PI / 4, x = b.x + Math.cos(a) * b.r * .85, z = b.z + Math.sin(a) * b.r * .85; segs.push([px, pz, x, z, b.h]); px = x; pz = z; }
    } else {
      const hw = Math.max(.02, b.hw - .1), hd = Math.max(.02, b.hd - .1), P = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([x, z]) => [b.x + x * b.c + z * b.s, b.z - x * b.s + z * b.c]);
      for (let i = 0; i < 4; i++) { const q = P[(i + 1) % 4]; segs.push([P[i][0], P[i][1], q[0], q[1], b.h]); }
    }
  }
  return segs;
}

const P3 = o => ({ x: o.x, y: 0, z: o.z });
/** Stationen der Karte + je Tür eine Station type 'door' */
export function mapStations(map) {
  const out = map.stations.map(s => ({ ...s, pos: P3(s) }));
  for (const d of map.doors) out.push({ id: 'st_' + d.id, type: 'door', door: d.id, cost: d.cost, power: !!d.power, label: d.name, links: d.links, x: d.x, z: d.z, pos: P3(d), yaw: d.axis === 'x' ? 0 : Math.PI / 2 });
  return out;
}
/** Zonenliste mit Zugriff per id: zones.hof.{x,z} (freier Punkt nahe der Mitte setzt createNav/level nach) */
export function mapZones(map) {
  const L = map.zones.map(z => { const r = z.rects[0]; return { ...z, x: (r[0] + r[2]) / 2, z: (r[1] + r[3]) / 2 }; });
  for (const z of L) L[z.id] = z; return L;
}
export const mapQuestSpots = map => map.questSpots.map((q, i) => ({ id: 'q' + i + '_' + q.part, ...q, pos: P3(q) }));
export const mapExtracts = map => map.extracts.map(e => ({ type: e.id, ...e, pos: P3(e) }));

/** Schlanker Level-Ersatz ohne Grafik (node-Tests, GAME headless). Gleiche Felder wie level.js, soweit logisch. */
export function createHeadlessLevel(map) {
  const level = {
    map, id: map.id, power: 0, solids: mapSolids(map), segments: mapSegments(map), doors: {}, barricades: {},
    stations: mapStations(map), extracts: mapExtracts(map), questSpots: mapQuestSpots(map), lights: map.lights, bounds: map.bounds,
    playerSpawn: map.playerSpawn, spawns: mapSpawns(map), traps: map.stations.filter(s => s.type === 'trap'),
    zones: mapZones(map), zoneAt: makeZoneAt(map), materialAt: makeMaterialAt(map),
    col: null, nav: null, setPower(v) { level.power = v; }, update() {}, setCutaway() {}, setStation() {},
    openDoor(id) { return openDoorLogic(level, id); }, isDoorOpen: id => !!level.doors[id]?.open, setBarricade(id, n) { level.barricades[id] = n; }, dispose() {},
  };
  for (const d of map.doors) level.doors[d.id] = { ...d, open: false };
  for (const w of map.windows) level.barricades[w.id] = 5;
  return level;
}
/** Gemeinsame Türlogik: Körper abschalten, Segment entfernen, Navigation neu. */
export function openDoorLogic(level, id) {
  const d = level.doors[id]; if (!d || d.open) return false;
  d.open = true;
  for (const b of level.solids) if (b.doorId === id) b.on = false;
  for (let i = level.segments.length - 1; i >= 0; i--) if (level.segments[i][5] === id) level.segments.splice(i, 1);
  level.segmentsVersion = (level.segmentsVersion || 0) + 1;
  if (level.nav) level.nav.rebuild();
  return true;
}
/** Fenster + sonstige Spawns in einer Liste. pos = Erscheinen, inside = Punkt nach dem Klettern. */
export function mapSpawns(map) {
  const out = [];
  for (const w of map.windows) {
    const dx = Math.sin(w.yaw), dz = Math.cos(w.yaw), P = k => ({ x: w.x + dx * k, y: 0, z: w.z + dz * k });
    out.push({ id: w.id, type: 'window', pos: P(-2.6), outside: P(-.75), window: P(0), inside: P(.95), sill: w.sill, yaw: w.yaw, zone: w.zone, barricade: w.id });
  }
  for (const s of map.spawns) {
    const k = s.type === 'vent' ? .5 : 0, dx = Math.sin(s.yaw), dz = Math.cos(s.yaw);
    out.push({ id: s.id, type: s.type, pos: { x: s.x, y: 0, z: s.z }, inside: { x: s.x + dx * k, y: 0, z: s.z + dz * k }, yaw: s.yaw, zone: s.zone });
  }
  return out;
}
export function makeZoneAt(map) {
  const L = []; for (const z of map.zones) for (const r of z.rects) L.push(r[0], r[1], r[2], r[3], z.id);
  return (x, z) => { for (let i = 0; i < L.length; i += 5) if (x >= L[i] && z >= L[i + 1] && x <= L[i + 2] && z <= L[i + 3]) return L[i + 4]; return null; };
}
export function makeMaterialAt(map) {
  const F = map.floors, P = map.pools || [];
  return (x, z) => {
    for (let i = 0; i < P.length; i++) { const r = P[i].rect; if (x > r[0] && z > r[1] && x < r[2] && z < r[3]) return 'water'; }
    for (let i = F.length - 1; i >= 0; i--) { const r = F[i].rect; if (x >= r[0] && z >= r[1] && x <= r[2] && z <= r[3]) return F[i].step; }
    return 'dirt';
  };
}

// ---------------------------------------------------------------- Abfragen
export function createCollision(level) {
  const S = level.solids, b = level.bounds || level.map.bounds;
  const x0 = b.x0 - 6, z0 = b.z0 - 6, nx = Math.ceil((b.x1 - b.x0 + 12) / CELL), nz = Math.ceil((b.z1 - b.z0 + 12) / CELL);
  const cells = Array.from({ length: nx * nz }, () => []);
  S.forEach((o, i) => {
    const ex = o.type === 'circle' ? o.r : Math.abs(o.hw * o.c) + Math.abs(o.hd * o.s), ez = o.type === 'circle' ? o.r : Math.abs(o.hw * o.s) + Math.abs(o.hd * o.c);
    const i0 = Math.max(0, Math.floor((o.x - ex - x0) / CELL)), i1 = Math.min(nx - 1, Math.floor((o.x + ex - x0) / CELL));
    const j0 = Math.max(0, Math.floor((o.z - ez - z0) / CELL)), j1 = Math.min(nz - 1, Math.floor((o.z + ez - z0) / CELL));
    for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) cells[j * nx + k].push(i);
  });
  const stamp = new Uint32Array(S.length); let tick = 1;
  const ci = v => Math.max(0, Math.min(nx - 1, Math.floor((v - x0) / CELL))), cj = v => Math.max(0, Math.min(nz - 1, Math.floor((v - z0) / CELL)));

  // Kreis aus einem Körper schieben; true bei Berührung
  let nX = 0, nZ = 0;
  function push(o, pos, r) {
    const dx = pos.x - o.x, dz = pos.z - o.z;
    if (o.type === 'circle') {
      const R = o.r + r, d2 = dx * dx + dz * dz; if (d2 >= R * R) return false;
      const d = Math.sqrt(d2); if (d < 1e-5) { pos.x += R; nX = 1; nZ = 0; return true; }
      nX = dx / d; nZ = dz / d; pos.x = o.x + nX * R; pos.z = o.z + nZ * R; return true;
    }
    if (dx * dx + dz * dz > (o.r + r) * (o.r + r)) return false;
    const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;            // Welt -> lokal
    const qx = lx < -o.hw ? -o.hw : lx > o.hw ? o.hw : lx, qz = lz < -o.hd ? -o.hd : lz > o.hd ? o.hd : lz;
    let ex = lx - qx, ez = lz - qz, d2 = ex * ex + ez * ez, px, pz;
    if (d2 > 1e-9) {
      if (d2 >= r * r) return false;
      const d = Math.sqrt(d2); ex /= d; ez /= d; px = qx + ex * r; pz = qz + ez * r;
    } else {                                                             // Mittelpunkt steckt im Körper
      const ax = o.hw - Math.abs(lx), az = o.hd - Math.abs(lz); px = lx; pz = lz; ex = ez = 0;
      if (ax < az) { ex = lx < 0 ? -1 : 1; px = ex * (o.hw + r); } else { ez = lz < 0 ? -1 : 1; pz = ez * (o.hd + r); }
    }
    pos.x = o.x + px * o.c + pz * o.s; pos.z = o.z - px * o.s + pz * o.c;
    nX = ex * o.c + ez * o.s; nZ = -ex * o.s + ez * o.c; return true;
  }
  function resolve(pos, r) {
    let hit = false;
    for (let it = 0; it < 4; it++) {
      let any = false; tick++;
      const i0 = ci(pos.x - r), i1 = ci(pos.x + r), j0 = cj(pos.z - r), j1 = cj(pos.z + r);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const L = cells[j * nx + i];
        for (let k = 0; k < L.length; k++) { const id = L[k]; if (stamp[id] === tick) continue; stamp[id] = tick; const o = S[id]; if (o.on && push(o, pos, r)) any = hit = true; }
      }
      if (!any) break;
    }
    const X0 = b.x0 + r, X1 = b.x1 - r, Z0 = b.z0 + r, Z1 = b.z1 - r;
    if (pos.x < X0) pos.x = X0; else if (pos.x > X1) pos.x = X1; if (pos.z < Z0) pos.z = Z0; else if (pos.z > Z1) pos.z = Z1;
    return hit;
  }
  // Ergebnisring, damit nichts allokiert wird (Ergebnis bleibt für 128 weitere Aufrufe gültig)
  const ring = Array.from({ length: 128 }, () => ({ t: 0, x: 0, z: 0, nx: 0, nz: 0, mat: '', ref: null, solid: null })); let ri = 0;
  let hT = 0, hNX = 0, hNZ = 0, hO = null;
  function rayOne(o, x, z, dx, dz) {
    const ox = x - o.x, oz = z - o.z;
    if (o.type === 'circle') {
      const B = ox * dx + oz * dz, C = ox * ox + oz * oz - o.r * o.r; if (C <= 0) return; const D = B * B - C; if (D < 0) return;
      const t = -B - Math.sqrt(D); if (t < 0 || t >= hT) return; hT = t; hO = o; hNX = (ox + dx * t) / o.r; hNZ = (oz + dz * t) / o.r; return;
    }
    const lx = ox * o.c - oz * o.s, lz = ox * o.s + oz * o.c, vx = dx * o.c - dz * o.s, vz = dx * o.s + dz * o.c;
    let t0 = -Infinity, t1 = Infinity, ax = 0, sg = 1;
    if (Math.abs(vx) < 1e-9) { if (Math.abs(lx) > o.hw) return; } else { let a = (-o.hw - lx) / vx, c = (o.hw - lx) / vx, s = -1; if (a > c) { const q = a; a = c; c = q; s = 1; } t0 = a; t1 = c; ax = 0; sg = s; }
    if (Math.abs(vz) < 1e-9) { if (Math.abs(lz) > o.hd) return; } else { let a = (-o.hd - lz) / vz, c = (o.hd - lz) / vz, s = -1; if (a > c) { const q = a; a = c; c = q; s = 1; } if (a > t0) { t0 = a; ax = 1; sg = s; } if (c < t1) t1 = c; }
    if (t0 > t1 || t0 < 0 || t0 >= hT) return;                            // Start im Körper zählt nicht
    hT = t0; hO = o; const nxl = ax === 0 ? sg : 0, nzl = ax === 1 ? sg : 0; hNX = nxl * o.c + nzl * o.s; hNZ = -nxl * o.s + nzl * o.c;
  }
  function march(x, z, dx, dz, max, h, any) {
    hT = max; hO = null; tick++;
    let i = Math.floor((x - x0) / CELL), j = Math.floor((z - z0) / CELL);
    const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1, ix = Math.abs(dx) < 1e-9 ? Infinity : CELL / Math.abs(dx), iz = Math.abs(dz) < 1e-9 ? Infinity : CELL / Math.abs(dz);
    let tx = ix === Infinity ? Infinity : (x0 + (i + (si > 0 ? 1 : 0)) * CELL - x) / dx, tz = iz === Infinity ? Infinity : (z0 + (j + (sj > 0 ? 1 : 0)) * CELL - z) / dz, t = 0;
    while (t <= hT) {
      if (i >= 0 && j >= 0 && i < nx && j < nz) {
        const L = cells[j * nx + i];
        for (let k = 0; k < L.length; k++) { const id = L[k]; if (stamp[id] === tick) continue; stamp[id] = tick; const o = S[id]; if (o.on && o.rayH >= h) { rayOne(o, x, z, dx, dz); if (any && hO) return true; } }
      } else if ((i < 0 && si < 0) || (i >= nx && si > 0) || (j < 0 && sj < 0) || (j >= nz && sj > 0)) break;
      if (tx < tz) { t = tx; tx += ix; i += si; } else { t = tz; tz += iz; j += sj; }
    }
    return hO !== null;
  }
  return {
    /** bewegt pos {x,z} um dx,dz mit Gleiten; true bei Berührung */
    moveCircle(pos, r, dx, dz) {
      const L = Math.hypot(dx, dz), n = Math.max(1, Math.min(400, Math.ceil(L / Math.max(.08, r * .6)))); let hit = false;
      for (let i = 0; i < n; i++) { pos.x += dx / n; pos.z += dz / n; if (resolve(pos, r)) hit = true; }
      return hit;
    },
    /** Strahl; h = Höhe des Strahls (Körper niedriger als h werden überflogen) */
    raycast(x, z, dx, dz, max = 100, h = BULLET_H) {
      const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      if (!march(x, z, dx, dz, max, h, false)) return null;
      const R = ring[ri]; ri = (ri + 1) & 127;
      R.t = hT; R.x = x + dx * hT; R.z = z + dz * hT; R.nx = hNX; R.nz = hNZ; R.mat = hO.mat; R.ref = hO.doorId || hO.ref; R.solid = hO; return R;
    },
    los(x1, z1, x2, z2, h = EYE_H) {
      const dx = x2 - x1, dz = z2 - z1, l = Math.hypot(dx, dz); if (l < 1e-4) return true;
      return !march(x1, z1, dx / l, dz / l, l - 1e-3, h, true);
    },
    circleFree(x, z, r) {
      if (x < b.x0 + r || x > b.x1 - r || z < b.z0 + r || z > b.z1 - r) return false;
      tick++; const i0 = ci(x - r), i1 = ci(x + r), j0 = cj(z - r), j1 = cj(z + r);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const L = cells[j * nx + i];
        for (let k = 0; k < L.length; k++) {
          const id = L[k]; if (stamp[id] === tick) continue; stamp[id] = tick; const o = S[id]; if (!o.on) continue;
          const dx = x - o.x, dz = z - o.z;
          if (o.type === 'circle') { if (dx * dx + dz * dz < (o.r + r) * (o.r + r)) return false; continue; }
          const ex = Math.max(0, Math.abs(dx * o.c - dz * o.s) - o.hw), ez = Math.max(0, Math.abs(dx * o.s + dz * o.c) - o.hd);
          if (ex * ex + ez * ez < r * r) return false;
        }
      }
      return true;
    },
    solids: S,
  };
}
