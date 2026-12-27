// Ärmelabzeichen an der echten Figur: gewölbter Aufnäher am linken Oberarm. applyBadge(actor, cfg) nach jedem customize(); null-sicher.
import * as THREE from '../../vendor/three.module.js';
import { badgeCanvas } from './icons.js';
// h = abgetastete Oberfläche des Ärmels, 7 x 7 Punkte in mm (Reihen den Arm entlang nach innen, Spalten von hinten nach vorn), für Ärmel mit Tasche
// Lage in der Ruhepose (T-Pose, +X = Arm hinaus, +Y = später Außenseite): x = Abstand vom Schultergelenk, y = Achse, r = Armradius, t = Drehung nach vorn (rad)
const FIT = { p_soldat: { x: .108, y: 0, z: 0, r: .088, t: .2 }, p_einsatz: { x: .09, t: 0, h: [23, 27, 33, 34, 33, 28, 23, 23, 27, 32, 36, 35, 30, 24, 23, 27, 32, 37, 36, 30, 24, 22, 27, 32, 34, 33, 27, 22, 22, 26, 32, 32, 29, 25, 20, 21, 26, 31, 31, 28, 24, 19, 20, 24, 29, 30, 28, 23, 18] } }, worn = new WeakMap(), SIZE = .078;
function patch({ x, y, z, r, t, h }) {
  if (h) {
    const g = new THREE.PlaneGeometry(SIZE, SIZE, 6, 6), p = g.attributes.position, c = Math.cos(t), s = Math.sin(t);
    for (let i = 0; i < p.count; i++) { const w = -p.getX(i), v = p.getY(i), d = h[Math.round((v / SIZE + .5) * 6) * 7 + Math.round((w / SIZE + .5) * 6)] / 1000 + .003; p.setXYZ(i, x - v, d * c + w * s, w * c - d * s); }
    g.computeVertexNormals(); return g;
  }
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
