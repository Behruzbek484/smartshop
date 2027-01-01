import * as THREE from 'three';
import './styles.css';
import { CAR_SPECS, CarId, QualityMode, TimeMode, VILLAGERS, WeatherMode } from './config';
import { buildCarMesh, buildUchastkavoyCar, CarMeshRig, UchastkavoyCarRig } from './cars';
import { buildOstonaWorld, BuiltWorld } from './world';
import { buildHumanMesh, HumanRig, VillagerEntity } from './npc';
import { PhoneUI } from './phone';
import { SoundFX } from './audio';

interface CarEntity {
  id: CarId;
  rig: CarMeshRig;
  pos: THREE.Vector3;
  yaw: number;
  speed: number; // m/s
  steerAngle: number;
  hp: number; // 0..100
  fuel: number; // 0..100
  colorHex: string;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  isSmoke: boolean;
}

// DOM refs
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const loadingScreen = document.getElementById('loading-screen')!;
const loaderFill = document.getElementById('loader-fill')!;
const loaderStatus = document.getElementById('loader-status')!;
const startOverlay = document.getElementById('start-overlay')!;
const startCarPicker = document.getElementById('start-car-picker')!;
const hudTop = document.getElementById('hud-top')!;
const hudLocation = document.getElementById('hud-location')!;
const hudMoney = document.getElementById('hud-money')!;
const hudPlayerHp = document.getElementById('hud-player-hp')!;
const hudAlert = document.getElementById('hud-alert')!;
const speedCluster = document.getElementById('speed-cluster')!;
const hudSpeed = document.getElementById('hud-speed')!;
const hudGear = document.getElementById('hud-gear')!;
const hudCarName = document.getElementById('hud-car-name')!;
const hudCarEmblem = document.getElementById('hud-car-emblem')!;
const hudCarHp = document.getElementById('hud-car-hp')!;
const hudCarFuel = document.getElementById('hud-car-fuel')!;
const rainGlass = document.getElementById('rain-glass')!;
const quickActions = document.getElementById('quick-actions')!;
const touchControls = document.getElementById('touch-controls')!;
const driveTouch = document.getElementById('drive-touch')!;
const walkTouch = document.getElementById('walk-touch')!;
const actionPrompt = document.getElementById('action-prompt')!;
const actionPromptText = document.getElementById('action-prompt-text')!;
const worldLabels = document.getElementById('world-labels')!;
const minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
const taxiBanner = document.getElementById('taxi-banner')!;
const taxiTitle = document.getElementById('taxi-status-title')!;
const taxiDesc = document.getElementById('taxi-status-desc')!;
const taxiDist = document.getElementById('taxi-status-dist')!;
const damageFlash = document.getElementById('damage-flash')!;
const hospitalModal = document.getElementById('hospital-modal')!;
const hospMsg = document.getElementById('hosp-msg')!;

// Renderer
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9ac4de);
scene.fog = new THREE.FogExp2(0xb6d3e6, 0.00145);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.25, 1600);

// Lighting
const hemiLight = new THREE.HemisphereLight(0xdff0ff, 0x8f7a56, 0.95);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
sunLight.position.set(140, 210, 100);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 20;
sunLight.shadow.camera.far = 520;
const shadowBound = 130;
sunLight.shadow.camera.left = -shadowBound;
sunLight.shadow.camera.right = shadowBound;
sunLight.shadow.camera.top = shadowBound;
sunLight.shadow.camera.bottom = -shadowBound;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);
scene.add(sunLight.target);

// Sound
const sfx = new SoundFX();

// Game State
let world: BuiltWorld;
let cars: CarEntity[] = [];
let villagers: VillagerEntity[] = [];
let particles: Particle[] = [];
let landmarkLabels: { el: HTMLDivElement; pos: THREE.Vector3 }[] = [];

let playerRig: HumanRig;
let playerPos = new THREE.Vector3();
let playerYaw = 0;
let playerVy = 0;
let playerOnGround = true;
let playerWalkPhase = 0;
let playerHp = 100;
let money = 50000;
let fines = 0;

let inCar = true;
let activeCarId: CarId = 'burgut';
let selectedStartCar: CarId = 'burgut';
let started = false;
let lightsOn = true;
let camMode: 0 | 1 | 2 = 0; // 0 chase, 1 close hood, 2 high overview
let camYawOffset = 0;
let timeMode: TimeMode = 'day';
let weatherMode: WeatherMode = 'sunny';
let qualityMode: QualityMode = 'high';

// Uchastkavoy Bog'ibek patrol car
let patrolCar: UchastkavoyCarRig | null = null;
let patrolPathIdx = 0;
let patrolPos = new THREE.Vector3();
let patrolYaw = 0;
let patrolDir = 1;

// Rain particle system
let rainPoints: THREE.Points | null = null;
let rainGeo: THREE.BufferGeometry | null = null;
const RAIN_COUNT = 1200;

