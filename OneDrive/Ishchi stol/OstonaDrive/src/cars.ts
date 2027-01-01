import * as THREE from 'three';
import { CAR_SPECS, CarId, CarSpec } from './config';
import { createLicensePlateTexture } from './textures';

export interface CarMeshRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  spec: CarSpec;
  paintMat: THREE.MeshPhysicalMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  frontWheels: THREE.Group[];
  allWheelMeshes: THREE.Object3D[];
  headlights: THREE.MeshStandardMaterial;
  taillights: THREE.MeshStandardMaterial;
  hoodMesh?: THREE.Object3D;
  frontBumper?: THREE.Object3D;
  rearBumper?: THREE.Object3D;
  setColor: (hex: string) => void;
  applyDamageVisual: (hpRatio: number, hitSide?: 'front' | 'rear' | 'side') => void;
}

function makeWheel(radius: number, width: number, spokeCount = 5): { pivot: THREE.Group; spin: THREE.Group } {
  const pivot = new THREE.Group();
  const spin = new THREE.Group();
  pivot.add(spin);

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.9, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd0d6dc, roughness: 0.25, metalness: 0.85 });
  const brakeMat = new THREE.MeshStandardMaterial({ color: 0x555b63, roughness: 0.6, metalness: 0.5 });

  // Tire
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 20), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  tire.receiveShadow = true;
  spin.add(tire);

  // Outer rim cylinder
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.66, radius * 0.66, width + 0.015, 16), rimMat);
  rim.rotation.z = Math.PI / 2;
  spin.add(rim);

  // Inner dark cavity
  const cavity = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.02, 16), brakeMat);
  cavity.rotation.z = Math.PI / 2;
  spin.add(cavity);

  // Spokes
  for (let i = 0; i < spokeCount; i++) {
    const angle = (i / spokeCount) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(width + 0.03, radius * 0.58, 0.045), rimMat);
    spoke.rotation.x = angle;
    spoke.position.y = Math.cos(angle) * radius * 0.25;
    spoke.position.z = Math.sin(angle) * radius * 0.25;
    spin.add(spoke);
  }

  // Center hubcap
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.17, radius * 0.17, width + 0.04, 12), rimMat);
  hub.rotation.z = Math.PI / 2;
  spin.add(hub);

  return { pivot, spin };
}

function makePlate(text: string): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({ map: createLicensePlateTexture(text), roughness: 0.4, metalness: 0.1 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.13, 0.02), mat);
  return m;
}

function makeEmblem(letter: string): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 68px Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 0.025, 20),
    new THREE.MeshStandardMaterial({ map: tex, metalness: 0.6, roughness: 0.2 })
  );
}

/**
 * Builds one of the 3 authentic Uzbek cars with custom names/logos:
 * - burgut (Tracker 2 SUV)
 * - buxanka (Damas microvan)
 * - comfort (Cobalt sedan)
 */
