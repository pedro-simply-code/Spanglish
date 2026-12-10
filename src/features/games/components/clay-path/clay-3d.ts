import type * as THREE_NS from "three";
import type { RoundedBoxGeometry as RoundedBoxGeometryType } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createClayToolkit } from "@/features/games/lib/clay-look";
import type { AvatarModel } from "@/features/games/components/avatar/avatar-model";
import type { ClayChallenge, ClayLevel, ClayPerson } from "@/features/games/data/clay-path";

/*
 * "Moldea tu camino" in 3D (Three.js): a side-scrolling platformer where
 * everything is made of modelling clay (rounded shapes, a soft fingerprint
 * texture, squash and stretch). The level comes from `ClayLevel`; blocked
 * parts of the path are challenges, each with a clay person standing next
 * to it. When the explorer reaches one, the game tells React
 * (`state.challenge`); React asks the Spanish question and calls `solve(id)`
 * (the clay takes shape: bridge, ramp, stairs, tower, spring, boat, barrier
 * or boulder) or `fail(id)` (the clay wobbles and melts a little).
 */

type Three = typeof THREE_NS;
type RoundedBox = typeof RoundedBoxGeometryType;

export type ClayStatus = "ready" | "playing" | "won";
export type ClayState = {
  status: ClayStatus;
  /** The challenge in front of the explorer (React shows its question). */
  challenge: string | null;
  solved: string[];
};
export type ClayTouch = { left: boolean; right: boolean; jump: boolean };
export type ClayBridge = {
  touch: ClayTouch;
  onState: (state: ClayState) => void;
};
export type ClayGame = {
  start: () => void;
  /** The right answer: the clay takes shape (the explorer waits until it is ready). */
  solve: (id: string) => void;
  /** A wrong answer: the clay wobbles and melts a little. */
  fail: (id: string) => void;
  /** Close the challenge without answering (it opens again when you come back). */
  leave: () => void;
  /** Puts the student's avatar in the game (it can change while playing). */
  setHero: (build: HeroBuilder) => void;
  /** The pause menu: everything stops (and keys do nothing) while it is open. */
  setPaused: (paused: boolean) => void;
  /** Ends the level now (from the pause menu): back to the start, not passed. */
  reset: () => void;
  destroy: () => void;
};
/** Makes the student's clay avatar (avatar-model.ts, loaded with Three.js). */
export type HeroBuilder = () => AvatarModel;

/** The avatar is about 1.3 tall; a bit bigger it matches the people of the game. */
const HERO_SCALE = 1.2;

const GRAVITY = 30;
const JUMP_SPEED = 10.2;
const RUN_SPEED = 5;
const HALF_W = 0.32;
const STEP = 0.32;
const COYOTE = 0.1;
const JUMP_BUFFER = 0.12;
/** Height of the lump of clay a tower grows from (low enough to step on). */
const LUMP = 0.28;
const STAIRS = 5;

const PASTELS = [0xf28c8c, 0xf6c177, 0x9ad0a6, 0x8fb8f0, 0xc5a3e6, 0xf5a3c7];
/** Clothes of the clay people (shirt, trousers, hat). */
const LOOKS = [
  { shirt: 0x5b8def, pants: 0x34495e, hat: 0xf6c177, skin: 0xe8b48f },
  { shirt: 0x2f4f8f, pants: 0x1f2d4a, hat: 0x1f2d4a, skin: 0xc68b5e },
  { shirt: 0xd96c9a, pants: 0x6b4f8f, hat: 0x9ad0a6, skin: 0xf1c7a1 },
  { shirt: 0x5fb37c, pants: 0x3c4a5e, hat: 0xf28c8c, skin: 0xa8714a },
  { shirt: 0xf2b134, pants: 0x4a3b2a, hat: 0x7a5236, skin: 0xd9a27a },
  { shirt: 0xffffff, pants: 0x5b6b7f, hat: 0x8fb8f0, skin: 0xf1c7a1 },
];
const BUILD_SECONDS: Record<ClayChallenge["kind"], number> = {
  bridge: 1.6,
  stretch: 1.2,
  ramp: 1.3,
  stairs: 1.6,
  tower: 1.6,
  spring: 0.9,
  boat: 4.2,
  gate: 1.1,
  boulder: 1.2,
};

type Solid = { x0: number; x1: number; topAt: (x: number) => number };

type Site = {
  data: ClayChallenge;
  /** Height of the ground where the challenge starts. */
  base: number;
  solved: boolean;
  /** 0 → 1 while the clay takes shape. */
  progress: number;
  building: boolean;
  group: THREE_NS.Group;
  /** The clay that changes (slabs, lump, ramp, steps, tower, spring, boat, barrier arm, boulder). */
  pieces: THREE_NS.Object3D[];
  /** Extra parts: the traffic light's red and green lamps. */
  lamps: THREE_NS.Mesh[];
  sign: THREE_NS.Sprite;
  npc: THREE_NS.Group;
  shake: number;
};

