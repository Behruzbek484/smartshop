import * as THREE from 'three';
import ostonaMap from './data/ostona_map.json';
import { LandmarkDef } from './config';
import {
  createAsphaltTexture,
  createDirtRoadTexture,
  createDomeTexture,
  createGroundTexture,
  createSignTexture,
  createWallTexture,
  createWaterTexture,
} from './textures';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  kind: 'building' | 'wall' | 'pole' | 'tree';
}

export interface RoadSegment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  width: number;
  type: string;
}

export interface BuiltWorld {
  roads: RoadSegment[];
  colliders: ColliderBox[];
  landmarks: LandmarkDef[];
  waterTex: THREE.CanvasTexture;
  hospitalPos: THREE.Vector3;
  uchastkavoyPos: THREE.Vector3;
  garagePos: THREE.Vector3;
  cemeteryPos: THREE.Vector3;
  statuePos: THREE.Vector3;
  spawnPos: THREE.Vector3;
  spawnYaw: number;
  streetLights: THREE.PointLight[];
  lampBulbs: THREE.MeshStandardMaterial[];
  walkablePoints: THREE.Vector3[];
  taxiStops: { name: string; pos: THREE.Vector3 }[];
  roadMaterials: THREE.MeshStandardMaterial[];
  patrolPath: THREE.Vector3[];
}

// Deterministic PRNG so Ostona always generates the exact same village
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pointToSegDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 0.0001) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq));
  return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
}

function buildRibbon(
  pts: number[][],
  width: number,
  y: number,
  mat: THREE.Material,
  repeatLen = 12
): THREE.Mesh | null {
  if (pts.length < 2) return null;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let accum = 0;

  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i];
    let dx = 0;
    let dz = 1;
    if (i < pts.length - 1) {
      dx = pts[i + 1][0] - x;
      dz = pts[i + 1][1] - z;
    } else {
      dx = x - pts[i - 1][0];
      dz = z - pts[i - 1][1];
    }
    if (i > 0) {
      accum += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
    }
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * (width / 2);
    const nz = (dx / len) * (width / 2);

    positions.push(x + nx, y, z + nz);
    positions.push(x - nx, y, z - nz);
    const v = accum / repeatLen;
    uvs.push(0, v, 1, v);

    if (i < pts.length - 1) {
      const b = i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function addSignBoard(
  scene: THREE.Scene,
  x: number,
  y: number,
  z: number,
  yaw: number,
  title: string,
  subtitle: string,
  bg: string,
  fg: string,
  w = 5.4,
  h = 1.7
) {
  const mat = new THREE.MeshStandardMaterial({
    map: createSignTexture(title, subtitle, bg, fg),
    roughness: 0.45,
  });
  const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), mat);
  board.position.set(x, y, z);
  board.rotation.y = yaw;
  board.castShadow = true;
  scene.add(board);
}

