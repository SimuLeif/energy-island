// Drawing the picture: the scene plus the effects that make the light feel real.
//   - ambient occlusion: soft shading in corners and where things meet the ground
//   - bloom: a glow around lit windows, lamps and energy lines
// Slow computers skip the effects (see setEffects).

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/** 0 = plain, 1 = glow, 2 = glow and soft corner shading. */
export type EffectLevel = 0 | 1 | 2;

export interface Picture {
  render: () => void;
  /** Size in real pixels. */
  resize: (w: number, h: number) => void;
  setEffects: (level: EffectLevel) => void;
}

export function buildPicture(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera): Picture {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));

  const ao = new GTAOPass(scene, camera, 1, 1);
  ao.blendIntensity = 0.85;
  ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1, scale: 1.15, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, radiusExponent: 1.5, rings: 2, samples: 12 });
  // Leave out what cannot throw soft corner shadows: smoke, glass, light strips,
  // and everything marked noShading (grass, sea). Also saves a lot of drawing.
  const inner = ao as unknown as { _overrideVisibility: () => void; _visibilityCache: THREE.Object3D[] };
  inner._overrideVisibility = () => scene.traverse((o) => {
    if (!o.visible) return;
    const mat = (o as THREE.Mesh).material as THREE.Material | undefined;
    if (!mat || !((o as THREE.Sprite).isSprite || o.userData.noShading || mat.transparent)) return;
    o.visible = false;
    inner._visibilityCache.push(o);
  });
  composer.addPass(ao);

  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.32, 0.55, 1.05);
  composer.addPass(bloom);
  composer.addPass(new OutputPass()); // tone mapping and screen colours

  return {
    render: () => composer.render(),
    resize: (w, h) => {
      composer.setPixelRatio(1);
      composer.setSize(w, h);
      // The shading is soft anyway, so half the size looks the same and costs
      // a quarter. The picture itself stays at full sharpness.
      ao.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
    },
    setEffects: (level) => {
      ao.enabled = level >= 2;
      bloom.enabled = level >= 1;
    },
  };
}

/** Make a picture with text (sign, display) look crisp at a distance and at an angle. */
export function crispTexture(mat: THREE.Material): void {
  mat.onBeforeCompile = (sh) => {
    // The graphics card normally picks a softer, smaller copy of the picture
    // far away; this makes it choose a sharper one.
    for (const [chunk, name] of [['map_fragment', 'map'], ['emissivemap_fragment', 'emissiveMap']] as const) {
      sh.fragmentShader = sh.fragmentShader.replace(`#include <${chunk}>`,
        THREE.ShaderChunk[chunk].replace(/texture2D\( (\w+), (\w+) \)/, (m, tex, uv) => (tex === name ? `texture2D( ${tex}, ${uv}, -0.7 )` : m)));
    }
  };
}
