import type * as THREE_NS from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { appendAvatarAccessories, type AvatarGear } from "@/features/games/components/avatar/avatar-accessories";
import { createClayToolkit, type ClayToolkit } from "@/features/games/lib/clay-look";
import { colorById, DEFAULT_AVATAR, hairColorById, skinById, type AvatarConfig, type HairStyle } from "@/features/games/data/avatar";

export type { AvatarGear } from "@/features/games/components/avatar/avatar-accessories";

/*
 * The student's avatar, made of clay like the people of "Shape your path":
 * capsule legs, arms and round body, a big round head with big eyes, and a
 * fingerprint bump on every piece. It faces +x; its feet are at y = 0 and it
 * is about 1.3 units tall.
 *
 * Hats, face items and back items (avatar-accessories.ts) are made for a
 * 0.21 head centered at (0.01, 1.05) and a back at x = -0.2; the `headGear`
 * and `backGear` groups scale and move them onto the clay head and back.
 */

type Three = typeof THREE_NS;

export type AvatarModel = {
  group: THREE_NS.Group;
  body: THREE_NS.Group;
  legL: THREE_NS.Object3D;
  legR: THREE_NS.Object3D;
  armL: THREE_NS.Object3D;
  armR: THREE_NS.Object3D;
  dispose: () => void;
};

/** The clay person is 1.6 units tall (as in the game); the stage is framed for 1.3. */
const CLAY_SCALE = 0.82;
const HEAD_Y = 1.28;
const HEAD_R = 0.3;

/** Special clothes of the store, on top of the clay finish. */
function outfitFinish(outfit: string | undefined, piece: "top" | "bottom"): { color: number; extra: Partial<THREE_NS.MeshStandardMaterialParameters> } | null {
  if (outfit === "dorada") return { color: piece === "top" ? 0xf2c14e : 0xd4a017, extra: { metalness: 0.35, roughness: 0.4, emissive: 0x6b4e00, emissiveIntensity: 0.4 } };
  if (outfit === "neon") return { color: piece === "top" ? 0x14e1ff : 0xff2bd6, extra: { emissive: piece === "top" ? 0x0a8fa6 : 0xa3128a, emissiveIntensity: 0.8 } };
  if (outfit === "galaxia") return { color: piece === "top" ? 0x2a1b5c : 0x1b1240, extra: { emissive: 0x3b1f8a, emissiveIntensity: 0.45 } };
  return null;
}

