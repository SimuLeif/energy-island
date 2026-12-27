// First-person walking, tuned like Autolab: eye height 1.65 m, walk with
// W A S D / arrows, Shift to run, mouse to look (pointer lock).
// The player stays inside the park and cannot walk through stations.

import * as THREE from 'three';
import { heightAt } from './world';
import { PARK_RADIUS } from './layout';

const EYE = 1.65;
const RADIUS = 0.3;
const WALK = 2.0, RUN = 4.2;
const SENS = 0.0022;

export interface Obstacle { x: number; z: number; r: number }

export class Player {
  pos = new THREE.Vector3();
  yaw = 0;
  pitch = -0.12;
  keys = new Set<string>();
  /** When false, mouse movement does not turn the head (e.g. while dragging a slider). */
  lookEnabled = true;
  private bob = 0;

  constructor(public camera: THREE.PerspectiveCamera, public dom: HTMLElement, public obstacles: Obstacle[]) {
    addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return;
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    document.addEventListener('mousemove', (e) => {
      if (!this.locked || !this.lookEnabled) return;
      // browsers can report one huge jump right after the mouse is captured
      if (Math.abs(e.movementX) > 300 || Math.abs(e.movementY) > 200) return;
      this.yaw -= e.movementX * SENS;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * SENS, -1.45, 1.3);
    });
  }

  get locked(): boolean {
    return document.pointerLockElement === this.dom;
  }

  lock(): void {
    // Some browsers reject a request right after unlocking; ignore that.
    const p = this.dom.requestPointerLock() as unknown as Promise<void> | undefined;
    p?.catch?.(() => {});
  }

  place(x: number, z: number, yaw: number): void {
    this.pos.set(x, 0, z);
    this.yaw = yaw;
  }

  update(dt: number): void {
    const k = this.keys;
    let f = 0, r = 0;
    if (this.locked) {
      if (k.has('KeyW') || k.has('ArrowUp')) f += 1;
      if (k.has('KeyS') || k.has('ArrowDown')) f -= 1;
      if (k.has('KeyD') || k.has('ArrowRight')) r += 1;
      if (k.has('KeyA') || k.has('ArrowLeft')) r -= 1;
    }
    const moving = f !== 0 || r !== 0;
    if (moving) {
      const sp = (k.has('ShiftLeft') || k.has('ShiftRight') ? RUN : WALK) * dt / Math.hypot(f, r);
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      // forward is -Z when yaw = 0
      const dx = (-sin * f + cos * r) * sp;
      const dz = (-cos * f - sin * r) * sp;
      this.tryMove(dx, dz);
      this.bob += dt * 9;
    }
    const ground = heightAt(this.pos.x, this.pos.z);
    this.pos.y = ground;
    this.camera.position.set(this.pos.x, ground + EYE + (moving ? Math.sin(this.bob) * 0.018 : 0), this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  private tryMove(dx: number, dz: number): void {
    let x = this.pos.x + dx, z = this.pos.z + dz;
    // push out of obstacles (slides along them)
    for (let iter = 0; iter < 2; iter++) {
      for (const o of this.obstacles) {
        const ox = x - o.x, oz = z - o.z;
        const d = Math.hypot(ox, oz), min = o.r + RADIUS;
        if (d < min && d > 1e-6) {
          x = o.x + (ox / d) * min;
          z = o.z + (oz / d) * min;
        }
      }
      const R = Math.hypot(x, z), max = PARK_RADIUS - RADIUS;
      if (R > max) {
        x *= max / R;
        z *= max / R;
      }
    }
    this.pos.x = x;
    this.pos.z = z;
  }
}
