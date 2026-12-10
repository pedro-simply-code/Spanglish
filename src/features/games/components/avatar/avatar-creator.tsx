"use client";

import { useMemo, useState, type ReactNode } from "react";
import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Grid from "@mui/material/Grid";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { IconCheck, IconChevronDown, IconDeviceFloppy, IconDice5, IconVolume } from "@tabler/icons-react";
import { useLocale, useTranslations } from "next-intl";
import type { AvatarGear } from "@/features/games/components/avatar/avatar-model";
import { AvatarStage } from "@/features/games/components/avatar/avatar-stage";
import {
  DEFAULT_AVATAR,
  OUTFIT_PRESETS,
  applyGenderChange,
  describeAvatar,
  describeAvatarEnglish,
  hairStylesForGender,
  normalizeCreatorAvatar,
  randomAvatarLook,
  voiceGender,
  HAIR_COLORS,
  HAIR_STYLES,
  MAX_AVATAR_NAME,
  SKIN_TONES,
  GENDERS,
  colorById,
  hairColorById,
  AVATAR_COLORS,
  type AvatarConfig,
  type AvatarGender,
} from "@/features/games/data/avatar";
import { speakSpanishAs } from "@/lib/spanish-tts";

/*
 * Avatar creator: accordions with grid cards inside each section. Store gear previews on the stage.
 */

type AccordionSection = "body" | "hair" | "outfit";

const hex = (value: number) => `#${value.toString(16).padStart(6, "0")}`;

const sectionTitleSx = {
  mb: 0.5,
  fontSize: "0.75rem",
  fontWeight: 700,
  letterSpacing: 0.4,
  textTransform: "capitalize",
} as const;

const capLabelSx = { textTransform: "capitalize" } as const;

const accordionSx = {
  border: "1px solid",
  borderColor: "divider",
  borderRadius: "10px !important",
  overflow: "hidden",
  bgcolor: "background.paper",
  boxShadow: "none",
  "&:before": { display: "none" },
  "&.Mui-expanded": { margin: 0 },
} as const;

function CreatorAccordion({
  section,
  expanded,
  onToggle,
  title,
  subtitle,
  children,
}: {
  section: AccordionSection;
  expanded: AccordionSection | false;
  onToggle: (section: AccordionSection | false) => void;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const open = expanded === section;
  return (
    <Accordion
      disableGutters
      expanded={open}
      onChange={(_, isOpen) => onToggle(isOpen ? section : false)}
      sx={{ ...accordionSx, mb: 0.75 }}
    >
      <AccordionSummary expandIcon={<IconChevronDown size={18} />} sx={{ minHeight: 44, px: 1.25, "& .MuiAccordionSummary-content": { my: 0.65, gap: 0.5 } }}>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="subtitle2" sx={{ ...capLabelSx, lineHeight: 1.25 }}>
            {title}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ ...capLabelSx, display: "block", lineHeight: 1.25 }} noWrap>
            {subtitle}
          </Typography>
        </Box>
      </AccordionSummary>
      <AccordionDetails sx={{ px: 1.25, pt: 0, pb: 1.25 }}>{children}</AccordionDetails>
    </Accordion>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <Typography variant="overline" color="text.secondary" sx={sectionTitleSx}>
      {children}
    </Typography>
  );
}

function GridChoiceCard({
  selected,
  label,
  onClick,
  visual,
  detail,
}: {
  selected: boolean;
  label: string;
  onClick: () => void;
  visual: ReactNode;
  detail?: string;
}) {
  return (
    <ButtonBase
      onClick={onClick}
      aria-label={label}
      sx={{
        width: "100%",
        borderRadius: 1.5,
        border: "1.5px solid",
        borderColor: selected ? "primary.main" : "divider",
        bgcolor: selected ? "action.selected" : "background.paper",
        p: 0.75,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-start",
        gap: 0.35,
        minHeight: 76,
        position: "relative",
        transition: "border-color .15s, box-shadow .15s",
        boxShadow: selected ? "0 0 0 2px rgba(93,135,255,.22)" : "none",
      }}
    >
      {selected ? (
        <Box sx={{ position: "absolute", top: 5, right: 5, color: "primary.main", lineHeight: 0 }}>
          <IconCheck size={14} />
        </Box>
      ) : null}
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 34, width: "100%" }}>{visual}</Box>
      <Typography
        variant="caption"
        fontWeight={selected ? 700 : 600}
        textAlign="center"
        sx={{
          ...capLabelSx,
          lineHeight: 1.2,
          display: "-webkit-box",
          WebkitLineClamp: 2,
          WebkitBoxOrient: "vertical",
          overflow: "hidden",
          width: "100%",
        }}
      >
        {label}
      </Typography>
      {detail ? (
        <Typography variant="caption" color="text.secondary" textAlign="center" sx={{ ...capLabelSx, lineHeight: 1.1, mt: -0.25 }}>
          {detail}
        </Typography>
      ) : null}
    </ButtonBase>
  );
}

