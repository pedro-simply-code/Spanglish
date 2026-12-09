"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { IconCheck, IconLanguage, IconLock, IconStar, IconStarFilled, IconVolume } from "@tabler/icons-react";
import { speakSpanish } from "@/lib/spanish-tts";

/* Small pieces shared by the story games (escape room, trip). */

export function ListenButton({ text, label, size = 18 }: { text: string; label: string; size?: number }) {
  return (
    <Tooltip title={label}>
      <IconButton size="small" onClick={() => speakSpanish(text)} aria-label={label} sx={{ color: "primary.main" }}>
        <IconVolume size={size} />
      </IconButton>
    </Tooltip>
  );
}

export function Stars({ count, size = 24 }: { count: number; size?: number }) {
  return (
    <Stack direction="row" spacing={0.25} sx={{ color: "#f2b705" }}>
      {[1, 2, 3].map((value) =>
        value <= count ? <IconStarFilled key={value} size={size} /> : <IconStar key={value} size={size} />,
      )}
    </Stack>
  );
}

/** Spanish text, with its English underneath when the student asks for it. */
export function Bilingual({
  es,
  en,
  english,
  variant = "body2",
}: {
  es: string;
  en: string;
  english: boolean;
  variant?: "body1" | "body2" | "h6";
}) {
  return (
    <Box>
      <Typography variant={variant}>{es}</Typography>
      {english ? (
        <Typography variant="caption" color="text.secondary" sx={{ fontStyle: "italic", display: "block", mt: 0.25 }}>
          {en}
        </Typography>
      ) : null}
    </Box>
  );
}

export function EnglishToggle({ on, onToggle, showLabel, hideLabel }: { on: boolean; onToggle: () => void; showLabel: string; hideLabel: string }) {
  return (
    <Button
      size="small"
      variant={on ? "contained" : "outlined"}
      color="secondary"
      startIcon={<IconLanguage size={16} />}
      onClick={onToggle}
      sx={{ whiteSpace: "nowrap", flexShrink: 0 }}
    >
      {on ? hideLabel : showLabel}
    </Button>
  );
}

/** A thin strip with the steps of a game (done, current, locked) and a slot on the right. */
export function StepStrip({
  title,
  steps,
  current,
  children,
}: {
  title: string;
  steps: { id: string; label: string }[];
  current: number;
  children?: ReactNode;
}) {
  return (
    <Card elevation={9} sx={{ mb: 2, borderRadius: 3 }}>
      <Stack direction={{ xs: "column", md: "row" }} alignItems={{ md: "center" }} spacing={1.5} sx={{ px: 2, py: 1.25 }}>
        <Typography variant="subtitle2" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>
          {title}
        </Typography>
        <Box sx={{ display: "flex", alignItems: "center", overflowX: "auto", flexGrow: 1, minWidth: 0 }}>
          {steps.map((step, index) => {
            const done = index < current;
            const active = index === current;
            return (
              <Box key={step.id} sx={{ display: "flex", alignItems: "center", flex: "1 0 auto" }}>
                <Tooltip title={step.label}>
                  <Stack direction="row" alignItems="center" spacing={0.75} sx={{ px: 0.5 }}>
                    <Box
                      sx={{
                        width: 28,
                        height: 28,
                        borderRadius: "50%",
                        display: "grid",
                        placeItems: "center",
                        fontWeight: 700,
                        fontSize: 13,
                        flexShrink: 0,
                        bgcolor: done ? "success.main" : active ? "primary.main" : "grey.200",
                        color: done || active ? "#fff" : "text.secondary",
                        boxShadow: active ? "0 0 0 4px rgba(93, 135, 255, 0.25)" : "none",
                      }}
                    >
                      {done ? <IconCheck size={16} /> : active ? index + 1 : <IconLock size={14} />}
                    </Box>
                    <Typography
                      variant="caption"
                      sx={{
                        display: { xs: active ? "block" : "none", xl: "block" },
                        fontWeight: active ? 700 : 500,
                        color: active ? "text.primary" : "text.secondary",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {step.label}
                    </Typography>
                  </Stack>
                </Tooltip>
                {index < steps.length - 1 ? (
                  <Box sx={{ flexGrow: 1, minWidth: 12, mx: 0.5, borderTop: "3px dashed", borderColor: done ? "success.main" : "grey.300" }} />
                ) : null}
              </Box>
            );
          })}
        </Box>
        {children}
      </Stack>
    </Card>
  );
}
