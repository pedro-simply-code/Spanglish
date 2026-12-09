/*
 * The match-3 board of "Dulces palabras", without React: candies, lines of
 * three or more, special candies, gravity and refills. Every candy has a
 * `type` (one word of the level) and a stable `id`, so the view can animate
 * it when it moves.
 *
 * Specials: a line of 4 makes a striped candy (clears its row or column when
 * it pops); a line of 5 makes a bomb (swap it with a candy to clear every
 * candy of that word).
 */

export const SIZE = 7;

export type Special = "row" | "col" | "bomb";
export type Tile = { id: number; type: number; special?: Special; /** Rows it falls from when it appears. */ drop?: number };
export type Board = (Tile | null)[][];
export type Cell = { r: number; c: number };

let lastId = 0;
export const newTile = (type: number, drop = 0, special?: Special): Tile => ({ id: ++lastId, type, drop, ...(special ? { special } : {}) });

const key = (r: number, c: number) => `${r},${c}`;
export const adjacent = (a: Cell, b: Cell) => Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;

/** How new candies are chosen: a number of types (all equally likely) or a function that picks a type. */
export type Roll = number | (() => number);
const roller = (types: Roll, random: () => number) => (typeof types === "number" ? () => Math.floor(random() * types) : types);

/** A full board with no ready-made lines. */
export function createBoard(types: Roll, random: () => number = Math.random): Board {
  const roll = roller(types, random);
  const board: Board = [];
  for (let r = 0; r < SIZE; r++) {
    const row: (Tile | null)[] = [];
    for (let c = 0; c < SIZE; c++) {
      let type = 0;
      let tries = 0;
      do {
        type = roll();
        tries++;
      } while (
        tries < 60 &&
        ((c >= 2 && row[c - 1]!.type === type && row[c - 2]!.type === type) || (r >= 2 && board[r - 1]![c]!.type === type && board[r - 2]![c]!.type === type))
      );
      row.push(newTile(type, SIZE));
    }
    board.push(row);
  }
  return board;
}

export const cloneBoard = (board: Board): Board => board.map((row) => row.map((tile) => (tile ? { ...tile } : null)));

export function swapCells(board: Board, a: Cell, b: Cell): Board {
  const next = cloneBoard(board);
  const first = next[a.r]![a.c]!;
  next[a.r]![a.c] = next[b.r]![b.c]!;
  next[b.r]![b.c] = first;
  return next;
}

export type Run = { type: number; cells: Cell[]; horizontal: boolean };

/** Every line of 3 or more candies of the same word. */
export function findRuns(board: Board): Run[] {
  const runs: Run[] = [];
  for (let r = 0; r < SIZE; r++) {
    let c = 0;
    while (c < SIZE) {
      const tile = board[r]![c];
      let end = c + 1;
      while (tile && end < SIZE && board[r]![end]?.type === tile.type) end++;
      if (tile && end - c >= 3) runs.push({ type: tile.type, horizontal: true, cells: Array.from({ length: end - c }, (_, i) => ({ r, c: c + i })) });
      c = end;
    }
  }
  for (let c = 0; c < SIZE; c++) {
    let r = 0;
    while (r < SIZE) {
      const tile = board[r]![c];
      let end = r + 1;
      while (tile && end < SIZE && board[end]![c]?.type === tile.type) end++;
      if (tile && end - r >= 3) runs.push({ type: tile.type, horizontal: false, cells: Array.from({ length: end - r }, (_, i) => ({ r: r + i, c })) });
      r = end;
    }
  }
  return runs;
}

/** A swap that makes a line (or uses a bomb), if there is one. */
export function findMove(board: Board): [Cell, Cell] | null {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      for (const [dr, dc] of [
        [0, 1],
        [1, 0],
      ] as const) {
        const a = { r, c };
        const b = { r: r + dr, c: c + dc };
        if (b.r >= SIZE || b.c >= SIZE) continue;
        if (board[a.r]![a.c]?.special === "bomb" || board[b.r]![b.c]?.special === "bomb") return [a, b];
        if (findRuns(swapCells(board, a, b)).length) return [a, b];
      }
    }
  }
  return null;
}

export type Step = {
  /** Candies that pop in this step. */
  cleared: Cell[];
  /** Words lined up in this step (one entry per line). */
  matched: number[];
  /** Special candies created in this step (they stay on the board). */
  created: { cell: Cell; tile: Tile }[];
};

/**
 * One step: finds the lines (or the bomb of a swap), pops them, and pops
 * the rows, columns or words cleared by special candies caught in them.
 * `swap` is the player's swap (specials appear where the player moved).
 */