function addHair(kit: ClayToolkit, head: THREE_NS.Group, style: HairStyle, color: number, female: boolean, owned: { dispose: () => void }[], THREE: Three) {
  const { mesh, ball, capsule } = kit;
  const dome = (radius: number, opening: number) => {
    const geometry = new THREE.SphereGeometry(radius, 32, 16, 0, Math.PI * 2, 0, opening);
    owned.push(geometry);
    return geometry;
  };
  // A cap that covers the top and the back of the head (tilted backwards).
  const cap = (opening: number, radius = HEAD_R + 0.02) => {
    const piece = mesh(dome(radius, opening), color, -0.01, 0.0, 0);
    piece.rotation.z = 0.45;
    head.add(piece);
    return piece;
  };
  const fringe = () => {
    const bangs = mesh(ball(0.12), color, 0.17, 0.22, female ? 0.06 : 0.04);
    bangs.scale.set(0.7, 0.45, 1.6);
    head.add(bangs);
  };

  if (style === "corto") {
    cap(Math.PI * 0.52);
    fringe();
  } else if (style === "degradado") {
    cap(Math.PI * 0.42, HEAD_R + 0.012);
    const top = mesh(ball(0.2), color, 0.02, 0.2, 0);
    top.scale.set(1.1, 0.5, 1.15);
    head.add(top);
  } else if (style === "rapado") {
    cap(Math.PI * 0.4, HEAD_R + 0.006);
  } else if (style === "rizado") {
    cap(Math.PI * 0.5);
    for (const [x, y, z] of [
      [0.05, 0.27, 0],
      [-0.08, 0.27, 0.13],
      [-0.08, 0.27, -0.13],
      [0.12, 0.2, 0.15],
      [0.12, 0.2, -0.15],
      [-0.2, 0.18, 0],
      [-0.2, 0.12, 0.16],
      [-0.2, 0.12, -0.16],
      [-0.1, 0.3, 0],
      [0.16, 0.24, 0],
    ] as const) {
      head.add(mesh(ball(0.1), color, x, y, z));
    }
  } else if (style === "largo") {
    cap(Math.PI * 0.56);
    fringe();
    const back = mesh(capsule(0.2, 0.3), color, -0.16, -0.16, 0);
    back.scale.set(0.5, 1, 1.25);
    head.add(back);
    for (const z of [0.26, -0.26]) head.add(mesh(capsule(0.07, 0.3), color, 0.0, -0.14, z));
  } else if (style === "coleta") {
    cap(Math.PI * 0.55);
    fringe();
    head.add(mesh(ball(0.06), 0xf5a3c7, -0.3, 0.1, 0, false));
    const tail = mesh(capsule(0.08, 0.3), color, -0.38, -0.08, 0);
    tail.rotation.z = -0.35;
    head.add(tail);
  } else if (style === "trenzas") {
    cap(Math.PI * 0.55);
    fringe();
    for (const z of [0.25, -0.25]) {
      const braid = mesh(capsule(0.055, 0.32), color, -0.06, -0.24, z);
      head.add(braid);
      head.add(mesh(ball(0.04), 0xf5a3c7, -0.06, -0.45, z, false));
    }
  }
}

