// Loads the finished Blender models (src/models/*.glb, built by assets/blender).

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

export interface Loaded {
  root: THREE.Group;
  materials: Record<string, THREE.MeshStandardMaterial>;
  /** A named moving part. */
  node: (name: string) => THREE.Object3D;
}

/** Load a model; returns its root, its materials by name and its moving parts. */
export async function loadModel(url: string): Promise<Loaded> {
  const { scene } = await loader.loadAsync(url);
  const materials: Record<string, THREE.MeshStandardMaterial> = {};
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    m.receiveShadow = true;
    const mat = m.material as THREE.MeshStandardMaterial;
    materials[mat.name] = mat;
  });
  return {
    root: scene,
    materials,
    node: (name) => {
      const n = scene.getObjectByName(name);
      if (!n) throw new Error(`Model part missing: ${name}`);
      return n;
    },
  };
}

/** Plain float copy of a (compressed) attribute, so geometry can be transformed. */
function floats(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): THREE.BufferAttribute {
  const out = new Float32Array(a.count * a.itemSize);
  for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a.getComponent(i, c);
  return new THREE.BufferAttribute(out, a.itemSize);
}

/** The pieces of one node, ready to be drawn many times (one per material). */
export function pieces(part: THREE.Object3D): { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial }[] {
  part.updateWorldMatrix(true, true);
  const back = part.matrixWorld.clone().invert();
  const out: { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial }[] = [];
  part.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const g = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color']) {
      const a = m.geometry.getAttribute(name);
      if (a) g.setAttribute(name, floats(a));
    }
    g.setIndex(m.geometry.index);
    g.applyMatrix4(back.clone().multiply(m.matrixWorld));
    out.push({ geometry: g, material: m.material as THREE.MeshStandardMaterial });
  });
  return out;
}
