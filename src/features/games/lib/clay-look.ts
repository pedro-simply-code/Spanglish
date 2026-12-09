import type * as THREE_NS from "three";
import type { RoundedBoxGeometry as RoundedBoxGeometryType } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

type Three = typeof THREE_NS;
type RoundedBoxCtor = typeof RoundedBoxGeometryType;

export type ClayToolkit = {
  bumpMap: THREE_NS.Texture;
  clay: (color: number) => THREE_NS.MeshStandardMaterial;
  shade: (color: number, amount: number) => number;
  mesh: (geometry: THREE_NS.BufferGeometry, color: number, x?: number, y?: number, z?: number, shadow?: boolean) => THREE_NS.Mesh;
  ball: (r: number) => THREE_NS.BufferGeometry;
  capsule: (r: number, length: number) => THREE_NS.BufferGeometry;
  cylinder: (top: number, bottom: number, height: number) => THREE_NS.BufferGeometry;
  rounded: (w: number, h: number, d: number, radius?: number) => THREE_NS.BufferGeometry;
  /** Registers a geometry made elsewhere so it is disposed with the rest. */
  keep: <G extends THREE_NS.BufferGeometry>(geometry: G) => G;
  dispose: () => void;
};

/** Fingerprint bump + clay materials (same look as Shape your path / clay-path). */
export function createClayToolkit(THREE: Three, RoundedBoxGeometry: RoundedBoxCtor, owned: { dispose: () => void }[]): ClayToolkit {
  const disposables: { dispose: () => void }[] = [];
  const fingerprint = (() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, 256, 256);
    const image = ctx.getImageData(0, 0, 256, 256);
    for (let i = 0; i < image.data.length; i += 4) {
      const value = 128 + (Math.random() - 0.5) * 26;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = value;
    }
    ctx.putImageData(image, 0, 0);
    ctx.filter = "blur(1.2px)";
    ctx.drawImage(canvas, 0, 0);
    ctx.filter = "none";
    ctx.lineWidth = 2;
    for (let n = 0; n < 7; n++) {
      const cx = Math.random() * 256;
      const cy = Math.random() * 256;
      for (let r = 6; r < 40; r += 5) {
        const tone = n % 2 ? 160 : 100;
        ctx.strokeStyle = `rgba(${tone},${tone},${tone},.35)`;
        ctx.beginPath();
        ctx.arc(cx, cy, r, Math.random() * 6, Math.random() * 6 + 2.4);
        ctx.stroke();
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    disposables.push(texture);
    return texture;
  })();

  const materials = new Map<number, THREE_NS.MeshStandardMaterial>();
  const clay = (color: number) => {
    let material = materials.get(color);
    if (!material) {
      material = new THREE.MeshStandardMaterial({ color, roughness: 0.88, metalness: 0, bumpMap: fingerprint, bumpScale: 1.6 });
      materials.set(color, material);
      disposables.push(material);
    }
    return material;
  };

  const geometries: THREE_NS.BufferGeometry[] = [];
  const keep = <G extends THREE_NS.BufferGeometry>(geometry: G) => {
    geometries.push(geometry);
    owned.push(geometry);
    return geometry;
  };

  const rounded = (w: number, h: number, d: number, radius = 0.22) => keep(new RoundedBoxGeometry(w, h, d, 4, radius));
  const ball = (r: number) => keep(new THREE.SphereGeometry(r, 24, 16));
  const capsule = (r: number, length: number) => keep(new THREE.CapsuleGeometry(r, length, 6, 12));
  const cylinder = (top: number, bottom: number, height: number) => keep(new THREE.CylinderGeometry(top, bottom, height, 20));

  const mesh = (geometry: THREE_NS.BufferGeometry, color: number, x = 0, y = 0, z = 0, shadow = true) => {
    const item = new THREE.Mesh(geometry, clay(color));
    item.position.set(x, y, z);
    item.castShadow = shadow;
    item.receiveShadow = true;
    return item;
  };

  const shade = (color: number, amount: number) => new THREE.Color(color).offsetHSL(0, 0, amount).getHex();

  return {
    bumpMap: fingerprint,
    clay,
    shade,
    mesh,
    ball,
    capsule,
    cylinder,
    rounded,
    keep,
    dispose: () => disposables.forEach((item) => item.dispose()),
  };
}