export function buildAvatar(THREE: Three, look: Partial<AvatarConfig> & { scale?: number }, gear: AvatarGear = {}): AvatarModel {
  const config = { ...DEFAULT_AVATAR, ...look };
  const owned: { dispose: () => void }[] = [];
  const kit = createClayToolkit(THREE, RoundedBoxGeometry, owned);
  const { mesh, ball, capsule, rounded, shade } = kit;
  const female = config.gender === "mujer";
  const skin = skinById(config.skin).hex;

  const special = (piece: "top" | "bottom", fallback: number) => {
    const finish = outfitFinish(gear.outfit, piece);
    if (!finish) return { color: fallback, material: kit.clay(fallback) };
    const material = kit.clay(finish.color).clone();
    material.setValues(finish.extra);
    owned.push(material);
    return { color: finish.color, material };
  };
  const shirt = special("top", colorById(config.shirt).hex);
  const pants = special("bottom", colorById(config.pants).hex);
  const shoes = colorById(config.shoes).hex;
  const dressed = (item: THREE_NS.Mesh, material: THREE_NS.Material) => {
    item.material = material;
    return item;
  };

  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const clay = new THREE.Group();
  clay.scale.setScalar(CLAY_SCALE);
  body.add(clay);

  // Legs (pivot at the hip) with a rounded shoe.
  const legL = new THREE.Group();
  const legR = new THREE.Group();
  for (const [leg, z] of [[legL, 0.13], [legR, -0.13]] as const) {
    leg.add(dressed(mesh(capsule(0.11, 0.22), pants.color, 0, -0.2, 0), pants.material));
    leg.add(mesh(rounded(0.24, 0.09, 0.15, 0.05), shoes, 0.04, -0.38, 0));
    leg.position.set(0, 0.42, z);
    clay.add(leg);
  }

  // Round body.
  const torso = dressed(mesh(capsule(0.3, 0.32), shirt.color, 0, 0.72, 0), shirt.material);
  torso.scale.set(0.95, 1, female ? 0.94 : 1);
  clay.add(torso);

  // Arms (pivot at the shoulder) with a round hand.
  const armL = new THREE.Group();
  const armR = new THREE.Group();
  for (const [arm, z] of [[armL, 0.36], [armR, -0.36]] as const) {
    arm.add(dressed(mesh(capsule(0.085, 0.3), shirt.color, 0, -0.17, 0), shirt.material));
    arm.add(mesh(ball(0.075), skin, 0, -0.38, 0, false));
    arm.position.set(0, 0.92, z);
    clay.add(arm);
  }

  // Head: a big clay ball with big eyes and a little nose (as in the game).
  const head = new THREE.Group();
  head.position.set(0, HEAD_Y, 0);
  clay.add(head);
  head.add(mesh(ball(HEAD_R), skin, 0, 0, 0));
  for (const z of [0.11, -0.11]) {
    const eye = mesh(ball(0.075), 0xffffff, 0.25, 0.04, z, false);
    eye.add(mesh(ball(0.04), 0x2b2118, 0.05, 0, 0, false));
    if (female) {
      const lash = mesh(capsule(0.012, 0.07), 0x2b2118, 0.04, 0.07, 0, false);
      lash.rotation.x = Math.PI / 2;
      eye.add(lash);
    }
    head.add(eye);
  }
  head.add(mesh(ball(0.06), shade(skin, -0.06), 0.3, -0.04, 0, false));
  const smile = mesh(kit.keep(new THREE.TorusGeometry(0.06, 0.016, 8, 16, Math.PI)), shade(skin, -0.22), 0.275, -0.13, 0, false);
  smile.rotation.set(Math.PI, Math.PI / 2, 0);
  head.add(smile);
  for (const z of [0.2, -0.2]) {
    const cheek = mesh(ball(0.05), 0xff9a9a, 0.22, -0.07, z, false);
    cheek.scale.set(0.35, 0.7, 1);
    head.add(cheek);
  }
  addHair(kit, head, config.hair, hairColorById(config.hairColor).hex, female, owned, THREE);

  // Attach points for hats, face and back items (see the file comment).
  const headScale = HEAD_R / 0.21;
  const headGear = new THREE.Group();
  headGear.scale.setScalar(headScale);
  headGear.position.set(-0.01 * headScale, -1.05 * headScale, 0);
  head.add(headGear);
  // Face items sit in front of the big clay eyes.
  const faceGear = new THREE.Group();
  faceGear.scale.setScalar(headScale);
  faceGear.position.set(0.07 - 0.01 * headScale, -1.05 * headScale, 0);
  head.add(faceGear);
  const backGear = new THREE.Group();
  backGear.scale.setScalar(1.1);
  backGear.position.set(-0.08, -0.006, 0);
  clay.add(backGear);
  appendAvatarAccessories(THREE, headGear, backGear, { ...config, glasses: false }, { hat: gear.hat, back: gear.back }, owned, female, kit.clay);
  appendAvatarAccessories(THREE, faceGear, new THREE.Group(), { ...config, hat: "ninguno", backpack: false }, { face: gear.face }, owned, female, kit.clay);

  const scale = config.scale ?? 1;
  group.scale.setScalar(scale);

  return {
    group,
    body,
    legL,
    legR,
    armL,
    armR,
    dispose: () => {
      kit.dispose();
      owned.forEach((item) => item.dispose());
    },
  };
}

/** Walking pose: `phase` grows with time while walking; 0 swing stands still. */
export function poseAvatar(model: AvatarModel, phase: number, swing: number, inAir = false) {
  const s = Math.sin(phase) * swing;
  model.legL.rotation.z = inAir ? 0.6 : s;
  model.legR.rotation.z = inAir ? -0.4 : -s;
  model.armL.rotation.z = inAir ? 2.6 : -s * 0.8;
  model.armR.rotation.z = inAir ? 0.5 : s * 0.8;
}

/** The emotes of the store; each one lasts `EMOTE_SECONDS`. */
export const EMOTE_SECONDS = 2.2;

