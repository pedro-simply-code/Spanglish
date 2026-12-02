"use client";

import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import Typography from "@mui/material/Typography";
import { IconBell, IconBellOff, IconDeviceMobile } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { saveNotificationPreferencesAction } from "@/features/settings/actions";
import { currentSubscription, pushSupport, turnOffPush, turnOnPush } from "@/lib/push-client";
import { useAppToast } from "@/lib/use-app-toast";

export type NotificationPreferences = {
  notifyReminders: boolean;
  notifyNudges: boolean;
  academyMailExternalCopy: boolean;
};

const noop = () => () => undefined;

type PrefRow = {
  key: keyof NotificationPreferences;
  title: string;
  description: string;
  checked: boolean;
  locked?: boolean;
  disabled?: boolean;
};

/**
 * Notification settings: transactional email/push vs optional peer-mail copy.
 * Class notices and in-app academy mail are always on; this page controls opt-ins.
 */
export function NotificationSettings({
  preferences,
  emailDeliveryConfigured,
  pushPublicKey,
}: {
  preferences: NotificationPreferences;
  emailDeliveryConfigured: boolean;
  /** Null while the academy has not set up Web Push. */
  pushPublicKey: string | null;
}) {
  const t = useTranslations("shell.settings.notifications");
  const { showError, showSuccess } = useAppToast();
  const [prefs, setPrefs] = useState(preferences);
  const [pending, startTransition] = useTransition();
  const support = useSyncExternalStore(noop, pushSupport, () => "unsupported" as const);
  const [deviceOn, setDeviceOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (support !== "supported") return;
    let active = true;
    void currentSubscription().then((subscription) => {
      if (active) setDeviceOn(Boolean(subscription));
    });
    return () => {
      active = false;
    };
  }, [support]);

  const save = (next: NotificationPreferences) => {
    setPrefs(next);
    startTransition(async () => {
      await saveNotificationPreferencesAction(next);
    });
  };

  const toggleDevice = async () => {
    if (!pushPublicKey) return;
    setBusy(true);
    if (deviceOn) {
      await turnOffPush();
      setDeviceOn(false);
    } else {
      const outcome = await turnOnPush(pushPublicKey);
      if (outcome === "on") {
        setDeviceOn(true);
        showSuccess({ message: t("deviceOn") });
      } else {
        showError({ message: outcome === "denied" ? t("deviceDenied") : t("deviceFailed") });
      }
    }
    setBusy(false);
  };

  const transactionalRows: PrefRow[] = [
    {
      key: "notifyReminders",
      title: t("reminders.title"),
      description: t("reminders.description"),
      checked: prefs.notifyReminders,
    },
    {
      key: "notifyNudges",
      title: t("nudges.title"),
      description: t("nudges.description"),
      checked: prefs.notifyNudges,
    },
  ];

  const academyMailRows: PrefRow[] = [
    {
      key: "academyMailExternalCopy",
      title: t("academyMailExternal.title"),
      description: t("academyMailExternal.description"),
      checked: prefs.academyMailExternalCopy,
      disabled: !emailDeliveryConfigured,
    },
  ];

  const renderRow = (row: PrefRow) => (
    <Stack key={row.key} direction="row" spacing={2} alignItems="center" justifyContent="space-between">
      <Box>
        <Typography variant="h6">{row.title}</Typography>
        <Typography variant="body2" color="text.secondary">
          {row.description}
        </Typography>
      </Box>
      <Switch
        checked={row.checked}
        disabled={row.locked || row.disabled || pending}
        onChange={(event) => save({ ...prefs, [row.key]: event.target.checked })}
        inputProps={{ "aria-label": row.title }}
      />
    </Stack>
  );

  return (
    <Stack spacing={3}>
      <Stack spacing={1}>
        <Typography variant="subtitle2" color="text.secondary" fontWeight={600}>
          {t("sections.transactional")}
        </Typography>
        <Stack divider={<Divider />} spacing={3}>
          <Stack direction="row" spacing={2} alignItems="center" justifyContent="space-between">
            <Box>
              <Typography variant="h6">{t("classes.title")}</Typography>
              <Typography variant="body2" color="text.secondary">
                {t("classes.description")}
              </Typography>
            </Box>
            <Switch checked disabled inputProps={{ "aria-label": t("classes.title") }} />
          </Stack>
          {transactionalRows.map(renderRow)}
        </Stack>
      </Stack>

      <Stack spacing={1}>
        <Typography variant="subtitle2" color="text.secondary" fontWeight={600}>
          {t("sections.academyMail")}
        </Typography>
        <Stack divider={<Divider />} spacing={3}>
          <Stack direction="row" spacing={2} alignItems="center" justifyContent="space-between">
            <Box>
              <Typography variant="h6">{t("academyMailInApp.title")}</Typography>
              <Typography variant="body2" color="text.secondary">
                {t("academyMailInApp.description")}
              </Typography>
            </Box>
            <Switch checked disabled inputProps={{ "aria-label": t("academyMailInApp.title") }} />
          </Stack>
          {academyMailRows.map(renderRow)}
        </Stack>
        {!emailDeliveryConfigured ? (
          <Alert severity="info">{t("academyMailExternal.notConfigured")}</Alert>
        ) : null}
      </Stack>

      <Box sx={{ p: 2.5, bgcolor: "grey.100", borderRadius: 2 }}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "center" }} justifyContent="space-between">
          <Stack direction="row" spacing={1.5} alignItems="center">
            <IconDeviceMobile size={22} />
            <Box>
              <Typography variant="subtitle1" fontWeight={600}>
                {t("device.title")}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t("device.description")}
              </Typography>
            </Box>
          </Stack>
          {pushPublicKey && support === "supported" ? (
            <Button
              variant={deviceOn ? "outlined" : "contained"}
              startIcon={deviceOn ? <IconBellOff size={18} /> : <IconBell size={18} />}
              disabled={busy || deviceOn === null}
              onClick={() => void toggleDevice()}
              sx={{ flexShrink: 0 }}
            >
              {deviceOn ? t("device.turnOff") : t("device.turnOn")}
            </Button>
          ) : null}
        </Stack>
        {!pushPublicKey ? (
          <Alert severity="info" sx={{ mt: 2 }}>
            {t("device.notConfigured")}
          </Alert>
        ) : support === "needs-install" ? (
          <Alert severity="info" sx={{ mt: 2 }}>
            {t("device.needsInstall")}
          </Alert>
        ) : support === "unsupported" ? (
          <Alert severity="info" sx={{ mt: 2 }}>
            {t("device.unsupported")}
          </Alert>
        ) : null}
      </Box>
    </Stack>
  );
}