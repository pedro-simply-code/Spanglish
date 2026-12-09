"use client";

import { useEffect, useState, type ReactElement, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { alpha, keyframes } from "@mui/material/styles";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import Grid from "@mui/material/Grid";
import Snackbar from "@mui/material/Snackbar";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import {
  IconBuildingStore,
  IconCheck,
  IconClock,
  IconDeviceGamepad2,
  IconLock,
  IconPencil,
  IconPlayerPlay,
  IconUserCircle,
} from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { buyStoreItemAction, equipStoreItemAction, importPastProgressAction, saveGameAvatarAction, type StoreResult } from "@/features/games/actions";
import { AvatarCreator } from "@/features/games/components/avatar/avatar-creator";
import { AvatarStage, type EmoteRequest } from "@/features/games/components/avatar/avatar-stage";
import type { AvatarGear } from "@/features/games/components/avatar/avatar-model";
import { PROGRESS_ICON, progressOf } from "@/features/games/components/games-hub-card";
import { COIN_EVENT, mergeGameRecords, readGameRecords, useGameRecords, type CoinEvent } from "@/features/games/components/use-game-records";
import type { AvatarConfig } from "@/features/games/data/avatar";
import { GAME_CATEGORY_ORDER, GAMES, type GameCard, type GameCategoryId } from "@/features/games/data/catalog";
import {
  BACKGROUND_STYLES,
  COINS_PER_STAR,
  FRAME_STYLES,
  itemKey,
  STORE_ITEMS,
  STORE_SLOTS,
  storeItem,
  type Equipped,
  type GameProfile,
  type StoreItem,
  type StoreSlot,
} from "@/features/games/data/store-items";

/*
 * `/games`: the games store. A player card with the student's 3D avatar
 * (its frame, background, title and coins), the games to play, the store
 * where the coins won in any game buy items, and the avatar creator.
 */

/** Coin accent (store frames/titles); works on light and dark shells. */
const GOLD = "#ffd166";
const FEATURED_OVERLAY = "linear-gradient(90deg, rgba(15,19,32,.88) 0%, rgba(15,19,32,.5) 42%, transparent 72%)";

const shimmer = keyframes`
  0% { background-position: 0% 50%; }
  100% { background-position: 200% 50%; }
`;

type Tab = "games" | "shop" | "avatar";

function gearOf(equipped: Equipped): AvatarGear {
  return { hat: itemKey(equipped.hat), face: itemKey(equipped.face), back: itemKey(equipped.back), outfit: itemKey(equipped.outfit) };
}

function Coins({ value, size = "md" }: { value: number; size?: "sm" | "md" }) {
  return (
    <Stack
      direction="row"
      alignItems="center"
      spacing={0.75}
      sx={{
        px: size === "sm" ? 1 : 1.5,
        py: size === "sm" ? 0.25 : 0.6,
        borderRadius: 99,
        fontWeight: 800,
        fontSize: size === "sm" ? 13 : 16,
        bgcolor: (theme) => alpha(theme.palette.warning.main, theme.palette.mode === "dark" ? 0.22 : 0.16),
        color: "warning.dark",
      }}
    >
      <Box component="span">🪙</Box>
      <Box component="span">{value.toLocaleString("es")}</Box>
    </Stack>
  );
}

/* ----------------------------------------------------------- player card */

function PlayerCard({
  avatar,
  equipped,
  coins,
  owned,
  emote,
  onEmote,
  onEdit,
  children,
}: {
  avatar: AvatarConfig | null;
  equipped: Equipped;
  coins: number;
  owned: string[];
  emote: EmoteRequest;
  onEmote: (id: string) => void;
  onEdit: () => void;
  children?: ReactNode;
}) {
  const t = useTranslations("student.games.store");
  const frame = FRAME_STYLES[itemKey(equipped.frame) ?? ""];
  const background = BACKGROUND_STYLES[itemKey(equipped.background) ?? ""];
  const title = storeItem(equipped.title);
  const emotes = STORE_ITEMS.filter((item) => item.slot === "emote" && owned.includes(item.id));

  return (
    <Card
      elevation={9}
      sx={{
        p: frame ? "4px" : 0,
        borderRadius: 4,
        background: frame ? frame.border : (theme) => theme.palette.divider,
        backgroundSize: "200% 200%",
        animation: frame ? `${shimmer} 6s linear infinite` : "none",
        boxShadow: frame?.glow ?? undefined,
      }}
    >
      <Box
        sx={{
          position: "relative",
          borderRadius: frame ? "14px" : 3,
          overflow: "hidden",
          bgcolor: "background.paper",
          background:
            background?.background ??
            ((theme) =>
              theme.palette.mode === "dark"
                ? `radial-gradient(circle at 50% 28%, ${alpha(theme.palette.primary.main, 0.35)} 0%, ${theme.palette.background.paper} 72%)`
                : "radial-gradient(circle at 50% 38%, #e2f5ff 0%, #f4f7fb 100%)"),
        }}
      >
        {background ? (
          <Box sx={{ position: "absolute", right: 12, top: 8, fontSize: 44, opacity: 0.35, pointerEvents: "none" }} aria-hidden>
            {background.emoji}
          </Box>
        ) : null}
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ position: "relative", zIndex: 1, px: 2, pt: 1.5 }}>
          <Coins value={coins} />
          <Button size="small" variant="outlined" startIcon={<IconPencil size={16} />} onClick={onEdit}>
            {avatar ? t("editAvatar") : t("createAvatar")}
          </Button>
        </Stack>
        <AvatarStage avatar={avatar} gear={gearOf(equipped)} pet={itemKey(equipped.pet)} emote={emote} floorColor={0xf2c14e} sx={{ height: 300 }} />
        <Box sx={{ position: "relative", px: 2, pb: 2, mt: -1, textAlign: "center" }}>
          <Typography variant="h5" sx={{ fontWeight: 800 }}>
            {avatar?.name || t("noName")}
          </Typography>
          <Chip
            size="small"
            label={title ? `${title.emoji} ${title.name}` : t("noTitle")}
            sx={{ mt: 0.5, fontWeight: 700, bgcolor: title ? (theme) => alpha(theme.palette.warning.main, 0.2) : "action.hover" }}
          />
          <Stack direction="row" spacing={0.75} justifyContent="center" sx={{ mt: 1.5 }}>
            {emotes.map((item) => (
              <Tooltip key={item.id} title={item.name}>
                <ButtonBase
                  onClick={() => onEmote(itemKey(item.id)!)}
                  sx={{ width: 38, height: 38, borderRadius: 2, bgcolor: "action.hover", fontSize: 20, "&:hover": { bgcolor: "action.selected" } }}
                >
                  {item.emoji}
                </ButtonBase>
              </Tooltip>
            ))}
          </Stack>
          {children}
        </Box>
      </Box>
    </Card>
  );
}

