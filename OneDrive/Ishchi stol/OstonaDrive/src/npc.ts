import * as THREE from 'three';
import { VillagerConfig } from './config';

export interface HumanRig {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
}

export function buildHumanMesh(cfg: {
  shirtColor: string;
  pantsColor: string;
  skinColor: string;
  hat?: boolean;
  isUchastkavoy?: boolean;
  heightScale?: number;
}): HumanRig {
  const group = new THREE.Group();
  const s = cfg.heightScale ?? 1.0;

  const skinMat = new THREE.MeshStandardMaterial({ color: cfg.skinColor, roughness: 0.72 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: cfg.shirtColor, roughness: 0.8 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: cfg.pantsColor, roughness: 0.88 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x201a16, roughness: 0.85 });

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.24), shirtMat);
  torso.position.y = 1.18;
  torso.castShadow = true;
  group.add(torso);

  // Uchastkavoy badge + shoulder epaulets
  if (cfg.isUchastkavoy) {
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.8, roughness: 0.2 });
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), goldMat);
    badge.position.set(0.11, 1.32, 0.13);
    const epL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.18), goldMat);
    epL.position.set(0.18, 1.5, 0);
    const epR = epL.clone();
    epR.position.x = -0.18;
    group.add(badge, epL, epR);
  }

  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.28), skinMat);
  head.position.y = 1.66;
  head.castShadow = true;
  group.add(head);

  // Eyes (subtle realism)
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.035, 0.02), eyeMat);
  eyeL.position.set(0.065, 1.69, 0.145);
  const eyeR = eyeL.clone();
  eyeR.position.x = -0.065;
  group.add(eyeL, eyeR);

  // Hair or Doppi / Uchastkavoy cap
  if (cfg.isUchastkavoy) {
    const capMat = new THREE.MeshStandardMaterial({ color: 0x142b1f, roughness: 0.7 });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.12, 12), capMat);
    cap.position.y = 1.84;
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.16), capMat);
    brim.position.set(0, 1.79, 0.14);
    group.add(cap, brim);
  } else if (cfg.hat) {
    const doppi = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.1, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 })
    );
    doppi.position.y = 1.84;
    group.add(doppi);
  } else {
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.1, 0.29), hairMat);
    hair.position.y = 1.82;
    group.add(hair);
  }

  // Legs
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.78, 0.2), pantsMat);
  leftLeg.position.set(0.12, 0.45, 0);
  leftLeg.castShadow = true;
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.78, 0.2), pantsMat);
  rightLeg.position.set(-0.12, 0.45, 0);
  rightLeg.castShadow = true;

  // Shoes
  const lShoe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.28), shoeMat);
  lShoe.position.set(0, -0.38, 0.04);
  leftLeg.add(lShoe);
  const rShoe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.28), shoeMat);
  rShoe.position.set(0, -0.38, 0.04);
  rightLeg.add(rShoe);

  // Arms
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.58, 0.16), shirtMat);
  leftArm.position.set(0.31, 1.18, 0);
  leftArm.castShadow = true;
  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.58, 0.16), shirtMat);
  rightArm.position.set(-0.31, 1.18, 0);
  rightArm.castShadow = true;

  group.add(leftLeg, rightLeg, leftArm, rightArm);

  // Apply height scaling (e.g. Shoqqi Peshsha shorter, Muhamadjon Stolba taller, Shohruzbek 13yo!)
  group.scale.set(Math.min(1.02, 0.92 + (s - 0.85) * 0.25), s, Math.min(1.02, 0.92 + (s - 0.85) * 0.25));

  return { group, leftLeg, rightLeg, leftArm, rightArm };
}

export interface VillagerEntity {
  config: VillagerConfig;
  rig: HumanRig;
  pos: THREE.Vector3;
  yaw: number;
  target: THREE.Vector3;
  speed: number;
  walkPhase: number;
  waitTimer: number;
  labelEl: HTMLDivElement;
  hiddenInTaxi: boolean;
}
