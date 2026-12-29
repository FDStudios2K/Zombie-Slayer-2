// Runden: Menge, Leben, Tempo, Zusammensetzung, Spawnpunkte
import { ROUNDS } from '../../data/rounds.js';
import { ENEMIES } from '../../data/enemies.js';
import { BOSS_RULES } from '../../data/bosses.js';
import { CONFIG, THREAT } from '../../data/config.js';
import { clamp } from './util.js';

export const zombieHp = r => { let h = ROUNDS.hpStart + ROUNDS.hpAdd * (Math.min(r, ROUNDS.hpLinearTo) - 1); for (let i = ROUNDS.hpLinearTo + 1; i <= r; i++) h *= ROUNDS.hpMul; return Math.round(h); };
export const roundCount = r => r <= ROUNDS.count.length ? ROUNDS.count[r - 1] : Math.round(ROUNDS.count[ROUNDS.count.length - 1] + (r - ROUNDS.count.length) * ROUNDS.countGrow);

export function createRounds(S) {
  const rng = S.rng, R = { enabled: true, queue: 0, extraMul: 1, timer: 0, spawnT: 0, roundT: 0, pressure: 0 };
  const evR = { n: 0, boss: null };
  let hpCache = 150, hpRound = 0;
  R.hp = r => { if (r !== hpRound) { hpRound = r; hpCache = zombieHp(r); } return hpCache; };
  let mix = ROUNDS.tempo[0].mix;
  const setMix = r => { for (const t of ROUNDS.tempo) if (r >= t.from) mix = t.mix; };
  R.tempo = () => { let x = rng(); for (let i = 0; i < 4; i++) { x -= mix[i]; if (x <= 0) return i; } return 3; };

  // ---------- Spawnpunkte: erreichbar, nicht zu nah, gern im Rücken ----------
  const score = [], cand = [];
  R.pickSpawn = (noWindow = false, min = 7) => {
    const p = S.player, L = S.level.spawns || []; cand.length = 0; score.length = 0; let sum = 0;
    for (let i = 0; i < L.length; i++) {
      const s = L[i]; if (noWindow && s.type === 'window') continue; const q = s.inside || s.pos; if (!S.nav.reachable(q.x, q.z)) continue;
      const d = Math.hypot(q.x - p.pos.x, q.z - p.pos.z); if (d < min && s.type !== 'window' || d < 2) continue; const path = S.nav.dist ? S.nav.dist(q.x, q.z) : d; if (path > 60) continue;
      let w = 1 / (1 + Math.pow((path - 13) / 11, 2)); if (s.type === 'window') w *= 1.5; if (s.last !== undefined && S.time - s.last < 3) w *= 0.25; if (noWindow && S.col.circleFree && !S.col.circleFree(q.x, q.z, 0.45)) w *= 0.3; cand.push(s); score.push(w); sum += w;
    }
    if (!cand.length) { for (const s of L) if (!(noWindow && s.type === 'window') && S.nav.reachable((s.inside || s.pos).x, (s.inside || s.pos).z)) return s; return null; }
    S.safe.x = p.pos.x; S.safe.z = p.pos.z; let x = rng() * sum; for (let i = 0; i < cand.length; i++) { x -= score[i]; if (x <= 0) { cand[i].last = S.time; return cand[i]; } } return cand[cand.length - 1];
  };
  R.spawnOne = (id, o = {}) => {
    const def = S.enemySys.def(id); if (!def) return null; if (def.family === 'boss') return S.bossSys.spawn(id);
    const at = R.pickSpawn(def.family === 'mutant'); if (!at) { if (!o.force) return null; const a = rng() * 6.28; return S.enemySys.spawn(id, { x: S.player.pos.x + Math.cos(a) * 7, z: S.player.pos.z + Math.sin(a) * 7, rise: true, ...o }); }
    return S.enemySys.spawn(id, { at, ...o });
  };
  // Verstärkung (Schichtleiter, Bosse, Mission)
  R.reinforce = (type, n, any = false) => { let c = 0; for (let i = 0; i < n; i++) S.after(i * 0.22, () => { if (!S.ended && S.enemies.length < S.maxAlive + 4) R.spawnOne(type || R.pickType(), { extra: true }); c++; }); };

  // ---------- Zusammensetzung ----------
  const typeIds = Object.keys(ENEMIES), alive = id => { let n = 0; for (const e of S.enemies) if (e.type === id) n++; return n; };
  const pickFrom = fam => { const r = S.round; let sum = 0; const w = []; for (const id of typeIds) { const d = ENEMIES[id], s = d.spawn; if (!s || d.family !== fam || r < s.from || fam === 'zombie' && id === 'z_arbeiter' || alive(id) >= s.max) { w.push(0); continue; } const v = s.weight + s.grow * (r - s.from); w.push(v); sum += v; } if (!sum) return null; let x = rng() * sum; for (let i = 0; i < w.length; i++) { x -= w[i]; if (w[i] && x <= 0) return typeIds[i]; } return null; };
  R.pickType = () => {
    const r = S.round, T = 1 + S.threatK * THREAT.special, M = ROUNDS.mutants, X = ROUNDS.specials;
    if (r >= M.from) { let n = 0; for (const e of S.enemies) if (e.def.family === 'mutant' && !e.clone) n++; const lim = Math.min(M.aliveMax, M.alive + M.aliveGrow * (r - M.from)); if (n < lim && rng() < Math.min(M.max, (M.share + M.grow * (r - M.from)) * T)) { const id = pickFrom('mutant'); if (id) return id; } }
    if (r >= X.from || r >= 2) { const share = r < X.from ? 0.07 : Math.min(X.max, (X.share + X.grow * (r - X.from)) * T); if (rng() < share) { const id = pickFrom('zombie'); if (id) return id; } }
    return 'z_arbeiter';
  };

  // ---------- Ablauf ----------
  R.begin = () => { S.state = 'pause'; R.timer = ROUNDS.firstPause; setMix(S.round); };
  R.isBoss = r => r % BOSS_RULES.every === 0;
  function start() {
    const n = S.round; setMix(n); S.state = 'wave'; R.roundT = 0; R.queue = roundCount(n); const boss = R.isBoss(n) ? S.bossSys.pick(n) : null; if (boss) R.queue = Math.round(R.queue * BOSS_RULES.addsShare);
    R.spawnT = 0.5; evR.n = n; evR.boss = boss; S.emit('roundStart', evR); S.powerups.newRound(); S.stations.newRound(); S.loot.scatter();
    if (boss) { const two = n >= BOSS_RULES.doubleFrom; S.after(3, () => { if (S.ended) return; S.bossSys.spawn(boss, { hpMul: two ? BOSS_RULES.doubleHp : 1 }); if (two) S.after(6, () => { if (!S.ended) S.bossSys.spawn(S.bossSys.pick(n + BOSS_RULES.every * 2), { hpMul: BOSS_RULES.doubleHp }); }); }); R.bossPending = 3.2 + (two ? 6 : 0); } else R.bossPending = 0;
  }
  function finish() {
    const M = CONFIG.money; S.state = 'pause'; R.timer = ROUNDS.pause; S.money += M.round + M.roundGrow * S.round; evR.n = S.round; S.emit('roundEnd', evR);
    const p = S.player; if (!p.down) { p.addArmor(p.maxArmor * 0.2); } p.revUsed = 0; S.quest && S.quest.roundEnd && S.quest.roundEnd(); S.extraction.roundEnd(); S.round++; refillGrenades();
  }
  function refillGrenades() { S.weapons.roundRefill && S.weapons.roundRefill(); }
  R.jump = n => { S.enemySys.clear(); S.bosses.length = 0; S.boss = null; S.round = Math.max(1, n | 0); S.state = 'pause'; R.timer = 1.5; R.queue = 0; };
  const counted = () => { let n = 0; for (const e of S.enemies) if (e.count) n++; return n; };
  R.onKill = (e, o) => {
    if (S.state !== 'wave' || e.boss && S.bosses.length) return; if (R.queue <= 0 && R.bossPending <= 0 && !S.bosses.length && counted() === 0 && o.src !== 'nuke' && R.enabled) S.slowmo(CONFIG.feel.lastKillSlow, CONFIG.feel.lastKillTime);
  };
  R.interval = () => Math.max(ROUNDS.spawn.min, ROUNDS.spawn.start * Math.pow(ROUNDS.spawn.mul, S.round - 1)) * R.extraMul * S.diff.spawn;

  const cap = () => S.sandbox ? S.maxAlive : Math.min(S.maxAlive, CONFIG.limits.aliveByRound[0] + CONFIG.limits.aliveByRound[1] * S.round);
  R.update = dt => {
    if (!R.enabled) { S.left = S.enemies.length; return; }
    if (S.state === 'pause') { S.left = 0; if (S.player.down) return; R.timer -= dt; if (R.timer <= 0) start(); else if (R.pressure > 0) pressureSpawn(dt); return; }
    R.roundT += dt; if (R.bossPending > 0) R.bossPending -= dt; if (R.pressure > 0) pressureSpawn(dt);
    const c = counted(); S.left = R.queue + c + S.bosses.length;
    if (R.queue > 0) { R.spawnT -= dt; if (R.spawnT <= 0) { if (S.enemies.length < cap()) { const n = 1 + (rng() < ROUNDS.spawn.group ? rng.int(1, 3) : 0); for (let i = 0; i < n && R.queue > 0 && S.enemies.length < cap(); i++) if (R.spawnOne(R.pickType())) R.queue--; } R.spawnT = R.interval() * (0.75 + rng() * 0.5); } }
    else if (c <= ROUNDS.lastRush && !S.bosses.length) { for (const e of S.enemies) if (e.count && !e.crawler && e.speed0 < 3.4 && e.t > 25) e.speed0 = 3.4; }
    if (R.queue <= 0 && c === 0 && !S.bosses.length && R.bossPending <= 0 && !S.player.down) finish();
  };
  // Dauerdruck während Verteidigung und Extraktion (zählt nicht zur Runde)
  let pT = 0; function pressureSpawn(dt) { pT -= dt; if (pT > 0) return; pT = Math.max(0.35, R.interval()) * R.pressure * 2; if (S.enemies.length < cap() * 0.95) R.spawnOne(R.pickType(), { extra: true, tempo: Math.max(1, R.tempo()) }); }
  return R;
}
