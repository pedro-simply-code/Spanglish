"use client";

import { useEffect, useState } from "react";
import { keyframes } from "@mui/material/styles";
import Box from "@mui/material/Box";
import { useTranslations } from "next-intl";
import { COIN_EVENT, type CoinEvent } from "@/features/games/components/use-game-records";

/*
 * "+30 🪙" when a game pays coins. Mounted once by the games layout, so it
 * works in every game.
 */

const rise = keyframes`
  0% { opacity: 0; transform: translate(-50%, 20px) scale(.8); }
  12% { opacity: 1; transform: translate(-50%, 0) scale(1.08); }
  20% { transform: translate(-50%, 0) scale(1); }
  85% { opacity: 1; }
  100% { opacity: 0; transform: translate(-50%, -12px); }
`;

export function CoinToaster() {
  const t = useTranslations("student.games.store");
  const [toast, setToast] = useState<(CoinEvent & { id: number }) | null>(null);

  useEffect(() => {
    let timer = 0;
    const onCoins = (event: Event) => {
      const detail = (event as CustomEvent<CoinEvent>).detail;
      if (!detail?.earned) return;
      setToast({ ...detail, id: Date.now() });
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setToast(null), 3200);
    };
    window.addEventListener(COIN_EVENT, onCoins);
    return () => {
      window.removeEventListener(COIN_EVENT, onCoins);
      window.clearTimeout(timer);
    };
  }, []);

  if (!toast) return null;
  return (
    <Box
      key={toast.id}
      role="status"
      sx={{
        position: "fixed",
        left: "50%",
        bottom: 32,
        zIndex: 2000,
        display: "flex",
        alignItems: "center",
        gap: 1,
        px: 2.5,
        py: 1.25,
        borderRadius: 99,
        bgcolor: "#1b1f2e",
        color: "#fff",
        fontWeight: 800,
        boxShadow: "0 10px 30px rgba(0,0,0,.35)",
        fontFamily: "inherit",
        typography: "body1",
        animation: `${rise} 3.2s ease forwards`,
      }}
    >
      <Box component="span" sx={{ fontSize: 22 }}>
        🪙
      </Box>
      <Box component="span" sx={{ color: "#ffd166", fontSize: 18 }}>
        +{toast.earned}
      </Box>
      <Box component="span" sx={{ opacity: 0.8, fontWeight: 600 }}>
        {t("coinsTotal", { coins: toast.coins })}
      </Box>
    </Box>
  );
}