export function buildCarMesh(id: CarId, colorHex?: string, plateText = '90 O 777 AA'): CarMeshRig {
  const spec = CAR_SPECS[id];
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colorHex || spec.defaultColor),
    metalness: 0.42,
    roughness: 0.22,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });

  const claddingMat = new THREE.MeshStandardMaterial({ color: 0x1b1f24, roughness: 0.85, metalness: 0.1 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.15, metalness: 0.92 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x121d26,
    metalness: 0.2,
    roughness: 0.08,
    transmission: 0.05,
    transparent: true,
    opacity: 0.88,
  });
  const headlights = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff3cc,
    emissiveIntensity: 0.8,
    roughness: 0.15,
  });
  const taillights = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });

  let hoodMesh: THREE.Object3D | undefined;
  let frontBumper: THREE.Object3D | undefined;
  let rearBumper: THREE.Object3D | undefined;

  if (id === 'burgut') {
    // === BURGUT (Tracker 2 style compact SUV/crossover) ===
    // Lower black SUV cladding skirt
    const lowerSkirt = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.24, 4.18), claddingMat);
    lowerSkirt.position.y = 0.48;
    lowerSkirt.castShadow = true;
    bodyGroup.add(lowerSkirt);

    // Main sculpted lower body
    const mainBody = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.56, 4.12), paintMat);
    mainBody.position.y = 0.82;
    mainBody.castShadow = true;
    mainBody.receiveShadow = true;
    bodyGroup.add(mainBody);

    // Sculpted hood
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.14, 1.32), paintMat);
    hood.position.set(0, 1.07, 1.36);
    hood.rotation.x = 0.09;
    hood.castShadow = true;
    bodyGroup.add(hood);
    hoodMesh = hood;

    // Upper cabin greenhouse (SUV crossover profile)
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.54, 2.38), paintMat);
    cabin.position.set(0, 1.33, -0.25);
    cabin.castShadow = true;
    bodyGroup.add(cabin);

    // Windshield sloped
    const ws = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.56, 0.1), glassMat);
    ws.position.set(0, 1.32, 0.92);
    ws.rotation.x = -0.45;
    bodyGroup.add(ws);

    // Rear glass
    const rGlass = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.48, 0.08), glassMat);
    rGlass.position.set(0, 1.32, -1.42);
    rGlass.rotation.x = 0.28;
    bodyGroup.add(rGlass);

    // Side windows
    const sideGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 1.98), glassMat);
    sideGlassL.position.set(0.77, 1.34, -0.22);
    const sideGlassR = sideGlassL.clone();
    sideGlassR.position.x = -0.77;
    bodyGroup.add(sideGlassL, sideGlassR);

    // Black roof rails
    for (const sx of [-0.62, 0.62]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.95), claddingMat);
      rail.position.set(sx, 1.63, -0.32);
      bodyGroup.add(rail);
    }

    // Rear roof spoiler
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.07, 0.28), claddingMat);
    spoiler.position.set(0, 1.59, -1.48);
    bodyGroup.add(spoiler);

    // Aggressive front grille (black honeycomb + chrome bar)
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.34, 0.08), claddingMat);
    grille.position.set(0, 0.72, 2.08);
    bodyGroup.add(grille);
    const grilleBar = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.045, 0.09), chromeMat);
    grilleBar.position.set(0, 0.82, 2.09);
    bodyGroup.add(grilleBar);

    // Custom Burgut emblem
    const emblem = makeEmblem('B');
    emblem.rotation.x = Math.PI / 2;
    emblem.position.set(0, 0.82, 2.13);
    bodyGroup.add(emblem);

    // Split LED DRLs + Headlights (Tracker 2 signature look!)
    for (const sx of [-0.66, 0.66]) {
      const drl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.08), headlights);
      drl.position.set(sx, 0.96, 2.07);
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.08), headlights);
      hl.position.set(sx, 0.74, 2.08);
      bodyGroup.add(drl, hl);
    }

    // Rear LED taillights
    for (const sx of [-0.64, 0.64]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.15, 0.08), taillights);
      tl.position.set(sx, 0.96, -2.07);
      bodyGroup.add(tl);
    }

    // Front & rear bumpers
    const fb = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.24, 0.22), claddingMat);
    fb.position.set(0, 0.45, 2.05);
    bodyGroup.add(fb);
    frontBumper = fb;

    const rb = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.26, 0.22), claddingMat);
    rb.position.set(0, 0.45, -2.05);
    bodyGroup.add(rb);
    rearBumper = rb;

    // Side mirrors
    for (const sx of [-0.94, 0.94]) {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.16), paintMat);
      mirror.position.set(sx, 1.13, 0.72);
      bodyGroup.add(mirror);
    }

    // Wheel arch trim
    for (const sz of [1.28, -1.28]) {
      for (const sx of [-0.88, 0.88]) {
        const arch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.86), claddingMat);
        arch.position.set(sx, 0.68, sz);
        bodyGroup.add(arch);
      }
    }

    // License plates
    const pf = makePlate(plateText);
    pf.position.set(0, 0.47, 2.17);
    const pr = makePlate(plateText);
    pr.rotation.y = Math.PI;
    pr.position.set(0, 0.74, -2.08);
    bodyGroup.add(pf, pr);
  } else if (id === 'buxanka') {
    // === BUXANKA (Damas style boxy microvan) ===
    // Main tall boxy van body
    const lowerBox = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.82, 3.42), paintMat);
    lowerBox.position.y = 0.76;
    lowerBox.castShadow = true;
    lowerBox.receiveShadow = true;
    bodyGroup.add(lowerBox);

    const upperBox = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.78, 3.34), paintMat);
    upperBox.position.set(0, 1.52, -0.02);
    upperBox.castShadow = true;
    bodyGroup.add(upperBox);

    // Subtle roof cap
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.08, 3.24), paintMat);
    roofCap.position.set(0, 1.92, -0.03);
    bodyGroup.add(roofCap);

    // Flat vertical Damas front windshield
    const ws = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.56, 0.08), glassMat);
    ws.position.set(0, 1.48, 1.65);
    ws.rotation.x = -0.14;
    bodyGroup.add(ws);

    // Rear tailgate window
    const rw = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.52, 0.08), glassMat);
    rw.position.set(0, 1.48, -1.69);
    bodyGroup.add(rw);

    // Tall signature Damas side windows (3 sections each side)
    for (const sx of [-0.69, 0.69]) {
      const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.84), glassMat);
      w1.position.set(sx, 1.48, 0.96);
      const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.94), glassMat);
      w2.position.set(sx, 1.48, -0.02);
      const w3 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.84), glassMat);
      w3.position.set(sx, 1.48, -1.0);
      // Black side molding line
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.045, 3.25), claddingMat);
      stripe.position.set(sx, 0.88, 0);
      bodyGroup.add(w1, w2, w3, stripe);
    }

    // Black plastic Damas bumpers
    const fb = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.22, 0.18), claddingMat);
    fb.position.set(0, 0.44, 1.72);
    bodyGroup.add(fb);
    frontBumper = fb;

    const rb = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.22, 0.18), claddingMat);
    rb.position.set(0, 0.44, -1.72);
    bodyGroup.add(rb);
    rearBumper = rb;

    // Front grille vent + custom emblem
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.22, 0.06), claddingMat);
    grille.position.set(0, 0.72, 1.71);
    bodyGroup.add(grille);

    const emblem = makeEmblem('X');
    emblem.rotation.x = Math.PI / 2;
    emblem.position.set(0, 0.98, 1.73);
    bodyGroup.add(emblem);

    // Classic Damas rectangular headlights
    for (const sx of [-0.46, 0.46]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.08), headlights);
      hl.position.set(sx, 0.74, 1.72);
      bodyGroup.add(hl);
    }

    // Vertical Damas taillights
    for (const sx of [-0.56, 0.56]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.07), taillights);
      tl.position.set(sx, 0.82, -1.71);
      bodyGroup.add(tl);
    }

    // Side mirrors
    for (const sx of [-0.8, 0.8]) {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.1), claddingMat);
      mirror.position.set(sx, 1.32, 1.48);
      bodyGroup.add(mirror);
    }

    // Roof luggage rails (very typical in Xorazm!)
    for (const sx of [-0.52, 0.52]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 2.2), claddingMat);
      rail.position.set(sx, 1.98, -0.2);
      bodyGroup.add(rail);
    }

    const pf = makePlate(plateText);
    pf.position.set(0, 0.44, 1.82);
    const pr = makePlate(plateText);
    pr.rotation.y = Math.PI;
    pr.position.set(0, 0.64, -1.73);
    bodyGroup.add(pf, pr);
  } else {
    // === COMFORT (Cobalt style mid-size sedan) ===
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.54, 4.44), paintMat);
    lowerBody.position.y = 0.68;
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    bodyGroup.add(lowerBody);

    // Hood
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.12, 1.38), paintMat);
    hood.position.set(0, 0.94, 1.42);
    hood.rotation.x = 0.08;
    hood.castShadow = true;
    bodyGroup.add(hood);
    hoodMesh = hood;

    // Trunk lid
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.14, 0.92), paintMat);
    trunk.position.set(0, 0.97, -1.72);
    trunk.rotation.x = -0.06;
    bodyGroup.add(trunk);

    // Sedan cabin greenhouse
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.52, 2.15), paintMat);
    cabin.position.set(0, 1.2, -0.18);
    cabin.castShadow = true;
    bodyGroup.add(cabin);

    // Windshield
    const ws = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.54, 0.08), glassMat);
    ws.position.set(0, 1.18, 0.92);
    ws.rotation.x = -0.52;
    bodyGroup.add(ws);

    // Rear glass
    const rGlass = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.5, 0.08), glassMat);
    rGlass.position.set(0, 1.18, -1.24);
    rGlass.rotation.x = 0.55;
    bodyGroup.add(rGlass);

    // Side windows with chrome strip
    for (const sx of [-0.75, 0.75]) {
      const sg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 1.72), glassMat);
      sg.position.set(sx, 1.2, -0.18);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 1.76), chromeMat);
      trim.position.set(sx * 1.01, 0.98, -0.18);
      bodyGroup.add(sg, trim);
    }

    // Cobalt signature split two-piece grille
    const upperGrille = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.08), claddingMat);
    upperGrille.position.set(0, 0.74, 2.23);
    const lowerGrille = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.22, 0.08), claddingMat);
    lowerGrille.position.set(0, 0.5, 2.23);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.06, 0.1), paintMat);
    bar.position.set(0, 0.64, 2.24);
    bodyGroup.add(upperGrille, lowerGrille, bar);

    const emblem = makeEmblem('C');
    emblem.rotation.x = Math.PI / 2;
    emblem.position.set(0, 0.64, 2.28);
    bodyGroup.add(emblem);

    // Swept headlights
    for (const sx of [-0.62, 0.62]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.1), headlights);
      hl.position.set(sx, 0.76, 2.22);
      bodyGroup.add(hl);
    }

    // Rear taillights
    for (const sx of [-0.6, 0.6]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.08), taillights);
      tl.position.set(sx, 0.82, -2.23);
      bodyGroup.add(tl);
    }

    // Bumpers
    const fb = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.24, 0.22), paintMat);
    fb.position.set(0, 0.42, 2.2);
    bodyGroup.add(fb);
    frontBumper = fb;

    const rb = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.24, 0.22), paintMat);
    rb.position.set(0, 0.42, -2.2);
    bodyGroup.add(rb);
    rearBumper = rb;

    // Side mirrors
    for (const sx of [-0.92, 0.92]) {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.16), paintMat);
      mirror.position.set(sx, 1.0, 0.7);
      bodyGroup.add(mirror);
    }

    const pf = makePlate(plateText);
    pf.position.set(0, 0.44, 2.32);
    const pr = makePlate(plateText);
    pr.rotation.y = Math.PI;
    pr.position.set(0, 0.64, -2.24);
    bodyGroup.add(pf, pr);
  }

  // Wheels (shared builder with accurate wheelbase & trackwidth)
  const frontWheels: THREE.Group[] = [];
  const allWheelMeshes: THREE.Object3D[] = [];
  const halfTrack = spec.trackWidth / 2;
  const halfBase = spec.wheelBase / 2;
  const wheelWidth = id === 'buxanka' ? 0.18 : 0.24;

  const positions: [number, number, boolean][] = [
    [halfTrack, halfBase, true],
    [-halfTrack, halfBase, true],
    [halfTrack, -halfBase, false],
    [-halfTrack, -halfBase, false],
  ];

  for (const [wx, wz, isFront] of positions) {
    const { pivot, spin } = makeWheel(spec.wheelRadius, wheelWidth, id === 'buxanka' ? 4 : 5);
    pivot.position.set(wx, spec.wheelRadius, wz);
    group.add(pivot);
    if (isFront) frontWheels.push(pivot);
    allWheelMeshes.push(spin);
  }

  const baseColor = new THREE.Color(colorHex || spec.defaultColor);

  return {
    group,
    bodyGroup,
    spec,
    paintMat,
    glassMat,
    frontWheels,
    allWheelMeshes,
    headlights,
    taillights,
    hoodMesh,
    frontBumper,
    rearBumper,
    setColor(hex: string) {
      baseColor.set(hex);
      paintMat.color.copy(baseColor);
    },
    applyDamageVisual(hpRatio: number, hitSide?: 'front' | 'rear' | 'side') {
      const dmg = 1 - Math.max(0, Math.min(1, hpRatio));
      // Slight paint dulling/scratch darkening as damage builds
      paintMat.roughness = 0.22 + dmg * 0.52;
      paintMat.clearcoat = Math.max(0.1, 0.85 - dmg * 0.75);
      // Cracked glass darkening
      glassMat.color.setHex(dmg > 0.55 ? 0x2c343b : 0x121d26);
      glassMat.roughness = 0.08 + dmg * 0.45;
      // Physical bumper/hood crunch!
      if (frontBumper) {
        frontBumper.rotation.z = dmg * 0.09 * (hitSide === 'side' ? 1.4 : 1);
        frontBumper.position.y = Math.max(0.32, (id === 'burgut' ? 0.45 : id === 'buxanka' ? 0.44 : 0.42) - dmg * 0.09);
      }
      if (rearBumper) {
        rearBumper.rotation.z = -dmg * 0.06;
      }
      if (hoodMesh) {
        hoodMesh.rotation.x = (id === 'burgut' ? 0.09 : 0.08) + dmg * 0.22;
      }
      // Subtle body lean when badly wrecked
      bodyGroup.rotation.z = dmg > 0.5 ? (dmg - 0.5) * 0.07 : 0;
    },
  };
}

