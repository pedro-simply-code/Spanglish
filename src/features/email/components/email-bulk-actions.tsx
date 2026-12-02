"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import { IconFlag, IconStar, IconTrash, IconX } from "@tabler/icons-react";
import { useTranslations } from "next-intl";

type EmailBulkActionsProps = {
  count: number;
  inboxCount: number;
  allStarred: boolean;
  allImportant: boolean;
  pending?: boolean;
  onDelete: () => void;
  onStar: () => void;
  onImportant: () => void;
  onClearSelection: () => void;
};

export function EmailBulkActions({
  count,
  inboxCount,
  allStarred,
  allImportant,
  pending,
  onDelete,
  onStar,
  onImportant,
  onClearSelection,
}: EmailBulkActionsProps) {
  const t = useTranslations("apps");
  const theme = useTheme();
  const inactiveColor = theme.palette.text.secondary;
  const activeColor = theme.palette.primary.main;

  const iconSx = (active: boolean) => ({
    color: active ? activeColor : inactiveColor,
    "&:hover": { color: activeColor },
  });

  const iconStyle = (active: boolean) => ({
    stroke: active ? activeColor : inactiveColor,
    fill: active ? activeColor : "none",
  });

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "50vh", p: 3 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2} mb={2}>
        <Typography variant="h5" fontWeight={700}>
          {t("email.bulk.title", { count })}
        </Typography>
        <Button size="small" startIcon={<IconX size={16} />} onClick={onClearSelection} disabled={pending}>
          {t("email.bulk.clearSelection")}
        </Button>
      </Stack>

      <Typography variant="body2" color="text.secondary" mb={3}>
        {inboxCount < count ? t("email.bulk.inboxOnlyHint") : t("email.bulk.hint")}
      </Typography>

      <Divider sx={{ mb: 3 }} />

      <Stack direction="row" spacing={2} justifyContent="center" flexWrap="wrap" useFlexGap mt={4}>
        <Tooltip title={t("email.content.delete")}>
          <span>
            <IconButton
              aria-label={t("email.bulk.deleteAll", { count })}
              onClick={onDelete}
              disabled={pending}
              sx={iconSx(false)}
            >
              <IconTrash size={22} stroke={1.3} />
            </IconButton>
          </span>
        </Tooltip>

        {inboxCount > 0 ? (
          <>
            <Tooltip title={allStarred ? t("email.content.unstar") : t("email.content.star")}>
              <span>
                <IconButton
                  aria-label={allStarred ? t("email.bulk.unstarAll") : t("email.bulk.starAll")}
                  onClick={onStar}
                  disabled={pending}
                  sx={iconSx(allStarred)}
                >
                  <IconStar size={22} stroke={1.3} style={iconStyle(allStarred)} />
                </IconButton>
              </span>
            </Tooltip>

            <Tooltip
              title={allImportant ? t("email.content.notImportant") : t("email.content.important")}
            >
              <span>
                <IconButton
                  aria-label={
                    allImportant ? t("email.bulk.markNotImportant") : t("email.bulk.markImportant")
                  }
                  onClick={onImportant}
                  disabled={pending}
                  sx={iconSx(allImportant)}
                >
                  <IconFlag size={22} stroke={1.3} style={iconStyle(allImportant)} />
                </IconButton>
              </span>
            </Tooltip>
          </>
        ) : null}
      </Stack>
    </Box>
  );
}