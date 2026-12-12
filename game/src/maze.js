// maze.js — procedural maze generation and pathfinding for The Sunken Cartographer.
// A maze is a grid of cells; each cell knows which of its four walls stand.
// Generation is a randomised depth-first carve with a few loops braided back in,
// so a wrong turn is a choice with a cost, never a single forced corridor.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DIRS = [
  { dx: 0, dy: -1, wall: "n", opposite: "s" },
  { dx: 1, dy: 0, wall: "e", opposite: "w" },
  { dx: 0, dy: 1, wall: "s", opposite: "n" },
  { dx: -1, dy: 0, wall: "w", opposite: "e" },
];

export function generateMaze(cols, rows, seed, braid = 0.12) {
  const rng = makeRng(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? null : cells[y * cols + x]);
  const stack = [at(0, 0)];
  stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, next: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter((o) => o.next && !o.next.seen);
    if (!options.length) { stack.pop(); continue; }
    const { d, next } = options[Math.floor(rng() * options.length)];
    cur.walls[d.wall] = false;
    next.walls[d.opposite] = false;
    next.seen = true;
    stack.push(next);
  }
  // Braid: knock down a share of remaining walls so loops exist and the
  // shade can be shaken off by doubling back through a second opening.
  for (const cell of cells) {
    for (const d of DIRS) {
      const next = at(cell.x + d.dx, cell.y + d.dy);
      if (next && cell.walls[d.wall] && rng() < braid) {
        cell.walls[d.wall] = false;
        next.walls[d.opposite] = false;
      }
    }
  }
  for (const cell of cells) cell.seen = false;
  return { cols, rows, cells, at };
}

export function openNeighbours(maze, cell) {
  const out = [];
  for (const d of DIRS) {
    if (!cell.walls[d.wall]) {
      const next = maze.at(cell.x + d.dx, cell.y + d.dy);
      if (next) out.push(next);
    }
  }
  return out;
}

// Breadth-first distances from one cell to every reachable cell.
export function distanceField(maze, from) {
  const dist = new Map([[from, 0]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    for (const next of openNeighbours(maze, cur)) {
      if (!dist.has(next)) {
        dist.set(next, dist.get(cur) + 1);
        queue.push(next);
      }
    }
  }
  return dist;
}

// Shortest cell path from `from` to `to`, inclusive, or [] when sealed off.
export function findPath(maze, from, to) {
  if (from === to) return [from];
  const came = new Map([[from, null]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    if (cur === to) break;
    for (const next of openNeighbours(maze, cur)) {
      if (!came.has(next)) {
        came.set(next, cur);
        queue.push(next);
      }
    }
  }
  if (!came.has(to)) return [];
  const path = [];
  for (let cur = to; cur; cur = came.get(cur)) path.push(cur);
  return path.reverse();
}

// The cell farthest (by corridor distance) from `from` — where the exit hides.
export function farthestCell(maze, from) {
  const dist = distanceField(maze, from);
  let best = from;
  for (const [cell, d] of dist) if (d > dist.get(best)) best = cell;
  return best;
}

// Pick `count` spread-out dead ends / far cells to hold the brass seals.
export function pickSealCells(maze, start, exit, count, seed) {
  const rng = makeRng(seed ^ 0x9e3779b9);
  const dist = distanceField(maze, start);
  const deadEnds = maze.cells.filter(
    (c) => c !== start && c !== exit && openNeighbours(maze, c).length === 1,
  );
  const pool = (deadEnds.length >= count ? deadEnds : maze.cells.filter((c) => c !== start && c !== exit))
    .slice()
    .sort((a, b) => (dist.get(b) || 0) - (dist.get(a) || 0));
  const picked = [];
  for (const cell of pool) {
    if (picked.length >= count) break;
    const tooClose = picked.some((p) => Math.abs(p.x - cell.x) + Math.abs(p.y - cell.y) < 4);
    if (!tooClose || rng() < 0.25) picked.push(cell);
  }
  while (picked.length < count && pool.length) picked.push(pool[picked.length % pool.length]);
  return picked;
}