/* ----------------------------------------------------------------- games */

function Featured({ games }: { games: GameCard[] }) {
  const t = useTranslations("student.games");
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % games.length), 6000);
    return () => window.clearInterval(timer);
  }, [games.length]);
  const game = games[index % games.length]!;
  return (
    <Card elevation={9} sx={{ position: "relative", borderRadius: 4, overflow: "hidden", height: "100%", minHeight: { xs: 260, md: 380 }, bgcolor: "grey.100" }}>
      <Image key={game.id} src={game.image} alt="" fill unoptimized style={{ objectFit: "cover" }} />
      <Box sx={{ position: "absolute", inset: 0, background: FEATURED_OVERLAY }} />
      <Stack spacing={1.25} sx={{ position: "absolute", left: { xs: 20, md: 32 }, bottom: { xs: 20, md: 32 }, right: 20, maxWidth: 460, color: "common.white" }}>
        <Chip label={t("store.featured")} size="small" color="warning" sx={{ alignSelf: "flex-start", fontWeight: 800 }} />
        <Typography variant="h3" sx={{ fontWeight: 900, lineHeight: 1.1 }}>
          {game.emoji} {t(`catalog.${game.id}.title`)}
        </Typography>
        <Typography sx={{ color: "grey.300" }}>{t(`catalog.${game.id}.description`)}</Typography>
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ pt: 0.5 }}>
          <Button component={Link} href={game.href} variant="contained" color="primary" size="large" startIcon={<IconPlayerPlay size={20} />} sx={{ fontWeight: 800 }}>
            {t("hub.play")}
          </Button>
          <Typography variant="body2" sx={{ color: GOLD, fontWeight: 700 }}>
            {t("store.earnHint", { coins: COINS_PER_STAR * 3 })}
          </Typography>
        </Stack>
      </Stack>
      <Stack direction="row" spacing={0.75} sx={{ position: "absolute", right: 20, bottom: 20 }}>
        {games.map((item, dot) => (
          <ButtonBase
            key={item.id}
            aria-label={t(`catalog.${item.id}.title`)}
            onClick={() => setIndex(dot)}
            sx={{ width: dot === index % games.length ? 22 : 8, height: 8, borderRadius: 4, bgcolor: dot === index % games.length ? "#fff" : "rgba(255,255,255,.4)", transition: "width .3s" }}
          />
        ))}
      </Stack>
    </Card>
  );
}

