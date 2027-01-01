// The harbour in the north and everything that moves around the island:
// a sailing boat, the archipelago ferry, gulls and a lighthouse.

import * as THREE from 'three';
import { loadModel } from '../stations/glb';
import { daylight } from './shared';
import { heightAt, SEA_LEVEL } from './world';
import lifeUrl from '../models/life.glb?url';

export function buildLife(scene: THREE.Scene): (time: number, dt: number) => void {
  let update: ((time: number, dt: number) => void) | null = null;

  loadModel(lifeUrl, ['harbour', 'lighthouse', 'sailboat', 'ferry', 'gull', 'wing_l', 'wing_r']).then((m) => {
    const take = (name: string) => {
      const n = m.node(name);
      n.removeFromParent();
      n.position.set(0, 0, 0);
      return n;
    };
    const calm = (o: THREE.Object3D) => o.traverse((c) => { c.castShadow = false; }); // far away: no shadows

    // The harbour stands where the path from the park meets the water.
    let z = -18;
    while (z > -45 && heightAt(0, z) > SEA_LEVEL + 0.12) z -= 0.25;
    const harbour = take('harbour');
    harbour.position.set(0.4, SEA_LEVEL, z + 0.6);
    scene.add(harbour);

    const lighthouse = take('lighthouse');
    lighthouse.position.set(-62, SEA_LEVEL, -92);
    lighthouse.rotation.y = 0.5;
    calm(lighthouse);
    scene.add(lighthouse);
    const beam = m.materials.beam;
    beam.emissive.set('#ffe9a8');

    const boat = new THREE.Group(), ferry = new THREE.Group();
    boat.add(take('sailboat'));
    ferry.add(take('ferry'));
    calm(boat); calm(ferry);
    scene.add(boat, ferry);

    // Gulls: one body, two wings that beat now and then.
    const gull = take('gull'), l = take('wing_l'), r = take('wing_r');
    const gulls = Array.from({ length: 9 }, (_, i) => {
      const g = new THREE.Group(), wl = l.clone(), wr = r.clone();
      wl.position.set(-0.05, 0.03, -0.03);
      wr.position.set(0.05, 0.03, -0.03);
      g.add(gull.clone(), wl, wr);
      g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = false; ((o as THREE.Mesh).material as THREE.Material).side = THREE.DoubleSide; } });
      g.scale.setScalar(1.15);
      scene.add(g);
      const home = i < 5 ? new THREE.Vector3(3 - i * 2, 0, z - 6) : new THREE.Vector3((i - 7) * 9, 0, -4 + (i % 2) * 14);
      return { g, wl, wr, home, r: 6 + i * 2.1, h: 7 + (i % 4) * 1.9, speed: (i % 2 ? -1 : 1) * (0.2 + (i % 3) * 0.05), phase: i * 1.9 };
    });

    const lamp = m.materials.lamp;
    lamp.emissive.set('#ffb552');

    /** Move along a circle, bow first (models point toward -z). */
    const sail = (o: THREE.Object3D, cx: number, cz: number, rx: number, rz: number, a: number) => {
      o.position.set(cx + Math.sin(a) * rx, SEA_LEVEL, cz - Math.cos(a) * rz);
      o.rotation.y = -Math.atan2(Math.cos(a) * rx, -Math.sin(a) * rz);
    };

    update = (time) => {
      sail(boat, 14, -78, 46, 24, time * 0.028 + 0.4);
      boat.position.y += Math.sin(time * 0.9) * 0.08;
      boat.rotation.z = 0.1 + Math.sin(time * 0.7) * 0.03;
      // the ferry crosses far out and comes back
      const lap = Math.sin(time * 0.012 - 0.6);
      ferry.position.set(lap * 210, SEA_LEVEL, -175);
      ferry.rotation.y = Math.cos(time * 0.012 - 0.6) > 0 ? -Math.PI / 2 : Math.PI / 2;

      const dark = 1 - daylight.value;
      lamp.emissiveIntensity = dark * 2.6;
      // the light turns: a flash every few seconds
      beam.emissiveIntensity = 0.2 + dark * (0.6 + 9 * Math.max(0, Math.sin(time * 1.3)) ** 24);

      for (const b of gulls) {
        const a = time * b.speed + b.phase;
        const wide = b.r * (1 + 0.25 * Math.sin(time * 0.13 + b.phase));
        b.g.position.set(b.home.x + Math.sin(a) * wide, b.h + Math.sin(time * 0.4 + b.phase) * 0.9, b.home.z + Math.cos(a) * wide * 0.8);
        const dir = Math.sign(b.speed);
        b.g.rotation.set(0, Math.atan2(-Math.cos(a) * dir, Math.sin(a) * 0.8 * dir), dir * 0.32, 'YXZ');
        // a few wing beats, then gliding
        const beat = Math.max(0, Math.sin(time * 0.6 + b.phase * 2)) ** 0.5;
        const w = 0.12 + Math.sin(time * 8.5 + b.phase) * 0.55 * beat;
        b.wl.rotation.z = -w;
        b.wr.rotation.z = w;
      }
    };
  }).catch((e) => console.error('Could not load the harbour', e));

  return (time, dt) => update?.(time, dt);
}