/** Plays an emote on top of the standing pose (`t` from 0 to EMOTE_SECONDS). */
export function poseEmote(model: AvatarModel, emote: string, t: number) {
  const wave = Math.sin(t * 10);
  model.body.position.y = 0;
  model.body.rotation.set(0, 0, 0);
  if (emote === "saludar") {
    // The arm on the camera side goes up and waves.
    model.armL.rotation.set(-2.5 + wave * 0.25, 0, 0);
  } else if (emote === "saltar") {
    const hop = Math.abs(Math.sin((t / EMOTE_SECONDS) * Math.PI * 3));
    model.body.position.y = hop * 0.35;
    model.armL.rotation.set(-2.6 * hop, 0, 0);
    model.armR.rotation.set(2.6 * hop, 0, 0);
    model.legL.rotation.z = hop * 0.5;
    model.legR.rotation.z = -hop * 0.3;
  } else if (emote === "girar") {
    model.body.rotation.y = (t / EMOTE_SECONDS) * Math.PI * 2;
    model.armL.rotation.set(-1.5, 0, 0);
    model.armR.rotation.set(1.5, 0, 0);
  } else if (emote === "bailar") {
    const beat = Math.sin(t * 8);
    model.body.rotation.y = beat * 0.5;
    model.body.position.y = Math.abs(beat) * 0.08;
    model.armL.rotation.set(-1.2 - beat * 1.2, 0, 0);
    model.armR.rotation.set(1.2 - beat * 1.2, 0, 0);
    model.legL.rotation.z = beat * 0.4;
    model.legR.rotation.z = -beat * 0.4;
  } else if (emote === "celebrar") {
    const hop = Math.abs(Math.sin(t * 7));
    model.body.position.y = hop * 0.15;
    model.armL.rotation.set(-2.8 + wave * 0.2, 0, 0);
    model.armR.rotation.set(2.8 - wave * 0.2, 0, 0);
  }
}

/** Back to the standing pose after an emote. */
export function resetPose(model: AvatarModel) {
  model.body.position.y = 0;
  model.body.rotation.set(0, 0, 0);
  for (const limb of [model.armL, model.armR, model.legL, model.legR]) limb.rotation.set(0, 0, 0);
}

export type PetModel = { group: THREE_NS.Group; animate: (clock: number) => void; dispose: () => void };

