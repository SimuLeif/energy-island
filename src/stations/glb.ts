// Loads the finished Blender models (src/models/*.glb, built by assets/blender)
// and merges each one into a few pieces. A model has 15-30 materials; drawing
// them one by one is slow, so their colours are moved into the shape itself.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { shadows } from '../scene/shared';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

/** Materials the game changes while playing; these stay separate. */
const LIVE = /^(window_|flag_|soc_|(lamp|fire|glow|cross|siren|cells|power|led|beacon|beam|cell)$)/;

export interface Loaded {
  root: THREE.Group;
  /** The materials that stay separate, by name. */
  materials: Record<string, THREE.MeshStandardMaterial>;
  /** The merged materials of this model. */
  merged: THREE.MeshStandardMaterial[];
  /** A named moving part. */
  node: (name: string) => THREE.Object3D;
}

interface Piece { geometry: THREE.BufferGeometry; matrix: THREE.Matrix4; material: THREE.MeshStandardMaterial }

/** One mesh out of many: positions, normals and final colours copied together. */
export function mergePieces(list: Piece[]): THREE.BufferGeometry {
  let verts = 0, tris = 0;
  for (const { geometry: g } of list) {
    verts += g.attributes.position.count;
    tris += g.index ? g.index.count : g.attributes.position.count;
  }
  const position = new Float32Array(verts * 3), normal = new Float32Array(verts * 3), color = new Float32Array(verts * 3);
  const index = new Uint32Array(tris);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  let at = 0, it = 0;
  for (const { geometry: g, matrix, material } of list) {
    const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color as THREE.BufferAttribute | undefined;
    nm.getNormalMatrix(matrix);
    const { r, g: gr, b } = material.color;
    for (let i = 0; i < p.count; i++) {
      const o = (at + i) * 3;
      v.fromBufferAttribute(p, i).applyMatrix4(matrix).toArray(position, o);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(normal, o);
      color[o] = r * (c ? c.getX(i) : 1);
      color[o + 1] = gr * (c ? c.getY(i) : 1);
      color[o + 2] = b * (c ? c.getZ(i) : 1);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) index[it++] = at + g.index.getX(i);
    else for (let i = 0; i < p.count; i++) index[it++] = at + i;
    at += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(position, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  out.setAttribute('color', new THREE.BufferAttribute(color, 3));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
}

/** Surfaces are sorted into dull, half-glossy, glossy and metal. */
const kindOf = (m: THREE.MeshStandardMaterial) => (m.metalness > 0.2 ? 'metal' : m.roughness > 0.68 ? 'dull' : m.roughness > 0.38 ? 'half' : 'gloss');
const LOOKS = { metal: [0.42, 0.4], dull: [0.87, 0], half: [0.55, 0], gloss: [0.28, 0] } as const;

/** Merge the meshes directly under `parent` (not its named moving parts). */
function simplify(parent: THREE.Object3D, moving: Set<THREE.Object3D>, merged: Record<string, THREE.MeshStandardMaterial>, still: boolean): void {
  parent.updateWorldMatrix(true, true);
  const back = parent.matrixWorld.clone().invert();
  const groups = new Map<string, Piece[]>();
  const old: THREE.Object3D[] = [];
  const visit = (o: THREE.Object3D) => {
    if (o !== parent && moving.has(o)) return;
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      const material = m.material as THREE.MeshStandardMaterial;
      const key = LIVE.test(material.name) ? `=${material.name}` : kindOf(material);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push({ geometry: m.geometry, matrix: back.clone().multiply(m.matrixWorld), material });
      old.push(o);
    }
    o.children.forEach(visit);
  };
  visit(parent);
  old.forEach((o) => o.removeFromParent());
  for (const [key, list] of groups) {
    let mat: THREE.MeshStandardMaterial;
    if (key[0] === '=') {
      mat = list[0].material;
      mat.vertexColors = true;
    } else {
      const [roughness, metalness] = LOOKS[key as keyof typeof LOOKS];
      mat = merged[key] ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, side: THREE.DoubleSide });
    }
    const mesh = new THREE.Mesh(mergePieces(list), mat);
    // the colour now sits in the shape
    if (key[0] === '=') mat.userData.recolor = true;
    mesh.castShadow = still && !key.startsWith('=');
    mesh.receiveShadow = true;
    parent.add(mesh);
  }
}

/** Load a model. `parts` are the named pieces that move on their own. */
export async function loadModel(url: string, parts: string[] = []): Promise<Loaded> {
  const { scene } = await loader.loadAsync(url);
  const materials: Loaded['materials'] = {}, merged: Loaded['materials'] = {};
  scene.traverse((o) => {
    const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (mat) materials[mat.name] = mat;
  });
  const node = (name: string) => {
    const n = scene.getObjectByName(name);
    if (!n) throw new Error(`Model part missing: ${name}`);
    return n;
  };
  const moving = new Set(parts.map(node));
  // Moving parts cast no shadow, so the shadows can stay as they are.
  for (const m of moving) simplify(m, moving, merged, false);
  simplify(scene, moving, merged, true);
  for (const m of Object.values(materials)) if (m.userData.recolor) m.color.set('#ffffff');
  shadows.dirty = true;
  return { root: scene, materials, merged: Object.values(merged), node };
}

/** The pieces of each named node, to be drawn in many copies (one per material). */
export async function loadKinds(url: string): Promise<(name: string) => { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial }[]> {
  const { scene } = await loader.loadAsync(url);
  scene.updateWorldMatrix(true, true);
  return (name) => {
    const part = scene.getObjectByName(name)!;
    const back = part.matrixWorld.clone().invert();
    const out: { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial }[] = [];
    part.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const old = m.material as THREE.MeshStandardMaterial;
      const material = new THREE.MeshStandardMaterial({ name: old.name, vertexColors: true, roughness: old.roughness, side: THREE.DoubleSide });
      out.push({ geometry: mergePieces([{ geometry: m.geometry, matrix: back.clone().multiply(m.matrixWorld), material: old }]), material });
    });
    return out;
  };
}

/** Merge plain code-made parts (one colour each) under `parent` into one mesh per look. */
export function mergeParts(parent: THREE.Object3D, parts: THREE.Mesh[]): void {
  parent.updateWorldMatrix(true, true);
  const back = parent.matrixWorld.clone().invert();
  const groups = new Map<string, Piece[]>();
  for (const m of parts) {
    const material = m.material as THREE.MeshStandardMaterial, key = kindOf(material);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push({ geometry: m.geometry, matrix: back.clone().multiply(m.matrixWorld), material });
    m.removeFromParent();
  }
  for (const [key, list] of groups) {
    const [roughness, metalness] = LOOKS[key as keyof typeof LOOKS];
    const mesh = new THREE.Mesh(mergePieces(list), new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness }));
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
  }
}
