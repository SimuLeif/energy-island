// Small things that several parts of the scene share.

import * as THREE from 'three';
import { rng } from './noise';

/** How bright the surroundings are (1 = day); smoke has no light of its own. */
export const daylight = { value: 1 };

/** Shadows are drawn only when something has changed (a model loaded, the sun moved). */
export const shadows = { dirty: true };

// ------------------------------------------------------------------ warm light
// Real lamps would make EVERY surface in the park more expensive to draw, so
// the two warm lights only affect the ground and the station they belong to.
export const GLOW = { village: 0, fire: 1 } as const;
export const glow = {
  /** Position (xyz) and reach in metres (w). */
  place: { value: [new THREE.Vector4(0, -99, 0, 1), new THREE.Vector4(0, -99, 0, 1)] },
  /** Colour times strength. */
  light: { value: [new THREE.Color(0, 0, 0), new THREE.Color(0, 0, 0)] },
};

/** Shader text that adds the warm light; needs `vGlowPos` (world position). */
export const GLOW_PARS = /* glsl */ `
  uniform vec4 uGlowPlace[2]; uniform vec3 uGlowLight[2]; varying vec3 vGlowPos;
  vec3 warm(int i, vec3 n) {
    vec3 d = uGlowPlace[i].xyz - vGlowPos;
    float l = length(d), f = clamp(1.0 - l / uGlowPlace[i].w, 0.0, 1.0);
    return uGlowLight[i] * f * f * (0.08 + 0.92 * max(dot(n, d / max(l, 0.001)), 0.0));
  }`;

/** Let a station's own surfaces catch its warm light. */
export function catchGlow(mat: THREE.MeshStandardMaterial, which: number): void {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uGlowPlace = glow.place;
    sh.uniforms.uGlowLight = glow.light;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGlowPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGlowPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLOW_PARS}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * warm(${which}, inverseTransformDirection(normal, viewMatrix));`);
  };
  mat.customProgramCacheKey = () => `glow${which}`;
}

// ------------------------------------------------------------------ noise
/** Random dots, used by sky, sea and ground: one lookup instead of a lot of arithmetic. */
export const noiseMap = (() => {
  const n = 512, r = rng(5), data = new Uint8Array(n * n);
  for (let i = 0; i < data.length; i++) data[i] = r() * 256;
  const t = new THREE.DataTexture(data, n, n, THREE.RedFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return { value: t };
})();

/** Smooth noise 0..1 at p, with cells of size 1. */
export const NOISE_PARS = /* glsl */ `
  uniform sampler2D uNoise;
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    return texture2D(uNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 512.0).r;
  }`;
