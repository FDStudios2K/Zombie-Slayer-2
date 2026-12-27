// Verfolgerkamera: weiches Folgen, Vorausblick in Zielrichtung, Erschütterung, Rückstoß-Impuls, Menü-Modus.
import * as THREE from '../../vendor/three.module.js';
export const CAM = { pitch: 55, dist: 13.8, distPhone: 12.4, fov: 40, lead: 2.3, followTime: 0.16, leadTime: 0.42 };
const TMP = new THREE.Vector3(), HIT = new THREE.Vector3();
function damp(cur, vel, tgt, time, dt) { // kritisch gedämpfte Feder; vel ist ein Vector3-Zustand
  const w = 2 / time, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  for (const k of ['x', 'y', 'z']) { const c = cur[k] - tgt[k], t = (vel[k] + w * c) * dt; vel[k] = (vel[k] - w * t) * e; cur[k] = tgt[k] + (c + t) * e; }
}
const noise = (t, s) => Math.sin(t * 31.7 + s) * 0.5 + Math.sin(t * 47.3 + s * 2.1) * 0.35 + Math.sin(t * 73.1 + s * 3.7) * 0.15;
export function createCamera(ctx) {
  const { G } = ctx, cam = G.camera; cam.near = 1; cam.far = 90; cam.layers.enable(1);
  const pos = new THREE.Vector3(), pv = new THREE.Vector3(), lead = new THREE.Vector3(), lv = new THREE.Vector3(), lt = new THREE.Vector3(), kick = new THREE.Vector3(), kv = new THREE.Vector3(), look = new THREE.Vector3();
  let trauma = 0, time = 0, menu = null, dist = CAM.dist, zoom = 1, first = true, free = false; const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), nd = new THREE.Vector2();
  const api = {
    config: CAM, focus: pos, get trauma() { return trauma; },
    follow(p, aim, dt) {
      if (first) { pos.copy(p); first = false; }
      damp(pos, pv, p, CAM.followTime, dt); if (aim) lt.set(aim.x, 0, aim.z).multiplyScalar(CAM.lead); else lt.set(0, 0, 0); damp(lead, lv, lt, CAM.leadTime, dt);
    },
    snap(p) { pos.copy(p); pv.set(0, 0, 0); lead.set(0, 0, 0); first = false; },
    shake(s) { trauma = Math.min(1, trauma + s); },
    kick(dx, dz, s = 1) { kv.x += dx * s * 1.6; kv.z += dz * s * 1.6; },
    zoom(z) { zoom = z; },
    /** menuMode({pos,target,fov}) oder menuMode(false) */
    menuMode(o) { menu = o || null; },
    freeMode(v) { free = !!v; },                                   // Sandbox: Kamera wird von außen gesetzt
    screenToGround(px, py, out, y = 0) {
      const r = ctx.canvas.getBoundingClientRect(); nd.set((px - r.left) / r.width * 2 - 1, 1 - (py - r.top) / r.height * 2); ray.setFromCamera(nd, cam); plane.constant = -y;
      const hit = ray.ray.intersectPlane(plane, HIT); if (!hit) return null; out.x = hit.x; out.y = hit.y; out.z = hit.z; return out;
    },
    update(dt) {
      time += dt; trauma = Math.max(0, trauma - dt * 1.5);
      if (free) { cam.updateMatrixWorld(); return; }
      if (menu) { cam.position.copy(menu.pos); cam.fov = menu.fov || 35; look.copy(menu.target); cam.up.set(0, 1, 0); cam.lookAt(look); cam.near = 0.1; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return; }
      kv.addScaledVector(kick, -260 * dt); kv.multiplyScalar(Math.exp(-20 * dt)); kick.addScaledVector(kv, dt);
      const a = CAM.pitch * Math.PI / 180, asp = cam.aspect || 1.78; dist = (innerHeight < 520 ? CAM.distPhone : CAM.dist) * zoom * (asp < 1.6 ? Math.min(1.6, 1.6 / asp) : 1);
      look.copy(pos).add(lead).add(kick); const s = trauma * trauma, nx = noise(time, 0) * s, ny = noise(time, 11) * s, nr = noise(time, 23) * s; look.x += nx * 0.42; look.z += ny * 0.42;
      cam.near = 1; cam.fov = CAM.fov + kick.length() * 0.8; cam.position.set(look.x, look.y + Math.sin(a) * dist + ny * 0.25, look.z + Math.cos(a) * dist);
      TMP.copy(look); TMP.y += 0.6; cam.up.set(0, 1, 0); cam.lookAt(TMP); cam.rotateZ(nr * 0.03); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    },
    reset() { first = true; trauma = 0; kick.set(0, 0, 0); kv.set(0, 0, 0); },
  };
  return api;
}
