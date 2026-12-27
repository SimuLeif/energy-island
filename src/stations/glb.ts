// Loads the finished Blender models (src/models/*.glb, built by assets/blender).

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

/** Load a model; returns its root and its materials by name. */
export async function loadModel(url: string) {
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
  return { root: scene, materials };
}
