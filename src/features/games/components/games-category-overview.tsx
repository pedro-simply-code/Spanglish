"use client";

import Box from "@mui/material/Box";
import Grid from "@mui/material/Grid";
import { GameHubCard } from "@/features/games/components/games-hub-card";
import { gamesInCategory, type GameCategoryId } from "@/features/games/data/catalog";

/** `/games/[category]`: games in one category. */
export function GamesCategoryOverview({ categoryId }: { categoryId: GameCategoryId }) {
  const games = gamesInCategory(categoryId);

  return (
    <Box>
      <Grid container spacing={3}>
        {games.map((game) => (
          <GameHubCard key={game.id} game={game} />
        ))}
      </Grid>
    </Box>
  );
}