export function buildOstonaWorld(scene: THREE.Scene): BuiltWorld {
  const rand = mulberry32(413465);
  const colliders: ColliderBox[] = [];
  const roads: RoadSegment[] = [];
  const streetLights: THREE.PointLight[] = [];
  const lampBulbs: THREE.MeshStandardMaterial[] = [];
  const walkablePoints: THREE.Vector3[] = [];
  const landmarks: LandmarkDef[] = [];

  // === 1. GROUND TERRAIN ===
  const groundTex = createGroundTexture();
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    roughness: 0.96,
    metalness: 0.0,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Subtle green cultivated field patches around village outskirts (authentic Khorezm oasis)
  const fieldMat = new THREE.MeshStandardMaterial({ color: 0x5c7a3d, roughness: 0.95 });
  for (let i = 0; i < 28; i++) {
    const angle = (i / 28) * Math.PI * 2;
    const dist = 520 + rand() * 680;
    const w = 140 + rand() * 190;
    const h = 110 + rand() * 160;
    const field = new THREE.Mesh(new THREE.PlaneGeometry(w, h), fieldMat);
    field.rotation.x = -Math.PI / 2;
    field.rotation.z = rand() * 0.4;
    field.position.set(Math.cos(angle) * dist, 0.01, Math.sin(angle) * dist);
    field.receiveShadow = true;
    scene.add(field);
  }

  // === 2. REAL OSTONA KANALI (WATERWAY) ===
  const waterTex = createWaterTexture();
  const waterMat = new THREE.MeshStandardMaterial({
    map: waterTex,
    color: 0x2b8da3,
    roughness: 0.16,
    metalness: 0.35,
  });
  const bankMat = new THREE.MeshStandardMaterial({ color: 0x7b6d52, roughness: 0.95 });
  const canalSegs: RoadSegment[] = [];

  for (const w of ostonaMap.waterways) {
    // Bank wider strip
    const bank = buildRibbon(w.pts, w.width + 6.5, 0.025, bankMat, 16);
    if (bank) scene.add(bank);
    // Shimmering water ribbon
    const water = buildRibbon(w.pts, w.width, 0.04, waterMat, 18);
    if (water) scene.add(water);
    for (let i = 0; i < w.pts.length - 1; i++) {
      canalSegs.push({
        ax: w.pts[i][0],
        az: w.pts[i][1],
        bx: w.pts[i + 1][0],
        bz: w.pts[i + 1][1],
        width: w.width,
        type: 'canal',
      });
    }
  }

  // === 3. REAL OPENSTREETMAP ROADS ===
  const asphaltMainMat = new THREE.MeshStandardMaterial({
    map: createAsphaltTexture(true),
    roughness: 0.86,
    metalness: 0.04,
  });
  const asphaltSecMat = new THREE.MeshStandardMaterial({
    map: createAsphaltTexture(false),
    roughness: 0.88,
    metalness: 0.03,
  });
  const dirtMat = new THREE.MeshStandardMaterial({
    map: createDirtRoadTexture(),
    roughness: 0.96,
    metalness: 0.0,
  });
  const bridgeMat = new THREE.MeshStandardMaterial({ color: 0x8f9499, roughness: 0.85 });

  // Focus dense scenery inside radius 650m around village center
  const FOCUS_RADIUS = 680;
  const roadMaterials: THREE.MeshStandardMaterial[] = [asphaltMainMat, asphaltSecMat, dirtMat];
  const patrolPath: THREE.Vector3[] = [];

  for (const r of ostonaMap.roads) {
    const isMain = r.type === 'secondary' || r.type === 'tertiary';
    const isUnclass = r.type === 'unclassified';
    const mat = isMain ? asphaltMainMat : isUnclass ? asphaltSecMat : dirtMat;
    const y = isMain ? 0.095 : isUnclass ? 0.08 : r.type === 'footway' ? 0.065 : 0.072;

    if (r.type === 'secondary' && patrolPath.length === 0) {
      for (const [px, pz] of r.pts) {
        if (Math.hypot(px, pz) < 420) patrolPath.push(new THREE.Vector3(px, 0, pz));
      }
    }

    const ribbon = buildRibbon(r.pts, r.width, y, mat, isMain ? 10 : 12);
    if (ribbon) scene.add(ribbon);

    // Collect road segments for collision-free placement & minimap
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i];
      const [bx, bz] = r.pts[i + 1];
      roads.push({ ax, az, bx, bz, width: r.width, type: r.type });

      // Walkable points for villagers
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;
      if (Math.hypot(mx, mz) < 380 && r.type !== 'footway') {
        const len = Math.hypot(bx - ax, bz - az) || 1;
        const ox = (-((bz - az) / len)) * (r.width * 0.55 + 1.2);
        const oz = ((bx - ax) / len) * (r.width * 0.55 + 1.2);
        walkablePoints.push(new THREE.Vector3(mx + ox, 0, mz + oz));
      }

      // Check canal bridge crossing
      for (const cs of canalSegs) {
        const dist = pointToSegDist(mx, mz, cs.ax, cs.az, cs.bx, cs.bz);
        if (dist < cs.width * 0.85 && Math.hypot(ax - bx, az - bz) < 40) {
          const bAngle = Math.atan2(bx - ax, bz - az);
          const br = new THREE.Mesh(new THREE.BoxGeometry(r.width + 1.8, 0.25, 13), bridgeMat);
          br.position.set(mx, 0.06, mz);
          br.rotation.y = bAngle;
          br.receiveShadow = true;
          scene.add(br);
          // Concrete side rails
          for (const sx of [-(r.width / 2 + 0.65), r.width / 2 + 0.65]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.9, 13), bridgeMat);
            rail.position.set(
              mx + Math.cos(bAngle) * sx,
              0.55,
              mz - Math.sin(bAngle) * sx
            );
            rail.rotation.y = bAngle;
            rail.castShadow = true;
            scene.add(rail);
          }
          break;
        }
      }
    }

    // Streetlight poles along main road
    if (isMain) {
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.7 });
      const bulbMat = new THREE.MeshStandardMaterial({
        color: 0xfff3c4,
        emissive: 0xffd166,
        emissiveIntensity: 0.2,
      });
      lampBulbs.push(bulbMat);
      for (let i = 0; i < r.pts.length; i += 2) {
        const [x, z] = r.pts[i];
        if (Math.hypot(x, z) > 550) continue;
        const px = x + r.width * 0.58 + 0.8;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 6.2, 6), poleMat);
        pole.position.set(px, 3.1, z);
        pole.castShadow = true;
        scene.add(pole);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.1), poleMat);
        arm.position.set(px - 0.6, 6.1, z);
        scene.add(arm);
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.25), bulbMat);
        bulb.position.set(px - 1.1, 6.0, z);
        scene.add(bulb);
        if (streetLights.length < 8 && Math.hypot(x, z) < 280) {
          const pl = new THREE.PointLight(0xffd27a, 0, 28);
          pl.position.set(px - 1.1, 5.7, z);
          scene.add(pl);
          streetLights.push(pl);
        }
      }
    }
  }

  // Helper to check if a point is clear of roads and canal
  function isClearOfRoadsAndCanal(x: number, z: number, margin: number): boolean {
    for (const seg of roads) {
      if (pointToSegDist(x, z, seg.ax, seg.az, seg.bx, seg.bz) < seg.width * 0.5 + margin) {
        return false;
      }
    }
    for (const seg of canalSegs) {
      if (pointToSegDist(x, z, seg.ax, seg.az, seg.bx, seg.bz) < seg.width * 0.5 + margin + 2.5) {
        return false;
      }
    }
    return true;
  }

  function addCollider(cx: number, cz: number, w: number, d: number, kind: ColliderBox['kind']) {
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      kind,
    });
  }

  // === 4. SPAWN & KEY LANDMARKS ===
  const spawnPos = new THREE.Vector3(ostonaMap.meta.spawn.x, 0, ostonaMap.meta.spawn.z);
  const spawnYaw = ostonaMap.meta.spawn.yaw;

  // Find real polygon centroids for Ostonabobo, Texnikum & Qabriston
  let ostonaboboPos = new THREE.Vector3(-42, 0, 128);
  let texnikumPos = new THREE.Vector3(115, 0, -145);
  let cemeteryPos = new THREE.Vector3(-68, 0, 96);
  for (const p of ostonaMap.polygons) {
    if (p.pts.length < 3) continue;
    const cx = p.pts.reduce((s, pt) => s + pt[0], 0) / p.pts.length;
    const cz = p.pts.reduce((s, pt) => s + pt[1], 0) / p.pts.length;
    if (p.kind === 'tomb' || (p.name && p.name.toLowerCase().includes('mukhtar'))) {
      ostonaboboPos.set(cx, 0, cz);
    }
    if (p.kind === 'college' || (p.name && p.name.toLowerCase().includes('texnikum'))) {
      texnikumPos.set(cx, 0, cz);
    }
    if (p.kind === 'cemetery') {
      cemeteryPos.set(cx, 0, cz);
    }
  }

  // Place Hospital, Uchastkavoy Punkti, Garage, Choyxona, and Behruzbek Haykali conveniently near main road
  const hospitalPos = new THREE.Vector3(spawnPos.x + 28, 0, spawnPos.z - 42);
  const uchastkavoyPos = new THREE.Vector3(spawnPos.x - 24, 0, spawnPos.z - 22);
  const garagePos = new THREE.Vector3(spawnPos.x + 24, 0, spawnPos.z + 22);
  const choyxonaPos = new THREE.Vector3(spawnPos.x - 36, 0, spawnPos.z + 40);
  const statuePos = new THREE.Vector3(spawnPos.x - 14, 0, spawnPos.z + 6);

  // === BEHRUZBEK HAYKALI (Creator's Monument in Ostona Markazi!) ===
  {
    const g = new THREE.Group();
    g.position.copy(statuePos);

    // Circular stone plaza base
    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(5.2, 5.5, 0.16, 28),
      new THREE.MeshStandardMaterial({ color: 0xc8c2b6, roughness: 0.78 })
    );
    plaza.position.y = 0.08;
    plaza.receiveShadow = true;
    g.add(plaza);

    // Marble stepped pedestal
    const marbleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.12 });
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.5, 3.4), marbleMat);
    step1.position.y = 0.4;
    step1.castShadow = true;
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.2, 2.1), marbleMat);
    step2.position.y = 1.75;
    step2.castShadow = true;
    g.add(step1, step2);

    // Golden-bronze creator statue figure (Behruzbek)
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: 0xd4a24c,
      metalness: 0.85,
      roughness: 0.24,
    });
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.3, 0.36), bronzeMat);
    legs.position.y = 3.5;
    legs.castShadow = true;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.05, 0.46), bronzeMat);
    torso.position.y = 4.65;
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 14), bronzeMat);
    head.position.y = 5.52;
    head.castShadow = true;
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.95, 0.24), bronzeMat);
    armL.position.set(0.56, 4.6, 0.12);
    armL.rotation.x = -0.35;
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.95, 0.24), bronzeMat);
    armR.position.set(-0.56, 4.82, 0.22);
    armR.rotation.x = -1.15; // proud wave / pointing forward!
    g.add(legs, torso, head, armL, armR);

    scene.add(g);
    addCollider(statuePos.x, statuePos.z, 2.4, 2.4, 'building');
    addSignBoard(
      scene,
      statuePos.x,
      1.65,
      statuePos.z + 1.15,
      0,
      'BEHRUZBEK',
      "O'yin muallifi va asoschisi",
      '#1e293b',
      '#fde68a',
      2.6,
      0.85
    );
    landmarks.push({
      id: 'statue',
      name: 'Behruzbek Haykali',
      shortName: 'Behruzbek haykali',
      x: statuePos.x,
      z: statuePos.z + 4.5,
      color: '#f59e0b',
      icon: '🗽',
    });
  }

  // === OSTONABOBO QABRISTONI (Cemetery with Ziyorat interaction!) ===
  {
    const g = new THREE.Group();
    g.position.copy(cemeteryPos);
    const fenceMat = new THREE.MeshStandardMaterial({ map: createWallTexture('#c99a6b', true), roughness: 0.92 });
    const tombMat = new THREE.MeshStandardMaterial({ color: 0xbda98d, roughness: 0.9 });
    const groundCem = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 30),
      new THREE.MeshStandardMaterial({ color: 0x8d8265, roughness: 0.96 })
    );
    groundCem.rotation.x = -Math.PI / 2;
    groundCem.position.y = 0.03;
    g.add(groundCem);

    // Low perimeter walls
    const wN = new THREE.Mesh(new THREE.BoxGeometry(34, 1.5, 0.5), fenceMat);
    wN.position.set(0, 0.75, -15);
    const wE = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.5, 30), fenceMat);
    wE.position.set(17, 0.75, 0);
    const wW = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.5, 30), fenceMat);
    wW.position.set(-17, 0.75, 0);
    const wSL = new THREE.Mesh(new THREE.BoxGeometry(13, 1.5, 0.5), fenceMat);
    wSL.position.set(-10.5, 0.75, 15);
    const wSR = new THREE.Mesh(new THREE.BoxGeometry(13, 1.5, 0.5), fenceMat);
    wSR.position.set(10.5, 0.75, 15);
    g.add(wN, wE, wW, wSL, wSR);

    // Traditional Khorezm clay/brick tombs
    for (let row = -2; row <= 2; row++) {
      for (let col = -3; col <= 3; col++) {
        if ((row + col) % 2 !== 0) continue;
        const tomb = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 2.1), tombMat);
        tomb.position.set(col * 3.8, 0.32, row * 4.2 - 1);
        tomb.castShadow = true;
        g.add(tomb);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.1, 8), tombMat);
        cap.rotation.x = Math.PI / 2;
        cap.position.set(col * 3.8, 0.62, row * 4.2 - 1);
        g.add(cap);
      }
    }

    // Ziyorat ring pad at entrance
    const pad = new THREE.Mesh(
      new THREE.RingGeometry(2.4, 3.1, 28),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(0, 0.14, 18.2);
    g.add(pad);

    scene.add(g);
    addSignBoard(
      scene,
      cemeteryPos.x,
      3.8,
      cemeteryPos.z + 15.3,
      0,
      'OSTONA QABRISTONI',
      'Ziyoratgoh • E tugmasi bilan ziyorat',
      '#0f4c5c',
      '#fef3c7',
      7.0,
      1.7
    );
    landmarks.push({
      id: 'cemetery',
      name: 'Ostona Qabristoni',
      shortName: 'Qabriston',
      x: cemeteryPos.x,
      z: cemeteryPos.z + 18.2,
      color: '#38bdf8',
      icon: '🤲',
    });
  }

  // Build Ostonabobo Majmuasi (authentic Khorezm turquoise-dome mausoleum!)
  {
    const g = new THREE.Group();
    g.position.copy(ostonaboboPos);
    const brickMat = new THREE.MeshStandardMaterial({
      map: createWallTexture('#c99a6b', true),
      roughness: 0.88,
    });
    const domeMat = new THREE.MeshStandardMaterial({
      map: createDomeTexture(),
      roughness: 0.28,
      metalness: 0.25,
    });
    // Base hall
    const base = new THREE.Mesh(new THREE.BoxGeometry(16, 7.5, 16), brickMat);
    base.position.y = 3.75;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);
    // Grand peshtoq entrance arch
    const portal = new THREE.Mesh(new THREE.BoxGeometry(8.5, 11.5, 3.2), brickMat);
    portal.position.set(0, 5.75, 8.2);
    portal.castShadow = true;
    g.add(portal);
    const archDark = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 7.2, 0.8),
      new THREE.MeshStandardMaterial({ color: 0x2b211a, roughness: 0.95 })
    );
    archDark.position.set(0, 3.6, 9.6);
    g.add(archDark);
    // Drum & turquoise dome
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.7, 3.2, 20), brickMat);
    drum.position.y = 9.1;
    g.add(drum);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(4.7, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
    dome.position.y = 10.6;
    dome.scale.y = 1.2;
    dome.castShadow = true;
    g.add(dome);
    // Golden spire
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.22, 2.2, 8),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.2 })
    );
    spire.position.y = 17.0;
    g.add(spire);
    scene.add(g);
    addCollider(ostonaboboPos.x, ostonaboboPos.z, 17, 19, 'building');
    addSignBoard(scene, ostonaboboPos.x, 8.5, ostonaboboPos.z + 10.1, 0, 'OSTONABOBO', 'Shayx Muxtor Valiy majmuasi', '#0f4c5c', '#fde68a', 6.4, 1.8);
    landmarks.push({
      id: 'ostonabobo',
      name: 'Ostonabobo Majmuasi',
      shortName: 'Ostonabobo',
      x: ostonaboboPos.x,
      z: ostonaboboPos.z,
      color: '#0ea5e9',
      icon: '🕌',
    });
  }

  // Build Yangiariq 1-son Texnikumi
  {
    const mat = new THREE.MeshStandardMaterial({ map: createWallTexture('#e5dcc8', false), roughness: 0.8 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x2b5f75, roughness: 0.7 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(24, 7.8, 12), mat);
    b.position.set(texnikumPos.x, 3.9, texnikumPos.z);
    b.castShadow = true;
    b.receiveShadow = true;
    scene.add(b);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(25, 0.9, 13), roofMat);
    roof.position.set(texnikumPos.x, 8.2, texnikumPos.z);
    scene.add(roof);
    addCollider(texnikumPos.x, texnikumPos.z, 24, 12, 'building');
    addSignBoard(scene, texnikumPos.x, 6.2, texnikumPos.z + 6.2, 0, '1-SON TEXNIKUM', 'Yangiariq tumani • Ostona', '#1e3a5f', '#ffffff', 7.2, 1.9);
    landmarks.push({
      id: 'texnikum',
      name: 'Yangiariq 1-son Texnikumi',
      shortName: 'Texnikum',
      x: texnikumPos.x,
      z: texnikumPos.z,
      color: '#3b82f6',
      icon: '🎓',
    });
  }

  // Build OSTONA KASALXONASI (Hospital)
  {
    const mat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, emissive: 0x7f1d1d, emissiveIntensity: 0.35 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(16, 6.8, 10), mat);
    b.position.set(hospitalPos.x, 3.4, hospitalPos.z);
    b.castShadow = true;
    b.receiveShadow = true;
    scene.add(b);
    // Red stripe band
    const band = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.55, 10.2), redMat);
    band.position.set(hospitalPos.x, 6.1, hospitalPos.z);
    scene.add(band);
    // Glowing red cross on roof
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.8, 0.4), redMat);
    c1.position.set(hospitalPos.x, 8.2, hospitalPos.z + 4.8);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.9, 0.4), redMat);
    c2.position.set(hospitalPos.x, 8.2, hospitalPos.z + 4.8);
    scene.add(c1, c2);
    // Healing ring pad in front
    const pad = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.4, 28),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(hospitalPos.x, 0.14, hospitalPos.z + 7.5);
    scene.add(pad);
    addCollider(hospitalPos.x, hospitalPos.z, 16, 10, 'building');
    addSignBoard(scene, hospitalPos.x, 5.2, hospitalPos.z + 5.2, 0, '✚ KASALXONA', "Ostona tez yordam va shifoxona", '#991b1b', '#ffffff', 6.8, 1.8);
    landmarks.push({
      id: 'hospital',
      name: 'Ostona Kasalxonasi',
      shortName: 'Kasalxona',
      x: hospitalPos.x,
      z: hospitalPos.z + 7.5,
      color: '#ef4444',
      icon: '🏥',
    });
  }

  // Build UCHASTKAVOY PUNKTI (Neighborhood Inspector Office)
  {
    const mat = new THREE.MeshStandardMaterial({ color: 0xe6f0ea, roughness: 0.72 });
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.5 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(10, 4.6, 8), mat);
    b.position.set(uchastkavoyPos.x, 2.3, uchastkavoyPos.z);
    b.castShadow = true;
    scene.add(b);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.5, 8.6), greenMat);
    roof.position.set(uchastkavoyPos.x, 4.85, uchastkavoyPos.z);
    scene.add(roof);
    addCollider(uchastkavoyPos.x, uchastkavoyPos.z, 10, 8, 'building');
    addSignBoard(scene, uchastkavoyPos.x, 3.8, uchastkavoyPos.z + 4.2, 0, 'UCHASTKAVOY', 'Ostona MFY nozirlik punkti', '#14532d', '#dcfce7', 5.8, 1.5);
    landmarks.push({
      id: 'uchastkavoy',
      name: 'Uchastkavoy Punkti',
      shortName: 'Uchastkavoy',
      x: uchastkavoyPos.x,
      z: uchastkavoyPos.z + 5,
      color: '#10b981',
      icon: '🛡️',
    });
  }

  // Build OSTONA AVTOSALON / GARAJ (repair & car switch)
  {
    const mat = new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.6, metalness: 0.3 });
    const accent = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.4 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(14, 5.2, 9), mat);
    b.position.set(garagePos.x, 2.6, garagePos.z);
    b.castShadow = true;
    scene.add(b);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.5, 9.2), accent);
    stripe.position.set(garagePos.x, 4.8, garagePos.z);
    scene.add(stripe);
    const pad = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.3, 28),
      new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(garagePos.x, 0.14, garagePos.z - 6.8);
    scene.add(pad);
    addCollider(garagePos.x, garagePos.z, 14, 9, 'building');
    addSignBoard(scene, garagePos.x, 4.1, garagePos.z - 4.7, Math.PI, 'AVTOSALON / USTAXONA', 'Burgut • Buxanka • Comfort', '#065f46', '#fde68a', 6.4, 1.7);
    landmarks.push({
      id: 'garage',
      name: 'Avtosalon va Ustaxona',
      shortName: 'Garaj',
      x: garagePos.x,
      z: garagePos.z - 6.8,
      color: '#10b981',
      icon: '🔧',
    });
  }

  // Build CHOYXONA & DO'KON
  {
    const mat = new THREE.MeshStandardMaterial({ map: createWallTexture('#d9c5a3', false), roughness: 0.85 });
    const awning = new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.6 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(12, 4.5, 8), mat);
    b.position.set(choyxonaPos.x, 2.25, choyxonaPos.z);
    b.castShadow = true;
    scene.add(b);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.4, 10), awning);
    roof.position.set(choyxonaPos.x, 4.5, choyxonaPos.z - 0.5);
    scene.add(roof);
    addCollider(choyxonaPos.x, choyxonaPos.z, 12, 8, 'building');
    addSignBoard(scene, choyxonaPos.x, 3.6, choyxonaPos.z - 4.2, Math.PI, 'OSTONA CHOYXONA', "Oziq-ovqat do'koni", '#155e75', '#fef3c7', 5.8, 1.5);
    landmarks.push({
      id: 'choyxona',
      name: "Ostona Choyxona va Do'kon",
      shortName: 'Choyxona',
      x: choyxonaPos.x,
      z: choyxonaPos.z - 6,
      color: '#f59e0b',
      icon: '🍵',
    });
  }

  // === 5. AUTHENTIC KHOREZM MAHALLA HOUSES (hovli) ===
  const wallMats = [
    new THREE.MeshStandardMaterial({ map: createWallTexture('#d7c2a2', false), roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ map: createWallTexture('#c99a6b', true), roughness: 0.92 }),
    new THREE.MeshStandardMaterial({ map: createWallTexture('#e5dfd3', false), roughness: 0.88 }),
    new THREE.MeshStandardMaterial({ map: createWallTexture('#cbb593', true), roughness: 0.9 }),
  ];
  const roofMats = [
    new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.82 }),
    new THREE.MeshStandardMaterial({ color: 0x7c5340, roughness: 0.86 }),
    new THREE.MeshStandardMaterial({ color: 0x3b6e5c, roughness: 0.78 }),
    new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.8 }),
  ];
  const gateMats = [
    new THREE.MeshStandardMaterial({ color: 0x1e5631, roughness: 0.5, metalness: 0.35 }),
    new THREE.MeshStandardMaterial({ color: 0x3b302a, roughness: 0.6, metalness: 0.25 }),
    new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.5, metalness: 0.3 }),
  ];
  const winMat = new THREE.MeshStandardMaterial({ color: 0x263845, roughness: 0.2, metalness: 0.4 });

  const landmarkCenters = [
    { x: ostonaboboPos.x, z: ostonaboboPos.z, r: 28 },
    { x: texnikumPos.x, z: texnikumPos.z, r: 26 },
    { x: hospitalPos.x, z: hospitalPos.z, r: 22 },
    { x: uchastkavoyPos.x, z: uchastkavoyPos.z, r: 16 },
    { x: garagePos.x, z: garagePos.z, r: 18 },
    { x: choyxonaPos.x, z: choyxonaPos.z, r: 18 },
    { x: spawnPos.x, z: spawnPos.z, r: 18 },
  ];

  const placedHouses: { x: number; z: number }[] = [];
  let houseCount = 0;

  for (const r of ostonaMap.roads) {
    if (houseCount >= 180) break;
    if (r.type === 'footway') continue;
    for (let i = 0; i < r.pts.length - 1; i++) {
      if (houseCount >= 180) break;
      const [ax, az] = r.pts[i];
      const [bx, bz] = r.pts[i + 1];
      const segLen = Math.hypot(bx - ax, bz - az);
      if (segLen < 18) continue;
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;
      if (Math.hypot(mx, mz) > FOCUS_RADIUS) continue;

      const angle = Math.atan2(bx - ax, bz - az);
      const nx = -((bz - az) / segLen);
      const nz = (bx - ax) / segLen;

      for (const side of [-1, 1]) {
        if (rand() > 0.58) continue;
        const offset = r.width * 0.5 + 11 + rand() * 5;
        const hx = mx + nx * side * offset;
        const hz = mz + nz * side * offset;
        if (!isClearOfRoadsAndCanal(hx, hz, 6.2)) continue;
        if (landmarkCenters.some((l) => Math.hypot(hx - l.x, hz - l.z) < l.r)) continue;
        if (placedHouses.some((h) => Math.hypot(hx - h.x, hz - h.z) < 16)) continue;

        const w = 8 + rand() * 5.5;
        const d = 6.5 + rand() * 4.5;
        const h = 3.2 + rand() * 2.2;
        const wm = wallMats[Math.floor(rand() * wallMats.length)];
        const rm = roofMats[Math.floor(rand() * roofMats.length)];
        const gm = gateMats[Math.floor(rand() * gateMats.length)];

        const house = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wm);
        house.position.set(hx, h / 2, hz);
        house.rotation.y = angle;
        house.castShadow = true;
        house.receiveShadow = true;
        scene.add(house);

        const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.35, d + 0.5), rm);
        roof.position.set(hx, h + 0.17, hz);
        roof.rotation.y = angle;
        scene.add(roof);

        // Courtyard front wall with green/brown Khorezm darvoza gate facing road
        const gx = hx - nx * side * (d * 0.5 + 3.2);
        const gz = hz - nz * side * (d * 0.5 + 3.2);
        const gate = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.3, 0.25), gm);
        gate.position.set(gx, 1.15, gz);
        gate.rotation.y = angle + Math.PI / 2;
        gate.castShadow = true;
        scene.add(gate);

        // Simple window
        const win = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 0.12), winMat);
        win.position.set(hx - nx * side * (d * 0.5 + 0.04), h * 0.55, hz - nz * side * (d * 0.5 + 0.04));
        win.rotation.y = angle;
        scene.add(win);

        addCollider(hx, hz, w * 0.9, d * 0.9, 'building');
        placedHouses.push({ x: hx, z: hz });
        houseCount++;
      }
    }
  }

  // === 6. TREES (KHOREZM POPLAR / TERAK & MULBERRY / TUT) ===
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.95 });
  const leafMats = [
    new THREE.MeshStandardMaterial({ color: 0x3b6e2f, roughness: 0.88 }),
    new THREE.MeshStandardMaterial({ color: 0x4d7c32, roughness: 0.88 }),
    new THREE.MeshStandardMaterial({ color: 0x2f5a28, roughness: 0.9 }),
  ];

  let treeCount = 0;
  // Trees lining Ostona kanali
  for (const cs of canalSegs) {
    if (treeCount > 240) break;
    const mx = (cs.ax + cs.bx) * 0.5;
    const mz = (cs.az + cs.bz) * 0.5;
    if (Math.hypot(mx, mz) > FOCUS_RADIUS) continue;
    const len = Math.hypot(cs.bx - cs.ax, cs.bz - cs.az) || 1;
    const nx = -((cs.bz - cs.az) / len);
    const nz = (cs.bx - cs.ax) / len;
    for (const side of [-1, 1]) {
      if (rand() > 0.72) continue;
      const tx = mx + nx * side * (cs.width * 0.5 + 4.8 + rand() * 3.5);
      const tz = mz + nz * side * (cs.width * 0.5 + 4.8 + rand() * 3.5);
      if (!isClearOfRoadsAndCanal(tx, tz, 1.5)) continue;
      const isPoplar = rand() > 0.45;
      const th = isPoplar ? 8 + rand() * 5 : 4.2 + rand() * 2;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, th * 0.48, 6), trunkMat);
      trunk.position.set(tx, th * 0.24, tz);
      trunk.castShadow = true;
      scene.add(trunk);
      const lm = leafMats[Math.floor(rand() * leafMats.length)];
      const crown = isPoplar
        ? new THREE.Mesh(new THREE.ConeGeometry(1.7, th * 0.85, 7), lm)
        : new THREE.Mesh(new THREE.DodecahedronGeometry(2.5 + rand() * 0.8, 0), lm);
      crown.position.set(tx, isPoplar ? th * 0.72 : th * 0.65, tz);
      crown.castShadow = true;
      scene.add(crown);
      treeCount++;
    }
  }

  // Scattered village trees
  for (let i = 0; i < 160; i++) {
    const a = rand() * Math.PI * 2;
    const rad = 45 + rand() * 520;
    const tx = Math.cos(a) * rad;
    const tz = Math.sin(a) * rad;
    if (!isClearOfRoadsAndCanal(tx, tz, 3.2)) continue;
    if (placedHouses.some((h) => Math.hypot(tx - h.x, tz - h.z) < 9)) continue;
    if (landmarkCenters.some((l) => Math.hypot(tx - l.x, tz - l.z) < l.r * 0.8)) continue;
    const isPoplar = rand() > 0.5;
    const th = isPoplar ? 9 + rand() * 5 : 4.8 + rand() * 2;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, th * 0.45, 6), trunkMat);
    trunk.position.set(tx, th * 0.22, tz);
    scene.add(trunk);
    const lm = leafMats[Math.floor(rand() * leafMats.length)];
    const crown = isPoplar
      ? new THREE.Mesh(new THREE.ConeGeometry(1.8, th * 0.82, 7), lm)
      : new THREE.Mesh(new THREE.DodecahedronGeometry(2.4 + rand(), 0), lm);
    crown.position.set(tx, th * 0.68, tz);
    crown.castShadow = true;
    scene.add(crown);
  }

  const taxiStops = [
    { name: 'Ostonabobo Majmuasi', pos: new THREE.Vector3(ostonaboboPos.x, 0, ostonaboboPos.z + 14) },
    { name: 'Ostona Kasalxonasi', pos: new THREE.Vector3(hospitalPos.x, 0, hospitalPos.z + 8.5) },
    { name: 'Yangiariq 1-son Texnikumi', pos: new THREE.Vector3(texnikumPos.x, 0, texnikumPos.z + 10) },
    { name: 'Uchastkavoy Punkti', pos: new THREE.Vector3(uchastkavoyPos.x, 0, uchastkavoyPos.z + 6) },
    { name: 'Ostona Choyxona', pos: new THREE.Vector3(choyxonaPos.x, 0, choyxonaPos.z - 6) },
    { name: 'Ostona Avtosalon', pos: new THREE.Vector3(garagePos.x, 0, garagePos.z - 7.5) },
    { name: 'Ostona Markazi', pos: spawnPos.clone() },
  ];

  // Ensure walkable points always has a fallback ring
  if (walkablePoints.length < 15) {
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      walkablePoints.push(new THREE.Vector3(spawnPos.x + Math.cos(a) * 28, 0, spawnPos.z + Math.sin(a) * 28));
    }
  }

  return {
    roads,
    colliders,
    landmarks,
    waterTex,
    hospitalPos,
    uchastkavoyPos,
    garagePos,
    cemeteryPos,
    statuePos,
    spawnPos,
    spawnYaw,
    streetLights,
    lampBulbs,
    walkablePoints,
    taxiStops,
    roadMaterials,
    patrolPath,
  };
}
