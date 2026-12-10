"use client";

import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { IconMap, IconPlayerPause, IconPlayerPlay, IconPlayerStop } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { GAME_TONES, useDialogHost, type GameTone } from "@/features/games/components/candy-words/candy-parts";

/*
 * The pause menu of every game. While a level is being played the "Levels"
 * button is locked; this menu (opened with the pause button) is the way out:
 * resume, choose another level, or end the level now. Leaving a level this
 * way never marks it as completed.
 */

export function GamePauseDialog({
  open,
  tone,
  onResume,
  onLevels,
  onQuit,
}: {
  open: boolean;
  tone: GameTone;
  onResume: () => void;
  /** Ends the level (not completed) and opens the levels. */
  onLevels: () => void;
  /** Ends the level (not completed) and goes back to its start screen. */
  onQuit: () => void;
}) {
  const t = useTranslations("student.games.pause");
  const colors = GAME_TONES[tone];
  const { anchor, host } = useDialogHost();
  // Rendered into the game card, over it only.
  return (
    <>
    <span ref={anchor} hidden />
    <Dialog
      open={open && Boolean(host)}
      onClose={onResume}
      container={host}
      disableScrollLock
      sx={{ position: "absolute", zIndex: 25 }}
      slotProps={{
        backdrop: { sx: { position: "absolute", bgcolor: colors.backdrop, backdropFilter: "blur(3px)" } },
        paper: { sx: { m: 2, width: "min(400px, calc(100% - 32px))", borderRadius: 5, border: `4px solid ${colors.border}`, background: colors.paper, p: 2.5 } },
      }}
    >
      <Stack spacing={1.5} alignItems="stretch" textAlign="center">
        <Typography variant="h5" fontWeight={900} sx={{ color: colors.title }}>
          ⏸️ {t("title")}
        </Typography>
        <Typography variant="body2" sx={{ color: colors.text }}>
          {t("text")}
        </Typography>
        <Button variant="contained" size="large" startIcon={<IconPlayerPlay size={20} />} onClick={onResume} sx={{ borderRadius: 5, fontWeight: 900 }}>
          {t("resume")}
        </Button>
        <Button variant="outlined" startIcon={<IconMap size={18} />} onClick={onLevels} sx={{ borderRadius: 5, fontWeight: 800 }}>
          {t("levels")}
        </Button>
        <Button variant="outlined" color="error" startIcon={<IconPlayerStop size={18} />} onClick={onQuit} sx={{ borderRadius: 5, fontWeight: 800 }}>
          {t("quit")}
        </Button>
        <Typography variant="caption" sx={{ color: colors.text }}>
          {t("notCompleted")}
        </Typography>
      </Stack>
    </Dialog>
    </>
  );
}

/** The pause icon, for the game bars. */
export const PauseIcon = IconPlayerPause;
