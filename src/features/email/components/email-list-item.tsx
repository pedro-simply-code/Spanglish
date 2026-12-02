"use client";

import Box from "@mui/material/Box";
import Checkbox from "@mui/material/Checkbox";
import IconButton from "@mui/material/IconButton";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import { formatDistanceToNowStrict } from "date-fns";
import enUS from "date-fns/locale/en-US";
import es from "date-fns/locale/es";
import { IconFlag, IconStar, IconTrash } from "@tabler/icons-react";
import { useLocale, useTranslations } from "next-intl";
import { EmailLabelChip } from "@/features/email/components/email-label-chip";
import type { Email } from "@/features/email/types";

type EmailListItemProps = {
  email: Email;
  isSelected: boolean;
  onSelect: () => void;
  onCheckedChange: (checked: boolean) => void;
  onStar?: () => void;
  onImportant?: () => void;
  onDelete?: () => void;
};

export function EmailListItem({
  email,
  isSelected,
  onSelect,
  onCheckedChange,
  onStar,
  onImportant,
  onDelete,
}: EmailListItemProps) {
  const theme = useTheme();
  const locale = useLocale();
  const t = useTranslations("apps");
  const dateLocale = locale === "es" ? es : enUS;

  const warningColor = theme.palette.warning.main;
  const inactiveColor = theme.palette.text.secondary;
  const activeColor = theme.palette.primary.main;

  return (
    <ListItemButton
      sx={{ mb: 1, py: 2 }}
      selected={isSelected}
      alignItems="flex-start"
      onClick={onSelect}
    >
      <ListItemIcon sx={{ minWidth: "35px", mt: "0" }}>
        <Checkbox
          edge="start"
          id={`check${email.id}`}
          tabIndex={-1}
          disableRipple
          checked={email.checked}
          inputProps={{
            "aria-label": t("email.list.selectEmail", { from: email.from }),
          }}
          onClick={(event) => event.stopPropagation()}
          onChange={(event) => onCheckedChange(event.target.checked)}
        />
      </ListItemIcon>

      <ListItemText>
        <Stack direction="row" gap="10px" alignItems="center">
          <Typography variant="subtitle2" mb={0.5} fontWeight={600} mr="auto">
            {email.from}
          </Typography>
          <EmailLabelChip label={email.label} size="small" />
        </Stack>

        <Typography variant="subtitle2" noWrap width="80%" color="text.secondary">
          {email.subject}
          {email.threadMessageCount > 1
            ? ` · ${t("email.list.threadCount", { count: email.threadMessageCount })}`
            : null}
        </Typography>

        <Stack direction="row" mt={1} gap={0.5} alignItems="center">
          {email.inbox && onStar ? (
            <IconButton
              size="small"
              aria-label={email.starred ? t("email.content.unstarAria") : t("email.content.starAria")}
              onClick={(event) => {
                event.stopPropagation();
                onStar();
              }}
            >
              <IconStar
                stroke={1}
                size={18}
                style={{
                  fill: email.starred ? warningColor : "",
                  stroke: email.starred ? warningColor : "",
                }}
              />
            </IconButton>
          ) : (
            <IconStar
              stroke={1}
              size={18}
              style={{
                fill: email.starred ? warningColor : "",
                stroke: email.starred ? warningColor : "",
                opacity: email.starred ? 1 : 0.35,
              }}
            />
          )}
          {email.inbox && onImportant ? (
            <IconButton
              size="small"
              aria-label={
                email.important ? t("email.content.markNotImportant") : t("email.content.markImportant")
              }
              onClick={(event) => {
                event.stopPropagation();
                onImportant();
              }}
            >
              <IconFlag
                size={18}
                stroke={1.2}
                style={{
                  stroke: email.important ? activeColor : inactiveColor,
                  fill: email.important ? activeColor : "none",
                }}
              />
            </IconButton>
          ) : (
            <IconFlag
              size={18}
              stroke={1.2}
              style={{
                stroke: email.important ? activeColor : inactiveColor,
                fill: email.important ? activeColor : "none",
                opacity: email.important ? 1 : 0.45,
              }}
            />
          )}
          {email.checked && onDelete ? (
            <IconButton
              size="small"
              aria-label={t("email.content.deleteAria")}
              onClick={(event) => {
                event.stopPropagation();
                onDelete();
              }}
            >
              <IconTrash stroke={1.5} size={16} />
            </IconButton>
          ) : email.checked ? (
            <IconTrash stroke={1.5} size={16} />
          ) : null}
          <Box sx={{ ml: "auto" }}>
            <Typography variant="caption" noWrap>
              {formatDistanceToNowStrict(email.time, {
                addSuffix: true,
                locale: dateLocale,
              })}
            </Typography>
          </Box>
        </Stack>
      </ListItemText>
    </ListItemButton>
  );
}
