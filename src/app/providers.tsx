"use client";

import { useEffect, type ReactNode } from "react";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import { AppSnackbarProvider } from "@/components/ui/app-snackbar";
import { registerServiceWorker } from "@/lib/push-client";
import { theme } from "@/lib/theme";

export function Providers({ children }: { children: ReactNode }) {
  // Installable app + push notifications (the worker caches nothing).
  useEffect(() => {
    void registerServiceWorker();
  }, []);
  return (
    <AppRouterCacheProvider options={{ key: "mui" }}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <AppSnackbarProvider>{children}</AppSnackbarProvider>
      </ThemeProvider>
    </AppRouterCacheProvider>
  );
}
