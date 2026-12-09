import type * as THREE_NS from "three";
import { colorById, skinById, type AvatarConfig } from "@/features/games/data/avatar";

/** Store items worn by the avatar (the part after the slot, e.g. "corona"). */
export type AvatarGear = { hat?: string; face?: string; back?: string; outfit?: string };

type Three = typeof THREE_NS;
type Owned = { dispose: () => void }[];

/** Hats, glasses, backpack and store items on head/back attach points (procedural or GLTF bones). */
export function appendAvatarAccessories(
  THREE: Three,
  head: THREE_NS.Group,
  back: THREE_NS.Group,
  config: AvatarConfig,
  gear: AvatarGear,
  owned: Owned,
  female: boolean,
  clayMaterial: (color: number) => THREE_NS.MeshStandardMaterial,
) {
  const mat = (color: number, extra: Partial<THREE_NS.MeshStandardMaterialParameters> = {}) => {
    if (Object.keys(extra).length === 0) return clayMaterial(color);
    const m = clayMaterial(color).clone();
    m.setValues(extra);
    owned.push(m);
    return m;
  };
  const geo = <G extends THREE_NS.BufferGeometry>(g: G) => {
    owned.push(g);
    return g;
  };
  const part = (g: THREE_NS.BufferGeometry, m: THREE_NS.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };
  const box = (w: number, h: number, d: number) => geo(new THREE.BoxGeometry(w, h, d));
  const ball = (r: number, seg = 16) => geo(new THREE.SphereGeometry(r, seg, Math.max(8, seg - 4)));
  const skinTone = skinById(config.skin).hex;

  if (config.backpack && !gear.back) {
    const bag = part(geo(new THREE.CapsuleGeometry(0.12, 0.12, 8, 20)), mat(0x2fa36b), -0.21, 0.68, 0);
    bag.scale.set(0.6, 1, 1);
    back.add(bag);
    const pocket = part(ball(0.08, 16), mat(0x1d7a4e), -0.28, 0.6, 0);
    pocket.scale.set(0.5, 0.7, 1);
    back.add(pocket);
    for (const z of [0.11, -0.11]) {
      const strap = part(geo(new THREE.CapsuleGeometry(0.018, 0.3, 8, 16)), mat(0x1d7a4e), -0.07, 0.72, z);
      strap.rotation.z = 0.12;
      back.add(strap);
    }
  }

  if (config.glasses && !gear.face) {
    const frame = mat(0x222222, { roughness: 0.3 });
    for (const z of [0.07, -0.07]) {
      const ring = part(geo(new THREE.TorusGeometry(0.042, 0.007, 8, 24)), frame, 0.205, 1.07, z);
      ring.rotation.y = Math.PI / 2;
      head.add(ring);
    }
    const bridge = part(geo(new THREE.CapsuleGeometry(0.006, 0.05, 4, 8)), frame, 0.212, 1.075, 0);
    bridge.rotation.x = Math.PI / 2;
    head.add(bridge);
  }

  const hatColor = colorById(config.hatColor).hex;
  if (gear.hat) addStoreHat(gear.hat);
  else if (config.hat === "sombrero") {
    const straw = mat(hatColor);
    head.add(part(geo(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 24)), straw, 0, 1.23, 0));
    head.add(part(geo(new THREE.CylinderGeometry(0.18, 0.21, 0.2, 24)), straw, 0, 1.34, 0));
    head.add(part(geo(new THREE.CylinderGeometry(0.212, 0.212, 0.05, 24)), mat(0xb5462f), 0, 1.27, 0));
  } else if (config.hat === "boina") {
    const felt = mat(hatColor);
    const beret = part(geo(new THREE.SphereGeometry(0.12, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55)), felt, 0.02, 1.26, 0);
    beret.scale.set(1.15, 0.55, 1.05);
    beret.rotation.z = 0.25;
    head.add(beret);
    head.add(part(geo(new THREE.CapsuleGeometry(0.015, 0.04, 4, 8)), felt, 0.14, 1.24, 0.05));
  } else if (config.hat === "gorra") {
    const cap = mat(hatColor);
    head.add(part(geo(new THREE.SphereGeometry(0.23, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2)), cap, 0, 1.15, 0));
    head.add(part(box(0.22, 0.03, 0.3), cap, 0.22, 1.16, 0));
  }

  if (gear.face) addFaceItem(gear.face);
  if (gear.back) addBackItem(gear.back);

  function addStoreHat(id: string) {
    const cyl = (top: number, bottom: number, height: number, seg = 24, open = false) =>
      geo(new THREE.CylinderGeometry(top, bottom, height, seg, 1, open));
    if (id === "fiesta") {
      head.add(part(geo(new THREE.ConeGeometry(0.13, 0.34, 20)), mat(0xff4f9a), 0, 1.42, 0));
      head.add(part(ball(0.05, 10), mat(0xffd166), 0, 1.6, 0));
      head.add(part(cyl(0.135, 0.135, 0.03), mat(0x5aa9ff), 0, 1.3, 0));
    } else if (id === "chef") {
      const white = mat(0xffffff, { roughness: 0.9 });
      head.add(part(cyl(0.2, 0.2, 0.16), white, 0, 1.3, 0));
      head.add(part(ball(0.2), white, 0, 1.46, 0), part(ball(0.13, 12), white, 0.1, 1.44, 0.1), part(ball(0.13, 12), white, -0.08, 1.45, -0.1));
    } else if (id === "vaquero") {
      const leather = mat(0x8b5a2b);
      head.add(part(cyl(0.44, 0.44, 0.03, 28), leather, 0, 1.23, 0));
      head.add(part(cyl(0.17, 0.22, 0.22), leather, 0, 1.35, 0));
      head.add(part(cyl(0.222, 0.222, 0.04), mat(0x2b1a0e), 0, 1.27, 0));
    } else if (id === "auriculares") {
      const black = mat(0x222222, { roughness: 0.4 });
      const band = part(geo(new THREE.TorusGeometry(0.24, 0.025, 8, 24, Math.PI)), black, 0, 1.06, 0);
      band.rotation.y = Math.PI / 2;
      head.add(band);
      for (const z of [0.23, -0.23]) {
        const cup = part(cyl(0.08, 0.08, 0.06, 16), mat(0xff4f9a, { roughness: 0.4 }), 0, 1.05, z);
        cup.rotation.x = Math.PI / 2;
        head.add(cup);
      }
    } else if (id === "vikingo") {
      const iron = mat(0x9aa3ad, { metalness: 0.7, roughness: 0.35 });
      head.add(part(geo(new THREE.SphereGeometry(0.235, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2)), iron, 0, 1.13, 0));
      for (const side of [1, -1]) {
        const horn = part(geo(new THREE.ConeGeometry(0.05, 0.24, 12)), mat(0xf3ead8), 0, 1.3, side * 0.27);
        horn.rotation.x = side * -0.9;
        head.add(horn);
      }
    } else if (id === "mago") {
      const purple = mat(0x5b3cc4);
      head.add(part(cyl(0.36, 0.36, 0.03, 28), purple, 0, 1.23, 0));
      const cone = part(geo(new THREE.ConeGeometry(0.22, 0.55, 24)), purple, -0.03, 1.5, 0);
      cone.rotation.z = 0.15;
      head.add(cone);
      head.add(part(ball(0.045, 10), mat(0xffd166, { emissive: 0xffb300, emissiveIntensity: 0.6 }), 0.12, 1.42, 0.12));
    } else if (id === "corona") {
      const gold = mat(0xf2c14e, { metalness: 0.9, roughness: 0.2 });
      head.add(part(cyl(0.2, 0.2, 0.1, 24, true), gold, 0, 1.28, 0));
      for (let i = 0; i < 6; i += 1) {
        const angle = (i / 6) * Math.PI * 2;
        head.add(part(geo(new THREE.ConeGeometry(0.045, 0.1, 8)), gold, Math.cos(angle) * 0.19, 1.37, Math.sin(angle) * 0.19));
      }
      head.add(part(ball(0.035, 10), mat(0xd63031, { metalness: 0.3, roughness: 0.2 }), 0.2, 1.28, 0));
    }
  }

  function addFaceItem(id: string) {
    if (id === "gafas-sol") {
      const lens = mat(0x111111, { metalness: 0.5, roughness: 0.15 });
      head.add(part(box(0.02, 0.08, 0.11), lens, 0.215, 1.08, 0.07), part(box(0.02, 0.08, 0.11), lens, 0.215, 1.08, -0.07));
      head.add(part(box(0.02, 0.02, 0.38), lens, 0.215, 1.11, 0));
    } else if (id === "antifaz") {
      head.add(part(box(0.03, 0.08, 0.36), mat(0x1a1a1a), 0.2, 1.08, 0));
      head.add(part(box(0.02, 0.035, 0.05), mat(0xffffff), 0.218, 1.08, 0.07), part(box(0.02, 0.035, 0.05), mat(0xffffff), 0.218, 1.08, -0.07));
    } else if (id === "bigote") {
      const brown = mat(0x3b2412);
      for (const side of [1, -1]) {
        const half = part(box(0.03, 0.035, 0.09), brown, 0.215, 1.0, side * 0.045);
        half.rotation.x = side * 0.25;
        head.add(half);
      }
    } else if (id === "monoculo") {
      const ring = part(geo(new THREE.TorusGeometry(0.045, 0.01, 8, 20)), mat(0xd4af37, { metalness: 0.9, roughness: 0.2 }), 0.215, 1.08, -0.07);
      ring.rotation.y = Math.PI / 2;
      head.add(ring);
      head.add(part(box(0.006, 0.16, 0.006), mat(0xd4af37), 0.215, 0.99, -0.1));
    }
  }

  function addBackItem(id: string) {
    if (id === "capa") {
      const cape = part(box(0.03, 0.62, 0.46), mat(0xd63031, { side: THREE.DoubleSide }), -0.21, 0.56, 0);
      cape.rotation.z = -0.12;
      back.add(cape);
      back.add(part(box(0.06, 0.04, 0.46), mat(0xf2c14e), -0.18, 0.86, 0));
    } else if (id === "guitarra") {
      const wood = mat(0xb86b2e);
      const guitar = new THREE.Group();
      guitar.add(part(geo(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 20)), wood, 0, -0.1, 0), part(geo(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 20)), wood, 0, 0.08, 0));
      guitar.add(part(box(0.05, 0.36, 0.03), mat(0x3b2412), 0, 0.32, 0));
      guitar.children.forEach((child) => (child.rotation.x = Math.PI / 2));
      guitar.position.set(-0.24, 0.66, 0);
      guitar.rotation.set(Math.PI / 2, 0, 0.6);
      back.add(guitar);
    } else if (id === "alas") {
      const feather = mat(0xffffff, { roughness: 0.6, emissive: 0xdde8ff, emissiveIntensity: 0.25 });
      for (const side of [1, -1]) {
        const wing = part(ball(0.2, 14), feather, -0.27, 0.78, side * 0.25);
        wing.scale.set(0.25, 1.2, 0.75);
        wing.rotation.x = side * 0.6;
        back.add(wing);
      }
    } else if (id === "cohete") {
      const metal = mat(0xb8c2cc, { metalness: 0.8, roughness: 0.3 });
      const flame = mat(0xffa62b, { emissive: 0xff6a00, emissiveIntensity: 1 });
      for (const z of [0.09, -0.09]) {
        back.add(part(geo(new THREE.CylinderGeometry(0.07, 0.07, 0.34, 16)), metal, -0.27, 0.68, z));
        back.add(part(geo(new THREE.ConeGeometry(0.07, 0.1, 16)), mat(0xd63031), -0.27, 0.9, z));
        const fire = part(geo(new THREE.ConeGeometry(0.05, 0.14, 12)), flame, -0.27, 0.44, z);
        fire.rotation.z = Math.PI;
        back.add(fire);
      }
    }
  }

  void female;
  void skinTone;
}