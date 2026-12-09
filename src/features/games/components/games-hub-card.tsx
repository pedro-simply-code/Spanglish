"use client";

import Image from "next/image";
import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import Chip from "@mui/material/Chip";
import Grid from "@mui/material/Grid";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import {
  IconClock,
  IconFlag,
  IconMicrophone,
  IconPlayerPlay,
  IconSparkles,
  IconStarFilled,
  IconSword,
  IconTrophy,
} from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { useGameRecords, type GameRecords } from "@/features/games/components/use-game-records";
import { WORD_RAIN_RECORD } from "@/features/games/components/word-rain";
import { RAIN_LEVELS, rainLevelRecord } from "@/features/games/data/word-rain-levels";
import { CONJUGATION_LEVELS, conjugationLevelRecord } from "@/features/games/data/conjugation";
import { CLAY_LEVELS, clayLevelRecord } from "@/features/games/data/clay-path";
import { CANDY_LEVELS, candyLevelRecord } from "@/features/games/data/candy-words";
import { LETTER_LEVELS, letterLevelRecord } from "@/features/games/data/candy-letters";
import { DUEL_LEVELS, duelLevelRecord } from "@/features/games/data/word-duel";
import { DETECTIVE_LEVELS, detectiveRecord } from "@/features/games/data/error-detective";
import { CITY_LEVELS, cityRecord } from "@/features/games/data/preposition-city";
import { CHEF_LEVELS, chefRecord } from "@/features/games/data/crazy-chef";
import type { GameCard } from "@/features/games/data/catalog";

export type GameProgressBadge = { icon: "star" | "trophy" | "sword" | "flag"; value: string | number } | null;

export function progressOf(game: GameCard, records: GameRecords): GameProgressBadge {
  if (game.id === "clay") {
    const done = CLAY_LEVELS.filter((level) => records[clayLevelRecord(level.id)]).length;
    return done ? { icon: "flag", value: `${done}/${CLAY_LEVELS.length}` } : null;
  }
  if (game.id === "candy") {
    const done =
      CANDY_LEVELS.filter((level) => records[candyLevelRecord(level.id)]).length + LETTER_LEVELS.filter((level) => records[letterLevelRecord(level.number)]).length;
    return done ? { icon: "flag", value: `${done}/${CANDY_LEVELS.length + LETTER_LEVELS.length}` } : null;
  }
  if (game.id === "duel") {
    const done = DUEL_LEVELS.filter((level) => records[duelLevelRecord(level.number)]).length;
    return done ? { icon: "trophy", value: `${done}/${DUEL_LEVELS.length}` } : null;
  }
  if (game.id === "errors" || game.id === "city" || game.id === "chef") {
    const keys =
      game.id === "errors"
        ? DETECTIVE_LEVELS.map((level) => detectiveRecord(level.number))
        : game.id === "city"
          ? CITY_LEVELS.map((level) => cityRecord(level.number))
          : CHEF_LEVELS.map((level) => chefRecord(level.number));
    const done = keys.filter((key) => records[key]).length;
    return done ? { icon: "flag", value: `${done}/${keys.length}` } : null;
  }
  if (game.id === "rain") {
    const passed = RAIN_LEVELS.filter((level) => records[rainLevelRecord(level.number)]).length;
    if (passed) return { icon: "flag", value: `${passed}/${RAIN_LEVELS.length}` };
    const record = records[WORD_RAIN_RECORD];
    return record?.score ? { icon: "trophy", value: record.score } : null;
  }
  if (game.id === "conjugation") {
    const defeated = CONJUGATION_LEVELS.filter((level) => records[conjugationLevelRecord(level.number)]).length;
    return defeated ? { icon: "sword", value: `${defeated}/${CONJUGATION_LEVELS.length}` } : null;
  }
  return null;
}

export const PROGRESS_ICON = { star: IconStarFilled, trophy: IconTrophy, sword: IconSword, flag: IconFlag };

export function GameHubCard({ game }: { game: GameCard }) {
  const t = useTranslations("student.games");
  const records = useGameRecords();
  const progress = progressOf(game, records);
  const ProgressIcon = progress ? PROGRESS_ICON[progress.icon] : null;

  return (
    <Grid size={{ xs: 12, sm: 6, md: 3 }}>
      <Card elevation={9} sx={{ height: "100%", borderRadius: 3, overflow: "hidden" }}>
        <CardActionArea
          component={Link}
          href={game.href}
          sx={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "stretch", justifyContent: "flex-start" }}
        >
          <Box sx={{ position: "relative", aspectRatio: "16 / 9", bgcolor: "grey.100" }}>
            <Image src={game.image} alt="" fill unoptimized style={{ objectFit: "cover" }} />
            <Chip
              label={t("hub.level", { level: game.level })}
              size="small"
              color="secondary"
              sx={{ position: "absolute", top: 12, left: 12, fontWeight: 700 }}
            />
            {progress && ProgressIcon ? (
              <Chip
                icon={<ProgressIcon size={14} />}
                label={t(`hub.progress.${progress.icon}`, { value: progress.value })}
                size="small"
                sx={{ position: "absolute", top: 12, right: 12, fontWeight: 700, bgcolor: "#fff7e6" }}
              />
            ) : (
              <Chip
                icon={<IconSparkles size={14} />}
                label={t("hub.new")}
                size="small"
                sx={{ position: "absolute", top: 12, right: 12, fontWeight: 700, bgcolor: "#fff7e6" }}
              />
            )}
          </Box>
          <Box sx={{ p: 2.5, flexGrow: 1, display: "flex", flexDirection: "column", gap: 1 }}>
            <Typography variant="h5">
              {game.emoji} {t(`catalog.${game.id}.title`)}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ flexGrow: 1 }}>
              {t(`catalog.${game.id}.description`)}
            </Typography>
            <Stack direction="row" spacing={2} sx={{ color: "text.secondary", mt: 1, flexWrap: "wrap", rowGap: 0.5 }}>
              <Stack direction="row" spacing={0.5} alignItems="center">
                <IconClock size={16} />
                <Typography variant="caption">{t("hub.minutes", { minutes: game.minutes })}</Typography>
              </Stack>
              {game.usesAi ? (
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <IconMicrophone size={16} />
                  <Typography variant="caption">{t("hub.usesAi")}</Typography>
                </Stack>
              ) : null}
            </Stack>
            <Button
              component="span"
              variant="contained"
              startIcon={<IconPlayerPlay size={18} />}
              sx={{ mt: 1.5, alignSelf: "flex-start" }}
            >
              {progress ? t("hub.playAgain") : t("hub.play")}
            </Button>
          </Box>
        </CardActionArea>
      </Card>
    </Grid>
  );
}