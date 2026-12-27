// Ärmelabzeichen an der echten Figur: gewölbter Aufnäher am linken Oberarm. applyBadge(actor, cfg) nach jedem customize(); null-sicher.
import * as THREE from '../../vendor/three.module.js';
import { badgeCanvas } from './icons.js';
// Lage in der Ruhepose (T-Pose, +X = Arm hinaus, +Y = später Außenseite): x = Abstand vom Schultergelenk, y = Achse, r = Armradius, t = Drehung nach vorn (rad)
const FIT = { p_soldat: { x: .108, y: 0, z: 0, r: .088, t: .2 }, p_einsatz: { x: .118, y: 0, z: 0, r: .073, t: .2 } }, worn = new WeakMap(), SIZE = .078;
function patch({ x, y, z, r, t }) {
  const g = new THREE.PlaneGeometry(SIZE, SIZE, 8, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = p.getX(i) / r - t, v = p.getY(i); p.setXYZ(i, x - v, y + Math.cos(a) * r, z - Math.sin(a) * r); }
  g.computeVertexNormals(); return g;
}
export function applyBadge(actor, cfg) {
  if (!actor || !actor.attach) return; const b = cfg.badge || { id: 'keins' }, key = b.id + b.color, old = worn.get(actor); if (old?.key === key) return;
  if (old) { actor.detachGear?.(old.mesh); old.mesh.geometry.dispose(); old.mesh.material.map.dispose(); old.mesh.material.dispose(); worn.delete(actor); }
  if (!b.id || b.id === 'keins') return;
  const t = new THREE.CanvasTexture(badgeCanvas(b, 256)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const mesh = new THREE.Mesh(patch(FIT[cfg.char] || FIT.p_soldat), new THREE.MeshStandardMaterial({ map: t, roughness: .9, alphaTest: .5, side: THREE.DoubleSide }));
  mesh.name = 'abzeichen'; mesh.frustumCulled = false; mesh.receiveShadow = true; actor.attach('upperArmL', mesh); worn.set(actor, { key, mesh });
}
