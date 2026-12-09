"use client";

import { Canvas } from "@react-three/fiber";
import Box from "@mui/material/Box";
import * as THREE from "three";
import type { SxProps, Theme } from "@mui/material/styles";
import { useRef } from "react";
import { AvatarStageScene, type EmoteRequest } from "@/features/games/components/avatar/avatar-stage-scene";
import type { AvatarGear } from "@/features/games/components/avatar/avatar-model";
import type { AvatarConfig } from "@/features/games/data/avatar";

/*
 * Turning 3D avatar preview (@react-three/fiber + drei). Drag horizontally to rotate.
 */

export type { EmoteRequest };

type YawControl = {
  base: number;
  dragging: boolean;
  lastX: number;
};

export function AvatarStage({
  avatar,
  gear,
  pet,
  emote,
  floorColor = 0xf2c14e,
  sx,
}: {
  avatar: AvatarConfig | null;
  gear?: AvatarGear;
  pet?: string;
  emote?: EmoteRequest;
  floorColor?: number;
  sx?: SxProps<Theme>;
}) {
  const yaw = useRef<YawControl>({
    base: -Math.PI / 2 + 0.35,
    dragging: false,
    lastX: 0,
  });

  return (
    <Box
      sx={{ position: "relative", cursor: "grab", touchAction: "none", ...sx }}
      onPointerDown={(event) => {
        yaw.current.dragging = true;
        yaw.current.lastX = event.clientX;
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (!yaw.current.dragging) return;
        yaw.current.base += (event.clientX - yaw.current.lastX) * 0.012;
        yaw.current.lastX = event.clientX;
      }}
      onPointerUp={(event) => {
        yaw.current.dragging = false;
        event.currentTarget.releasePointerCapture(event.pointerId);
      }}
      onPointerCancel={() => {
        yaw.current.dragging = false;
      }}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true }}
        style={{ display: "block", width: "100%", height: "100%" }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.02;
          gl.outputColorSpace = THREE.SRGBColorSpace;
          gl.shadowMap.type = THREE.PCFSoftShadowMap;
        }}
      >
        <AvatarStageScene avatar={avatar} gear={gear} pet={pet} emote={emote} floorColor={floorColor} yawRef={yaw} />
      </Canvas>
    </Box>
  );
}