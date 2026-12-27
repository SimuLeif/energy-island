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
  resize: (w: number, h: number, pixelRatio: number) => void;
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
  composer.addPass(ao);

  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.32, 0.55, 1.05);
  composer.addPass(bloom);
  composer.addPass(new OutputPass()); // tone mapping and screen colours

  return {
    render: () => composer.render(),
    resize: (w, h, pixelRatio) => {
      composer.setPixelRatio(pixelRatio);
      composer.setSize(w, h);
    },
    setEffects: (level) => {
      ao.enabled = level >= 2;
      bloom.enabled = level >= 1;
    },
  };
}