// Sky Dome shader for realistic horizon-to-zenith gradient
const skyUniforms = {
  topColor: { value: new THREE.Color(0x2f7ec4) },
  bottomColor: { value: new THREE.Color(0xc8e4f5) },
};
const skyGeo = new THREE.SphereGeometry(1200, 24, 16);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: skyUniforms,
  vertexShader: `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 topColor;
    uniform vec3 bottomColor;
    varying vec3 vWorldPos;
    void main() {
      float h = normalize(vWorldPos).y;
      float t = pow(max(h, 0.0), 0.55);
      gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(skyGeo, skyMat));

// Alert timer
let alertTimer = 0;
function showAlert(msg: string, duration = 3.2) {
  hudAlert.textContent = msg;
  hudAlert.classList.remove('hidden');
  alertTimer = duration;
}

// Taxi state
let taxi = {
  active: false,
  phase: 'pickup' as 'pickup' | 'dropoff',
  passenger: null as VillagerEntity | null,
  destName: '',
  destPos: new THREE.Vector3(),
  fare: 0,
};

let taxiMarkerMesh: THREE.Mesh;
let taxiBeamMesh: THREE.Mesh;

// Input state
const keys: Record<string, boolean> = {};
const touchState = {
  gas: false,
  brake: false,
  left: false,
  right: false,
  run: false,
  jump: false,
  joyX: 0,
  joyY: 0,
};

// Camera drag (mobile & desktop)
let draggingCam = false;
let lastDragX = 0;
canvas.addEventListener('pointerdown', (e) => {
  if (!started) return;
  draggingCam = true;
  lastDragX = e.clientX;
});
window.addEventListener('pointermove', (e) => {
  if (!draggingCam) return;
  const dx = e.clientX - lastDragX;
  lastDragX = e.clientX;
  camYawOffset -= dx * 0.0055;
});
window.addEventListener('pointerup', () => {
  draggingCam = false;
});

function setLoader(pct: number, text: string) {
  loaderFill.style.width = `${pct}%`;
  loaderStatus.textContent = text;
}

function getActiveCar(): CarEntity {
  return cars.find((c) => c.id === activeCarId) || cars[0];
}

function applyQuality(mode: QualityMode) {
  qualityMode = mode;
  if (mode === 'low') {
    renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = false;
  } else if (mode === 'medium') {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = true;
  } else {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
  }
  renderer.setSize(window.innerWidth, window.innerHeight);
  showAlert(`Grafika sifati: ${mode === 'low' ? 'Past' : mode === 'medium' ? "O'rtacha" : 'Yuqori'}`, 2);
}

function applyEnvironment() {
  // Base sky + sun by time of day
  let top = 0x2f7ec4;
  let bot = 0xc8e4f5;
  let fogColor = 0xb6d3e6;
  let fogDens = 0.00125;
  let sunInt = 1.9;
  let hemiInt = 0.95;

  if (timeMode === 'morning') {
    top = 0x4b8ec9;
    bot = 0xf5d4b3;
    fogColor = 0xe8d5c2;
    fogDens = 0.0017;
    sunInt = 1.55;
    hemiInt = 0.85;
    sunLight.color.setHex(0xffe2ba);
    sunLight.position.set(180, 75, -90);
    world?.streetLights.forEach((l) => (l.intensity = 0.2));
    world?.lampBulbs.forEach((b) => (b.emissiveIntensity = 0.3));
  } else if (timeMode === 'sunset') {
    top = 0x2c3e66;
    bot = 0xf29f6d;
    fogColor = 0xd68c64;
    fogDens = 0.0016;
    sunInt = 1.45;
    hemiInt = 0.62;
    sunLight.color.setHex(0xffb36b);
    sunLight.position.set(-180, 48, 90);
    world?.streetLights.forEach((l) => (l.intensity = 1.8));
    world?.lampBulbs.forEach((b) => (b.emissiveIntensity = 1.3));
  } else if (timeMode === 'night') {
    top = 0x050b16;
    bot = 0x10203a;
    fogColor = 0x0b1628;
    fogDens = 0.0022;
    sunInt = 0.45;
    hemiInt = 0.28;
    sunLight.color.setHex(0x7aa2d4);
    sunLight.position.set(-100, 160, -80);
    world?.streetLights.forEach((l) => (l.intensity = 2.8));
    world?.lampBulbs.forEach((b) => (b.emissiveIntensity = 1.9));
    lightsOn = true;
  } else {
    sunLight.color.setHex(0xfff1d6);
    sunLight.position.set(140, 210, 100);
    world?.streetLights.forEach((l) => (l.intensity = 0));
    world?.lampBulbs.forEach((b) => (b.emissiveIntensity = 0.15));
  }

  // Modify by WeatherMode
  const isRain = weatherMode === 'rain';
  const isWindy = weatherMode === 'windy';
  if (weatherMode === 'cloudy') {
    top = timeMode === 'night' ? 0x0a101a : 0x5c6b7a;
    bot = timeMode === 'night' ? 0x1a2432 : 0x9aa5b1;
    fogColor = timeMode === 'night' ? 0x131c29 : 0x8f9ba8;
    fogDens = 0.0024;
    sunInt *= 0.55;
    hemiInt *= 0.85;
  } else if (weatherMode === 'rain') {
    top = timeMode === 'night' ? 0x070d16 : 0x354352;
    bot = timeMode === 'night' ? 0x15202e : 0x627080;
    fogColor = timeMode === 'night' ? 0x0f1924 : 0x5d6c7a;
    fogDens = 0.0032;
    sunInt *= 0.42;
    hemiInt *= 0.72;
  } else if (weatherMode === 'fog') {
    fogColor = timeMode === 'night' ? 0x1a2330 : 0xcbd5df;
    fogDens = 0.0072;
    sunInt *= 0.65;
  } else if (weatherMode === 'windy') {
    fogColor = timeMode === 'night' ? 0x161c24 : 0xcfbda3;
    fogDens = 0.0026;
    sunInt *= 0.88;
  }

  skyUniforms.topColor.value.setHex(top);
  skyUniforms.bottomColor.value.setHex(bot);
  scene.background = new THREE.Color(fogColor);
  scene.fog = new THREE.FogExp2(fogColor, fogDens);
  sunLight.intensity = sunInt;
  hemiLight.intensity = hemiInt;

  // Wet glossy roads during rain!
  if (world?.roadMaterials) {
    world.roadMaterials.forEach((m, idx) => {
      if (idx < 2) {
        m.roughness = isRain ? 0.24 : 0.86;
        m.metalness = isRain ? 0.35 : 0.04;
      } else {
        m.roughness = isRain ? 0.55 : 0.96;
      }
    });
  }

  if (rainPoints) rainPoints.visible = isRain;
  sfx.updateWeatherAmbient(isRain, isWindy);
  rainGlass.classList.toggle('hidden', !(isRain && inCar));
  updateCarLights();
}

function setTimeMode(mode: TimeMode) {
  timeMode = mode;
  applyEnvironment();
}

function setWeatherMode(mode: WeatherMode) {
  weatherMode = mode;
  applyEnvironment();
  const label =
    mode === 'sunny'
      ? '☀️ Quyoshli'
      : mode === 'cloudy'
      ? '☁️ Bulutli'
      : mode === 'rain'
      ? "🌧️ Yomg'irli"
      : mode === 'windy'
      ? '💨 Shamolli'
      : '🌫️ Tumanli';
  showAlert(`Ob-havo: ${label}`, 2.5);
}

function updateCarLights() {
  for (const c of cars) {
    c.rig.headlights.emissiveIntensity = lightsOn ? (timeMode === 'night' ? 2.4 : 1.0) : 0.0;
    c.rig.taillights.emissiveIntensity = lightsOn ? 1.1 : 0.2;
  }
}

// Spawn smoke / spark particles
const smokeGeo = new THREE.SphereGeometry(0.28, 6, 6);
const sparkGeo = new THREE.BoxGeometry(0.12, 0.12, 0.12);

function spawnParticle(pos: THREE.Vector3, isSmoke: boolean) {
  const mat = new THREE.MeshBasicMaterial({
    color: isSmoke ? 0x6b7280 : 0xfbbf24,
    transparent: true,
    opacity: isSmoke ? 0.55 : 0.95,
  });
  const mesh = new THREE.Mesh(isSmoke ? smokeGeo : sparkGeo, mat);
  mesh.position.copy(pos);
  scene.add(mesh);
  particles.push({
    mesh,
    vel: new THREE.Vector3(
      (Math.random() - 0.5) * (isSmoke ? 1.4 : 9),
      isSmoke ? 1.8 + Math.random() * 1.4 : 2.5 + Math.random() * 4.5,
      (Math.random() - 0.5) * (isSmoke ? 1.4 : 9)
    ),
    life: 0,
    maxLife: isSmoke ? 1.1 : 0.38,
    isSmoke,
  });
}

function spawnCrashSparks(pos: THREE.Vector3, count = 10) {
  for (let i = 0; i < count; i++) {
    spawnParticle(pos, false);
  }
}

// Start taxi mission
function startTaxiMission() {
  const candidates = villagers.filter((v) => !v.config.isUchastkavoy);
  if (candidates.length === 0) return;
  const passenger = candidates[Math.floor(Math.random() * candidates.length)];
  const dest = world.taxiStops[Math.floor(Math.random() * world.taxiStops.length)];
  const dist = Math.hypot(passenger.pos.x - dest.pos.x, passenger.pos.z - dest.pos.z);
  const fare = Math.max(8000, Math.round((dist * 65 + 7000) / 1000) * 1000);

  taxi = {
    active: true,
    phase: 'pickup',
    passenger,
    destName: dest.name,
    destPos: dest.pos.clone(),
    fare,
  };
  taxiBanner.classList.remove('hidden');
  taxiTitle.textContent = '🚕 Yangi taksi buyurtmasi';
  taxiDesc.textContent = `${passenger.config.name} ni oling`;
  sfx.chime(true);
  showAlert(`🚕 Buyurtma: ${passenger.config.name} → ${dest.name} (${fare.toLocaleString('uz-UZ')} so'm)`, 4);
}

