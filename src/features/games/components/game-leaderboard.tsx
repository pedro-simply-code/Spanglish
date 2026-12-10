"use client";

import { useCallback, useEffect, useRef, useState, type Ref } from "react";
import Box from "@mui/material/Box";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import Pagination from "@mui/material/Pagination";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { IconX } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { getLeaderboardAction } from "@/features/games/actions";
import { GAME_TONES, useDialogHost, type GameTone } from "@/features/games/components/candy-words/candy-parts";
import { COIN_EVENT } from "@/features/games/components/use-game-records";
import { type Leaderboard, type LeaderboardBoard, type LeaderboardRow } from "@/features/games/data/leaderboards";

/*
 * Leaderboard of a game, in a window over the game itself (not over the
 * site): every student of the site ranked by stars (then points), 10 per
 * page and 10 pages at most (the top 100). The
 * student's own row is pinned on top only while it is out of sight in the
 * list, so it never shows twice on screen. It loads when opened and refreshes when the
 * student wins coins, so a newly passed level shows up at once.
 */

const MEDALS = ["🥇", "🥈", "🥉"];

/** Players per page, and pages at most (the top 100). */
const PAGE_SIZE = 10;
const MAX_PAGES = 10;

function Row({ row, tone, rowRef }: { row: LeaderboardRow; tone: GameTone; rowRef?: Ref<HTMLDivElement> }) {
  const t = useTranslations("student.games.leaderboard");
  const colors = GAME_TONES[tone];
  return (
    <Stack
      ref={rowRef}
      direction="row"
      alignItems="center"
      spacing={1.25}
      sx={{ px: 1, py: 0.6, borderRadius: 2, bgcolor: row.me ? colors.mine : "transparent", border: row.me ? `2px solid ${colors.mineBorder}` : "2px solid transparent" }}
    >
      <Box sx={{ width: 34, flexShrink: 0, textAlign: "center", fontWeight: 900, fontSize: row.rank <= 3 ? 22 : 14, color: "text.secondary" }}>{MEDALS[row.rank - 1] ?? `#${row.rank}`}</Box>
      <Box sx={{ width: 32, height: 32, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center", fontWeight: 900, color: "#fff", background: colors.avatar }}>{row.name.slice(0, 1).toUpperCase()}</Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography fontWeight={800} noWrap>
          {row.name}
          {row.me ? ` (${t("you")})` : ""}
        </Typography>
        <Typography variant="caption" color="text.secondary" noWrap component="div">
          {t("levels", { levels: row.levels })} · {t("points", { score: row.score })}
        </Typography>
      </Box>
      <Typography fontWeight={900} sx={{ color: "#e0a800", whiteSpace: "nowrap" }}>
        ⭐ {row.stars}
      </Typography>
    </Stack>
  );
}

export function GameLeaderboardDialog({ board, open, onClose, tone = "candy" }: { board: LeaderboardBoard; open: boolean; onClose: () => void; tone?: GameTone }) {
  const t = useTranslations("student.games.leaderboard");
  const colors = GAME_TONES[tone];
  const { anchor, host } = useDialogHost();
  const [data, setData] = useState<Leaderboard | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState(1);
  // Is the student's own row visible in the list right now?
  const [mineVisible, setMineVisible] = useState(true);
  const scroller = useRef<HTMLDivElement>(null);
  const [mine, setMine] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = scroller.current;
    if (!mine || !root) return;
    const observer = new IntersectionObserver(([entry]) => setMineVisible(Boolean(entry?.isIntersecting)), { root, threshold: 0.9 });
    observer.observe(mine);
    return () => observer.disconnect();
  }, [mine]);

  const load = useCallback(() => {
    void getLeaderboardAction(board, PAGE_SIZE * MAX_PAGES)
      .then((result) => {
        setData(result);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, [board]);

  useEffect(() => {
    if (!open) return;
    load();
    window.addEventListener(COIN_EVENT, load);
    return () => window.removeEventListener(COIN_EVENT, load);
  }, [open, load]);

  const shown = data?.rows.slice(0, PAGE_SIZE * MAX_PAGES) ?? [];
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const pageRows = shown.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <>
    <span ref={anchor} hidden />
    <Dialog
      open={open && Boolean(host)}
      onClose={onClose}
      container={host}
      disableScrollLock
      fullWidth
      maxWidth={false}
      scroll="paper"
      sx={{ position: "absolute", zIndex: 20 }}
      slotProps={{
        backdrop: { sx: { position: "absolute", bgcolor: colors.backdrop, backdropFilter: "blur(2px)" } },
        paper: { sx: { m: { xs: 1, sm: 2 }, width: "100%", maxWidth: 560, maxHeight: { xs: "calc(100% - 16px)", sm: "calc(100% - 32px)" }, borderRadius: 5, border: `4px solid ${colors.border}`, background: colors.paper } },
      }}
    >
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1, fontWeight: 900, color: colors.title, py: 1.25 }}>
        🏆 {t("title")}
        <Typography variant="body2" fontWeight={700} sx={{ color: colors.text, flex: 1 }}>
          {data?.players ? t("players", { count: data.players }) : ""}
        </Typography>
        <IconButton onClick={onClose} aria-label={t("close")}>
          <IconX size={18} />
        </IconButton>
      </DialogTitle>
      {data?.me ? (
        <Box sx={{ px: { xs: 1, sm: 1.5 }, pb: 1 }}>
          <Typography variant="overline" fontWeight={800} sx={{ color: colors.text, px: 1 }}>
            {t("myRank", { rank: data.me.rank, count: data.players })}
          </Typography>
          {/* Pinned only while the row is out of sight in the list. */}
          {!mineVisible || !pageRows.some((row) => row.me) ? <Row row={data.me} tone={tone} /> : null}
        </Box>
      ) : null}
      <DialogContent ref={scroller} dividers sx={{ px: { xs: 1, sm: 1.5 } }}>
        {failed ? (
          <Typography variant="body2" color="text.secondary">
            {t("error")}
          </Typography>
        ) : data === undefined ? (
          <Stack spacing={1}>
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <Skeleton key={n} variant="rounded" height={42} />
            ))}
          </Stack>
        ) : !data || !data.rows.length ? (
          <Typography variant="body2" color="text.secondary">
            {t("empty")}
          </Typography>
        ) : (
          <Stack spacing={0.5}>
            {!data.me ? (
              <Typography variant="caption" color="text.secondary" sx={{ px: 1, pb: 1 }}>
                {t("notRanked")}
              </Typography>
            ) : null}
            {pageRows.map((row) => (
              <Row key={`${row.rank}-${row.name}-${row.me}`} row={row} tone={tone} rowRef={row.me ? setMine : undefined} />
            ))}
          </Stack>
        )}
      </DialogContent>
      {pages > 1 ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 1 }}>
          <Pagination count={pages} page={currentPage} onChange={(_, value: number) => setPage(value)} size="small" shape="rounded" siblingCount={1} sx={{ "& .Mui-selected": { bgcolor: `${colors.title} !important`, color: "#fff" } }} />
        </Box>
      ) : null}
    </Dialog>
    </>
  );
}