function GameTile({ game }: { game: GameCard }) {
  const t = useTranslations("student.games");
  const records = useGameRecords();
  const progress = progressOf(game, records);
  const ProgressIcon = progress ? PROGRESS_ICON[progress.icon] : null;
  return (
    <Card
      component={Link}
      href={game.href}
      elevation={9}
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "stretch",
        textAlign: "left",
        height: "100%",
        width: "100%",
        borderRadius: 3,
        overflow: "hidden",
        color: "text.primary",
        textDecoration: "none",
        transition: "transform .2s, box-shadow .2s",
        "&:hover": { transform: "translateY(-4px)", boxShadow: 6 },
        "&:hover .play": { opacity: 1 },
      }}
    >
      <Box sx={{ position: "relative", aspectRatio: "16 / 10", bgcolor: "grey.100" }}>
        <Image src={game.image} alt="" fill unoptimized style={{ objectFit: "cover" }} />
        <Box className="play" sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", bgcolor: "rgba(0,0,0,.35)", opacity: 0, transition: "opacity .2s" }}>
          <Box sx={{ width: 56, height: 56, borderRadius: "50%", bgcolor: "background.paper", color: "primary.main", display: "grid", placeItems: "center" }}>
            <IconPlayerPlay size={26} />
          </Box>
        </Box>
        {progress && ProgressIcon ? (
          <Chip
            icon={<ProgressIcon size={14} />}
            label={t(`hub.progress.${progress.icon}`, { value: progress.value })}
            size="small"
            sx={{ position: "absolute", top: 10, left: 10, fontWeight: 700, bgcolor: "rgba(0,0,0,.55)", color: "common.white" }}
          />
        ) : (
          <Chip label={t("hub.new")} size="small" color="warning" sx={{ position: "absolute", top: 10, left: 10, fontWeight: 800 }} />
        )}
      </Box>
      <Box sx={{ p: 1.5, flexGrow: 1 }}>
        <Typography variant="overline" color="text.secondary" sx={{ lineHeight: 1.4 }}>
          {t(`hub.categories.${game.category}.title`)}
        </Typography>
        <Typography sx={{ fontWeight: 800, lineHeight: 1.25 }}>
          {game.emoji} {t(`catalog.${game.id}.title`)}
        </Typography>
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mt: 0.75, color: "text.secondary" }}>
          <Typography variant="caption">{t("hub.level", { level: game.level })}</Typography>
          <Stack direction="row" spacing={0.5} alignItems="center">
            <IconClock size={14} />
            <Typography variant="caption">{t("hub.minutes", { minutes: game.minutes })}</Typography>
          </Stack>
        </Stack>
      </Box>
    </Card>
  );
}

function GamesTab() {
  const t = useTranslations("student.games");
  const [category, setCategory] = useState<GameCategoryId | "all">("all");
  const shown = GAMES.filter((game) => category === "all" || game.category === category);
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", rowGap: 1 }}>
        {(["all", ...GAME_CATEGORY_ORDER] as const).map((id) => (
          <Chip
            key={id}
            label={id === "all" ? t("store.all") : `${t(`hub.categories.${id}.emoji`)} ${t(`hub.categories.${id}.title`)}`}
            onClick={() => setCategory(id)}
            color={category === id ? "primary" : "default"}
            variant={category === id ? "filled" : "outlined"}
            sx={{ fontWeight: 700 }}
          />
        ))}
      </Stack>
      <Grid container spacing={2}>
        {shown.map((game) => (
          <Grid key={game.id} size={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
            <GameTile game={game} />
          </Grid>
        ))}
      </Grid>
    </Stack>
  );
}