export function createClayGame(THREE: Three, RoundedBoxGeometry: RoundedBox, container: HTMLElement, bridge: ClayBridge, level: ClayLevel, buildHero: HeroBuilder): ClayGame {
  /* ------------------------------------------------------------ renderer */
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const sky = new THREE.Color(level.palette.sky);
  scene.background = sky;
  scene.fog = new THREE.Fog(sky, 26, 60);
  const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 200);

  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x8a6b5a, 1.35));
  const sun = new THREE.DirectionalLight(0xffe2c0, 2.3);
  sun.position.set(6, 14, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 12, bottom: -8, near: 1, far: 50 });
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.0008;
  scene.add(sun, sun.target);

  /* ---------------------------------------------------------- clay look */
  const disposables: { dispose: () => void }[] = [];
  const toolkit = createClayToolkit(THREE, RoundedBoxGeometry, disposables);
  const { bumpMap, clay, shade, mesh, ball, capsule, cylinder, rounded } = toolkit;
  const keep = <G extends THREE_NS.BufferGeometry>(geometry: G) => {
    disposables.push(geometry);
    return geometry;
  };

  /** Text on a little clay plaque (signs, words on the bridge). */
  const plaque = (text: string, options: { size?: number; color?: string; ink?: string } = {}) => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    const font = `900 ${options.size ?? 44}px "Trebuchet MS", Arial, sans-serif`;
    ctx.font = font;
    const width = Math.ceil(ctx.measureText(text).width + 44);
    const height = Math.ceil((options.size ?? 44) * 1.6);
    canvas.width = width;
    canvas.height = height;
    ctx.font = font;
    ctx.fillStyle = options.color ?? "#fff6e5";
    ctx.strokeStyle = "rgba(90, 60, 40, .55)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(4, 4, width - 8, height - 8, height / 2.4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = options.ink ?? "#5a3b28";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, width / 2, height / 2 + 2);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({ map: texture, depthWrite: false });
    disposables.push(texture, material);
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(width / 150, height / 150, 1);
    return sprite;
  };

  /** A clay person: legs, round body, arms, head with eyes, a little hat. */
  const makeCharacter = (look: { shirt: number; pants: number; hat: number; skin: number }) => {
    const group = new THREE.Group();
    const pivot = new THREE.Group();
    group.add(pivot);
    const legL = mesh(capsule(0.11, 0.22), look.pants, -0.13, 0.22, 0);
    const legR = mesh(capsule(0.11, 0.22), look.pants, 0.13, 0.22, 0);
    const torso = mesh(capsule(0.3, 0.32), look.shirt, 0, 0.72, 0);
    const armL = mesh(capsule(0.085, 0.3), look.shirt, -0.36, 0.75, 0);
    const armR = mesh(capsule(0.085, 0.3), look.shirt, 0.36, 0.75, 0);
    const head = mesh(ball(0.3), look.skin, 0, 1.28, 0);
    for (const side of [-1, 1]) {
      const eye = mesh(ball(0.075), 0xffffff, side * 0.11, 0.04, 0.25, false);
      eye.add(mesh(ball(0.04), 0x2b2118, 0, 0, 0.05, false));
      head.add(eye);
    }
    head.add(mesh(ball(0.06), shade(look.skin, -0.06), 0, -0.04, 0.3, false));
    pivot.add(legL, legR, torso, armL, armR, head);
    pivot.add(mesh(cylinder(0.26, 0.3, 0.16), look.hat, 0, 1.55, 0));
    group.traverse((child) => {
      if ((child as THREE_NS.Mesh).isMesh) child.castShadow = true;
    });
    return { group, pivot, legL, legR, armL, armR };
  };

  /* -------------------------------------------------------------- world */
  const world = new THREE.Group();
  scene.add(world);
  const solids: Solid[] = [];
  let seed = 11;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // Ground: lumps of clay side by side (handmade look), top exactly at `top`.
  for (const piece of level.ground) {
    solids.push({ x0: piece.x0, x1: piece.x1, topAt: () => piece.top });
    const count = Math.max(1, Math.round((piece.x1 - piece.x0) / 2.4));
    const width = (piece.x1 - piece.x0) / count;
    for (let i = 0; i < count; i++) {
      const height = piece.top + 6;
      const color = i % 2 ? level.palette.ground : shade(level.palette.ground, 0.03);
      world.add(mesh(rounded(width + 0.06, height, 3.2 + random() * 0.4, 0.3), color, piece.x0 + width * (i + 0.5), piece.top - height / 2, -0.2 + random() * 0.2));
    }
    // Little flowers and pebbles on top.
    for (let x = piece.x0 + 0.6; x < piece.x1 - 0.4; x += 1.3 + random() * 1.6) {
      if (random() < 0.5) {
        const flower = new THREE.Group();
        flower.add(mesh(cylinder(0.03, 0.03, 0.3), 0x5e9c5a, 0, 0.15, 0));
        flower.add(mesh(ball(0.09), PASTELS[Math.floor(random() * PASTELS.length)]!, 0, 0.32, 0));
        flower.position.set(x, piece.top, -1.2 + random() * 0.4);
        world.add(flower);
      } else {
        const pebble = mesh(ball(0.12 + random() * 0.08), shade(level.palette.side, 0.05), x, piece.top + 0.04, -1.3 + random() * 0.5);
        pebble.scale.y = 0.55;
        world.add(pebble);
      }
    }
  }

  // Clouds and a sun (not indoors).
  const clouds: THREE_NS.Group[] = [];
  // Clouds glow a little, so they stay white seen from below.
  const cloudMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6ea, emissiveIntensity: 0.55, roughness: 1, bumpMap, bumpScale: 1 });
  disposables.push(cloudMaterial);
  for (let i = 0; i < Math.ceil(level.width / 7) + 2; i++) {
    const cloud = new THREE.Group();
    for (let b = 0; b < 4; b++) {
      const puff = new THREE.Mesh(ball(0.6 + random() * 0.5), cloudMaterial);
      puff.position.set(b * 0.8 - 1.2, Math.sin(b) * 0.25, 0);
      puff.scale.y = 0.75;
      cloud.add(puff);
    }
    cloud.position.set(-4 + i * 7 + random() * 3, 6.5 + random() * 2.5, -10 - random() * 5);
    clouds.push(cloud);
    world.add(cloud);
  }
  if (level.scene === "museum") clouds.forEach((cloud) => (cloud.visible = false));
  else world.add(mesh(ball(1.4), 0xffd166, level.width * 0.6, 10, -24, false));

  function baseAt(x: number) {
    return level.ground.find((g) => x >= g.x0 && x <= g.x1)?.top ?? 0;
  }
  const inChallenge = (x: number) => level.challenges.some((c) => x > c.x0 - 2.6 && x < c.x1 + 0.8);

  /** Things that move in the scenery: boats bob, cars drive, a plane flies. */
  const driving: THREE_NS.Group[] = [];
  const flying: THREE_NS.Group[] = [];
  const floating: THREE_NS.Group[] = [];
  /* ------------------------------------------------------------- scenery */
  // Each conversation happens in its own place: the colonial town of Antigua,
  // the market, lake Atitlán with its volcanoes, a museum hall, the city, the
  // jungle river, the Caribbean beach, the road, Tikal or the airport.
  const place = level.scene;
  const from = -10;
  const to = level.width + 10;
  const cone = (radius: number, height: number) => keep(new THREE.ConeGeometry(radius, height, 28));
  const freeSpot = (x: number) => {
    const piece = level.ground.find((g) => x > g.x0 + 0.5 && x < g.x1 - 0.5);
    return piece && !inChallenge(x) ? piece : null;
  };
  const HOUSE_COLORS = [0xf6c177, 0xf28c8c, 0x8fb8f0, 0x9ad0a6, 0xc5a3e6, 0xf5a3c7, 0xfff1dc];

  /** A volcano (Agua, Fuego, Atitlán…): a clay cone with a darker top, some with smoke. */
  const volcano = (x: number, z: number, height: number, color: number, smoke = false) => {
    const group = new THREE.Group();
    group.add(mesh(cone(height * 0.95, height), color, 0, height / 2, 0, false));
    const top = mesh(cone(height * 0.22, height * 0.24), shade(color, -0.12), 0, height * 0.89, 0, false);
    group.add(top);
    if (smoke) for (let i = 0; i < 3; i++) group.add(mesh(ball(0.8 + i * 0.35), 0xf2f2f2, i * 0.7, height + 0.6 + i * 0.9, 0, false));
    group.position.set(x, -6, z);
    world.add(group);
  };
  /** Rolling hills far away. */
  const hills = (color: number) => {
    for (let x = from; x < to; x += 6.5 + random() * 3) {
      const hill = mesh(ball(5 + random() * 4), shade(color, random() * 0.06), x, -4.5, -18 - random() * 6, false);
      hill.scale.set(1.4, 0.7 + random() * 0.4, 1);
      world.add(hill);
    }
  };
  /** A colonial house: colored walls, a tile roof, a wooden door and windows. */
  const house = (x: number, z: number, width: number, height: number, color: number) => {
    const group = new THREE.Group();
    group.add(mesh(rounded(width, height, 2, 0.2), color, 0, height / 2, 0));
    group.add(mesh(rounded(width + 0.4, 0.4, 2.5, 0.15), 0xc0633f, 0, height + 0.1, 0));
    group.add(mesh(rounded(0.8, 1.4, 0.2, 0.15), 0x8a5a3a, -width / 4, 0.7, 1));
    group.add(mesh(rounded(0.7, 0.7, 0.2, 0.12), 0x5f7f9f, width / 4, height * 0.6, 1));
    group.position.set(x, -0.1, z);
    world.add(group);
  };
  /** A round tree (the default), a tall jungle tree or a palm. */
  const tree = (x: number, y: number, z: number, kind: "round" | "jungle" | "palm" | "pine" = "round") => {
    const group = new THREE.Group();
    if (kind === "palm") {
      for (let i = 0; i < 5; i++) group.add(mesh(capsule(0.14, 0.4), 0xa07a4f, i * 0.08, 0.3 + i * 0.55, 0));
      for (let i = 0; i < 6; i++) {
        const leaf = mesh(ball(0.6), 0x4f9a52, 0.4 + Math.cos((i / 6) * Math.PI * 2) * 0.7, 3, Math.sin((i / 6) * Math.PI * 2) * 0.7);
        leaf.scale.set(1.6, 0.25, 0.6);
        leaf.rotation.y = -(i / 6) * Math.PI * 2;
        leaf.rotation.z = -0.35;
        group.add(leaf);
      }
    } else if (kind === "jungle") {
      group.add(mesh(rounded(0.45, 3.2, 0.45, 0.18), 0x7a5536, 0, 1.6, 0));
      for (const [dx, dy, r] of [[0, 3.6, 1.3], [0.9, 3.1, 0.9], [-0.9, 3.2, 1], [0.2, 4.3, 0.8]] as const) group.add(mesh(ball(r), shade(0x3f7f4a, random() * 0.06), dx, dy, 0));
    } else if (kind === "pine") {
      group.add(mesh(rounded(0.3, 1, 0.3, 0.12), 0x8a5a3a, 0, 0.5, 0));
      group.add(mesh(cone(0.9, 2.2), 0x4f8f5a, 0, 1.9, 0));
    } else {
      group.add(mesh(rounded(0.35, 1.6, 0.35, 0.15), 0x9b6a4a, 0, 0.8, 0));
      const crown = mesh(ball(0.85), shade(level.palette.accent, -0.12), 0, 2.1, 0);
      crown.scale.y = 0.9;
      group.add(crown, mesh(ball(0.55), shade(level.palette.accent, -0.06), 0.55, 1.75, 0.2));
    }
    group.position.set(x, y, z);
    world.add(group);
  };
  /** Trees here and there right behind the path (not where the people stand). */
  const pathTrees = (kind: "round" | "jungle" | "palm" | "pine", every = 5) => {
    for (let x = 3; x < level.width - 2; x += every + random() * 4) {
      const piece = freeSpot(x);
      if (piece) tree(x, piece.top, -2.6, kind);
    }
  };
  /** Flat water behind the path (a lake, a river, the sea). */
  const water = (color: number, z0: number, z1: number) => {
    // Shinier than clay, with a soft ripple from the fingerprint texture.
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.05, bumpMap, bumpScale: 0.4 });
    disposables.push(material);
    const sheet = new THREE.Mesh(rounded(to - from, 0.3, z0 - z1, 0.1), material);
    sheet.position.set((from + to) / 2, -0.9, (z0 + z1) / 2);
    sheet.receiveShadow = true;
    world.add(sheet);
  };
  /** A little boat (lanchas on the lake, a launch on the river). */
  const boat = (x: number, z: number, color: number) => {
    const group = new THREE.Group();
    group.add(mesh(rounded(2.2, 0.5, 0.9, 0.22), color, 0, 0, 0));
    group.add(mesh(rounded(0.9, 0.5, 0.7, 0.12), 0xfff1dc, -0.3, 0.45, 0));
    group.position.set(x, -0.6, z);
    world.add(group);
    floating.push(group);
  };

  switch (place) {
    case "town": {
      // Antigua: colored houses behind the path and the Volcán de Agua.
      hills(level.palette.accent);
      for (let x = from + 8; x < to; x += 34) volcano(x, -34, 16, 0x6f9e86);
      for (let x = from, i = 0; x < to; x += 4.6 + random() * 1.2, i++) house(x, -6.5, 3.8 + random() * 0.6, 2.6 + random() * 1.2, HOUSE_COLORS[i % HOUSE_COLORS.length]!);
      pathTrees("round", 7);
      break;
    }
    case "shops": {
      // A shopping street: shops with awnings and signs (the green cross of the pharmacy), street lamps.
      hills(level.palette.accent);
      for (let x = from, i = 0; x < to; x += 5.2, i++) {
        house(x, -6.5, 4.4, 3.4, HOUSE_COLORS[(i + 2) % HOUSE_COLORS.length]!);
        for (let s = 0; s < 5; s++) world.add(mesh(rounded(0.86, 0.16, 1.1, 0.05), s % 2 ? 0xffffff : [0x5fb37c, 0xf28c8c, 0x8fb8f0][i % 3]!, x - 1.75 + s * 0.88, 2.2, -5.2));
        if (i % 3 === 0) {
          // The pharmacy's green cross.
          world.add(mesh(rounded(0.9, 0.3, 0.2, 0.05), 0x2fa36b, x, 3.1, -5.4, false), mesh(rounded(0.3, 0.9, 0.2, 0.05), 0x2fa36b, x, 3.1, -5.4, false));
        }
      }
      for (let x = 2; x < level.width; x += 9) {
        const piece = freeSpot(x);
        if (!piece) continue;
        world.add(mesh(rounded(0.12, 2.6, 0.12, 0.05), 0x4a5568, x, piece.top + 1.3, -2.4));
        world.add(mesh(ball(0.22), 0xfff1b0, x, piece.top + 2.7, -2.4, false));
      }
      break;
    }
    case "antigua": {
      // Antigua: the yellow arch of Santa Catalina, a white church and the Volcán de Agua.
      hills(level.palette.accent);
      for (let x = from + 8; x < to; x += 34) volcano(x, -34, 16, 0x6f9e86);
      for (let x = from, i = 0; x < to; x += 4.6 + random() * 1.2, i++) house(x, -7.5, 3.8 + random() * 0.6, 2.6 + random() * 1.2, HOUSE_COLORS[i % HOUSE_COLORS.length]!);
      for (let x = from + 6; x < to; x += 28) {
        const arch = new THREE.Group();
        for (const side of [-2.6, 2.6]) arch.add(mesh(rounded(1.4, 4.6, 2, 0.2), 0xf6c94f, side, 2.3, 0));
        arch.add(mesh(rounded(6.6, 1.8, 2, 0.25), 0xf6c94f, 0, 5.4, 0));
        arch.add(mesh(cylinder(0.7, 0.7, 0.3), 0xfff6e5, 0, 6.6, 0.4));
        arch.add(mesh(rounded(2.2, 0.8, 1.6, 0.2), 0xc0633f, 0, 6.6, -0.2));
        arch.position.set(x, -0.1, -5.6);
        world.add(arch);
        const church = new THREE.Group();
        church.add(mesh(rounded(6, 6, 2, 0.25), 0xfff6e5, 0, 3, 0));
        church.add(mesh(rounded(3, 2.2, 2, 0.25), 0xfff6e5, 0, 7.1, 0));
        church.add(mesh(rounded(1.4, 2.4, 0.3, 0.2), 0x8a5a3a, 0, 1.2, 1.05));
        for (const side of [-1.8, 1.8]) church.add(mesh(rounded(0.6, 1, 0.2, 0.15), 0x9ad0e6, side, 3.8, 1.05));
        church.add(mesh(rounded(0.2, 1, 0.2, 0.05), 0xd9a441, 0, 8.7, 0), mesh(rounded(0.7, 0.2, 0.2, 0.05), 0xd9a441, 0, 8.9, 0));
        church.position.set(x + 14, -0.1, -9);
        world.add(church);
      }
      pathTrees("round", 9);
      break;
    }
    case "market": {
      // Market stalls with striped awnings and piles of fruit.
      hills(level.palette.accent);
      for (let x = from, i = 0; x < to; x += 4.2, i++) {
        const stall = new THREE.Group();
        stall.add(mesh(rounded(3, 0.9, 1.4, 0.15), 0xa9774f, 0, 0.45, 0));
        for (const side of [-1.35, 1.35]) stall.add(mesh(rounded(0.15, 2.4, 0.15, 0.05), 0x8a5a3a, side, 1.2, -0.5));
        for (let s = 0; s < 6; s++) stall.add(mesh(rounded(0.55, 0.18, 1.8, 0.06), s % 2 ? 0xffffff : HOUSE_COLORS[i % 6]!, -1.37 + s * 0.55, 2.45, 0));
        for (let f = 0; f < 7; f++) stall.add(mesh(ball(0.18), PASTELS[(f + i) % PASTELS.length]!, -1.1 + f * 0.36, 1.05, 0.2 + (f % 2) * 0.25));
        stall.position.set(x, -0.1, -6);
        world.add(stall);
      }
      // Paper flags (papel picado) over the path.
      for (let x = from; x < to; x += 1.1) world.add(mesh(rounded(0.5, 0.6, 0.05, 0.05), PASTELS[Math.floor(random() * PASTELS.length)]!, x, 6.3 + Math.sin(x * 0.6) * 0.25, -4, false));
      pathTrees("round", 9);
      break;
    }
    case "lake": {
      // Lake Atitlán: deep blue water with lanchas and three volcanoes on the other shore.
      water(0x3f8fc9, -2.2, -30);
      for (let x = from + 4, i = 0; x < to; x += 15, i++) volcano(x, -32 - (i % 2) * 5, 13 + (i % 3) * 2.5, [0x4f7f6a, 0x5f8f72, 0x46705f][i % 3]!);
      for (let x = from + 6; x < to; x += 11 + random() * 6) boat(x, -9 - random() * 8, [0xf28c8c, 0xf6c177, 0x8fb8f0][Math.floor(random() * 3)]!);
      pathTrees("round", 10);
      break;
    }
    case "museum": {
      // A museum hall: a back wall with columns and jade pieces on pedestals.
      world.add(mesh(rounded(to - from, 12, 0.6, 0.2), 0xf6e8cf, (from + to) / 2, 4, -8, false));
      world.add(mesh(rounded(to - from, 0.6, 1, 0.2), 0xd8c6a6, (from + to) / 2, 9.8, -7.6, false));
      for (let x = from; x < to; x += 5) {
        world.add(mesh(rounded(0.9, 9.5, 0.9, 0.3), 0xe9dcc3, x, 4.6, -7.3));
        const pedestal = new THREE.Group();
        pedestal.add(mesh(rounded(1, 1.4, 1, 0.12), 0xffffff, 0, 0.7, 0));
        const jade = mesh(ball(0.38), 0x3fa77a, 0, 1.75, 0);
        jade.scale.set(0.8, 1, 0.6);
        pedestal.add(jade);
        for (const side of [-0.12, 0.12]) pedestal.add(mesh(ball(0.06), 0xf2f2f2, side, 1.85, 0.22, false));
        pedestal.position.set(x + 2.5, -0.1, -6.2);
        world.add(pedestal);
      }
      break;
    }
    case "city": {
      // The city: tall buildings with lit windows and street lamps.
      for (let x = from, i = 0; x < to; x += 3.8 + random() * 1.5, i++) {
        const height = 5 + random() * 6;
        const building = new THREE.Group();
        building.add(mesh(rounded(3.2, height, 2, 0.2), [0xb8c4d6, 0xd6c3b0, 0xc9d6c3, 0xe0c9d6][i % 4]!, 0, height / 2, 0));
        for (let wy = 1; wy < height - 0.6; wy += 1.2) for (const wx of [-0.8, 0, 0.8]) building.add(mesh(rounded(0.45, 0.6, 0.1, 0.05), 0xfff1b0, wx, wy, 1.02, false));
        building.position.set(x, -0.1, -9 - random() * 3);
        world.add(building);
      }
      for (let x = 2; x < level.width; x += 8) {
        const piece = freeSpot(x);
        if (!piece) continue;
        world.add(mesh(rounded(0.12, 2.6, 0.12, 0.05), 0x4a5568, x, piece.top + 1.3, -2.4));
        world.add(mesh(ball(0.22), 0xfff1b0, x, piece.top + 2.7, -2.4, false));
      }
      break;
    }
    case "river": {
      // Río Dulce: a green river, jungle on both sides and houses on stilts.
      water(0x4f9f8f, -2.2, -16);
      for (let x = from; x < to; x += 3 + random() * 2) tree(x, -0.4, -17 - random() * 4, "jungle");
      for (let x = from + 5; x < to; x += 13 + random() * 5) {
        const hut = new THREE.Group();
        for (const side of [-1, 1]) hut.add(mesh(rounded(0.15, 1.6, 0.15, 0.05), 0x7a5536, side, 0.4, 0));
        hut.add(mesh(rounded(2.6, 1.4, 1.8, 0.15), 0xd9b98a, 0, 1.8, 0));
        hut.add(mesh(cone(2, 1.2), 0xb59a5a, 0, 3.1, 0));
        hut.position.set(x, -0.8, -10);
        world.add(hut);
      }
      for (let x = from + 9; x < to; x += 16) boat(x, -7 - random() * 4, 0xffffff);
      pathTrees("jungle", 7);
      break;
    }
    case "beach": {
      // The Caribbean: turquoise sea, white sand and palm trees.
      water(0x46c1c9, -2.2, -40);
      for (let x = from + 4; x < to; x += 18) boat(x, -14 - random() * 10, 0xffffff);
      pathTrees("palm", 4);
      break;
    }
    case "road": {
      // A road with clay cars driving by, and volcanoes far away.
      hills(level.palette.accent);
      for (let x = from + 6, i = 0; x < to; x += 22, i++) volcano(x, -36 - (i % 2) * 3, 15 + (i % 2) * 2, i % 2 ? 0x6f9e7a : 0x5f8f6a, i % 2 === 0);
      world.add(mesh(rounded(to - from, 0.2, 3, 0.1), 0x5a5f6a, (from + to) / 2, -0.15, -6, false));
      for (let x = from; x < to; x += 2.2) world.add(mesh(rounded(1, 0.05, 0.15, 0.02), 0xffffff, x, -0.02, -6, false));
      for (let x = from + 3; x < to; x += 9 + random() * 5) {
        const car = new THREE.Group();
        car.add(mesh(rounded(2.2, 0.6, 1.1, 0.25), HOUSE_COLORS[Math.floor(random() * 6)]!, 0, 0.55, 0));
        car.add(mesh(rounded(1.2, 0.5, 1, 0.2), 0xbfe3f2, -0.1, 1.05, 0));
        for (const wx of [-0.7, 0.7]) for (const wz of [-0.5, 0.5]) {
          const wheel = mesh(cylinder(0.25, 0.25, 0.2), 0x2b2b2b, wx, 0.25, wz);
          wheel.rotation.x = Math.PI / 2;
          car.add(wheel);
        }
        car.position.set(x, -0.05, -6);
        world.add(car);
        driving.push(car);
      }
      pathTrees("pine", 6);
      break;
    }
    case "jungle": {
      // Tikal: Maya temples rising over the jungle canopy.
      for (let x = from + 4, i = 0; x < to; x += 16, i++) {
        const temple = new THREE.Group();
        for (let tier = 0; tier < 6; tier++) temple.add(mesh(rounded(6 - tier * 0.85, 1.3, 5 - tier * 0.7, 0.15), shade(0xc9b79a, -tier * 0.02), 0, tier * 1.25 + 0.65, 0, false));
        temple.add(mesh(rounded(1.6, 2.2, 1.4, 0.15), 0xa89a82, 0, 8.6, 0, false));
        temple.add(mesh(rounded(0.6, 0.9, 0.2, 0.1), 0x4a3b2a, 0, 8.3, 0.71, false));
        temple.add(mesh(rounded(1.2, 7.5, 0.4, 0.1), 0xb8a68a, 0, 3.75, 2.35, false));
        temple.scale.setScalar(i % 2 ? 1.1 : 1.4);
        temple.position.set(x, -1.5, -15 - (i % 2) * 4);
        world.add(temple);
      }
      for (let x = from; x < to; x += 2.2 + random() * 1.6) {
        const canopy = mesh(ball(1.6 + random() * 0.8), shade(0x3f7f4a, random() * 0.06), x, 0.4, -10 - random() * 3, false);
        canopy.scale.y = 0.7;
        world.add(canopy);
      }
      pathTrees("jungle", 9);
      break;
    }
    case "airport": {
      // The airport: control towers, a runway and planes.
      hills(0x9fc7a0);
      world.add(mesh(rounded(to - from, 0.2, 4, 0.1), 0x6b7280, (from + to) / 2, -0.15, -9, false));
      const tower = new THREE.Group();
      tower.add(mesh(cylinder(0.6, 0.8, 7), 0xe5e7eb, 0, 3.5, 0));
      tower.add(mesh(cylinder(1.3, 1.1, 1.2), 0x9ad0e6, 0, 7.4, 0));
      tower.add(mesh(cylinder(1.4, 1.4, 0.25), 0x4a5568, 0, 8.1, 0));
      tower.position.set(level.width * 0.4, -0.1, -13);
      world.add(tower);
      for (let x = from + 4; x < to; x += 40) world.add(tower.clone().translateX(x - level.width * 0.4));
      const plane = (x: number, y: number, z: number, scale: number) => {
        const group = new THREE.Group();
        const body = mesh(capsule(0.45, 3.6), 0xffffff, 0, 0, 0);
        body.rotation.z = Math.PI / 2;
        group.add(body, mesh(rounded(1, 0.12, 4.4, 0.05), 0x8fb8f0, 0.1, -0.05, 0), mesh(rounded(0.7, 1, 0.12, 0.05), 0x8fb8f0, -2, 0.6, 0), mesh(rounded(0.5, 0.1, 1.6, 0.04), 0x8fb8f0, -2, 0.1, 0));
        group.scale.setScalar(scale);
        group.position.set(x, y, z);
        world.add(group);
        return group;
      };
      for (let x = from + 10; x < to; x += 17) plane(x, 0.5, -9, 1);
      flying.push(plane(0, 9, -16, 0.8));
      pathTrees("round", 9);
      break;
    }
  }

  // The place at the end: a little clay building with its sign.
  const goal = new THREE.Group();
  const goalTop = baseAt(level.goalX);
  goal.add(mesh(rounded(3.6, 2.8, 2, 0.3), 0xfff1dc, 0, 1.4, 0));
  goal.add(mesh(rounded(4.1, 0.5, 2.4, 0.2), shade(level.palette.accent, -0.05), 0, 3, 0));
  goal.add(mesh(rounded(1, 1.7, 0.3, 0.2), 0x9b6a4a, 0, 0.85, 1));
  for (const x of [-1.2, 1.2]) goal.add(mesh(rounded(0.7, 0.7, 0.2, 0.15), 0x9ad0e6, x, 1.7, 1));
  const goalSign = plaque(level.place, { size: 40, color: "#ffe8a3" });
  goalSign.position.set(0, 3.85, 1.2);
  goal.add(goalSign);
  goal.position.set(level.goalX + 2.6, goalTop, -1.4);
  world.add(goal);

  /* --------------------------------------------------------- challenges */
  const signPlaque = (solved: boolean) => plaque(solved ? "✓" : "?", { size: 56, color: solved ? "#c9f2d1" : "#ffe8a3", ink: solved ? "#1d7a4e" : "#b5651d" });
  /** The bubble over a person: "?" until the challenge is solved, then "✓". */
  const setSign = (site: Site, solved: boolean) => {
    const position = site.sign.position.clone();
    site.npc.remove(site.sign);
    site.sign = signPlaque(solved);
    site.sign.position.copy(position);
    site.npc.add(site.sign);
  };
  const npcX = (data: ClayChallenge) =>
    data.kind === "tower" || data.kind === "spring" ? data.x0 - 1 : data.kind === "ramp" || data.kind === "stairs" ? data.x0 - 1.1 : data.kind === "gate" || data.kind === "boulder" ? data.x0 - 2.4 : data.x0 - 2.4;

  const buildPerson = (who: ClayPerson, x: number) => {
    const person = makeCharacter(LOOKS[who.look % LOOKS.length]!);
    if (who.gender === "female") {
      // Longer hair and a skirt.
      person.pivot.add(mesh(ball(0.32), 0x3b2a20, 0, 1.33, -0.07));
      person.pivot.add(mesh(cylinder(0.24, 0.36, 0.34), shade(LOOKS[who.look % LOOKS.length]!.pants, 0.12), 0, 0.42, 0));
    }
    person.group.position.set(x, baseAt(x), -0.9);
    person.group.rotation.y = 0.35;
    return person;
  };

  const sites: Site[] = level.challenges.map((data) => {
    const group = new THREE.Group();
    world.add(group);
    const rising = data.kind === "ramp" || data.kind === "stairs" || data.kind === "tower" || data.kind === "spring";
    const base = rising ? baseAt(data.x0 - 0.5) : data.top;
    const pieces: THREE_NS.Object3D[] = [];
    const lamps: THREE_NS.Mesh[] = [];
    const width = data.x1 - data.x0;
    switch (data.kind) {
      case "bridge": {
        const words = data.question.type === "order" ? data.question.words : ["", "", "", ""];
        const slab = width / words.length;
        words.forEach((word, i) => {
          const piece = new THREE.Group();
          piece.add(mesh(rounded(slab - 0.06, 0.5, 2.2, 0.18), PASTELS[i % PASTELS.length]!, 0, -0.25, -0.1));
          if (word) {
            // The word stands on its slab, big enough to read.
            const label = plaque(word, { size: 40 });
            label.position.set(0, 0.42, 0.9);
            label.scale.multiplyScalar(0.85);
            piece.add(label);
          }
          piece.position.set(data.x0 + slab * (i + 0.5), data.top, 0);
          piece.visible = false;
          group.add(piece);
          pieces.push(piece);
        });
        break;
      }
      case "stretch": {
        // A lump stuck to the edge, stretched to the right (left side is the pivot).
        const geometry = rounded(width, 0.55, 2.2, 0.25);
        geometry.translate(width / 2, -0.275, 0);
        const lump = mesh(geometry, level.palette.accent, data.x0 - 0.05, data.top, -0.1);
        lump.scale.x = 0.9 / width;
        group.add(lump);
        pieces.push(lump);
        break;
      }
      case "ramp": {
        const height = data.top - base;
        const shape = new THREE.Shape();
        shape.moveTo(0, 0);
        shape.lineTo(width, 0);
        shape.lineTo(width, height);
        shape.closePath();
        const geometry = keep(new THREE.ExtrudeGeometry(shape, { depth: 2.2, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.16, bevelSegments: 4 }));
        geometry.translate(0, 0, -1.1);
        const ramp = mesh(geometry, level.palette.accent, data.x0, base, -0.1);
        ramp.scale.y = 0.04;
        group.add(ramp);
        pieces.push(ramp);
        break;
      }
      case "stairs": {
        const stepW = width / STAIRS;
        const rise = (data.top - base) / STAIRS;
        for (let i = 0; i < STAIRS; i++) {
          const height = rise * (i + 1);
          const geometry = rounded(stepW + 0.02, height, 2.2, 0.12);
          geometry.translate(0, height / 2, 0);
          const stepMesh = mesh(geometry, PASTELS[(i + 2) % PASTELS.length]!, data.x0 + stepW * (i + 0.5), base, -0.1);
          stepMesh.scale.y = 0.01;
          group.add(stepMesh);
          pieces.push(stepMesh);
        }
        break;
      }
      case "tower": {
        const height = data.top - base;
        const geometry = rounded(width - 0.1, height, 2.2, 0.3);
        geometry.translate(0, height / 2, 0);
        const tower = mesh(geometry, level.palette.accent, (data.x0 + data.x1) / 2, base, -0.1);
        tower.scale.y = LUMP / height;
        group.add(tower);
        pieces.push(tower);
        break;
      }
      case "spring": {
        // A flat clay pad that becomes a bouncy spring.
        const spring = new THREE.Group();
        for (let i = 0; i < 4; i++) {
          const coil = mesh(keep(new THREE.TorusGeometry(0.42, 0.08, 10, 24)), 0xb0b7c3, 0, 0.12 + i * 0.16, 0);
          coil.rotation.x = Math.PI / 2;
          spring.add(coil);
        }
        spring.add(mesh(cylinder(0.65, 0.65, 0.16), 0xf28c8c, 0, 0.78, 0));
        spring.position.set((data.x0 + data.x1) / 2, base, 0);
        spring.scale.set(0.6, 0.05, 0.6);
        group.add(spring);
        pieces.push(spring);
        break;
      }
      case "boat": {
        // Water fills the gap; the boat waits on the far side.
        const water = new THREE.Mesh(rounded(width + 0.4, 1.4, 3.2, 0.2), new THREE.MeshStandardMaterial({ color: 0x5fb6e6, roughness: 0.35, transparent: true, opacity: 0.85, bumpMap, bumpScale: 0.6 }));
        disposables.push(water.material as THREE_NS.Material);
        water.position.set((data.x0 + data.x1) / 2, data.top - 1.25, -0.2);
        water.receiveShadow = true;
        group.add(water);
        const boat = new THREE.Group();
        boat.add(mesh(rounded(2, 0.5, 1.3, 0.24), 0xc9824f, 0, -0.25, 0));
        boat.add(mesh(rounded(0.1, 1.6, 0.1, 0.04), 0x8d5f3f, 0.2, 0.8, -0.2));
        const sail = mesh(keep(new THREE.ConeGeometry(0.6, 1.3, 3)), 0xfff6e5, 0.55, 0.95, -0.2);
        sail.rotation.z = -0.15;
        boat.add(sail);
        boat.position.set(data.x1 - 1.3, data.top - 0.15, 0);
        group.add(boat);
        pieces.push(boat);
        break;
      }
      case "gate": {
        // Two posts, a striped barrier and a traffic light.
        group.add(mesh(rounded(0.3, 1.3, 0.3, 0.1), 0x8d8d99, data.x0 + 0.15, base + 0.65, 0));
        const arm = new THREE.Group();
        for (let i = 0; i < 4; i++) arm.add(mesh(rounded(0.42, 0.22, 0.22, 0.08), i % 2 ? 0xffffff : 0xe63946, 0.25 + i * 0.4, 0, 0));
        arm.position.set(data.x0 + 0.15, base + 1.1, 0);
        group.add(arm);
        pieces.push(arm);
        const light = new THREE.Group();
        light.add(mesh(rounded(0.16, 1.9, 0.16, 0.06), 0x5a5a66, 0, 0.95, 0));
        light.add(mesh(rounded(0.5, 0.95, 0.4, 0.14), 0x3a3a44, 0, 2.2, 0));
        const red = mesh(ball(0.15), 0xff4d4d, 0, 2.45, 0.2, false);
        const green = mesh(ball(0.15), 0x2f5f3f, 0, 1.98, 0.2, false);
        light.add(red, green);
        light.position.set(data.x1 + 0.3, base, -0.8);
        group.add(light);
        lamps.push(red, green);
        break;
      }
      case "boulder": {
        const boulder = mesh(ball(1.15), shade(level.palette.side, -0.05), (data.x0 + data.x1) / 2, base + 1.1, 0);
        boulder.scale.set(1, 0.95, 1);
        group.add(boulder);
        pieces.push(boulder);
        break;
      }
    }
    // The person who talks to the explorer, with "?" over the head.
    const npc = buildPerson(data.who, npcX(data)).group;
    group.add(npc);
    const sign = signPlaque(false);
    sign.position.set(0, 2.25, 0);
    sign.scale.multiplyScalar(0.8);
    npc.add(sign);
    return { data, base, solved: false, progress: 0, building: false, group, pieces, lamps, sign, npc, shake: 0 };
  });

  // Solids of the challenges (they follow `progress`).
  for (const site of sites) {
    const { data, base } = site;
    switch (data.kind) {
      case "bridge":
      case "stretch":
        solids.push({ x0: data.x0, x1: data.x1, topAt: () => (site.solved && site.progress >= 1 ? data.top : -Infinity) });
        break;
      case "ramp":
        solids.push({ x0: data.x0, x1: data.x1, topAt: (x) => base + (data.top - base) * site.progress * Math.min(1, Math.max(0, (x - data.x0) / (data.x1 - data.x0))) });
        break;
      case "stairs":
        solids.push({
          x0: data.x0,
          x1: data.x1,
          topAt: (x) => {
            const index = Math.min(STAIRS - 1, Math.floor(((x - data.x0) / (data.x1 - data.x0)) * STAIRS));
            return base + ((data.top - base) / STAIRS) * (index + 1) * stairGrowth(site.progress, index);
          },
        });
        break;
      case "tower":
        solids.push({ x0: data.x0, x1: data.x1, topAt: () => base + LUMP + (data.top - base - LUMP) * site.progress });
        break;
      case "gate":
      case "boulder":
      case "spring":
      case "boat":
        break;
    }
  }

  /** How grown each step of the stairs is (they come up one after another). */
  function stairGrowth(progress: number, index: number) {
    return Math.min(1, Math.max(0, progress * (STAIRS + 1) - index));
  }

  /** Highest surface under the explorer (−∞ over a hole). */
  const floorAt = (x: number) => {
    const a = x - HALF_W * 0.8;
    const b = x + HALF_W * 0.8;
    let top = -Infinity;
    for (const solid of solids) {
      if (solid.x1 <= a || solid.x0 >= b) continue;
      top = Math.max(top, solid.topAt(Math.max(a, solid.x0)), solid.topAt(Math.min(b, solid.x1)));
    }
    return top;
  };

  /* ------------------------------------------------------------- explorer */
  // The student's own avatar (the one made in the games room). It faces +x,
  // so it is turned a quarter to work with the explorer's turning.
  const explorer = new THREE.Group();
  scene.add(explorer);
  let hero: AvatarModel | null = null;
  const setHero = (build: HeroBuilder) => {
    const next = build();
    next.group.scale.multiplyScalar(HERO_SCALE);
    next.group.rotation.y = -Math.PI / 2;
    next.group.traverse((child) => {
      if ((child as THREE_NS.Mesh).isMesh) child.castShadow = true;
    });
    if (hero) {
      explorer.remove(hero.group);
      hero.dispose();
    }
    explorer.add(next.group);
    hero = next;
  };
  setHero(buildHero);

  /* ---------------------------------------------------------------- state */
  const start = { x: 0.5, y: baseAt(0.5) };
  const body = { x: start.x, y: start.y, vx: 0, vy: 0, onGround: true, facing: 1, coyote: 0, buffer: 0, cut: false, launched: false };
  let checkpoint = { ...start };
  let squash = 0;
  let state: ClayState = { status: "ready", challenge: null, solved: [] };
  let paused = false;
  /** A challenge closed without answering stays closed until the explorer walks away. */
  let resting: string | null = null;
  let cameraX = start.x + 2;
  let cameraY = start.y;
  const melting: { item: THREE_NS.Mesh; vy: number; life: number }[] = [];

  const emit = (patch: Partial<ClayState>) => {
    state = { ...state, ...patch };
    bridge.onState(state);
  };
  const isOpen = (site: Site) => site.solved && site.progress >= 0.7;

  /* ----------------------------------------------------------------- input */
  const keys = new Set<string>();
  const typing = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null;
    return Boolean(target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    // While a question is open (or the student types), the keys belong to React.
    if (paused || state.status !== "playing" || state.challenge || typing(event)) return;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "Space"].includes(event.code)) event.preventDefault();
    if ((event.code === "ArrowUp" || event.code === "KeyW" || event.code === "Space") && !keys.has(event.code)) body.buffer = JUMP_BUFFER;
    keys.add(event.code);
  };
  const onKeyUp = (event: KeyboardEvent) => keys.delete(event.code);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  let touchJumpWas = false;

  /* -------------------------------------------------------------- triggers */
  const inZone = (site: Site) => {
    const { data } = site;
    if (!body.onGround) return false;
    switch (data.kind) {
      case "bridge":
      case "stretch":
      case "boat":
        return body.x >= data.x0 - 1.3 && body.x < data.x0 && Math.abs(body.y - data.top) < 0.2;
      case "gate":
      case "boulder":
        return body.x >= data.x0 - 1.4 && body.x < data.x0;
      case "ramp":
      case "stairs":
        return body.x >= data.x1 - 1.9 && body.x < data.x1 && body.y < data.top - 1;
      case "tower":
      case "spring":
        return body.x > data.x0 + 0.1 && body.x < data.x1 - 0.1 && body.y < data.top - 1;
    }
  };

  /* ------------------------------------------------------------ simulation */
  const step = (dt: number, time: number) => {
    const building = sites.find((site) => site.building) ?? null;
    const frozen = state.status !== "playing" || state.challenge !== null || building !== null || body.launched;
    const left = !frozen && (keys.has("ArrowLeft") || keys.has("KeyA") || bridge.touch.left);
    const right = !frozen && (keys.has("ArrowRight") || keys.has("KeyD") || bridge.touch.right);
    const jumpDown = !frozen && (keys.has("ArrowUp") || keys.has("KeyW") || keys.has("Space") || bridge.touch.jump);
    if (bridge.touch.jump && !touchJumpWas && !frozen) body.buffer = JUMP_BUFFER;
    touchJumpWas = bridge.touch.jump;

    // The boat carries the explorer across (no walking meanwhile).
    if (building?.data.kind === "boat") {
      const { data } = building;
      const p = building.progress;
      const boat = building.pieces[0]!;
      const from = data.x0 - 0.35;
      if (p > 0.35) {
        const t = Math.min(1, (p - 0.35) / 0.55);
        const eased = t * t * (3 - 2 * t);
        body.x = from + (data.x1 + 0.5 - from) * eased;
        body.y = data.top + Math.sin(time * 4) * 0.04;
        body.vx = 0;
        body.vy = 0;
        body.onGround = true;
        body.facing = 1;
        boat.position.x = body.x;
      }
      advanceSites(dt, time);
      return;
    }

    const target = left ? -RUN_SPEED : right ? RUN_SPEED : body.launched ? RUN_SPEED * 0.55 : 0;
    body.vx += (target - body.vx) * Math.min(1, dt * (body.onGround ? 14 : 6));
    if (left) body.facing = -1;
    if (right) body.facing = 1;

    // Jump: buffered, with a little "coyote" time; let go early for a short hop.
    body.coyote = body.onGround ? COYOTE : body.coyote - dt;
    body.buffer -= dt;
    if (body.buffer > 0 && body.coyote > 0 && !frozen) {
      body.vy = JUMP_SPEED;
      body.onGround = false;
      body.coyote = 0;
      body.buffer = 0;
      body.cut = false;
      squash = -0.25;
    }
    if (!jumpDown && body.vy > 0 && !body.cut && !body.launched) {
      body.vy *= 0.45;
      body.cut = true;
    }

    // Springs throw the explorer up and forward, onto the cliff.
    for (const site of sites) {
      if (site.data.kind !== "spring" || !site.solved || site.progress < 1 || !body.onGround) continue;
      if (body.x > site.data.x0 && body.x < site.data.x1 && body.y < site.data.top - 1) {
        const height = site.data.top - body.y + 1.3;
        body.vy = Math.sqrt(2 * GRAVITY * height);
        body.onGround = false;
        body.launched = true;
        body.facing = 1;
        squash = -0.35;
        site.shake = 0.4;
      }
    }

    // Horizontal move; walls (higher than a small step), gaps and barriers stop it.
    let nx = body.x + body.vx * dt;
    for (const site of sites) {
      const kind = site.data.kind;
      const blocks = ((kind === "bridge" || kind === "stretch" || kind === "boat") && !(site.solved && site.progress >= 1)) || ((kind === "gate" || kind === "boulder") && !isOpen(site));
      if (blocks && body.x <= site.data.x0 && nx > site.data.x0 - HALF_W * 0.4) nx = site.data.x0 - HALF_W * 0.4;
    }
    nx = Math.max(-3.5, Math.min(level.width - 0.5, nx));
    const ahead = floorAt(nx);
    if (ahead > body.y + (body.onGround ? STEP : 0.08)) {
      nx = body.x;
      body.vx = 0;
    }
    body.x = nx;

    // Vertical move.
    const floor = floorAt(body.x);
    body.vy -= GRAVITY * dt;
    let ny = body.y + body.vy * dt;
    const wasOnGround = body.onGround;
    if (floor > -Infinity && ny <= floor && (body.vy <= 0 || body.y <= floor + 0.01)) {
      if (!wasOnGround && body.vy < -6) squash = 0.28;
      ny = floor;
      body.vy = 0;
      body.onGround = true;
      body.launched = false;
    } else if (body.onGround && floor > -Infinity && body.y - floor < STEP && body.vy <= 0) {
      ny = floor; // walk down small steps and slopes
      body.vy = 0;
    } else {
      body.onGround = false;
    }
    body.y = ny;

    // Fell into a hole or the water: back to the last safe place.
    if (body.y < floorBelow() - 6 || body.y < -14) {
      Object.assign(body, { x: checkpoint.x, y: checkpoint.y, vx: 0, vy: 0, onGround: true, launched: false });
      squash = 0.3;
    }
    if (body.onGround && !frozen) {
      const safe = floorAt(body.x);
      if (safe > -Infinity && Math.abs(safe - body.y) < 0.01 && sites.every((site) => !inZone(site) || site.solved)) checkpoint = { x: body.x, y: safe };
    }

    // Challenges.
    if (state.status === "playing" && !state.challenge && !building) {
      const site = sites.find((candidate) => !candidate.solved && inZone(candidate));
      if (site && resting !== site.data.id) {
        body.vx = 0;
        body.facing = 1;
        keys.clear();
        emit({ challenge: site.data.id });
      }
      if (resting && !sites.some((candidate) => candidate.data.id === resting && inZone(candidate))) resting = null;
    }

    // Reached the place.
    if (state.status === "playing" && body.x >= level.goalX) emit({ status: "won", challenge: null });

    advanceSites(dt, time);
  };

  /** The lowest the explorer could be standing here (used to know when it fell). */
  function floorBelow() {
    return Math.min(checkpoint.y, 0);
  }

  const advanceSites = (dt: number, time: number) => {
    for (const site of sites) {
      if (site.building) {
        site.progress = Math.min(1, site.progress + dt / BUILD_SECONDS[site.data.kind]);
        if (site.progress >= 1) site.building = false;
      }
      shapeSite(site, time);
      site.shake = Math.max(0, site.shake - dt);
      // The person looks at the explorer and bobs a little.
      site.npc.rotation.y = body.x > site.npc.position.x ? 0.7 : -0.7;
      site.npc.children[0]!.position.y = Math.sin(time * 2 + site.data.x0) * 0.02;
    }
    for (let i = melting.length - 1; i >= 0; i--) {
      const drop = melting[i]!;
      drop.vy -= GRAVITY * 0.5 * dt;
      drop.item.position.y += drop.vy * dt;
      drop.item.scale.multiplyScalar(1 - dt * 0.8);
      drop.item.scale.y *= 1 - dt * 0.6;
      drop.life -= dt;
      if (drop.life <= 0) {
        world.remove(drop.item);
        melting.splice(i, 1);
      }
    }
  };

  const easeBounce = (t: number) => {
    const s = 1.6;
    const u = t - 1;
    return 1 + (s + 1) * u * u * u + s * u * u;
  };

  const shapeSite = (site: Site, time: number) => {
    const { data, progress } = site;
    const wobble = site.shake > 0 ? Math.sin(time * 50) * site.shake * 0.25 : 0;
    switch (data.kind) {
      case "bridge": {
        const count = site.pieces.length;
        site.pieces.forEach((piece, i) => {
          // Slabs fall in one after another and land with a little squash.
          const local = Math.min(1, Math.max(0, progress * (count + 1) - i) / 1.2);
          piece.visible = site.solved && local > 0;
          piece.position.y = data.top + (1 - easeBounce(local)) * 3.5;
          const land = local > 0.85 ? Math.sin(((local - 0.85) / 0.15) * Math.PI) * 0.15 : 0;
          piece.scale.set(1 + land, 1 - land, 1);
        });
        break;
      }
      case "stretch": {
        const lump = site.pieces[0]!;
        const from = 0.9 / (data.x1 - data.x0);
        lump.scale.x = from + (1 - from) * easeBounce(progress) + wobble * 0.05;
        lump.scale.y = 1 - Math.sin(progress * Math.PI) * 0.25 + wobble;
        break;
      }
      case "ramp": {
        const ramp = site.pieces[0]!;
        ramp.scale.y = Math.max(0.04, progress) + Math.abs(wobble) * 0.3;
        ramp.scale.x = 1 + wobble * 0.05;
        break;
      }
      case "stairs":
        site.pieces.forEach((stepMesh, i) => {
          const grown = stairGrowth(progress, i);
          stepMesh.scale.y = Math.max(0.01, easeBounce(grown)) + Math.abs(wobble) * 0.1;
        });
        break;
      case "tower": {
        const tower = site.pieces[0]!;
        const height = data.top - site.base;
        tower.scale.y = (LUMP + (height - LUMP) * progress) / height + Math.abs(wobble) * 0.1;
        tower.scale.x = 1 + Math.sin(progress * Math.PI) * 0.12 + wobble * 0.2;
        break;
      }
      case "spring": {
        const spring = site.pieces[0]!;
        const grown = easeBounce(progress);
        const bounce = site.shake > 0 ? Math.sin(site.shake * 30) * 0.25 : 0;
        spring.scale.set(0.6 + 0.4 * grown, Math.max(0.05, grown) * (1 + bounce), 0.6 + 0.4 * grown);
        break;
      }
      case "boat": {
        const boat = site.pieces[0]!;
        // First the boat sails to the explorer; then it carries them (see `step`).
        if (progress <= 0.35) {
          const t = progress / 0.35;
          boat.position.x = data.x1 - 1.3 + (data.x0 + 0.95 - (data.x1 - 1.3)) * (site.solved ? t * t * (3 - 2 * t) : 0);
        }
        boat.position.y = data.top - 0.15 + Math.sin(time * 2.4 + data.x0) * 0.06;
        boat.rotation.z = Math.sin(time * 1.7) * 0.04 + wobble * 0.3;
        break;
      }
      case "gate": {
        const arm = site.pieces[0]!;
        arm.rotation.z = (Math.PI / 2) * easeBounce(progress) * 0.95 + wobble;
        const [red, green] = site.lamps;
        red!.material = clay(site.solved ? 0x5f2b2b : 0xff4d4d);
        green!.material = clay(site.solved ? 0x3ee07a : 0x2f5f3f);
        break;
      }
      case "boulder": {
        const boulder = site.pieces[0]!;
        // Squashed flat like a pancake, then it sinks into the path.
        const t = progress;
        boulder.scale.set(1 + t * 0.9 + wobble, Math.max(0.03, 0.95 * (1 - t)), 1 + t * 0.5);
        boulder.position.y = site.base + 1.1 * Math.max(0.03, 1 - t) - (t >= 1 ? 0.05 : 0);
        boulder.position.x = (data.x0 + data.x1) / 2 + wobble * 0.5;
        break;
      }
    }
  };

  /* ------------------------------------------------------------- drawing */
  const resize = () => {
    const width = container.clientWidth || 800;
    const height = container.clientHeight || 450;
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(container);

  const clock = new THREE.Clock();
  let time = 0;
  let frame = 0;
  const render = () => {
    frame = requestAnimationFrame(render);
    // Paused: the clock keeps ticking (no jump on resume) but nothing moves.
    const delta = Math.min(clock.getDelta(), 1 / 30);
    const dt = paused ? 0 : delta;
    time += dt;
    step(dt, time);

    // Explorer: position, squash and stretch, walk cycle.
    const moving = body.onGround && Math.abs(body.vx) > 0.5;
    squash += (0 - squash) * Math.min(1, dt * 10);
    const stretch = !body.onGround ? Math.min(0.18, Math.abs(body.vy) * 0.015) : 0;
    if (hero) {
      hero.body.scale.set(1 + squash * 0.6 - stretch * 0.4, 1 - squash + stretch, 1 + squash * 0.6 - stretch * 0.4);
      // Walking and jumping pose (as `poseAvatar`: the avatar swings around z).
      const air = !body.onGround;
      const swing = Math.sin(time * 16) * (moving ? 0.7 : 0);
      hero.legL.rotation.z = air ? 0.6 : swing;
      hero.legR.rotation.z = air ? -0.4 : -swing;
      hero.armL.rotation.z = air ? 2.6 : -swing * 0.8;
      hero.armR.rotation.z = air ? 0.5 : swing * 0.8;
      hero.body.position.y = moving ? Math.abs(Math.sin(time * 16)) * 0.05 : Math.sin(time * 2.5) * 0.012;
    }
    const turn = body.facing * (Math.PI / 2 - 0.55);
    explorer.rotation.y += (turn - explorer.rotation.y) * Math.min(1, dt * 12);
    explorer.position.set(body.x, body.y, 0.2);

    clouds.forEach((cloud, i) => (cloud.position.x += dt * (0.15 + (i % 3) * 0.05)));
    floating.forEach((item, i) => {
      item.position.y = -0.6 + Math.sin(time * 1.6 + i) * 0.08;
      item.rotation.z = Math.sin(time * 1.2 + i) * 0.05;
    });
    driving.forEach((car, i) => {
      car.position.x += dt * (i % 2 ? 2.2 : 1.6);
      if (car.position.x > level.width + 12) car.position.x = -12;
    });
    flying.forEach((plane) => {
      plane.position.x += dt * 3;
      if (plane.position.x > level.width + 20) plane.position.x = -20;
    });

    // Camera follows (a bit ahead, smooth).
    cameraX += (body.x + 2.4 - cameraX) * Math.min(1, dt * 3);
    cameraY += (body.y - cameraY) * Math.min(1, dt * 2.2);
    camera.position.set(cameraX, cameraY + 3.4, 13.5);
    camera.lookAt(cameraX, cameraY + 1.3, 0);
    sun.position.set(cameraX + 6, cameraY + 14, 10);
    sun.target.position.set(cameraX, cameraY, 0);

    renderer.render(scene, camera);
  };
  render();
  bridge.onState(state);

  /** Puts every clay piece and the explorer back as at the beginning. */
  const rewind = () => {
    for (const site of sites) {
      if (site.solved) setSign(site, false);
      site.solved = false;
      site.progress = 0;
      site.building = false;
      if (site.data.kind === "boat") site.pieces[0]!.position.x = site.data.x1 - 1.3;
    }
    Object.assign(body, { x: start.x, y: start.y, vx: 0, vy: 0, onGround: true, facing: 1, launched: false });
    checkpoint = { ...start };
    resting = null;
    keys.clear();
    paused = false;
  };

  return {
    setPaused: (value) => {
      paused = value;
      keys.clear();
    },
    reset: () => {
      rewind();
      emit({ status: "ready", challenge: null, solved: [] });
    },
    start: () => {
      rewind();
      emit({ status: "playing", challenge: null, solved: [] });
    },
    solve: (id) => {
      const site = sites.find((candidate) => candidate.data.id === id);
      if (!site || site.solved) return;
      site.solved = true;
      site.building = true;
      site.progress = 0;
      setSign(site, true);
      squash = 0.2;
      emit({ challenge: null, solved: [...state.solved, id] });
    },
    fail: (id) => {
      const site = sites.find((candidate) => candidate.data.id === id);
      if (!site) return;
      site.shake = 0.6;
      // A few blobs of clay melt and fall.
      const gap = site.data.kind === "bridge" || site.data.kind === "stretch" || site.data.kind === "boat";
      const x = gap ? site.data.x0 + 0.8 : (site.data.x0 + site.data.x1) / 2;
      for (let i = 0; i < 4; i++) {
        const blob = mesh(ball(0.18 + Math.random() * 0.12), PASTELS[i % PASTELS.length]!, x + i * 0.4, site.data.top + 0.6 + Math.random() * 0.4, 0.4);
        world.add(blob);
        melting.push({ item: blob, vy: 1 + Math.random(), life: 1.6 });
      }
    },
    setHero,
    leave: () => {
      if (!state.challenge) return;
      resting = state.challenge;
      emit({ challenge: null });
    },
    destroy: () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      hero?.dispose();
      toolkit.dispose();
      for (const item of disposables) item.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
