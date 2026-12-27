// Soft smoke or steam: a handful of blurry sprites that rise, grow and fade.

import * as THREE from 'three';

/** How bright the surroundings are (1 = day); smoke has no light of its own. */
export const daylight = { value: 1 };

let puffTexture: THREE.Texture | null = null;
function texture(): THREE.Texture {
  if (puffTexture) return puffTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  // a few overlapping soft blobs look more like a cloud than one circle
  for (const [x, y, r, a] of [[64, 64, 52, 0.5], [48, 56, 34, 0.35], [80, 58, 32, 0.35], [62, 82, 32, 0.3], [70, 44, 26, 0.3]]) {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(255,255,255,${a})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  }
  puffTexture = new THREE.CanvasTexture(c);
  return puffTexture;
}

export class Smoke {
  private puffs: { s: THREE.Sprite; age: number; spin: number; side: number }[] = [];
  private due = 0;
  private color: THREE.Color;

  constructor(parent: THREE.Object3D, private top: THREE.Vector3, private o: { color: string; size: number; life: number; rise: number; count: number; opacity: number; wind?: number }) {
    this.color = new THREE.Color(o.color);
    for (let i = 0; i < o.count; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture(), transparent: true, depthWrite: false, opacity: 0 }));
      s.visible = false;
      parent.add(s);
      this.puffs.push({ s, age: Infinity, spin: 0, side: 0 });
    }
  }

  /** amount 0..1: how much smoke right now. */
  update(dt: number, amount: number): void {
    const { life, count, size, rise, opacity } = this.o;
    this.due = Math.min(1.5, this.due + dt * (amount > 0.01 ? (0.3 + 0.7 * amount) * count / life : 0));
    for (const p of this.puffs) {
      if (p.age >= life && this.due >= 1) {
        this.due -= 1;
        p.age = 0;
        p.spin = (Math.random() - 0.5) * 0.8;
        p.side = (Math.random() - 0.5) * 0.05;
        p.s.position.copy(this.top);
        p.s.material.rotation = Math.random() * 6;
        p.s.userData.size = size * (0.55 + 0.75 * amount) * (0.8 + Math.random() * 0.4);
      }
      p.s.visible = p.age < life;
      if (!p.s.visible) continue;
      p.age += dt;
      const f = Math.min(1, p.age / life);
      p.s.position.y += dt * rise * (1 - 0.55 * f);
      p.s.position.x += dt * ((this.o.wind ?? 0.05) + 0.12 * f + p.side);
      p.s.material.rotation += p.spin * dt;
      p.s.scale.setScalar(p.s.userData.size * (0.35 + 1.9 * f));
      p.s.material.opacity = opacity * Math.min(1, f * 8) * (1 - f) ** 1.3;
      p.s.material.color.copy(this.color).multiplyScalar(0.12 + 0.88 * daylight.value);
    }
  }
}
