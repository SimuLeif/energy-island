// Energy flow lines on the ground between each station and the grid panel,
// drawn like LED strips with moving light pulses:
//   green          = production flowing into the grid
//   orange         = power actually delivered to a consumer
//   blinking yellow = requested power that cannot be delivered

import * as THREE from 'three';
import type { GridState } from '../sim/grid';
import { CONSUMERS, PRODUCERS, STATIONS, type ConsumerId, type ProducerId, type StationId } from '../sim/stations';
import { heightAt } from './world';

const GREEN = new THREE.Color('#3dff7a');
const ORANGE = new THREE.Color('#ff9a2e');
const YELLOW = new THREE.Color('#ffe23a');
const BLUE = new THREE.Color('#5ac8ff');

function stripMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color() },
      uOn: { value: 0 }, // 0..1 brightness of the pulses
      uSpeed: { value: 1 }, // m/s, sign = direction
      uBlink: { value: 0 }, // 1 = blink the whole strip
      uLength: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uOn, uSpeed, uBlink, uLength; uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float edge = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.82, vUv.y);
        float s = vUv.x * uLength;            // metres along the strip
        float led = smoothstep(0.5, 0.15, abs(fract(s / 0.12) - 0.5)); // individual LEDs
        float pulse = pow(0.5 + 0.5 * sin((s - uTime * uSpeed) * 6.2831 / 0.9), 3.0);
        float blink = mix(1.0, 0.2 + 0.8 * step(0.45, fract(uTime * 2.2)), uBlink);
        vec3 off = vec3(0.16, 0.17, 0.18);
        float on = uOn * blink;
        vec3 lit = uColor * (0.9 + 1.6 * pulse);
        vec3 col = mix(off, lit, on) * (0.55 + 0.45 * led);
        float a = edge * mix(0.8, 1.0, on);
        gl_FragColor = vec4(col, a);
        #include <colorspace_fragment>
      }`,
  });
}

class Strip {
  mesh: THREE.Mesh;
  mat = stripMaterial();
  constructor(curve: THREE.Curve<THREE.Vector3>, width: number, offset: number) {
    const n = 80;
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    const len = curve.getLength();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const p = curve.getPointAt(u);
      const tan = curve.getTangentAt(u);
      const side = new THREE.Vector3().crossVectors(up, tan).normalize();
      for (const k of [0, 1]) {
        const o = offset + (k - 0.5) * width;
        const x = p.x + side.x * o, z = p.z + side.z * o;
        pos.push(x, heightAt(x, z) + 0.035, z);
        uv.push(u, k);
      }
      if (i < n) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.renderOrder = 2;
    this.mat.uniforms.uLength.value = len;
  }
  set(color: THREE.Color, on: number, speed: number, blink: boolean, time: number) {
    const u = this.mat.uniforms;
    u.uColor.value.copy(color);
    u.uOn.value += (on - u.uOn.value) * 0.15;
    u.uSpeed.value = speed;
    u.uBlink.value = blink ? 1 : 0;
    u.uTime.value = time;
  }
}

export interface Flows {
  group: THREE.Group;
  update: (s: GridState, time: number) => void;
}

/** Build a gently curved line from `from` to `to` on the ground. */
function groundCurve(from: THREE.Vector3, to: THREE.Vector3, bend: number) {
  const mid = from.clone().lerp(to, 0.5);
  const dir = to.clone().sub(from);
  const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(bend);
  return new THREE.CatmullRomCurve3([from, from.clone().lerp(to, 0.25).add(side.clone().multiplyScalar(0.7)), mid.add(side), to.clone().lerp(from, 0.2).add(side.clone().multiplyScalar(0.5)), to]);
}

export function buildFlows(anchors: Record<StationId, THREE.Vector3>, panelRadius: number): Flows {
  const group = new THREE.Group();
  const prod: Partial<Record<ProducerId, Strip>> = {};
  const delivered: Partial<Record<ConsumerId, Strip>> = {};
  const missing: Partial<Record<ConsumerId, Strip>> = {};
  const storage: Partial<Record<'battery' | 'hydrogen', Strip>> = {};

  const panelPoint = (from: THREE.Vector3) => {
    const d = new THREE.Vector3(from.x, 0, from.z).normalize().multiplyScalar(panelRadius);
    return new THREE.Vector3(d.x, 0, d.z);
  };

  (Object.keys(anchors) as StationId[]).forEach((id, i) => {
    const a = anchors[id];
    const bend = (i % 2 ? 1 : -1) * 0.5;
    if (STATIONS[id].kind === 'production') {
      // station -> panel
      const s = new Strip(groundCurve(a, panelPoint(a), bend), 0.2, 0);
      prod[id as ProducerId] = s;
      group.add(s.mesh);
    } else if (STATIONS[id].kind === 'consumption') {
      // panel -> station; two lanes side by side
      const c = groundCurve(panelPoint(a), a, -bend);
      const d = new Strip(c, 0.16, -0.095);
      const m = new Strip(c, 0.16, 0.095);
      delivered[id as ConsumerId] = d;
      missing[id as ConsumerId] = m;
      group.add(d.mesh, m.mesh);
    } else {
      const st = new Strip(groundCurve(a, panelPoint(a), bend), 0.2, 0);
      storage[id as 'battery' | 'hydrogen'] = st;
      group.add(st.mesh);
    }
  });

  const speedFor = (mw: number) => 0.6 + Math.min(1, mw / 30) * 2.2;

  return {
    group,
    update: (s, time) => {
      for (const id of PRODUCERS) {
        const mw = s.output[id];
        prod[id]!.set(GREEN, mw > 0.05 ? 0.35 + 0.65 * Math.min(1, mw / 20) : 0, speedFor(mw), false, time);
      }
      for (const id of CONSUMERS) {
        const d = s.delivered[id], m = s.undelivered[id];
        delivered[id]!.set(ORANGE, d > 0.05 ? 0.35 + 0.65 * Math.min(1, d / 20) : 0, speedFor(d), false, time);
        missing[id]!.set(YELLOW, m > 0.05 ? 1 : 0, 0, true, time);
      }
      // Storage: + flows into the grid, - flows from the grid into the store.
      const flow = (st: Strip | undefined, p: number, inColor: THREE.Color, outColor: THREE.Color) => {
        st?.set(p >= 0 ? inColor : outColor, Math.abs(p) > 0.05 ? 0.35 + 0.65 * Math.min(1, Math.abs(p) / 20) : 0,
          p >= 0 ? speedFor(p) : -speedFor(-p), false, time);
      };
      flow(storage.battery, s.battery.powerMW, BLUE, BLUE);
      flow(storage.hydrogen, s.hydrogen.powerMW, GREEN, ORANGE);
    },
  };
}
