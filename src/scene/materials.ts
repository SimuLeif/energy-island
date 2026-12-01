// Shared palette: matte, slightly soft "3D-printed" look, like exhibition models.
import * as THREE from 'three';

const std = (color: string, roughness = 0.85, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

export const MAT = {
  plinth: std('#dcd8cf', 0.9),
  plinthDark: std('#b9b4a9', 0.9),
  controlPanel: std('#39434e', 0.6),
  track: std('#1c232b', 0.5),
  handle: std('#2f7de1', 0.45),
  displayGlass: std('#0c1512', 0.3),

  white: std('#f1efe9', 0.85),
  offWhite: std('#e4e0d6', 0.85),
  concrete: std('#c9c6bd', 0.95),
  steel: std('#9aa3ab', 0.5, 0.4),
  darkSteel: std('#58616a', 0.55, 0.3),
  solarCell: new THREE.MeshStandardMaterial({ color: '#1f3f7a', roughness: 0.25, metalness: 0.3 }),
  roofRed: std('#9d3b2e', 0.8),
  roofGray: std('#6c7177', 0.8),
  faluRed: std('#a2463a', 0.85),
  yellowHouse: std('#e2b74f', 0.85),
  blueHouse: std('#6f98b8', 0.85),
  wood: std('#9a6b43', 0.85),
  woodDark: std('#6d4a2f', 0.85),
  chips: std('#c9a063', 1),
  bioGreen: std('#8fae7a', 0.75),
  grass: std('#7aa35a', 1),
  battery: std('#a9b2ba', 0.55, 0.2),
  red: std('#d0362c', 0.7),
  water: new THREE.MeshStandardMaterial({ color: '#3f8fb0', roughness: 0.15, metalness: 0.1 }),
  trunk: std('#6a4f3a', 0.95),
  birchTrunk: std('#e8e4da', 0.9),
  pine: std('#3f6b45', 0.95),
  leaf: std('#6f9e4f', 0.95),
  leaf2: std('#86ad5a', 0.95),
  rock: std('#9c8f86', 0.95),
  rockRed: std('#a9877a', 0.95),
};

/** A fresh window material per building so it can glow independently. */
export function windowMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: '#3a4a58',
    roughness: 0.2,
    metalness: 0.1,
    emissive: new THREE.Color('#ffc766'),
    emissiveIntensity: 0,
  });
}