export function resolveStep(board: Board, swap?: [Cell, Cell]): Step {
  const clear = new Map<string, Cell>();
  const matched: number[] = [];
  const created: Step["created"] = [];
  const add = (cell: Cell) => clear.set(key(cell.r, cell.c), cell);

  // A bomb swapped with a candy: every candy of that word pops.
  if (swap) {
    const [a, b] = swap;
    const tileA = board[a.r]![a.c];
    const tileB = board[b.r]![b.c];
    const bombCell = tileA?.special === "bomb" ? a : tileB?.special === "bomb" ? b : null;
    if (bombCell && tileA && tileB) {
      const other = bombCell === a ? tileB : tileA;
      add(bombCell);
      for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (board[r]![c]?.type === other.type) add({ r, c });
      matched.push(other.type);
    }
  }

  for (const run of findRuns(board)) {
    matched.push(run.type);
    run.cells.forEach(add);
    if (run.cells.length >= 4) {
      // The special candy appears where the player moved, or in the middle.
      const moved = swap?.find((cell) => run.cells.some((item) => item.r === cell.r && item.c === cell.c));
      const at = moved ?? run.cells[Math.floor(run.cells.length / 2)]!;
      const special: Special = run.cells.length >= 5 ? "bomb" : run.horizontal ? "row" : "col";
      created.push({ cell: at, tile: newTile(run.type, 0, special) });
    }
  }

  // Specials caught in the pop clear more (and can chain).
  const queue = [...clear.values()];
  const done = new Set<string>();
  while (queue.length) {
    const cell = queue.pop()!;
    const id = key(cell.r, cell.c);
    if (done.has(id)) continue;
    done.add(id);
    const tile = board[cell.r]![cell.c];
    if (!tile?.special || created.some((item) => item.cell.r === cell.r && item.cell.c === cell.c)) continue;
    const extra: Cell[] = [];
    if (tile.special === "row") for (let c = 0; c < SIZE; c++) extra.push({ r: cell.r, c });
    if (tile.special === "col") for (let r = 0; r < SIZE; r++) extra.push({ r, c: cell.c });
    if (tile.special === "bomb") for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (board[r]![c]?.type === tile.type) extra.push({ r, c });
    for (const item of extra) {
      if (!clear.has(key(item.r, item.c))) {
        add(item);
        queue.push(item);
      }
    }
  }

  return { cleared: [...clear.values()].filter((cell) => !created.some((item) => item.cell.r === cell.r && item.cell.c === cell.c)), matched, created };
}

/** Pops the cleared candies, puts the new specials, lets everything fall and fills the top. */
export function settle(board: Board, step: Step, types: Roll, random: () => number = Math.random): Board {
  const roll = roller(types, random);
  const next = cloneBoard(board);
  for (const cell of step.cleared) next[cell.r]![cell.c] = null;
  for (const { cell, tile } of step.created) next[cell.r]![cell.c] = tile;
  for (let c = 0; c < SIZE; c++) {
    const column: Tile[] = [];
    for (let r = SIZE - 1; r >= 0; r--) {
      const tile = next[r]![c];
      if (tile) column.push({ ...tile, drop: 0 });
    }
    const missing = SIZE - column.length;
    for (let i = 0; i < missing; i++) column.push(newTile(roll(), missing));
    for (let r = SIZE - 1, i = 0; r >= 0; r--, i++) next[r]![c] = column[i]!;
  }
  return next;
}

/** Mixes the candies (when no move is left), keeping no ready-made lines. */
export function shuffle(board: Board, random: () => number = Math.random): Board {
  const tiles = board.flat().filter((tile): tile is Tile => Boolean(tile));
  for (let attempt = 0; attempt < 50; attempt++) {
    for (let i = tiles.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [tiles[i], tiles[j]] = [tiles[j]!, tiles[i]!];
    }
    const next: Board = Array.from({ length: SIZE }, (_, r) => Array.from({ length: SIZE }, (_, c) => ({ ...tiles[r * SIZE + c]!, drop: 0 })));
    if (!findRuns(next).length && findMove(next)) return next;
  }
  return board;
}

/** A swap that makes a line of one of these types, if there is one. */
export function findMoveFor(board: Board, types: number[]): [Cell, Cell] | null {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      for (const [dr, dc] of [
        [0, 1],
        [1, 0],
      ] as const) {
        const a = { r, c };
        const b = { r: r + dr, c: c + dc };
        if (b.r >= SIZE || b.c >= SIZE) continue;
        const bomb = board[a.r]![a.c]?.special === "bomb" ? b : board[b.r]![b.c]?.special === "bomb" ? a : null;
        if (bomb && types.includes(board[bomb.r]![bomb.c]!.type)) return [a, b];
        if (findRuns(swapCells(board, a, b)).some((run) => types.includes(run.type))) return [a, b];
      }
    }
  }
  return null;
}

/**
 * Makes sure a line of one of these types can be made: if none, puts the
 * type in three cells (two side by side and one diagonal) without making a
 * ready-made line.
 */
export function plantMove(board: Board, types: number[], random: () => number = Math.random): Board {
  if (!types.length || findMoveFor(board, types)) return board;
  for (let attempt = 0; attempt < 80; attempt++) {
    const type = types[Math.floor(random() * types.length)]!;
    const r = Math.floor(random() * (SIZE - 1));
    const c = Math.floor(random() * (SIZE - 2));
    const next = cloneBoard(board);
    for (const cell of [
      { r, c },
      { r, c: c + 1 },
      { r: r + 1, c: c + 2 },
    ]) {
      const tile = next[cell.r]![cell.c]!;
      next[cell.r]![cell.c] = { id: tile.id, type, drop: 0 };
    }
    if (!findRuns(next).length && findMoveFor(next, types)) return next;
  }
  return board;
}
