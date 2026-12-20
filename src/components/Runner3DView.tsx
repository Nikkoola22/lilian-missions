import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ArrowLeft,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { audio } from '../game/audio';

interface Runner3DViewProps {
  muted: boolean;
  onToggleMute: () => void;
  onExitHome: () => void;
}

const HS_KEY = 'lilian_missions_hs_runner_3d';
const LANE_X = [-2.7, 0, 2.7];

function loadRunnerHighScore(): number {
  try {
    return parseInt(localStorage.getItem(HS_KEY) || '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveRunnerHighScore(score: number) {
  try {
    if (score > loadRunnerHighScore()) {
      localStorage.setItem(HS_KEY, String(Math.floor(score)));
    }
  } catch {
    // ignore
  }
}

export function getRunner3DHighScore(): number {
  return loadRunnerHighScore();
}

interface RunnerHud {
  score: number;
  highScore: number;
  distance: number;
  coins: number;
  combo: number;
  shieldActive: boolean;
  finished: boolean;
  rank: 'S' | 'A' | 'B' | 'C';
}

type ObstacleKind = 'train' | 'barrier' | 'gantry';

interface ActiveObstacle {
  kind: ObstacleKind;
  lane: number;
  z: number;
  length: number;
  mesh: THREE.Group;
  passed: boolean;
}

interface ActiveCoin {
  lane: number;
  y: number;
  z: number;
  isShield: boolean;
  mesh: THREE.Mesh;
  taken: boolean;
}

/** Build bald & mixed-race 3D Lilian character wearing SNCF green high-vis vest */
function createLilian3D(): {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  shieldMesh: THREE.Mesh;
} {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb87a4b, roughness: 0.45, metalness: 0.05 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.5, metalness: 0.08 });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xecfdf5,
    emissive: 0x34d399,
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 });

  // Legs
  const legGeo = new THREE.BoxGeometry(0.28, 0.72, 0.28);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.2, 0.36, 0);
  leftLeg.castShadow = true;
  const leftShoe = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.42), shoeMat);
  leftShoe.position.set(0, -0.32, -0.06);
  leftLeg.add(leftShoe);

  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.2, 0.36, 0);
  rightLeg.castShadow = true;
  const rightShoe = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.42), shoeMat);
  rightShoe.position.set(0, -0.32, -0.06);
  rightLeg.add(rightShoe);

  bodyGroup.add(leftLeg, rightLeg);

  // Torso (SNCF Green High-Vis Vest)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.82, 0.44), vestMat);
  torso.position.set(0, 1.12, 0);
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Reflective stripes around vest
  const stripe1 = new THREE.Mesh(new THREE.BoxGeometry(0.79, 0.1, 0.46), stripeMat);
  stripe1.position.set(0, 0.98, 0);
  const stripe2 = new THREE.Mesh(new THREE.BoxGeometry(0.79, 0.1, 0.46), stripeMat);
  stripe2.position.set(0, 1.24, 0);
  bodyGroup.add(stripe1, stripe2);

  // Arms
  const armGeo = new THREE.BoxGeometry(0.22, 0.68, 0.22);
  const leftArm = new THREE.Mesh(armGeo, skinMat);
  leftArm.position.set(-0.52, 1.12, 0);
  leftArm.castShadow = true;
  const rightArm = new THREE.Mesh(armGeo, skinMat);
  rightArm.position.set(0.52, 1.12, 0);
  rightArm.castShadow = true;
  bodyGroup.add(leftArm, rightArm);

  // Bald & mixed-race head (chauve et métisse)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 16), skinMat);
  head.position.set(0, 1.82, 0);
  head.castShadow = true;
  bodyGroup.add(head);

  // Eco-Shield glowing sphere
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.22, 20, 16),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.6,
      transparent: true,
      opacity: 0.28,
      roughness: 0.1,
    })
  );
  shieldMesh.position.set(0, 1.05, 0);
  shieldMesh.visible = false;
  root.add(shieldMesh);

  return { root, bodyGroup, leftLeg, rightLeg, leftArm, rightArm, shieldMesh };
}

