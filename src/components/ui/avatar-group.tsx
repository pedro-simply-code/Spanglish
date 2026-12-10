"use client";

import type { ComponentType } from "react";
import MuiAvatarGroup, { type AvatarGroupProps } from "@mui/material/AvatarGroup";
import type { SxProps, Theme } from "@mui/material/styles";

/**
 * MUI's AvatarGroup with a plain component type. Its overloaded MUI typing can make
 * TypeScript fail with TS2590 ("union type too complex to represent"), which breaks
 * `next build`. Import this one instead of `@mui/material/AvatarGroup`.
 */
export const AvatarGroup = MuiAvatarGroup as ComponentType<AvatarGroupProps>;

/** Sizes the avatars inside a group (typed up front, not inferred inside JSX). */
export function avatarGroupSize(size: number): SxProps<Theme> {
  return { "& .MuiAvatar-root": { width: size, height: size, fontSize: Math.round(size / 2) } };
}
