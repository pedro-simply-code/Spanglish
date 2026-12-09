"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import type { SxProps, Theme } from "@mui/material/styles";

/* Small pieces drawn over a 3D game: buttons, key badges and notes. */

/** A dark, translucent game button. */
export function GamePill({
  children,
  onClick,
  disabled,
  wrong,
  sx,
  ...rest
}: { children: ReactNode; onClick?: () => void; disabled?: boolean; wrong?: boolean; sx?: SxProps<Theme>; "aria-label"?: string }) {
  return (
    <ButtonBase
      onClick={onClick}
      disabled={disabled}
      aria-label={rest["aria-label"]}
      sx={[
        {
          justifyContent: "flex-start",
          gap: 1,
          px: 1.5,
          py: 0.75,
          borderRadius: 5,
          bgcolor: wrong ? "rgba(160, 40, 50, 0.7)" : "rgba(18, 26, 44, 0.82)",
          color: "#fff",
          fontSize: 14.5,
          fontWeight: 700,
          textAlign: "left",
          lineHeight: 1.3,
          boxShadow: "0 3px 10px rgba(0,0,0,.25)",
          border: "2px solid rgba(255,255,255,.18)",
          textDecoration: wrong ? "line-through" : "none",
          opacity: disabled && !wrong ? 0.6 : 1,
          transition: "transform .12s, background-color .12s",
          "&:hover": { bgcolor: wrong ? undefined : "rgba(40, 70, 140, 0.9)", transform: "translateY(-1px)" },
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
    >
      {children}
    </ButtonBase>
  );
}

export function Keycap({ children }: { children: ReactNode }) {
  return (
    <Box
      component="span"
      sx={{ minWidth: 22, height: 22, px: 0.5, borderRadius: 1, bgcolor: "#f2c14e", color: "#3b2a10", fontSize: 12, fontWeight: 900, display: "inline-grid", placeItems: "center", flexShrink: 0, boxShadow: "inset 0 -2px 0 rgba(0,0,0,.25)" }}
    >
      {children}
    </Box>
  );
}

export function Note({ children, sx }: { children: ReactNode; sx?: SxProps<Theme> }) {
  return (
    <Box
      sx={[
        { px: 1.5, py: 0.6, borderRadius: 5, bgcolor: "rgba(255, 247, 214, 0.96)", border: "2px solid #c99a16", color: "#3b2a10", fontSize: 13, fontWeight: 700, boxShadow: "0 3px 10px rgba(0,0,0,.2)", maxWidth: "94%", textAlign: "center" },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
    >
      {children}
    </Box>
  );
}
