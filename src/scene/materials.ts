// Shared palette: matte, slightly soft "3D-printed" look, like exhibition models.
import * as THREE from 'three';

const std = (color: string, roughness = 0.85, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

export const MAT = {
  controlPanel: std('#39434e', 0.6),
  track: std('#1c232b', 0.5),
  handle: std('#2f7de1', 0.45),

  offWhite: std('#e4e0d6', 0.85),
  concrete: std('#c9c6bd', 0.95),
  darkSteel: std('#58616a', 0.55, 0.3),
  red: std('#d0362c', 0.7),
};