/** A small clay pet that stands next to the avatar (it faces +x too). */
export function buildPet(THREE: Three, id: string): PetModel {
  const owned: { dispose: () => void }[] = [];
  const kit = createClayToolkit(THREE, RoundedBoxGeometry, owned);
  const { mesh, ball, capsule, shade } = kit;
  const group = new THREE.Group();
  group.scale.setScalar(0.62);
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);
  let tail: THREE_NS.Object3D | null = null;
  let wings: THREE_NS.Object3D[] = [];

  /** Big clay eyes looking forward (+x), like the avatar's. */
  const eyes = (x: number, y: number, spread: number, size = 0.05, iris = 0x2b2118) => {
    for (const z of [spread, -spread]) {
      const eye = mesh(ball(size), 0xffffff, x, y, z, false);
      eye.add(mesh(ball(size * 0.55), iris, size * 0.65, 0, 0, false));
      bodyGroup.add(eye);
    }
  };

  if (id === "perro" || id === "gato") {
    const fur = id === "perro" ? 0xc0844a : 0x9aa1a8;
    const torso = mesh(capsule(0.13, 0.2), fur, 0, 0.22, 0);
    torso.rotation.z = Math.PI / 2;
    bodyGroup.add(torso);
    for (const [x, z] of [[0.12, 0.08], [0.12, -0.08], [-0.12, 0.08], [-0.12, -0.08]] as const) bodyGroup.add(mesh(capsule(0.045, 0.08), fur, x, 0.08, z));
    bodyGroup.add(mesh(ball(0.17), fur, 0.25, 0.42, 0));
    const snout = mesh(ball(0.08), id === "perro" ? 0xe9c08f : 0xe2e5e8, 0.38, 0.37, 0);
    snout.scale.set(0.9, 0.7, 1);
    bodyGroup.add(snout);
    bodyGroup.add(mesh(ball(0.032), 0x2b2118, 0.46, 0.4, 0, false));
    eyes(0.36, 0.47, 0.07, 0.045);
    if (id === "perro") {
      for (const z of [0.15, -0.15]) {
        const ear = mesh(ball(0.07), shade(fur, -0.15), 0.22, 0.43, z);
        ear.scale.set(0.6, 1.3, 0.45);
        bodyGroup.add(ear);
      }
    } else {
      for (const z of [0.09, -0.09]) bodyGroup.add(mesh(kit.keep(new THREE.ConeGeometry(0.06, 0.12, 12)), fur, 0.24, 0.6, z));
    }
    tail = mesh(capsule(0.035, 0.16), fur, -0.26, 0.32, 0);
    tail.rotation.z = 0.7;
    bodyGroup.add(tail);
  } else if (id === "pollito") {
    const yellow = 0xffd84d;
    bodyGroup.add(mesh(ball(0.2), yellow, 0, 0.2, 0), mesh(ball(0.14), yellow, 0.08, 0.42, 0));
    const beak = mesh(kit.keep(new THREE.ConeGeometry(0.04, 0.09, 12)), 0xff8c1a, 0.23, 0.4, 0);
    beak.rotation.z = -Math.PI / 2;
    bodyGroup.add(beak);
    eyes(0.17, 0.47, 0.055, 0.04);
    wings = [0.19, -0.19].map((z) => {
      const wing = mesh(ball(0.08), yellow, -0.02, 0.22, z);
      wing.scale.set(1, 0.6, 0.3);
      bodyGroup.add(wing);
      return wing;
    });
  } else if (id === "robot") {
    const metal = 0xaab4bf;
    bodyGroup.add(mesh(kit.rounded(0.3, 0.28, 0.3, 0.08), metal, 0, 0.2, 0), mesh(kit.rounded(0.28, 0.22, 0.28, 0.08), metal, 0, 0.48, 0));
    eyes(0.14, 0.5, 0.06, 0.045, 0x14e1ff);
    bodyGroup.add(mesh(capsule(0.014, 0.12), metal, 0, 0.67, 0), mesh(ball(0.04), 0xff3b3b, 0, 0.76, 0, false));
  } else {
    // Dragon.
    const scales = 0x2fa36b;
    bodyGroup.add(mesh(ball(0.2), scales, 0, 0.25, 0), mesh(ball(0.15), scales, 0.2, 0.47, 0));
    bodyGroup.add(mesh(ball(0.07), shade(scales, 0.08), 0.33, 0.44, 0));
    eyes(0.31, 0.54, 0.065, 0.045, 0xd9a400);
    for (const z of [0.06, -0.06]) bodyGroup.add(mesh(kit.keep(new THREE.ConeGeometry(0.03, 0.1, 10)), 0xf3ead8, 0.16, 0.63, z));
    for (const x of [0.06, -0.06, -0.16]) bodyGroup.add(mesh(kit.keep(new THREE.ConeGeometry(0.035, 0.08, 8)), 0xd63031, x, 0.45, 0));
    wings = [0.2, -0.2].map((z) => {
      const wing = mesh(ball(0.14), shade(scales, -0.1), -0.05, 0.4, z);
      wing.scale.set(0.8, 0.5, 0.2);
      bodyGroup.add(wing);
      return wing;
    });
    tail = mesh(capsule(0.05, 0.2), scales, -0.24, 0.18, 0);
    tail.rotation.z = 1.9;
    bodyGroup.add(tail);
  }

  return {
    group,
    animate: (clock) => {
      bodyGroup.position.y = id === "dragon" ? 0.2 + Math.sin(clock * 2.5) * 0.05 : Math.abs(Math.sin(clock * 3)) * 0.03;
      if (tail) tail.rotation.y = Math.sin(clock * 8) * 0.5;
      wings.forEach((wing, index) => (wing.rotation.x = Math.sin(clock * 12) * 0.4 * (index ? -1 : 1)));
    },
    dispose: () => {
      kit.dispose();
      owned.forEach((item) => item.dispose());
    },
  };
}