/** Build detailed 3D SNCF Train obstacle with glowing warm windows & LED headlights */
function createTrain3D(colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.32, metalness: 0.45 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.5 });
  const winMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef9c3,
    emissiveIntensity: 1.5,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.45, 9.8), bodyMat);
  body.position.set(0, 1.35, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.32, 9.6), roofMat);
  roof.position.set(0, 2.7, 0);
  g.add(roof);

  // Front windshield facing player (+Z)
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.72, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.8 })
  );
  visor.position.set(0, 1.85, 4.92);
  g.add(visor);

  // Twin bright LED headlights
  const hlGeo = new THREE.SphereGeometry(0.18, 10, 10);
  const hlL = new THREE.Mesh(hlGeo, headMat);
  hlL.position.set(-0.68, 0.92, 4.92);
  const hlR = new THREE.Mesh(hlGeo, headMat);
  hlR.position.set(0.68, 0.92, 4.92);
  g.add(hlL, hlR);

  // Warm glowing side windows
  for (let wz = -3.4; wz <= 3.4; wz += 1.7) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.58, 1.15), winMat);
    win.position.set(0, 1.72, wz);
    g.add(win);
  }
  return g;
}

/** Low SNCF chantier barrier — jump over it! */
function createBarrier3D(): THREE.Group {
  const g = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
  const barMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.25,
    roughness: 0.4,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });

  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 0.16), postMat);
  postL.position.set(-0.95, 0.52, 0);
  const postR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 0.16), postMat);
  postR.position.set(0.95, 0.52, 0);
  const plank = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.42, 0.18), barMat);
  plank.position.set(0, 0.85, 0);
  plank.castShadow = true;

  for (let sx = -0.7; sx <= 0.7; sx += 0.46) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.44, 0.2), stripeMat);
    st.position.set(sx, 0.85, 0);
    g.add(st);
  }
  g.add(postL, postR, plank);
  return g;
}

/** Overhead SNCF signal gantry — roll/slide underneath it! */
function createGantry3D(): THREE.Group {
  const g = new THREE.Group();
  const legMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5, roughness: 0.4 });
  const signMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    emissive: 0xbe123c,
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.7, 0.18), legMat);
  legL.position.set(-1.12, 1.35, 0);
  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.7, 0.18), legMat);
  legR.position.set(1.12, 1.35, 0);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.88, 0.38), signMat);
  beam.position.set(0, 1.75, 0);
  beam.castShadow = true;
  g.add(legL, legR, beam);
  return g;
}

