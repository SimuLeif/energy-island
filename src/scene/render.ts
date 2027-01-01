// Drawing the picture: the scene plus a soft glow around lit windows, lamps and
// energy lines. Corner shading is baked into the models, so nothing has to be
// drawn twice. Slow computers skip the glow (see setEffects).

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/** 0 = plain, 1 = glow. */
export type EffectLevel = 0 | 1;

export interface Picture {
  render: () => void;
  /** Size in real pixels. */
  resize: (w: number, h: number) => void;
  setEffects: (level: EffectLevel) => void;
  /** Prepare everything in advance, so nothing stutters the first time it shows. */
  warmUp: () => void;
}

export function buildPicture(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera): Picture {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.32, 0.55, 1.05);
  composer.addPass(bloom);
  composer.addPass(new OutputPass()); // tone mapping and screen colours

  return {
    render: () => composer.render(),
    resize: (w, h) => {
      // Smooth edges cost most on very dense screens, where they are needed least.
      const samples = w * h > 2.6e6 ? 2 : 4;
      for (const t of [composer.renderTarget1, composer.renderTarget2]) if (t.samples !== samples) { t.samples = samples; t.dispose(); }
      composer.setPixelRatio(1);
      composer.setSize(w, h);
    },
    setEffects: (level) => { bloom.enabled = level >= 1; },
    warmUp: () => {
      renderer.setRenderTarget(composer.readBuffer);
      renderer.compile(scene, camera);
      renderer.setRenderTarget(null);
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