/* ------------------------------------------------------------------ shop */

function ItemPreview({ item }: { item: StoreItem }) {
  const frame = item.slot === "frame" ? FRAME_STYLES[itemKey(item.id)!] : undefined;
  const background = item.slot === "background" ? BACKGROUND_STYLES[itemKey(item.id)!] : undefined;
  return (
    <Box
      sx={{
        height: 96,
        borderRadius: 2,
        display: "grid",
        placeItems: "center",
        fontSize: 44,
        position: "relative",
        background:
          background?.background ??
          ((theme) =>
            theme.palette.mode === "dark"
              ? `radial-gradient(circle, ${theme.palette.grey[800]} 0%, ${theme.palette.grey[900]} 75%)`
              : `radial-gradient(circle, #eef2ff 0%, ${theme.palette.grey[200]} 75%)`),
        border: frame ? "5px solid transparent" : "1px solid",
        borderColor: frame ? "transparent" : "divider",
        backgroundImage: frame
          ? (theme) => `linear-gradient(${theme.palette.background.paper}, ${theme.palette.background.paper}), ${frame.border}`
          : undefined,
        backgroundOrigin: frame ? "border-box" : undefined,
        backgroundClip: frame ? "padding-box, border-box" : undefined,
      }}
    >
      {item.slot === "title" ? (
        <Box sx={{ fontSize: 13, fontWeight: 800, color: GOLD, px: 1, textAlign: "center" }}>
          {item.emoji} {item.name}
        </Box>
      ) : (
        item.emoji
      )}
    </Box>
  );
}

function ShopTab({
  profile,
  busy,
  tryOn,
  onTryOn,
  onBuy,
  onEquip,
}: {
  profile: GameProfile;
  busy: boolean;
  tryOn: StoreItem | null;
  onTryOn: (item: StoreItem) => void;
  onBuy: (item: StoreItem) => void;
  onEquip: (item: StoreItem, wear: boolean) => void;
}) {
  const t = useTranslations("student.games.store");
  const [slot, setSlot] = useState<StoreSlot>("hat");
  const items = STORE_ITEMS.filter((item) => item.slot === slot);
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", rowGap: 1 }}>
        {STORE_SLOTS.map((id) => (
          <Chip
            key={id}
            label={t(`slots.${id}`)}
            onClick={() => setSlot(id)}
            color={slot === id ? "primary" : "default"}
            variant={slot === id ? "filled" : "outlined"}
            sx={{ fontWeight: 700 }}
          />
        ))}
      </Stack>
      <Typography variant="body2" color="text.secondary">
        {t(`slotHints.${slot}`)}
      </Typography>
      <Grid container spacing={1.5}>
        {items.map((item) => {
          const owned = profile.owned.includes(item.id);
          const worn = item.slot !== "emote" && profile.equipped[item.slot as keyof Equipped] === item.id;
          const missing = Math.max(0, item.price - profile.coins);
          const trying = tryOn?.id === item.id;
          return (
            <Grid key={item.id} size={{ xs: 6, sm: 4, md: 3 }}>
              <Box
                onClick={() => onTryOn(item)}
                sx={{
                  cursor: "pointer",
                  height: "100%",
                  p: 1.25,
                  borderRadius: 3,
                  bgcolor: "background.paper",
                  border: 2,
                  borderColor: trying ? "warning.main" : worn ? "success.main" : "divider",
                  display: "flex",
                  flexDirection: "column",
                  gap: 1,
                  transition: "transform .15s",
                  "&:hover": { transform: "translateY(-2px)" },
                }}
              >
                <ItemPreview item={item} />
                <Box sx={{ flexGrow: 1 }}>
                  <Typography sx={{ fontWeight: 800, lineHeight: 1.2 }}>{item.name}</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ fontStyle: "italic" }}>
                    {item.gloss}
                  </Typography>
                </Box>
                {owned ? (
                  item.slot === "emote" ? (
                    <Chip size="small" icon={<IconCheck size={14} />} label={t("owned")} sx={{ bgcolor: "rgba(87,209,138,.18)", color: "#57d18a", fontWeight: 700 }} />
                  ) : (
                    <Button
                      size="small"
                      variant={worn ? "outlined" : "contained"}
                      color={worn ? "inherit" : "success"}
                      disabled={busy}
                      onClick={(event) => {
                        event.stopPropagation();
                        onEquip(item, !worn);
                      }}
                      sx={{ borderColor: worn ? "divider" : undefined }}
                    >
                      {worn ? t("unequip") : t("equip")}
                    </Button>
                  )
                ) : (
                  <Button
                    size="small"
                    variant="contained"
                    color="warning"
                    disabled={busy || missing > 0}
                    onClick={(event) => {
                      event.stopPropagation();
                      onBuy(item);
                    }}
                    startIcon={missing > 0 ? <IconLock size={14} /> : null}
                    sx={{ fontWeight: 800, "&.Mui-disabled": { opacity: 0.55 } }}
                  >
                    {`🪙 ${item.price}`}
                  </Button>
                )}
              </Box>
            </Grid>
          );
        })}
      </Grid>
    </Stack>
  );
}