function cancelTaxiMission() {
  if (taxi.passenger) {
    taxi.passenger.hiddenInTaxi = false;
    taxi.passenger.rig.group.visible = true;
  }
  taxi.active = false;
  taxiBanner.classList.add('hidden');
  taxiMarkerMesh.visible = false;
  taxiBeamMesh.visible = false;
}

function triggerHospital(reason: string) {
  sfx.chime(false);
  playerHp = 100;
  const car = getActiveCar();
  car.hp = 100;
  car.speed = 0;
  car.rig.applyDamageVisual(1);
  car.pos.set(world.hospitalPos.x, 0, world.hospitalPos.z + 9);
  car.rig.group.position.copy(car.pos);
  playerPos.set(world.hospitalPos.x + 2.8, 0, world.hospitalPos.z + 9);
  playerRig.group.position.copy(playerPos);
  hospMsg.textContent = reason;
  hospitalModal.classList.remove('hidden');
}

// Switch active car (from phone or garage)
function selectCarAndDrive(id: CarId) {
  const prev = getActiveCar();
  const next = cars.find((c) => c.id === id);
  if (!next) return;
  activeCarId = id;
  // Place chosen car cleanly beside current position
  next.pos.copy(prev.pos);
  next.yaw = prev.yaw;
  next.speed = 0;
  next.rig.group.position.copy(next.pos);
  next.rig.group.rotation.y = next.yaw;
  inCar = true;
  playerRig.group.visible = false;
  updateHudMode();
  showAlert(`🚗 ${next.rig.spec.name} tayyor!`, 2.5);
}

function updateHudMode() {
  if (inCar) {
    speedCluster.classList.remove('hidden');
    driveTouch.classList.remove('hidden');
    walkTouch.classList.add('hidden');
    const c = getActiveCar();
    hudCarName.textContent = c.rig.spec.name;
    hudCarEmblem.textContent = c.rig.spec.emblemLetter;
  } else {
    speedCluster.classList.add('hidden');
    driveTouch.classList.add('hidden');
    walkTouch.classList.remove('hidden');
  }
}