export interface UchastkavoyCarRig {
  group: THREE.Group;
  redLight: THREE.MeshStandardMaterial;
  blueLight: THREE.MeshStandardMaterial;
  wheels: THREE.Object3D[];
}

/**
 * Uchastkavoy Bog'ibekning alohida patrul mashinasi (oq-yashil chiziq + migalka + yozuv)
 */
export function buildUchastkavoyCar(): UchastkavoyCarRig {
  const base = buildCarMesh('comfort', '#f8fafc', '90 U 001 M');
  const group = base.group;

  const greenStripeMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.3, metalness: 0.2 });
  // Side green patrol stripes
  for (const sx of [-0.885, 0.885]) {
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 4.15), greenStripeMat);
    s1.position.set(sx, 0.72, 0);
    base.bodyGroup.add(s1);
  }
  // Hood patrol stripe
  const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.03, 1.0), greenStripeMat);
  hoodStripe.position.set(0, 1.02, 1.42);
  hoodStripe.rotation.x = 0.08;
  base.bodyGroup.add(hoodStripe);

  // Side label panel "UCHASTKAVOY"
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 256;
  labelCanvas.height = 64;
  const ctx = labelCanvas.getContext('2d')!;
  ctx.fillStyle = '#15803d';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('UCHASTKAVOY', 128, 34);
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  const labelMat = new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.4 });
  for (const sx of [-0.895, 0.895]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.24, 1.15), labelMat);
    p.position.set(sx, 0.74, 0.15);
    base.bodyGroup.add(p);
  }

  // Flashing red & blue roof lightbar (migalka)
  const barBase = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 0.07, 0.28),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 })
  );
  barBase.position.set(0, 1.5, -0.1);
  base.bodyGroup.add(barBase);

  const redLight = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.6 });
  const blueLight = new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.2 });
  const rBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.24), redLight);
  rBox.position.set(0.32, 1.58, -0.1);
  const bBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.24), blueLight);
  bBox.position.set(-0.32, 1.58, -0.1);
  base.bodyGroup.add(rBox, bBox);

  return { group, redLight, blueLight, wheels: base.allWheelMeshes };
}