/* ------------------------------------------------------------------ page */

export function GamesOverview({ initialProfile, loadError = false }: { initialProfile: GameProfile | null; loadError?: boolean }) {
  const t = useTranslations("student.games.store");
  const [profile, setProfile] = useState<GameProfile | null>(initialProfile);
  const [tab, setTab] = useState<Tab>(initialProfile && !initialProfile.avatar ? "avatar" : "games");
  const [busy, setBusy] = useState(false);
  const [tryOn, setTryOn] = useState<StoreItem | null>(null);
  const [emote, setEmote] = useState<EmoteRequest>(null);
  const [notice, setNotice] = useState<{ text: string; severity: "success" | "error" | "info" } | null>(null);

  // Bring the account's results into this browser, and pay once for the
  // results this browser had before the store existed.
  useEffect(() => {
    if (!initialProfile) return;
    mergeGameRecords(initialProfile.progress);
    if (initialProfile.pastProgressPaid) return;
    const local = readGameRecords();
    void importPastProgressAction(local).then((result) => {
      if (!result) return;
      setProfile(result.profile);
      if (result.earned > 0) {
        setNotice({ text: t("pastProgress", { coins: result.earned }), severity: "success" });
        window.dispatchEvent(new CustomEvent<CoinEvent>(COIN_EVENT, { detail: { earned: result.earned, coins: result.profile.coins } }));
      }
    });
  }, [initialProfile, t]);

  // Coins won in a game while this page is open (another tab).
  useEffect(() => {
    const onCoins = (event: Event) => {
      const detail = (event as CustomEvent<CoinEvent>).detail;
      setProfile((value) => (value ? { ...value, coins: detail.coins } : value));
    };
    window.addEventListener(COIN_EVENT, onCoins);
    return () => window.removeEventListener(COIN_EVENT, onCoins);
  }, []);

  // Without the store (signed out, or it could not be loaded) the games still work.
  if (!profile) {
    return (
      <Stack spacing={3}>
        <Alert severity={loadError ? "warning" : "info"}>{loadError ? t("loadError") : t("signedOut")}</Alert>
        <GamesTab />
      </Stack>
    );
  }

  const run = async (action: Promise<StoreResult>, success: string): Promise<boolean> => {
    setBusy(true);
    try {
      const result = await action;
      if (result.ok) {
        setProfile(result.profile);
        setNotice({ text: success, severity: "success" });
        return true;
      }
      setNotice({ text: result.error === "not_enough_coins" ? t("notEnoughGeneric") : t("error"), severity: "error" });
    } catch {
      setNotice({ text: t("error"), severity: "error" });
    } finally {
      setBusy(false);
    }
    return false;
  };

  // What the card shows: the worn items, plus the item being tried on.
  const shownEquipped: Equipped = { ...profile.equipped };
  if (tab === "shop" && tryOn && tryOn.slot !== "emote" && tryOn.slot !== "creature") shownEquipped[tryOn.slot] = tryOn.id;

  const playEmote = (id: string) => setEmote({ id, nonce: Date.now() });

  const card = (
    <PlayerCard
      avatar={profile.avatar}
      equipped={shownEquipped}
      coins={profile.coins}
      owned={profile.owned}
      emote={emote}
      onEmote={playEmote}
      onEdit={() => setTab("avatar")}
    >
      {tab === "shop" && tryOn ? (
        <Typography variant="caption" sx={{ display: "block", mt: 1, color: GOLD, fontWeight: 700 }}>
          {t("tryOn", { name: tryOn.name })}
        </Typography>
      ) : null}
    </PlayerCard>
  );

  const tabs: { id: Tab; icon: ReactElement }[] = [
    { id: "games", icon: <IconDeviceGamepad2 size={18} /> },
    { id: "shop", icon: <IconBuildingStore size={18} /> },
    { id: "avatar", icon: <IconUserCircle size={18} /> },
  ];

  return (
    <Stack spacing={3}>
          <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "center" }} justifyContent="space-between" spacing={1.5}>
            <Tabs
              value={tab}
              onChange={(_, value: Tab) => {
                setTab(value);
                setTryOn(null);
              }}
              variant="scrollable"
              allowScrollButtonsMobile
              sx={{ minHeight: 42, "& .MuiTab-root": { fontWeight: 700, textTransform: "none", minHeight: 42 } }}
            >
              {tabs.map((item) => (
                <Tab key={item.id} value={item.id} label={t(`tabs.${item.id}`)} icon={item.icon} iconPosition="start" />
              ))}
            </Tabs>
            <Coins value={profile.coins} />
          </Stack>

      {tab === "games" ? (
        <Stack spacing={3}>
          <Grid container spacing={2.5}>
            <Grid size={{ xs: 12, md: 8 }}>
              <Featured games={GAMES} />
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              {card}
            </Grid>
          </Grid>
          <Alert severity="info" icon={<Box component="span">🪙</Box>}>
            {t("howToEarn")}
          </Alert>
          <Typography variant="h5" sx={{ fontWeight: 800 }}>
            {t("allGames")}
          </Typography>
          <GamesTab />
        </Stack>
      ) : null}

      {tab === "shop" ? (
        <Grid container spacing={2.5}>
          <Grid size={{ xs: 12, md: 4 }}>
            <Box sx={{ position: { md: "sticky" }, top: { md: 90 } }}>{card}</Box>
          </Grid>
          <Grid size={{ xs: 12, md: 8 }}>
            <ShopTab
              profile={profile}
              busy={busy}
              tryOn={tryOn}
              onTryOn={(item) => {
                setTryOn(item);
                if (item.slot === "emote") playEmote(itemKey(item.id)!);
              }}
              onBuy={(item) => void run(buyStoreItemAction(item.id), t("bought", { name: item.name }))}
              onEquip={(item, wear) => void run(equipStoreItemAction(item.slot, wear ? item.id : null), wear ? t("equippedNow", { name: item.name }) : t("removed", { name: item.name }))}
            />
          </Grid>
        </Grid>
      ) : null}

      {tab === "avatar" ? (
        <Box>
          {!profile.avatar ? (
            <Alert severity="info" sx={{ mb: 2 }}>
              {t("createAvatarText")}
            </Alert>
          ) : null}
          <AvatarCreator
            initial={profile.avatar}
            gear={gearOf(profile.equipped)}
            pet={itemKey(profile.equipped.pet)}
            saving={busy}
            onDone={(avatar) =>
              void run(saveGameAvatarAction(avatar), t("saved")).then((saved) => {
                if (saved) setTab("games");
              })
            }
          />
        </Box>
      ) : null}

      <Snackbar open={Boolean(notice)} autoHideDuration={3500} onClose={() => setNotice(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        {notice ? (
          <Alert severity={notice.severity} variant="filled" onClose={() => setNotice(null)}>
            {notice.text}
          </Alert>
        ) : undefined}
      </Snackbar>
    </Stack>
  );
}
