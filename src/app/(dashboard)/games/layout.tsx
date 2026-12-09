import type { ReactNode } from "react";
import { CoinToaster } from "@/features/games";

/** Every game page: the coins a game pays are shown here. */
export default function GamesLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <CoinToaster />
    </>
  );
}