function SwatchVisual({ color, round = false, size = 32 }: { color: number; round?: boolean; size?: number }) {
  return (
    <Box
      sx={{
        width: size,
        height: size,
        borderRadius: round ? "50%" : 1,
        bgcolor: hex(color),
        border: "2px solid rgba(0,0,0,.12)",
        boxShadow: "inset 0 0 0 1px rgba(255,255,255,.15)",
      }}
    />
  );
}

function ColorCardGrid({
  colors,
  value,
  onChange,
}: {
  colors: readonly { id: string; hex: number; label: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <Grid container spacing={0.75}>
      {colors.map((color) => (
        <Grid key={color.id} size={{ xs: 4, sm: 3, md: 2.4 }}>
          <GridChoiceCard
            selected={value === color.id}
            label={color.label}
            onClick={() => onChange(color.id)}
            visual={<SwatchVisual color={color.hex} round />}
          />
        </Grid>
      ))}
    </Grid>
  );
}

const hairHidesColor = (hair: AvatarConfig["hair"]) => hair === "rapado" || hair === "degradado";

type GarmentSlot = "shirt" | "pants" | "shoes";

const hasStoreGear = (gear?: AvatarGear) => Boolean(gear?.hat || gear?.face || gear?.back || gear?.outfit);

export function AvatarCreator({
  initial,
  gear,
  pet,
  saving = false,
  onDone,
}: {
  initial: AvatarConfig | null;
  gear?: AvatarGear;
  pet?: string;
  saving?: boolean;
  onDone: (avatar: AvatarConfig) => void;
}) {
  const t = useTranslations("student.games.avatar");
  const [avatar, setAvatar] = useState<AvatarConfig>(() => normalizeCreatorAvatar(initial ?? DEFAULT_AVATAR));
  const [garmentSlot, setGarmentSlot] = useState<GarmentSlot>("shirt");
  const [expanded, setExpanded] = useState<AccordionSection | false>("body");

  const hairOptions = useMemo(() => hairStylesForGender(avatar.gender), [avatar.gender]);

  const update = (patch: Partial<AvatarConfig>) => {
    setAvatar((value) => normalizeCreatorAvatar({ ...value, ...patch }));
  };

  const setGender = (gender: AvatarGender) => {
    setAvatar((value) => (value.gender === gender ? value : applyGenderChange(value, gender, true)));
  };

  // Labels follow the interface language; the spoken description is always Spanish.
  const english = useLocale() === "en";
  const name = (item: { label: string; en: string }) => (english ? item.en : item.label);
  const colorName = (id: string, form: "m" | "f" | "mp") => (english ? colorById(id).en : colorById(id)[form]);
  const description = describeAvatar(avatar);
  const shownDescription = english ? describeAvatarEnglish(avatar) : description;

  const garmentSlots: { id: GarmentSlot; title: string; colorId: string; detail: string }[] = [
    { id: "shirt", title: t("shirt"), colorId: avatar.shirt, detail: colorName(avatar.shirt, "f") },
    { id: "pants", title: t("pants"), colorId: avatar.pants, detail: colorName(avatar.pants, "m") },
    { id: "shoes", title: t("shoes"), colorId: avatar.shoes, detail: colorName(avatar.shoes, "mp") },
  ];
  const activeGarment = garmentSlots.find((slot) => slot.id === garmentSlot) ?? garmentSlots[0]!;

  const genderRow = GENDERS.find((g) => g.id === avatar.gender);
  const skinRow = SKIN_TONES.find((tone) => tone.id === avatar.skin);
  const hairRow = HAIR_STYLES.find((style) => style.id === avatar.hair);
  const genderLabel = genderRow ? name(genderRow) : "";
  const skinLabel = skinRow ? name(skinRow) : "";
  const hairLabel = hairRow ? name(hairRow) : "";
  const hairSummary = hairHidesColor(avatar.hair)
    ? hairLabel
    : `${hairLabel} · ${name(hairColorById(avatar.hairColor))}`;
  const outfitPreset = OUTFIT_PRESETS.find(
    (preset) => preset.shirt === avatar.shirt && preset.pants === avatar.pants && preset.shoes === avatar.shoes,
  );
  const outfitSummary = outfitPreset
    ? name(outfitPreset)
    : `${colorName(avatar.shirt, "f")} · ${colorName(avatar.pants, "m")} · ${colorName(avatar.shoes, "mp")}`;

  return (
    <Grid container spacing={2} alignItems="stretch">
      <Grid size={{ xs: 12, md: 5 }}>
        <Card elevation={9} sx={{ borderRadius: 3, height: "100%", display: "flex", flexDirection: "column" }}>
          <AvatarStage
            avatar={avatar}
            gear={gear}
            pet={pet}
            sx={{ height: { xs: 240, md: 300 }, background: "radial-gradient(circle at 50% 35%, #fff8ee 0%, #dff3ff 55%, #9fd8f7 100%)" }}
          />
          <CardContent sx={{ p: 2, "&:last-child": { pb: 2 } }}>
            <Typography variant="overline" color="text.secondary">
              {t("description")}
            </Typography>
            <Stack direction="row" alignItems="flex-start" spacing={0.5}>
              <Box sx={{ flexGrow: 1 }}>
                <Typography variant="body2">{shownDescription}</Typography>
                {english ? (
                  <Typography variant="caption" color="text.secondary" lang="es" sx={{ display: "block", mt: 0.5, fontStyle: "italic", lineHeight: 1.35 }}>
                    {t("inSpanish")} {description}
                  </Typography>
                ) : null}
              </Box>
              <Button size="small" onClick={() => void speakSpanishAs(description, voiceGender(avatar.gender))} aria-label={t("listen")} sx={{ minWidth: 0, flexShrink: 0, p: 0.75, borderRadius: "50%" }}>
                <IconVolume size={18} />
              </Button>
            </Stack>
            <Typography variant="caption" color="text.secondary" display="block">
              {t("dragHint")}
            </Typography>
            {hasStoreGear(gear) ? (
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                {t("storeGearHint")}
              </Typography>
            ) : null}
          </CardContent>
        </Card>
      </Grid>

      <Grid size={{ xs: 12, md: 7 }}>
        <Card elevation={9} sx={{ borderRadius: 3, height: "100%", display: "flex", flexDirection: "column" }}>
          <CardContent sx={{ p: 2, flex: 1, display: "flex", flexDirection: "column", minHeight: 0, "&:last-child": { pb: 2 } }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.75, flexShrink: 0 }}>
              <Typography variant="h6" sx={capLabelSx}>
                {t("title")}
              </Typography>
              <Button size="small" startIcon={<IconDice5 size={18} />} onClick={() => setAvatar((value) => randomAvatarLook({ name: value.name, gender: value.gender }))}>
                {t("random")}
              </Button>
            </Stack>

            <TextField
              label={t("nameLabel")}
              placeholder={t("namePlaceholder")}
              value={avatar.name}
              onChange={(event) => update({ name: event.target.value.slice(0, MAX_AVATAR_NAME) })}
              size="small"
              fullWidth
              sx={{ mb: 1, flexShrink: 0 }}
              slotProps={{
                htmlInput: { maxLength: MAX_AVATAR_NAME },
                inputLabel: { sx: capLabelSx },
              }}
            />

            <Box sx={{ flex: 1, overflow: "auto", pr: 0.5, minHeight: { xs: "auto", md: 0 } }}>
              <CreatorAccordion
                section="body"
                expanded={expanded}
                onToggle={setExpanded}
                title={t("tabBody")}
                subtitle={`${genderLabel} · ${skinLabel}`}
              >
                <SectionTitle>{t("gender")}</SectionTitle>
                <Grid container spacing={0.75} sx={{ mb: 1 }}>
                  {GENDERS.map((gender) => (
                    <Grid key={gender.id} size={{ xs: 6 }}>
                      <GridChoiceCard
                        selected={avatar.gender === gender.id}
                        label={name(gender)}
                        onClick={() => setGender(gender.id)}
                        visual={
                          <Typography fontSize="1.6rem" lineHeight={1}>
                            {gender.emoji}
                          </Typography>
                        }
                      />
                    </Grid>
                  ))}
                </Grid>
                <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: "block", lineHeight: 1.3 }}>
                  {t("genderHint")}
                </Typography>
                <SectionTitle>{t("skin")}</SectionTitle>
                <Grid container spacing={0.75}>
                  {SKIN_TONES.map((tone) => (
                    <Grid key={tone.id} size={{ xs: 6, sm: 3 }}>
                      <GridChoiceCard
                        selected={avatar.skin === tone.id}
                        label={name(tone)}
                        onClick={() => update({ skin: tone.id })}
                        visual={<SwatchVisual color={tone.hex} round size={34} />}
                      />
                    </Grid>
                  ))}
                </Grid>
              </CreatorAccordion>

              <CreatorAccordion section="hair" expanded={expanded} onToggle={setExpanded} title={t("tabHair")} subtitle={hairSummary}>
                <SectionTitle>{t("hairStyle")}</SectionTitle>
                <Grid container spacing={0.75} sx={{ mb: hairHidesColor(avatar.hair) ? 0 : 1 }}>
                  {hairOptions.map((style) => (
                    <Grid key={style.id} size={{ xs: 6, sm: 4 }}>
                      <GridChoiceCard
                        selected={avatar.hair === style.id}
                        label={name(style)}
                        onClick={() => update({ hair: style.id })}
                        visual={
                          <Typography fontSize="1.35rem" lineHeight={1}>
                            {style.emoji}
                          </Typography>
                        }
                      />
                    </Grid>
                  ))}
                </Grid>
                {hairHidesColor(avatar.hair) ? (
                  <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.3 }}>
                    {t("hairNoColor")}
                  </Typography>
                ) : (
                  <>
                    <SectionTitle>{t("hairColor")}</SectionTitle>
                    <ColorCardGrid colors={HAIR_COLORS.map((color) => ({ id: color.id, hex: color.hex, label: name(color) }))} value={avatar.hairColor} onChange={(id) => update({ hairColor: id })} />
                  </>
                )}
              </CreatorAccordion>

              <CreatorAccordion section="outfit" expanded={expanded} onToggle={setExpanded} title={t("tabOutfit")} subtitle={outfitSummary}>
                <SectionTitle>{t("outfitPresets")}</SectionTitle>
                <Grid container spacing={0.75} sx={{ mb: 1 }}>
                  {OUTFIT_PRESETS.map((preset) => {
                    const active = avatar.shirt === preset.shirt && avatar.pants === preset.pants && avatar.shoes === preset.shoes;
                    return (
                      <Grid key={preset.id} size={{ xs: 6, sm: 4 }}>
                        <GridChoiceCard
                          selected={active}
                          label={name(preset)}
                          onClick={() => update({ shirt: preset.shirt, pants: preset.pants, shoes: preset.shoes })}
                          visual={
                            <Typography fontSize="1.35rem" lineHeight={1}>
                              {preset.emoji}
                            </Typography>
                          }
                        />
                      </Grid>
                    );
                  })}
                </Grid>
                <SectionTitle>{t("customColors")}</SectionTitle>
                <Grid container spacing={0.75} sx={{ mb: 0.75 }}>
                  {garmentSlots.map((slot) => (
                    <Grid key={slot.id} size={{ xs: 4 }}>
                      <GridChoiceCard
                        selected={garmentSlot === slot.id}
                        label={slot.title}
                        detail={slot.detail}
                        onClick={() => setGarmentSlot(slot.id)}
                        visual={<SwatchVisual color={colorById(slot.colorId).hex} size={30} />}
                      />
                    </Grid>
                  ))}
                </Grid>
                <ColorCardGrid
                  colors={AVATAR_COLORS.map((color) => ({ id: color.id, hex: color.hex, label: english ? color.en : color.f }))}
                  value={activeGarment.colorId}
                  onChange={(id) => update({ [garmentSlot]: id })}
                />
              </CreatorAccordion>
            </Box>

            <Stack direction="row" alignItems="center" spacing={1} sx={{ pt: 1.25, flexShrink: 0 }}>
              <Button
                size="medium"
                variant="contained"
                startIcon={<IconDeviceFloppy size={18} />}
                disabled={!avatar.name.trim() || saving}
                onClick={() => onDone(normalizeCreatorAvatar({ ...avatar, name: avatar.name.trim() }))}
              >
                {t("done")}
              </Button>
              {!avatar.name.trim() ? (
                <Typography variant="caption" color="text.secondary">
                  {t("needName")}
                </Typography>
              ) : null}
            </Stack>
          </CardContent>
        </Card>
      </Grid>
    </Grid>
  );
}