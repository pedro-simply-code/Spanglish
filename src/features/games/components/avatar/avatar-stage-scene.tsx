"use client";

import { ContactShadows, PerspectiveCamera } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import {
  buildAvatar,
  buildPet,
  EMOTE_SECONDS,
  poseAvatar,
  poseEmote,
  resetPose,
  type AvatarGear,
  type AvatarModel,
  type PetModel,
} from "@/features/games/components/avatar/avatar-model";
import { DEFAULT_AVATAR, type AvatarConfig } from "@/features/games/data/avatar";
export type EmoteRequest = { id: string; nonce: number } | null;

type YawControl = {
  base: number;
  dragging: boolean;
  lastX: number;
};

export function AvatarStageScene({
  avatar,
  gear,
  pet,
  emote,
  floorColor,
  yawRef,
}: {
  avatar: AvatarConfig | null;
  gear?: AvatarGear;
  pet?: string;
  emote?: EmoteRequest;
  floorColor: number;
  yawRef: RefObject<YawControl>;
}) {
  const avatarRoot = useRef<THREE.Group>(null);
  const petOrbit = useRef<THREE.Group>(null);
  const modelRef = useRef<AvatarModel | null>(null);
  const petRef = useRef<PetModel | null>(null);
  const emoteRef = useRef<{ id: string; started: number } | null>(null);
  const clockRef = useRef(0);

  const lookKey = useMemo(() => JSON.stringify([avatar ?? DEFAULT_AVATAR, gear ?? {}]), [avatar, gear]);

  useEffect(() => {
    const root = avatarRoot.current;
    if (!root) return;
    if (modelRef.current) {
      root.remove(modelRef.current.group);
      modelRef.current.dispose();
      modelRef.current = null;
    }
    const [look, items] = JSON.parse(lookKey) as [AvatarConfig, AvatarGear];
    const model = buildAvatar(THREE, look, items);
    root.add(model.group);
    modelRef.current = model;
    return () => {
      root.remove(model.group);
      model.dispose();
      if (modelRef.current === model) modelRef.current = null;
    };
  }, [lookKey]);

  useEffect(() => {
    const orbit = petOrbit.current;
    if (!orbit) return;
    if (petRef.current) {
      orbit.remove(petRef.current.group);
      petRef.current.dispose();
      petRef.current = null;
    }
    if (!pet) return;
    const model = buildPet(THREE, pet);
    model.group.position.set(0.12, 0, 0.45);
    orbit.add(model.group);
    petRef.current = model;
    return () => {
      orbit.remove(model.group);
      model.dispose();
      if (petRef.current === model) petRef.current = null;
    };
  }, [pet]);

  useEffect(() => {
    if (!emote) return;
    emoteRef.current = { id: emote.id, started: clockRef.current };
  }, [emote]);

  useFrame((state) => {
    const clock = state.clock.elapsedTime;
    clockRef.current = clock;
    const yaw = yawRef.current;
    if (!yaw) return;

    const angle = yaw.dragging ? yaw.base : yaw.base + Math.sin(clock * 0.6) * 0.45;
    const model = modelRef.current;
    if (model) {
      model.group.rotation.y = angle;
      const playing = emoteRef.current;
      if (playing && clock - playing.started < EMOTE_SECONDS) {
        poseEmote(model, playing.id, clock - playing.started);
      } else {
        if (playing) {
          resetPose(model);
          emoteRef.current = null;
        }
        poseAvatar(model, clock * 3, 0.12);
        model.group.position.y = Math.abs(Math.sin(clock * 3)) * 0.02;
      }
    }
    if (petOrbit.current) petOrbit.current.rotation.y = angle;
    petRef.current?.animate(clock);
  });

  return (
    <>
      {/* No scene background: the canvas is transparent, so the card's background (or the store's) shows behind the avatar. */}
      <PerspectiveCamera makeDefault position={[0, 1.05, 3.7]} fov={30} near={0.1} far={50} onUpdate={(camera) => camera.lookAt(0, 0.74, 0)} />
      <hemisphereLight color="#fff4e6" groundColor="#8a6b5a" intensity={1.2} />
      <directionalLight
        castShadow
        position={[6, 14, 10]}
        intensity={1.65}
        color="#ffe2c0"
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0008}
        shadow-radius={3}
      />
      <group ref={avatarRoot} />
      <group ref={petOrbit} />
      <mesh position={[0, -0.06, 0]} receiveShadow>
        <cylinderGeometry args={[1.05, 1.1, 0.12, 40]} />
        <meshStandardMaterial color={floorColor} roughness={0.68} metalness={0} />
      </mesh>
      <ContactShadows position={[0, 0.01, 0]} opacity={0.35} scale={7.5} blur={2.2} far={2} resolution={512} color="#6a5040" />
    </>
  );
}