export const Runner3DView: React.FC<Runner3DViewProps> = ({
  muted,
  onToggleMute,
  onExitHome,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  pausedRef.current = paused;

  const [hud, setHud] = useState<RunnerHud>({
    score: 0,
    highScore: loadRunnerHighScore(),
    distance: 0,
    coins: 0,
    combo: 0,
    shieldActive: false,
    finished: false,
    rank: 'C',
  });

  const restartRef = useRef<() => void>(() => {});
  const actionRef = useRef<{
    moveLane: (dir: -1 | 1) => void;
    jump: () => void;
    roll: () => void;
  }>({
    moveLane: () => {},
    jump: () => {},
    roll: () => {},
  });
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;

    // Safe WebGLRenderer setup (Safari Mac Intel & iPhone WebGL friendly)
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'default',
      alpha: false,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f2744);
    scene.fog = new THREE.Fog(0x1b3a5c, 28, 108);

    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 160);
    camera.position.set(0, 4.3, 6.9);
    camera.lookAt(0, 1.5, -14);

    // Golden-hour Paris-Austerlitz Lighting
    const hemi = new THREE.HemisphereLight(0xbae6fd, 0x1e293b, 0.95);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff1d6, 1.55);
    sun.position.set(16, 26, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 85;
    const d = 18;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    scene.add(sun);

    // Ground Ballast & 3 Metallic Railway Tracks
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 180),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0, -55);
    ground.receiveShadow = true;
    scene.add(ground);

    // Left & Right Elevated Stone Platforms of Paris-Austerlitz
    const platMat = new THREE.MeshStandardMaterial({ color: 0xe7dfd1, roughness: 0.85 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
    for (const side of [-1, 1]) {
      const plat = new THREE.Mesh(new THREE.BoxGeometry(7.5, 1.1, 180), platMat);
      plat.position.set(side * 8.2, 0.55, -55);
      plat.receiveShadow = true;
      scene.add(plat);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 180), trimMat);
      trim.position.set(side * 4.6, 1.11, -55);
      scene.add(trim);
    }

    // Continuous 3-track steel rails
    const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.82, roughness: 0.25 });
    for (const lx of LANE_X) {
      for (const off of [-0.62, 0.62]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 180), railMat);
        rail.position.set(lx + off, 0.06, -55);
        scene.add(rail);
      }
    }

    // Scrolling Scenery Pool: Sleepers + Belle Époque Verrière Arches + 3D Trees + Lampposts
    const sceneryRings: THREE.Group[] = [];
    const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.9 });
    const archMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.75 });
    const lampGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
    });

    const RING_SPACING = 12;
    const RING_COUNT = 12;
    for (let i = 0; i < RING_COUNT; i++) {
      const ring = new THREE.Group();
      ring.position.z = 8 - i * RING_SPACING;

      // Wooden sleepers across all 3 tracks
      for (let s = 0; s < 4; s++) {
        for (const lx of LANE_X) {
          const sl = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.06, 0.26), sleeperMat);
          sl.position.set(lx, 0.03, -s * 3);
          ring.add(sl);
        }
      }

      // Towering Paris-Austerlitz Verrière Iron Arch overhead
      const arch = new THREE.Mesh(new THREE.TorusGeometry(9.4, 0.24, 8, 28, Math.PI), archMat);
      arch.position.set(0, 1.1, 0);
      ring.add(arch);

      // Trees & warm lampposts on both platforms
      for (const side of [-1, 1]) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.4, 8), trunkMat);
        trunk.position.set(side * 6.4, 1.8, -4);
        const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 0), leafMat);
        foliage.position.set(side * 6.4, 3.1, -4);
        ring.add(trunk, foliage);

        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.1, 8), archMat);
        pole.position.set(side * 5.0, 2.65, 0);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), lampGlowMat);
        bulb.position.set(side * 5.0, 4.3, 0);
        ring.add(pole, bulb);
      }

      scene.add(ring);
      sceneryRings.push(ring);
    }

    // Player 3D Lilian
    const lilian = createLilian3D();
    scene.add(lilian.root);

    // Dynamic obstacle & coin pools
    const obstacles: ActiveObstacle[] = [];
    const coins: ActiveCoin[] = [];
    const coinGeo = new THREE.TorusGeometry(0.42, 0.14, 10, 18);
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      metalness: 0.75,
      roughness: 0.2,
    });
    const shieldOrbGeo = new THREE.OctahedronGeometry(0.48, 0);
    const shieldOrbMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.8,
      metalness: 0.4,
      roughness: 0.15,
    });

    // Game Simulation State
    let targetLane = 1;
    let currentX = 0;
    let playerY = 0;
    let playerVy = 0;
    let rollTimer = 0;
    let shieldTimer = 0;
    let speed = 24;
    let distance = 0;
    let score = 0;
    let coinCount = 0;
    let combo = 0;
    let highScore = loadRunnerHighScore();
    let finished = false;
    let spawnDist = 14;
    let runCycle = 0;
    let shakeTimer = 0;

    const clearDynamicEntities = () => {
      for (const o of obstacles) scene.remove(o.mesh);
      obstacles.length = 0;
      for (const c of coins) scene.remove(c.mesh);
      coins.length = 0;
    };

    const spawnPattern = (spawnZ: number) => {
      const lanes = [0, 1, 2];
      // Shuffle lanes
      for (let i = lanes.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
      }

      const numObs = Math.random() < 0.58 ? 2 : 1;
      for (let k = 0; k < numObs; k++) {
        const lane = lanes[k];
        const r = Math.random();
        let kind: ObstacleKind;
        let mesh: THREE.Group;
        let length: number;
        if (r < 0.46) {
          kind = 'train';
          const liveries = [0xbe123c, 0x1d4ed8, 0x047857];
          mesh = createTrain3D(liveries[Math.floor(Math.random() * liveries.length)]);
          length = 9.8;
        } else if (r < 0.74) {
          kind = 'barrier';
          mesh = createBarrier3D();
          length = 0.8;
        } else {
          kind = 'gantry';
          mesh = createGantry3D();
          length = 0.9;
        }
        mesh.position.set(LANE_X[lane], 0, spawnZ);
        scene.add(mesh);
        obstacles.push({ kind, lane, z: spawnZ, length, mesh, passed: false });
      }

      // Spawn a welcoming line of spinning Eco-Coins on the open lane!
      const openLane = lanes[2];
      const spawnShield = Math.random() < 0.12 && shieldTimer <= 0;
      for (let c = 0; c < 5; c++) {
        const isShield = spawnShield && c === 2;
        const m = new THREE.Mesh(isShield ? shieldOrbGeo : coinGeo, isShield ? shieldOrbMat : coinMat);
        const cz = spawnZ + 5 - c * 2.5;
        const cy = 1.05;
        m.position.set(LANE_X[openLane], cy, cz);
        scene.add(m);
        coins.push({ lane: openLane, y: cy, z: cz, isShield, mesh: m, taken: false });
      }
    };

    const emitHudState = () => {
      const rank: 'S' | 'A' | 'B' | 'C' =
        score >= 4500 ? 'S' : score >= 2800 ? 'A' : score >= 1400 ? 'B' : 'C';
      setHud({
        score,
        highScore: Math.max(score, highScore),
        distance: Math.floor(distance),
        coins: coinCount,
        combo,
        shieldActive: shieldTimer > 0,
        finished,
        rank,
      });
    };

    const resetRun = () => {
      clearDynamicEntities();
      targetLane = 1;
      currentX = 0;
      playerY = 0;
      playerVy = 0;
      rollTimer = 0;
      shieldTimer = 0;
      speed = 24;
      distance = 0;
      score = 0;
      coinCount = 0;
      combo = 0;
      finished = false;
      spawnDist = 10;
      shakeTimer = 0;
      lilian.root.position.set(0, 0, 0);
      lilian.bodyGroup.scale.set(1, 1, 1);
      lilian.shieldMesh.visible = false;
      spawnPattern(-45);
      spawnPattern(-78);
      audio.playStationJingle();
      emitHudState();
    };

    restartRef.current = resetRun;

    actionRef.current = {
      moveLane: (dir) => {
        if (finished || pausedRef.current) return;
        const next = Math.max(0, Math.min(2, targetLane + dir));
        if (next !== targetLane) {
          targetLane = next;
          audio.playDash();
        }
      },
      jump: () => {
        if (finished || pausedRef.current) return;
        if (playerY <= 0.05) {
          playerVy = 12.6;
          rollTimer = 0;
          audio.playActionTick();
        }
      },
      roll: () => {
        if (finished || pausedRef.current) return;
        if (playerY > 0.1) {
          playerVy = -20; // Fast-drop slam!
        }
        rollTimer = 0.62;
        audio.playDash();
      },
    };

    const syncSize = () => {
      const rect = stage.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      camera.aspect = rect.width / rect.height;
      camera.updateProjectionMatrix();
      renderer.setSize(rect.width, rect.height, false);
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(stage);

    resetRun();

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'KeyP' || e.code === 'Escape') {
        setPaused((p) => !p);
        return;
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'KeyQ') {
        actionRef.current.moveLane(-1);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        actionRef.current.moveLane(1);
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'KeyZ' || e.code === 'Space') {
        actionRef.current.jump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        actionRef.current.roll();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    let rafId = 0;
    let lastTime = performance.now();
    let hudAcc = 0;

    const animate = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (!pausedRef.current && !finished) {
        speed = Math.min(48, 24 + distance * 0.018);
        const step = speed * dt;
        distance += step;
        score += step * 2.2;
        runCycle += dt * (speed * 0.52);

        if (rollTimer > 0) rollTimer = Math.max(0, rollTimer - dt);
        if (shieldTimer > 0) shieldTimer = Math.max(0, shieldTimer - dt);
        if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);

        // Smooth lane X interpolation & banking tilt
        const desiredX = LANE_X[targetLane];
        const prevX = currentX;
        currentX += (desiredX - currentX) * Math.min(1, dt * 15);
        const tilt = (prevX - currentX) * 1.4;

        // Vertical jump physics
        if (playerY > 0 || playerVy !== 0) {
          playerY += playerVy * dt;
          playerVy -= 34 * dt;
          if (playerY <= 0) {
            playerY = 0;
            playerVy = 0;
          }
        }

        // Animate 3D Lilian
        lilian.root.position.set(currentX, playerY, 0);
        lilian.bodyGroup.rotation.z = Math.max(-0.28, Math.min(0.28, tilt));
        const crouchScale = rollTimer > 0 ? 0.5 : 1.0;
        lilian.bodyGroup.scale.y += (crouchScale - lilian.bodyGroup.scale.y) * Math.min(1, dt * 18);
        lilian.shieldMesh.visible = shieldTimer > 0;

        if (playerY > 0.1) {
          lilian.leftLeg.rotation.x = 0.55;
          lilian.rightLeg.rotation.x = -0.45;
          lilian.leftArm.rotation.x = -0.7;
          lilian.rightArm.rotation.x = -0.7;
        } else {
          lilian.leftLeg.rotation.x = Math.sin(runCycle) * 0.85;
          lilian.rightLeg.rotation.x = -Math.sin(runCycle) * 0.85;
          lilian.leftArm.rotation.x = -Math.sin(runCycle) * 0.75;
          lilian.rightArm.rotation.x = Math.sin(runCycle) * 0.75;
        }

        // Scroll scenery rings
        for (const ring of sceneryRings) {
          ring.position.z += step;
          if (ring.position.z > 14) {
            ring.position.z -= RING_COUNT * RING_SPACING;
          }
        }

        // Move & check coins
        for (let i = coins.length - 1; i >= 0; i--) {
          const c = coins[i];
          c.z += step;
          c.mesh.position.z = c.z;
          c.mesh.rotation.y += dt * 3.8;
          if (c.z > 8 || c.taken) {
            scene.remove(c.mesh);
            coins.splice(i, 1);
            continue;
          }
          if (
            Math.abs(c.z) < 1.15 &&
            Math.abs(LANE_X[c.lane] - currentX) < 1.1 &&
            Math.abs(c.y - (playerY + 0.9)) < 1.25
          ) {
            c.taken = true;
            if (c.isShield) {
              shieldTimer = 8.0;
              score += 200;
              audio.playSensitize();
            } else {
              coinCount += 1;
              combo += 1;
              score += 55 + Math.min(combo, 12) * 8;
              audio.playActionTick();
            }
          }
        }

        // Move & check obstacles
        for (let i = obstacles.length - 1; i >= 0; i--) {
          const obs = obstacles[i];
          const obsSpeed = obs.kind === 'train' ? step * 1.48 : step;
          obs.z += obsSpeed;
          obs.mesh.position.z = obs.z;

          if (obs.z > 14) {
            scene.remove(obs.mesh);
            obstacles.splice(i, 1);
            continue;
          }

          const halfLen = obs.length / 2 + 0.45;
          const zHit = Math.abs(obs.z) < halfLen;
          const xHit = Math.abs(LANE_X[obs.lane] - currentX) < 1.05;

          if (zHit && xHit) {
            const clearedByJump = obs.kind === 'barrier' && playerY > 1.05;
            const clearedByRoll = obs.kind === 'gantry' && rollTimer > 0;
            if (!clearedByJump && !clearedByRoll) {
              if (shieldTimer > 0) {
                shieldTimer = 0;
                shakeTimer = 0.25;
                audio.playResolve(4);
                scene.remove(obs.mesh);
                obstacles.splice(i, 1);
              } else {
                finished = true;
                shakeTimer = 0.35;
                if (score > highScore) {
                  highScore = Math.floor(score);
                  saveRunnerHighScore(highScore);
                }
                audio.playMiss();
                emitHudState();
              }
            }
          }
        }

        // Spawn next wave
        spawnDist -= step;
        if (spawnDist <= 0) {
          spawnPattern(-98);
          spawnDist = Math.max(20, 32 - distance * 0.006);
        }

        // Smooth camera follow + subtle shake
        const sx = shakeTimer > 0 ? (Math.random() - 0.5) * 0.35 : 0;
        const sy = shakeTimer > 0 ? (Math.random() - 0.5) * 0.25 : 0;
        camera.position.x += (currentX * 0.48 + sx - camera.position.x) * Math.min(1, dt * 8);
        camera.position.y = 4.25 + playerY * 0.22 + sy;
        camera.lookAt(currentX * 0.3, 1.45 + playerY * 0.15, -14);

        hudAcc += dt;
        if (hudAcc >= 0.08) {
          hudAcc = 0;
          emitHudState();
        }
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      ro.disconnect();
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      clearDynamicEntities();
      renderer.dispose();
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (paused || hud.finished) return;
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const start = swipeStartRef.current;
    if (!start || paused || hud.finished) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const threshold = 22;
    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

    if (Math.abs(dx) > Math.abs(dy)) {
      actionRef.current.moveLane(dx < 0 ? -1 : 1);
    } else if (dy < 0) {
      actionRef.current.jump();
    } else {
      actionRef.current.roll();
    }
    swipeStartRef.current = null;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const start = swipeStartRef.current;
    if (!start || paused || hud.finished) return;
    // Quick tap (no swipe): left third = lane left, right third = lane right, center = jump!
    const canvas = canvasRef.current;
    if (canvas) {
      const rect = canvas.getBoundingClientRect();
      const fracX = (e.clientX - rect.left) / rect.width;
      if (fracX < 0.33) actionRef.current.moveLane(-1);
      else if (fracX > 0.67) actionRef.current.moveLane(1);
      else actionRef.current.jump();
    }
    swipeStartRef.current = null;
  };

  const rankColors: Record<'S' | 'A' | 'B' | 'C', { bg: string; fg: string }> = {
    S: { bg: '#10b981', fg: '#03261d' },
    A: { bg: '#2563eb', fg: '#ffffff' },
    B: { bg: '#f59e0b', fg: '#422006' },
    C: { bg: '#334155', fg: '#f8fafc' },
  };

  return (
    <div className="app-shell">
      <header className="mini-hud-bar" aria-label="Austerlitz Run 3D">
        <div className="mini-hud-left">
          <button
            type="button"
            className="icon-btn"
            onClick={onExitHome}
            title="Retour aux jeux"
            aria-label="Retour à l'accueil"
          >
            <ArrowLeft size={16} />
          </button>
          <div className="hud-brand-pill">
            <span className="hud-act-tag">Austerlitz Run 3D</span>
          </div>
        </div>

        <div className="mini-hud-stats">
          <div className="mini-stat-pill">
            <span className="mini-stat-lbl">Distance</span>
            <strong className="tabular">{hud.distance} m</strong>
          </div>
          <div className="mini-stat-pill">
            <span className="mini-stat-lbl">Éco-Jetons</span>
            <strong className="tabular">{hud.coins}</strong>
          </div>
          {hud.shieldActive && (
            <div className="mini-stat-pill" style={{ borderColor: '#38bdf8', color: '#7dd3fc' }}>
              <strong>Bouclier Éco</strong>
            </div>
          )}
        </div>

        <div className="mini-hud-right">
          <div className="score-block compact">
            <span className="score-value tabular">
              {Math.floor(hud.score).toLocaleString('fr-FR')}
            </span>
            {hud.combo > 1 && <span className="combo-badge tabular">×{hud.combo}</span>}
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              audio.muted = !muted;
              onToggleMute();
            }}
            aria-label={muted ? 'Réactiver le son' : 'Couper le son'}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Reprendre' : 'Pause'}
          >
            {paused ? <Play size={16} /> : <Pause size={16} />}
          </button>
        </div>
      </header>

      <main className="stage-wrapper" ref={stageRef}>
        <canvas
          ref={canvasRef}
          className="game-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => {
            swipeStartRef.current = null;
          }}
          aria-label="Course 3D infinie Paris-Austerlitz"
        />

        {!hud.finished && !paused && (
          <div className="mini-prompt-pill">
            Glissez Gauche/Droite (voies) · Haut (sauter) · Bas (roulade)
          </div>
        )}

        {paused && !hud.finished && (
          <div className="overlay-backdrop" style={{ position: 'absolute' }}>
            <div className="modal-board" style={{ maxWidth: 420, textAlign: 'center' }}>
              <h2 className="display-font" style={{ margin: '0 0 8px', fontSize: 22, color: '#fff' }}>
                Austerlitz Run 3D
              </h2>
              <p style={{ margin: '0 0 18px', fontSize: 13.5, color: '#cbd5e1' }}>
                En pause · {hud.distance} m · {Math.floor(hud.score).toLocaleString('fr-FR')} pts
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                <button type="button" className="btn-primary" onClick={() => setPaused(false)}>
                  <Play size={16} fill="currentColor" />
                  Reprendre
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setPaused(false);
                    restartRef.current();
                  }}
                >
                  <RotateCcw size={15} />
                  Rejouer
                </button>
                <button type="button" className="btn-secondary" onClick={onExitHome}>
                  Autres jeux
                </button>
              </div>
            </div>
          </div>
        )}

        {hud.finished && (
          <div className="overlay-backdrop" style={{ position: 'absolute' }}>
            <div className="modal-board" style={{ maxWidth: 620 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div
                  className="rank-stamp"
                  style={{
                    backgroundColor: rankColors[hud.rank].bg,
                    color: rankColors[hud.rank].fg,
                  }}
                >
                  {hud.rank}
                </div>
                <div>
                  <h2 className="display-font" style={{ margin: 0, fontSize: 24, color: '#fff' }}>
                    Course 3D terminée !
                  </h2>
                  <p className="tabular" style={{ margin: '4px 0 0', fontSize: 13.5, color: '#cbd5e1' }}>
                    Score : <strong>{Math.floor(hud.score).toLocaleString('fr-FR')} pts</strong> · Record :{' '}
                    {Math.floor(hud.highScore).toLocaleString('fr-FR')} pts
                  </p>
                </div>
              </div>

              <div className="report-grid" style={{ marginTop: 14, marginBottom: 14 }}>
                <div className="stat-tile">
                  <div className="stat-tile-label">Distance</div>
                  <div className="stat-tile-val tabular">{hud.distance} m</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-tile-label">Éco-Jetons</div>
                  <div className="stat-tile-val tabular">{hud.coins}</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-tile-label">Record</div>
                  <div className="stat-tile-val tabular">{Math.floor(hud.highScore)}</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-tile-label">Rang</div>
                  <div className="stat-tile-val tabular">{hud.rank}</div>
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    setPaused(false);
                    restartRef.current();
                  }}
                >
                  <RotateCcw size={16} />
                  Rejouer
                </button>
                <button type="button" className="btn-secondary" onClick={onExitHome}>
                  <ArrowLeft size={16} />
                  Choisir un autre jeu
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