function toggleEnterExitCar() {
  sfx.doorClick();
  if (inCar) {
    const c = getActiveCar();
    c.speed *= 0.25;
    inCar = false;
    // Exit to left door
    const sideX = Math.cos(c.yaw) * 2.2;
    const sideZ = -Math.sin(c.yaw) * 2.2;
    playerPos.set(c.pos.x + sideX, 0, c.pos.z + sideZ);
    playerYaw = c.yaw;
    playerRig.group.position.copy(playerPos);
    playerRig.group.visible = true;
    rainGlass.classList.add('hidden');
    updateHudMode();
  } else {
    // Enter nearest car within 4.5m
    let best: CarEntity | null = null;
    let bestDist = 4.8;
    for (const c of cars) {
      const d = Math.hypot(c.pos.x - playerPos.x, c.pos.z - playerPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    if (best) {
      activeCarId = best.id;
      inCar = true;
      playerRig.group.visible = false;
      rainGlass.classList.toggle('hidden', weatherMode !== 'rain');
      updateHudMode();
      showAlert(`🚗 ${best.rig.spec.name} ga o'tirdingiz`, 2);
    }
  }
}

// Check collision against world buildings
function resolveCircleCollider(pos: THREE.Vector3, radius: number): { hit: boolean; nx: number; nz: number } {
  let hit = false;
  let nx = 0;
  let nz = 0;
  for (const b of world.colliders) {
    const cx = Math.max(b.minX, Math.min(pos.x, b.maxX));
    const cz = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius) {
      const dist = Math.sqrt(distSq) || 0.001;
      const push = radius - dist;
      const ux = dx / dist;
      const uz = dz / dist;
      pos.x += ux * push;
      pos.z += uz * push;
      nx = ux;
      nz = uz;
      hit = true;
    }
  }
  return { hit, nx, nz };
}

// Draw Ostona real map on minimap & phone GPS
function drawMap(targetCanvas: HTMLCanvasElement, scale: number, centerX: number, centerZ: number, full = false) {
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;
  const w = targetCanvas.width;
  const h = targetCanvas.height;
  ctx.fillStyle = '#0c1724';
  ctx.fillRect(0, 0, w, h);

  const tx = (x: number) => (x - centerX) * scale + w / 2;
  const ty = (z: number) => (z - centerZ) * scale + h / 2;

  // Roads
  for (const r of world.roads) {
    ctx.strokeStyle = r.type === 'secondary' || r.type === 'tertiary' ? '#cbd5e1' : r.type === 'unclassified' ? '#94a3b8' : '#475569';
    ctx.lineWidth = r.type === 'secondary' ? (full ? 3.5 : 4) : r.type === 'tertiary' ? 2.5 : 1.4;
    ctx.beginPath();
    ctx.moveTo(tx(r.ax), ty(r.az));
    ctx.lineTo(tx(r.bx), ty(r.bz));
    ctx.stroke();
  }

  // Landmarks
  for (const lm of world.landmarks) {
    ctx.fillStyle = lm.color;
    ctx.beginPath();
    ctx.arc(tx(lm.x), ty(lm.z), full ? 4.5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (full) {
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 9px Segoe UI, sans-serif';
      ctx.fillText(lm.shortName, tx(lm.x) + 6, ty(lm.z) + 3);
    }
  }

  // Uchastkavoy Bog'ibek dot
  if (patrolCar) {
    ctx.fillStyle = '#34d399';
    ctx.fillRect(tx(patrolPos.x) - 3, ty(patrolPos.z) - 3, 6, 6);
  }

  // Villagers (10 boys + Shohruzbek + Bog'ibek)
  for (const v of villagers) {
    if (v.hiddenInTaxi) continue;
    ctx.fillStyle = v.config.isUchastkavoy ? '#34d399' : '#f8fafc';
    ctx.beginPath();
    ctx.arc(tx(v.pos.x), ty(v.pos.z), v.config.isUchastkavoy ? 3.2 : 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Active taxi target
  if (taxi.active) {
    const target = taxi.phase === 'pickup' && taxi.passenger ? taxi.passenger.pos : taxi.destPos;
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tx(target.x), ty(target.z), 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Player / Car arrow
  const p = inCar ? getActiveCar().pos : playerPos;
  const yaw = inCar ? getActiveCar().yaw : playerYaw;
  const px = tx(p.x);
  const py = ty(p.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-yaw + Math.PI);
  ctx.fillStyle = '#10b981';
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(4.5, 5);
  ctx.lineTo(0, 2.5);
  ctx.lineTo(-4.5, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Smartphone instance
const phone = new PhoneUI({
  getState: () => ({
    money,
    playerHp,
    carId: activeCarId,
    carHp: getActiveCar().hp,
    carFuel: getActiveCar().fuel,
    carColor: getActiveCar().colorHex,
    timeMode,
    weatherMode,
    qualityMode,
    taxiActive: taxi.active,
    taxiPhase: taxi.phase,
    taxiPassenger: taxi.passenger?.config.name || '',
    taxiDestName: taxi.destName,
    taxiFare: taxi.fare,
    fines,
  }),
  getLandmarks: () => world.landmarks,
  drawFullMap: (c) => drawMap(c, 0.34, world.spawnPos.x, world.spawnPos.z, true),
  selectCar: (id) => selectCarAndDrive(id),
  setCarColor: (hex) => {
    const c = getActiveCar();
    c.colorHex = hex;
    c.rig.setColor(hex);
  },
  repairCar: () => {
    const c = getActiveCar();
    if (money < 10000) {
      showAlert("Ta'mirlash uchun 10 000 so'm kerak!", 2.5);
      return;
    }
    money -= 10000;
    c.hp = 100;
    c.rig.applyDamageVisual(1);
    sfx.chime(true);
    showAlert(`🔧 ${c.rig.spec.name} to'liq ta'mirlandi!`, 2.5);
  },
  refuelCar: () => {
    const c = getActiveCar();
    if (money < 8000) {
      showAlert("Yoqilg'i quyish uchun 8 000 so'm kerak!", 2.5);
      return;
    }
    money -= 8000;
    c.fuel = 100;
    sfx.chime(true);
    showAlert(`⛽ ${c.rig.spec.name} baki to'ldirildi!`, 2.5);
  },
  callTaxi: () => startTaxiMission(),
  cancelTaxi: () => cancelTaxiMission(),
  callAmbulance: () => triggerHospital("Tez yordam (103) sizni Ostona Kasalxonasiga olib keldi."),
  callContact: (name, greeting) => {
    sfx.chime(true);
    showAlert(`📞 ${name}: "${greeting}"`, 5);
  },
  setTimeMode: (m) => setTimeMode(m),
  setWeatherMode: (m) => setWeatherMode(m),
  setQualityMode: (m) => applyQuality(m),
  teleportTo: (x, z) => {
    const c = getActiveCar();
    if (inCar) {
      c.pos.set(x, 0, z);
      c.speed = 0;
      c.rig.group.position.copy(c.pos);
    } else {
      playerPos.set(x, 0, z);
      playerRig.group.position.copy(playerPos);
    }
    showAlert('GPS orqali manzilga yetib keldingiz!', 2);
  },
  payFines: () => {
    if (money >= fines) {
      money -= fines;
      fines = 0;
      sfx.chime(true);
      showAlert("Barcha jarimalar to'landi!", 2.5);
    } else {
      showAlert("Jarimani to'lash uchun pul yetarli emas!", 2.5);
    }
  },
});

// Touch button binding helper
function bindHold(id: string, key: 'gas' | 'brake' | 'left' | 'right' | 'run' | 'jump') {
  const el = document.getElementById(id);
  if (!el) return;
  const down = (e: Event) => {
    e.preventDefault();
    sfx.unlock();
    touchState[key] = true;
    el.classList.add('active');
  };
  const up = (e: Event) => {
    e.preventDefault();
    touchState[key] = false;
    el.classList.remove('active');
  };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', up);
}

// Virtual Joystick for walking
function setupJoystick() {
  const zone = document.getElementById('joystick-zone')!;
  const knob = document.getElementById('joystick-knob')!;
  let active = false;
  let originX = 0;
  let originY = 0;
  const maxR = 36;

  zone.addEventListener('pointerdown', (e) => {
    active = true;
    const rect = zone.getBoundingClientRect();
    originX = rect.left + rect.width / 2;
    originY = rect.top + rect.height / 2;
    zone.setPointerCapture(e.pointerId);
  });
  zone.addEventListener('pointermove', (e) => {
    if (!active) return;
    let dx = e.clientX - originX;
    let dy = e.clientY - originY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    touchState.joyX = dx / maxR;
    touchState.joyY = dy / maxR;
  });
  const reset = () => {
    active = false;
    touchState.joyX = 0;
    touchState.joyY = 0;
    knob.style.transform = 'translate(-50%, -50%)';
  };
  zone.addEventListener('pointerup', reset);
  zone.addEventListener('pointercancel', reset);
}

// Initialize world
async function init() {
  setLoader(25, 'Ostona qishlog‘i yo‘llari va kanali qurilmoqda...');
  await new Promise((r) => setTimeout(r, 40));

  world = buildOstonaWorld(scene);
  setLoader(60, 'Burgut, Buxanka va Comfort mashinalari tayyorlanmoqda...');
  await new Promise((r) => setTimeout(r, 40));

  // Create the 3 authentic Uzbek cars parked neatly at spawn
  const ids: CarId[] = ['burgut', 'buxanka', 'comfort'];
  const plates = ['90 O 777 AA', '90 O 015 BB', '90 O 555 CC'];
  ids.forEach((id, i) => {
    const spec = CAR_SPECS[id];
    const rig = buildCarMesh(id, spec.defaultColor, plates[i]);
    const sideOffset = (i - 1) * 4.2;
    const px = world.spawnPos.x + Math.cos(world.spawnYaw) * sideOffset;
    const pz = world.spawnPos.z - Math.sin(world.spawnYaw) * sideOffset;
    rig.group.position.set(px, 0, pz);
    rig.group.rotation.y = world.spawnYaw;
    scene.add(rig.group);
    cars.push({
      id,
      rig,
      pos: new THREE.Vector3(px, 0, pz),
      yaw: world.spawnYaw,
      speed: 0,
      steerAngle: 0,
      hp: 100,
      fuel: 100,
      colorHex: spec.defaultColor,
    });
  });

  // Create Uchastkavoy Bog'ibek's own patrol car (white/green with flashing migalka!)
  patrolCar = buildUchastkavoyCar();
  if (world.patrolPath.length > 0) {
    patrolPos.copy(world.patrolPath[0]);
  } else {
    patrolPos.set(world.uchastkavoyPos.x + 6, 0, world.uchastkavoyPos.z + 10);
  }
  patrolCar.group.position.copy(patrolPos);
  scene.add(patrolCar.group);

  // Create 3D Rain particle system
  {
    const positions = new Float32Array(RAIN_COUNT * 3);
    for (let i = 0; i < RAIN_COUNT; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = Math.random() * 45;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0xdbeafe,
      size: 0.28,
      transparent: true,
      opacity: 0.65,
    });
    rainPoints = new THREE.Points(rainGeo, rainMat);
    rainPoints.visible = false;
    scene.add(rainPoints);
  }

  // Create player on-foot character (Behruzbek — game creator!)
  playerRig = buildHumanMesh({
    shirtColor: '#0284c7',
    pantsColor: '#1e293b',
    skinColor: '#d9a77e',
  });
  playerRig.group.visible = false;
  scene.add(playerRig.group);
  playerPos.copy(world.spawnPos);

  setLoader(82, '10 ta mahalla odami va Uchastkavoy joylashtirilmoqda...');
  await new Promise((r) => setTimeout(r, 40));

  // Spawn strictly 10 villagers (including 1 Uchastkavoy!)
  VILLAGERS.forEach((cfg, idx) => {
    const rig = buildHumanMesh(cfg);
    let startPt = world.walkablePoints[idx % world.walkablePoints.length].clone();
    if (cfg.isUchastkavoy) {
      startPt.set(world.uchastkavoyPos.x + 2, 0, world.uchastkavoyPos.z + 8);
    } else if (idx < 3) {
      // Put a few right near center so village immediately feels alive!
      startPt.set(
        world.spawnPos.x + (idx - 1) * 14,
        0,
        world.spawnPos.z + 18 + idx * 6
      );
    }
    rig.group.position.copy(startPt);
    scene.add(rig.group);

    const el = document.createElement('div');
    el.className = `world-label ${cfg.isUchastkavoy ? 'uchastkavoy' : ''}`;
    el.textContent = cfg.isUchastkavoy ? `🛡️ ${cfg.name}` : cfg.name;
    worldLabels.appendChild(el);

    const target = world.walkablePoints[(idx * 3 + 2) % world.walkablePoints.length].clone();
    villagers.push({
      config: cfg,
      rig,
      pos: startPt,
      yaw: 0,
      target,
      speed: cfg.isUchastkavoy ? 1.55 : 1.15 + (idx % 3) * 0.25,
      walkPhase: idx * 0.8,
      waitTimer: 0,
      labelEl: el,
      hiddenInTaxi: false,
    });
  });

  // Landmark floating labels
  for (const lm of world.landmarks) {
    const el = document.createElement('div');
    el.className = 'world-label landmark';
    el.textContent = `${lm.icon} ${lm.shortName}`;
    worldLabels.appendChild(el);
    landmarkLabels.push({ el, pos: new THREE.Vector3(lm.x, 9.5, lm.z) });
  }

  // Taxi marker beacon
  taxiMarkerMesh = new THREE.Mesh(
    new THREE.RingGeometry(2.2, 3.0, 28),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide })
  );
  taxiMarkerMesh.rotation.x = -Math.PI / 2;
  taxiMarkerMesh.position.y = 0.22;
  taxiMarkerMesh.visible = false;
  scene.add(taxiMarkerMesh);

  taxiBeamMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 1.8, 22, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
  );
  taxiBeamMesh.visible = false;
  scene.add(taxiBeamMesh);

  // Build Start Menu Car Picker
  ids.forEach((id) => {
    const spec = CAR_SPECS[id];
    const card = document.createElement('div');
    card.className = `car-card ${id === selectedStartCar ? 'selected' : ''}`;
    card.innerHTML = `
      <div class="car-card-badge">${spec.emblemLetter}</div>
      <div class="car-card-name">${spec.name}</div>
      <div class="car-card-sub">${id === 'burgut' ? 'Krossover' : id === 'buxanka' ? 'Mikroavtobus' : 'Sedan'}</div>
    `;
    card.addEventListener('click', () => {
      selectedStartCar = id;
      startCarPicker.querySelectorAll('.car-card').forEach((c) => c.classList.remove('selected'));
      card.classList.add('selected');
      activeCarId = id;
    });
    startCarPicker.appendChild(card);
  });

  // UI listeners
  document.getElementById('btn-play')!.addEventListener('click', () => {
    sfx.unlock();
    started = true;
    activeCarId = selectedStartCar;
    startOverlay.classList.add('hidden');
    hudTop.classList.remove('hidden');
    quickActions.classList.remove('hidden');
    touchControls.classList.remove('hidden');
    updateHudMode();
    showAlert("Xush kelibsiz! Ostona qishlog'i bo'ylab haydang yoki F bilan tushing.", 4);
  });

  document.getElementById('btn-phone')?.addEventListener('click', () => phone.toggle());
  document.getElementById('btn-weather')?.addEventListener('click', () => {
    const order: WeatherMode[] = ['sunny', 'cloudy', 'rain', 'fog', 'windy'];
    const next = order[(order.indexOf(weatherMode) + 1) % order.length];
    setWeatherMode(next);
  });
  minimapCanvas.addEventListener('click', () => phone.open('map'));
  document.getElementById('btn-cam')?.addEventListener('click', () => {
    camMode = ((camMode + 1) % 3) as 0 | 1 | 2;
    camYawOffset = 0;
  });
  document.getElementById('btn-lights')?.addEventListener('click', () => {
    lightsOn = !lightsOn;
    updateCarLights();
  });
  document.getElementById('btn-horn')?.addEventListener('click', () => {
    sfx.unlock();
    sfx.horn();
  });
  document.getElementById('btn-exit-car')?.addEventListener('click', () => toggleEnterExitCar());
  document.getElementById('btn-hosp-ok')?.addEventListener('click', () => {
    hospitalModal.classList.add('hidden');
  });

  actionPrompt.addEventListener('click', () => handleContextAction());

  bindHold('btn-gas', 'gas');
  bindHold('btn-brake', 'brake');
  bindHold('btn-left', 'left');
  bindHold('btn-right', 'right');
  bindHold('btn-run', 'run');
  bindHold('btn-jump', 'jump');
  setupJoystick();

  // Keyboard
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (!started) return;
    sfx.unlock();
    if (e.code === 'KeyF') toggleEnterExitCar();
    if (e.code === 'KeyP' || e.code === 'Tab') {
      e.preventDefault();
      phone.toggle();
    }
    if (e.code === 'KeyC') camMode = ((camMode + 1) % 3) as 0 | 1 | 2;
    if (e.code === 'KeyL') {
      lightsOn = !lightsOn;
      updateCarLights();
    }
    if (e.code === 'KeyH') sfx.horn();
    if (e.code === 'KeyE') handleContextAction();
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  setLoader(100, 'Tayyor!');
  applyEnvironment();
  setTimeout(() => {
    loadingScreen.classList.add('hidden');
    startOverlay.classList.remove('hidden');
  }, 300);

  requestAnimationFrame(loop);
}

let contextAction: (() => void) | null = null;
function handleContextAction() {
  if (contextAction) contextAction();
}

let lastTime = performance.now();
let uchastkavoyCooldown = 0;
let smokeTimer = 0;

function loop(now: number) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  // Animate canal water texture
  world.waterTex.offset.y -= dt * 0.14;

  // Alert fade
  if (alertTimer > 0) {
    alertTimer -= dt;
    if (alertTimer <= 0) hudAlert.classList.add('hidden');
  }
  if (uchastkavoyCooldown > 0) uchastkavoyCooldown -= dt;

  const focusCar = getActiveCar();
  contextAction = null;
  actionPrompt.classList.add('hidden');

  if (started && !phone.isOpen && hospitalModal.classList.contains('hidden')) {
    if (inCar) {
      const spec = focusCar.rig.spec;
      const throttle = (keys['KeyW'] || keys['ArrowUp'] || touchState.gas ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] || touchState.brake ? 1 : 0);
      const steerInput = (keys['KeyA'] || keys['ArrowLeft'] || touchState.left ? 1 : 0) - (keys['KeyD'] || keys['ArrowRight'] || touchState.right ? 1 : 0);
      const handbrake = !!keys['Space'];

      const maxMs = (spec.maxSpeedKmh / 3.6) * (0.45 + 0.55 * (focusCar.hp / 100));
      if (throttle > 0 && focusCar.fuel > 0) {
        focusCar.speed += spec.accel * dt;
        focusCar.fuel = Math.max(0, focusCar.fuel - spec.fuelBurnRate * dt * 0.45);
      } else if (throttle < 0 && focusCar.fuel > 0) {
        focusCar.speed -= (focusCar.speed > 0 ? spec.brake : spec.accel * 0.65) * dt;
        focusCar.fuel = Math.max(0, focusCar.fuel - spec.fuelBurnRate * dt * 0.25);
      } else {
        focusCar.speed *= Math.pow(0.28, dt);
      }
      if (handbrake) focusCar.speed *= Math.pow(0.04, dt);
      focusCar.speed = Math.max(-maxMs * 0.38, Math.min(maxMs, focusCar.speed));

      // Steering smooth
      const targetSteer = steerInput * 0.52;
      focusCar.steerAngle += (targetSteer - focusCar.steerAngle) * Math.min(1, dt * 8);
      if (Math.abs(focusCar.speed) > 0.25) {
        const dir = focusCar.speed >= 0 ? 1 : -1;
        const speedFactor = Math.min(1, Math.abs(focusCar.speed) / 6.5);
        focusCar.yaw += steerInput * spec.steerSpeed * speedFactor * dir * dt * 0.85;
      }

      // Move
      focusCar.pos.x += Math.sin(focusCar.yaw) * focusCar.speed * dt;
      focusCar.pos.z += Math.cos(focusCar.yaw) * focusCar.speed * dt;

      // Collisions with buildings -> REAL CRASH DAMAGE!
      const col = resolveCircleCollider(focusCar.pos, spec.width * 0.68);
      if (col.hit && Math.abs(focusCar.speed) > 3.2) {
        const impact = Math.abs(focusCar.speed);
        const dmg = Math.min(34, impact * 1.45);
        focusCar.hp = Math.max(0, focusCar.hp - dmg);
        focusCar.rig.applyDamageVisual(focusCar.hp / 100, 'front');
        focusCar.speed *= -0.25;
        sfx.crash(impact / 22);
        spawnCrashSparks(new THREE.Vector3(focusCar.pos.x, 0.8, focusCar.pos.z), 12);
        damageFlash.style.opacity = String(Math.min(0.85, impact / 26));
        setTimeout(() => (damageFlash.style.opacity = '0'), 180);

        if (impact > 11) {
          playerHp = Math.max(0, playerHp - impact * 1.1);
          showAlert(`💥 Kuchli avariya! (-${Math.round(dmg)}% mashina)`, 2.5);
        } else {
          showAlert(`Mashina shikastlandi! (${Math.round(focusCar.hp)}%)`, 1.8);
        }

        if (playerHp <= 0) {
          triggerHospital("Kuchli avariyadan so'ng Ostona Kasalxonasida davolandingiz.");
        } else if (focusCar.hp <= 5) {
          showAlert("Mashina ishdan chiqdi! Avtosalonda yoki telefonda ta'mirlang.", 4);
        }
      }

      // Keep car-to-car simple separation
      for (const other of cars) {
        if (other === focusCar) continue;
        const dx = focusCar.pos.x - other.pos.x;
        const dz = focusCar.pos.z - other.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 3.1 && d > 0.01) {
          const push = (3.1 - d) * 0.5;
          focusCar.pos.x += (dx / d) * push;
          focusCar.pos.z += (dz / d) * push;
          if (Math.abs(focusCar.speed) > 4) {
            focusCar.hp = Math.max(0, focusCar.hp - 6);
            focusCar.rig.applyDamageVisual(focusCar.hp / 100, 'side');
            sfx.crash(0.4);
          }
          focusCar.speed *= 0.4;
        }
      }

      // Visual wheel spin & steer
      focusCar.rig.frontWheels.forEach((fw) => (fw.rotation.y = focusCar.steerAngle));
      focusCar.rig.allWheelMeshes.forEach((wm) => (wm.rotation.x += (focusCar.speed / spec.wheelRadius) * dt));
      focusCar.rig.group.position.copy(focusCar.pos);
      focusCar.rig.group.rotation.y = focusCar.yaw;
      focusCar.rig.bodyGroup.rotation.x = -throttle * 0.018;

      const kmh = Math.round(Math.abs(focusCar.speed) * 3.6);
      hudSpeed.textContent = String(kmh);
      hudGear.textContent = Math.abs(focusCar.speed) < 0.4 ? 'P' : focusCar.speed < 0 ? 'R' : kmh > 95 ? '5' : kmh > 65 ? '4' : kmh > 40 ? '3' : kmh > 20 ? '2' : '1';
      hudCarHp.style.width = `${Math.max(0, focusCar.hp)}%`;
      hudCarHp.style.background = focusCar.hp > 60 ? '#22c55e' : focusCar.hp > 30 ? '#f59e0b' : '#ef4444';
      hudCarFuel.style.width = `${Math.max(0, focusCar.fuel)}%`;
      hudCarFuel.style.background = focusCar.fuel > 25 ? '#38bdf8' : '#ef4444';
      sfx.updateEngine(true, kmh, focusCar.id);

      // Engine smoke when damaged below 60%
      if (focusCar.hp < 60) {
        smokeTimer -= dt;
        if (smokeTimer <= 0) {
          smokeTimer = 0.14;
          const hoodPos = new THREE.Vector3(
            focusCar.pos.x + Math.sin(focusCar.yaw) * 1.4,
            1.15,
            focusCar.pos.z + Math.cos(focusCar.yaw) * 1.4
          );
          spawnParticle(hoodPos, true);
        }
      }

      // Hospital healing zone prompt
      if (Math.hypot(focusCar.pos.x - world.hospitalPos.x, focusCar.pos.z - (world.hospitalPos.z + 7.5)) < 6) {
        actionPrompt.classList.remove('hidden');
        actionPromptText.textContent = '🏥 Kasalxonada davolanish (E)';
        contextAction = () => {
          playerHp = 100;
          sfx.chime(true);
          showAlert("Sog'lig'ingiz 100% tiklandi!", 2.5);
        };
      }
      // Ostona Qabristoni Ziyorat prompt
      if (Math.hypot(focusCar.pos.x - world.cemeteryPos.x, focusCar.pos.z - (world.cemeteryPos.z + 18.2)) < 7.5) {
        actionPrompt.classList.remove('hidden');
        actionPromptText.textContent = '🤲 Qabristonni ziyorat qilish (E)';
        contextAction = () => {
          sfx.chime(true);
          showAlert("🤲 Ziyorat qildingiz. O'tganlarning ruhlari shod bo'lsin!", 4.2);
        };
      }
      // Garage repair prompt
      if (Math.hypot(focusCar.pos.x - world.garagePos.x, focusCar.pos.z - (world.garagePos.z - 6.8)) < 6) {
        actionPrompt.classList.remove('hidden');
        actionPromptText.textContent = "🔧 Mashinani ta'mirlash (E)";
        contextAction = () => {
          if (money >= 5000) {
            money -= 5000;
            focusCar.hp = 100;
            focusCar.rig.applyDamageVisual(1);
            sfx.chime(true);
            showAlert("Mashina ta'mirlandi! (-5 000 so'm)", 2.5);
          } else {
            showAlert("5 000 so'm kerak!", 2);
          }
        };
      }
    } else {
      // ON-FOOT WALKING
      sfx.updateEngine(false, 0);
      let mx = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) + touchState.joyX;
      let mz = (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) - (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) + touchState.joyY;
      const mag = Math.hypot(mx, mz);
      const running = keys['ShiftLeft'] || touchState.run;
      const walkSpeed = running ? 6.8 : 3.9;

      if (mag > 0.12) {
        mx /= Math.max(1, mag);
        mz /= Math.max(1, mag);
        // Move relative to camera yaw
        const forward = new THREE.Vector3(Math.sin(playerYaw + camYawOffset), 0, Math.cos(playerYaw + camYawOffset));
        const right = new THREE.Vector3(-forward.z, 0, forward.x);
        const dir = new THREE.Vector3();
        dir.addScaledVector(right, mx);
        dir.addScaledVector(forward, -mz);
        if (dir.lengthSq() > 0.001) {
          dir.normalize();
          playerPos.x += dir.x * walkSpeed * dt;
          playerPos.z += dir.z * walkSpeed * dt;
          playerRig.group.rotation.y = Math.atan2(dir.x, dir.z);
          playerWalkPhase += dt * (running ? 11 : 7);
          const swing = Math.sin(playerWalkPhase) * 0.55;
          playerRig.leftLeg.rotation.x = swing;
          playerRig.rightLeg.rotation.x = -swing;
          playerRig.leftArm.rotation.x = -swing * 0.7;
          playerRig.rightArm.rotation.x = swing * 0.7;
        }
      } else {
        playerRig.leftLeg.rotation.x *= 0.8;
        playerRig.rightLeg.rotation.x *= 0.8;
        playerRig.leftArm.rotation.x *= 0.8;
        playerRig.rightArm.rotation.x *= 0.8;
      }

      if ((keys['Space'] || touchState.jump) && playerOnGround) {
        playerVy = 6.0;
        playerOnGround = false;
      }
      playerVy -= 15.5 * dt;
      playerPos.y += playerVy * dt;
      if (playerPos.y <= 0) {
        playerPos.y = 0;
        playerVy = 0;
        playerOnGround = true;
      }

      resolveCircleCollider(playerPos, 0.55);
      playerRig.group.position.copy(playerPos);

      // Show enter car button if near any of the 3 cars
      for (const c of cars) {
        if (Math.hypot(c.pos.x - playerPos.x, c.pos.z - playerPos.z) < 4.5) {
          actionPrompt.classList.remove('hidden');
          actionPromptText.textContent = `🚗 ${c.rig.spec.name} ga chiqish (F)`;
          contextAction = () => toggleEnterExitCar();
          break;
        }
      }
      // Ostona Qabristoni Ziyorat prompt (on foot!)
      if (Math.hypot(playerPos.x - world.cemeteryPos.x, playerPos.z - (world.cemeteryPos.z + 18.2)) < 7.5) {
        actionPrompt.classList.remove('hidden');
        actionPromptText.textContent = '🤲 Qabristonni ziyorat qilish (E)';
        contextAction = () => {
          sfx.chime(true);
          showAlert("🤲 Ziyorat qildingiz. O'tganlarning ruhlari shod bo'lsin!", 4.2);
        };
      }
      // NPC Dialogue / Chat prompt (near any villager on foot!)
      for (const v of villagers) {
        if (v.hiddenInTaxi) continue;
        if (Math.hypot(playerPos.x - v.pos.x, playerPos.z - v.pos.z) < 3.4) {
          actionPrompt.classList.remove('hidden');
          actionPromptText.textContent = `💬 ${v.config.name} bilan suhbat (E)`;
          contextAction = () => {
            sfx.chime(true);
            showAlert(`💬 ${v.config.name}: "${v.config.greeting}"`, 4.8);
          };
          break;
        }
      }
    }
  }

  // Update 10 villagers & Uchastkavoy
  const playerWorldPos = inCar ? focusCar.pos : playerPos;
  for (const v of villagers) {
    if (v.hiddenInTaxi) {
      v.labelEl.style.display = 'none';
      continue;
    }
    const distToTarget = Math.hypot(v.target.x - v.pos.x, v.target.z - v.pos.z);
    if (distToTarget < 1.2) {
      v.waitTimer -= dt;
      if (v.waitTimer <= 0) {
        v.waitTimer = 1.5 + Math.random() * 2.5;
        if (v.config.isUchastkavoy) {
          // Uchastkavoy patrols around center & Uchastkavoy punkti
          v.target.set(
            world.uchastkavoyPos.x + (Math.random() - 0.5) * 42,
            0,
            world.uchastkavoyPos.z + (Math.random() - 0.5) * 42
          );
        } else {
          v.target.copy(world.walkablePoints[Math.floor(Math.random() * world.walkablePoints.length)]);
        }
      }
      v.rig.leftLeg.rotation.x *= 0.85;
      v.rig.rightLeg.rotation.x *= 0.85;
    } else {
      const dx = (v.target.x - v.pos.x) / distToTarget;
      const dz = (v.target.z - v.pos.z) / distToTarget;
      v.pos.x += dx * v.speed * dt;
      v.pos.z += dz * v.speed * dt;
      v.yaw = Math.atan2(dx, dz);
      v.rig.group.rotation.y = v.yaw;
      v.walkPhase += dt * 5.2;
      const swing = Math.sin(v.walkPhase) * 0.42;
      v.rig.leftLeg.rotation.x = swing;
      v.rig.rightLeg.rotation.x = -swing;
      v.rig.leftArm.rotation.x = -swing * 0.6;
      v.rig.rightArm.rotation.x = swing * 0.6;
    }
    v.rig.group.position.copy(v.pos);

    // Uchastkavoy monitoring speeding cars!
    if (v.config.isUchastkavoy && started && inCar && uchastkavoyCooldown <= 0) {
      const dToPlayer = Math.hypot(v.pos.x - playerWorldPos.x, v.pos.z - playerWorldPos.z);
      const kmh = Math.abs(focusCar.speed) * 3.6;
      if (dToPlayer < 22 && kmh > 68) {
        uchastkavoyCooldown = 14;
        fines += 15000;
        sfx.whistle();
        showAlert(`🛡️ Uchastkavoy Bog'ibek: Sekinroq haydang! Jarima +15 000 so'm`, 4.2);
      }
    }
  }

  // Update Uchastkavoy Bog'ibek's patrol car along main road + flashing lightbar!
  if (patrolCar) {
    const blink = Math.floor(now / 180) % 2 === 0;
    patrolCar.redLight.emissiveIntensity = blink ? 2.6 : 0.15;
    patrolCar.blueLight.emissiveIntensity = blink ? 0.15 : 2.6;

    if (world.patrolPath.length >= 2) {
      const pt = world.patrolPath[patrolPathIdx];
      const dx = pt.x - patrolPos.x;
      const dz = pt.z - patrolPos.z;
      const dist = Math.hypot(dx, dz);
      const pSpeed = 7.5;
      if (dist < 2.2) {
        patrolPathIdx += patrolDir;
        if (patrolPathIdx >= world.patrolPath.length) {
          patrolDir = -1;
          patrolPathIdx = world.patrolPath.length - 2;
        } else if (patrolPathIdx < 0) {
          patrolDir = 1;
          patrolPathIdx = 1;
        }
      } else {
        patrolPos.x += (dx / dist) * pSpeed * dt;
        patrolPos.z += (dz / dist) * pSpeed * dt;
        patrolYaw = Math.atan2(dx, dz);
      }
      patrolCar.group.position.copy(patrolPos);
      patrolCar.group.rotation.y = patrolYaw;
      patrolCar.wheels.forEach((w) => (w.rotation.x += (pSpeed / 0.33) * dt));
    }

    // Also fine if speeding right past Uchastkavoy patrol car!
    if (started && inCar && uchastkavoyCooldown <= 0) {
      const dPatrol = Math.hypot(patrolPos.x - playerWorldPos.x, patrolPos.z - playerWorldPos.z);
      const kmh = Math.abs(focusCar.speed) * 3.6;
      if (dPatrol < 18 && kmh > 72) {
        uchastkavoyCooldown = 14;
        fines += 15000;
        sfx.siren();
        showAlert(`🚨 Uchastkavoy Bog'ibek patruli: Tezlikni oshirmang! +15 000 so'm`, 4.2);
      }
    }
  }

  // Update falling rain streaks around player
  if (rainPoints && rainGeo && weatherMode === 'rain') {
    rainPoints.position.set(playerWorldPos.x, 0, playerWorldPos.z);
    const attr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < RAIN_COUNT; i++) {
      arr[i * 3 + 1] -= 34 * dt;
      if (arr[i * 3 + 1] < 0) {
        arr[i * 3 + 1] = 38 + Math.random() * 10;
      }
    }
    attr.needsUpdate = true;
  }

  // Taxi mission loop
  if (taxi.active) {
    const target = taxi.phase === 'pickup' && taxi.passenger ? taxi.passenger.pos : taxi.destPos;
    const dist = Math.hypot(playerWorldPos.x - target.x, playerWorldPos.z - target.z);
    taxiDist.textContent = `${Math.round(dist)} m`;
    taxiMarkerMesh.visible = true;
    taxiMarkerMesh.position.set(target.x, 0.22, target.z);
    taxiBeamMesh.visible = true;
    taxiBeamMesh.position.set(target.x, 11, target.z);

    if (dist < 6.5 && inCar) {
      if (taxi.phase === 'pickup' && taxi.passenger) {
        taxi.passenger.hiddenInTaxi = true;
        taxi.passenger.rig.group.visible = false;
        taxi.phase = 'dropoff';
        taxiTitle.textContent = '🚕 Manzilga olib boring';
        taxiDesc.textContent = taxi.destName;
        sfx.chime(true);
        showAlert(`Yo'lovchi chiqdi! Manzil: ${taxi.destName}`, 3);
      } else {
        money += taxi.fare;
        sfx.chime(true);
        showAlert(`✅ Yetkazildi! +${taxi.fare.toLocaleString('uz-UZ')} so'm`, 3.5);
        cancelTaxiMission();
      }
    }
  } else {
    taxiMarkerMesh.visible = false;
    taxiBeamMesh.visible = false;
  }

  // Particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      scene.remove(p.mesh);
      particles.splice(i, 1);
      continue;
    }
    p.mesh.position.addScaledVector(p.vel, dt);
    if (p.isSmoke) {
      p.mesh.scale.addScalar(dt * 1.6);
    } else {
      p.vel.y -= 14 * dt;
    }
    (p.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p.life / p.maxLife) * (p.isSmoke ? 0.5 : 0.95);
  }

  // Update sun shadow camera around player
  sunLight.position.set(playerWorldPos.x + 110, timeMode === 'sunset' ? 48 : 170, playerWorldPos.z + 80);
  sunLight.target.position.copy(playerWorldPos);

  // Camera follow
  if (!started) {
    // Cinematic orbit around the 3 parked Uzbek cars at start screen!
    const a = now * 0.00025;
    camera.position.set(
      world.spawnPos.x + Math.sin(a) * 14,
      5.5,
      world.spawnPos.z + Math.cos(a) * 14
    );
    camera.lookAt(world.spawnPos.x, 1.1, world.spawnPos.z);
  } else if (inCar) {
    const yaw = focusCar.yaw + camYawOffset;
    if (camMode === 0) {
      const dist = 8.4;
      const desired = new THREE.Vector3(
        focusCar.pos.x - Math.sin(yaw) * dist,
        focusCar.pos.y + 3.6,
        focusCar.pos.z - Math.cos(yaw) * dist
      );
      camera.position.lerp(desired, Math.min(1, dt * 8));
      camera.lookAt(focusCar.pos.x, focusCar.pos.y + 1.35, focusCar.pos.z);
    } else if (camMode === 1) {
      // Hood / windshield view
      camera.position.set(
        focusCar.pos.x + Math.sin(focusCar.yaw) * 0.3,
        focusCar.pos.y + 1.7,
        focusCar.pos.z + Math.cos(focusCar.yaw) * 0.3
      );
      camera.lookAt(
        focusCar.pos.x + Math.sin(focusCar.yaw) * 18,
        focusCar.pos.y + 1.3,
        focusCar.pos.z + Math.cos(focusCar.yaw) * 18
      );
    } else {
      camera.position.set(focusCar.pos.x, focusCar.pos.y + 38, focusCar.pos.z + 26);
      camera.lookAt(focusCar.pos);
    }
  } else {
    const yaw = playerYaw + camYawOffset;
    const desired = new THREE.Vector3(
      playerPos.x - Math.sin(yaw) * 5.8,
      playerPos.y + 3.1,
      playerPos.z - Math.cos(yaw) * 5.8
    );
    camera.position.lerp(desired, Math.min(1, dt * 9));
    camera.lookAt(playerPos.x, playerPos.y + 1.4, playerPos.z);
  }

  // Update HUD text
  hudMoney.textContent = `${money.toLocaleString('uz-UZ')} so'm`;
  hudPlayerHp.style.width = `${Math.max(0, playerHp)}%`;

  // Nearest landmark name
  let nearestLm = 'Ostona mahallasi';
  let bestLmDist = 75;
  for (const lm of world.landmarks) {
    const d = Math.hypot(playerWorldPos.x - lm.x, playerWorldPos.z - lm.z);
    if (d < bestLmDist) {
      bestLmDist = d;
      nearestLm = lm.name;
    }
  }
  hudLocation.textContent = nearestLm;

  // Render 3D scene
  renderer.render(scene, camera);

  // Project 3D floating labels (10 villagers + landmarks)
  const projVec = new THREE.Vector3();
  const w = window.innerWidth;
  const h = window.innerHeight;

  for (const v of villagers) {
    if (v.hiddenInTaxi) continue;
    const dist = v.pos.distanceTo(camera.position);
    if (dist > 95) {
      v.labelEl.style.display = 'none';
      continue;
    }
    projVec.set(v.pos.x, v.pos.y + 2.25, v.pos.z).project(camera);
    if (projVec.z > 1) {
      v.labelEl.style.display = 'none';
      continue;
    }
    v.labelEl.style.display = 'block';
    v.labelEl.style.left = `${(projVec.x * 0.5 + 0.5) * w}px`;
    v.labelEl.style.top = `${(-projVec.y * 0.5 + 0.5) * h}px`;
  }

  for (const l of landmarkLabels) {
    const dist = l.pos.distanceTo(camera.position);
    if (dist > 165) {
      l.el.style.display = 'none';
      continue;
    }
    projVec.copy(l.pos).project(camera);
    if (projVec.z > 1) {
      l.el.style.display = 'none';
      continue;
    }
    l.el.style.display = 'block';
    l.el.style.left = `${(projVec.x * 0.5 + 0.5) * w}px`;
    l.el.style.top = `${(-projVec.y * 0.5 + 0.5) * h}px`;
  }

  // Minimap
  if (started) {
    drawMap(minimapCanvas, 0.52, playerWorldPos.x, playerWorldPos.z, false);
  }

  requestAnimationFrame(loop);
}

init();
