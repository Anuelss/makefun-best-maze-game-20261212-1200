// main.js — game state, input and the run loop for The Sunken Cartographer.
// You are the cartographer: walk the drowned maze by lantern light, gather
// every brass seal to unchain the exit gate, ink the map as you go, and
// keep the shade's cold hands off you. Each depth is larger and darker.

import { generateMaze, findPath, farthestCell, pickSealCells, distanceField } from "./maze.js";
import { drawScene, VIEW } from "./render.js";
import { sfx, setMuted, isMuted } from "./audio.js";

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");

const S = {
  mode: "title", // title | play | clear
  depth: 1,
  maze: null,
  start: null,
  exit: null,
  seals: [],
  sealsNeeded: 3,
  sealsHeld: 0,
  oilFlasks: [],
  player: { px: 0.5, py: 0.5, faceX: 1, faceY: 0 },
  shades: [],
  visited: new Set(),
  revealed: new Set(),
  trail: [],
  chalk: new Set(),
  clickPath: [],
  elapsed: 0,
  steps: 0,
  touches: 0,
  oil: 1,
  banner: null,
  compassUntil: 0,
  invulnerableUntil: 0,
  hoverButton: null,
  buttons: [],
  geometry: null,
  muted: false,
  paused: false,
  bestDepth: 0,
  lastCell: null,
  stepSoundAt: 0,
};

try { S.bestDepth = Number(localStorage.getItem("sunken-cartographer-best") || 0); } catch { /* private mode */ }

const keys = new Set();
let runSeed = (Date.now() % 2147483647) >>> 0;

function levelSize(depth) {
  return {
    cols: Math.min(25, 15 + depth * 2),
    rows: Math.min(19, 11 + depth * 2),
  };
}

function banner(text, ms = 2600) {
  S.banner = { text, until: performance.now() + ms };
}

function revealAround(cell, radius = 2.3) {
  for (const c of S.maze.cells) {
    const d = Math.hypot(c.x - cell.x, c.y - cell.y);
    if (d <= radius) S.revealed.add(c);
  }
}

function enterCell(cell) {
  if (!cell || cell === S.lastCell) return;
  S.lastCell = cell;
  if (!S.visited.has(cell)) {
    S.visited.add(cell);
    S.trail.push(cell);
  }
  S.steps += 1;
  revealAround(cell);
  for (const seal of S.seals) {
    if (!seal.taken && seal.cell === cell) {
      seal.taken = true;
      S.sealsHeld += 1;
      sfx.seal();
      if (S.sealsHeld >= S.sealsNeeded) {
        sfx.unlock();
        banner("✦ All seals gathered — the exit gate is OPEN! ✦", 3400);
      } else {
        banner(`Brass seal gathered — ${S.sealsNeeded - S.sealsHeld} still hidden in the dark`);
      }
    }
  }
  for (const flask of S.oilFlasks) {
    if (!flask.taken && flask.cell === cell) {
      flask.taken = true;
      S.oil = Math.min(1, S.oil + 0.55);
      sfx.oil();
      banner("Lantern oil topped up");
    }
  }
  if (cell === S.exit && S.sealsHeld >= S.sealsNeeded && S.mode === "play") {
    S.mode = "clear";
    S.bestDepth = Math.max(S.bestDepth, S.depth);
    try { localStorage.setItem("sunken-cartographer-best", String(S.bestDepth)); } catch { /* ignore */ }
    sfx.win();
  } else if (cell === S.exit && S.mode === "play") {
    banner(`The gate is chained — ${S.sealsNeeded - S.sealsHeld} seal(s) still missing`);
    sfx.bump();
  }
}

function newLevel(depth, seed) {
  const { cols, rows } = levelSize(depth);
  S.depth = depth;
  S.maze = generateMaze(cols, rows, seed + depth * 7919, 0.10 + depth * 0.012);
  S.start = S.maze.at(0, rows - 1);
  S.exit = farthestCell(S.maze, S.start);
  S.sealsNeeded = depth >= 4 ? 4 : 3;
  S.sealsHeld = 0;
  S.seals = pickSealCells(S.maze, S.start, S.exit, S.sealsNeeded, seed + depth)
    .map((cell) => ({ cell, taken: false }));
  const dist = distanceField(S.maze, S.start);
  const flaskPool = S.maze.cells.filter(
    (c) => c !== S.start && c !== S.exit && !S.seals.some((s) => s.cell === c) && (dist.get(c) || 0) > 6,
  );
  S.oilFlasks = [0.3, 0.65].map((f) => ({
    cell: flaskPool[Math.floor(flaskPool.length * f)] || S.start,
    taken: false,
  }));
  S.player = { px: S.start.x + 0.5, py: S.start.y + 0.5, faceX: 1, faceY: 0 };
  S.visited = new Set();
  S.revealed = new Set();
  S.trail = [];
  S.chalk = new Set();
  S.clickPath = [];
  S.lastCell = null;
  S.oil = Math.max(S.oil, 0.7);
  const shadeCount = Math.min(3, 1 + Math.floor((depth - 1) / 2));
  const far = S.maze.cells
    .filter((c) => (dist.get(c) || 0) > cols * 0.55)
    .sort((a, b) => (dist.get(b) || 0) - (dist.get(a) || 0));
  S.shades = Array.from({ length: shadeCount }, (_, i) => {
    const cell = far[Math.floor((far.length * (i + 1)) / (shadeCount + 1))] || S.exit;
    return { px: cell.x + 0.5, py: cell.y + 0.5, path: [], repathAt: 0, phase: i * 2.1 };
  });
  enterCell(S.start);
  S.steps = 0;
}

function newRun() {
  runSeed = (Date.now() % 2147483647) >>> 0;
  S.elapsed = 0;
  S.touches = 0;
  S.oil = 1;
  newLevel(1, runSeed);
  S.mode = "play";
  banner("Depth 1 — find the brass seals, then the gate", 3000);
}

// --- movement with wall collision (circle vs wall segments) ---
function wallSegments() {
  const segs = [];
  for (const cell of S.maze.cells) {
    if (cell.walls.n) segs.push([cell.x, cell.y, cell.x + 1, cell.y]);
    if (cell.walls.w) segs.push([cell.x, cell.y, cell.x, cell.y + 1]);
    if (cell.x === S.maze.cols - 1 && cell.walls.e) segs.push([cell.x + 1, cell.y, cell.x + 1, cell.y + 1]);
    if (cell.y === S.maze.rows - 1 && cell.walls.s) segs.push([cell.x, cell.y + 1, cell.x + 1, cell.y + 1]);
  }
  return segs;
}
let segments = [];

function collides(px, py, r) {
  for (const [x1, y1, x2, y2] of segments) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((px - x1) * dx + (py - y1) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = x1 + t * dx;
    const cy = y1 + t * dy;
    if ((px - cx) ** 2 + (py - cy) ** 2 < r * r) return true;
  }
  return false;
}

function movePlayer(dx, dy, dt) {
  const sprinting = (keys.has("shift")) && S.oil > 0.02;
  const speed = sprinting ? 6.6 : 4.3;
  if (sprinting && (dx || dy)) S.oil = Math.max(0, S.oil - dt * 0.16);
  else S.oil = Math.min(1, S.oil + dt * 0.018);
  const len = Math.hypot(dx, dy);
  if (!len) return;
  dx /= len; dy /= len;
  S.player.faceX = dx;
  S.player.faceY = dy;
  const r = 0.30;
  const nx = S.player.px + dx * speed * dt;
  const ny = S.player.py + dy * speed * dt;
  let moved = false;
  if (!collides(nx, S.player.py, r)) { S.player.px = nx; moved = true; }
  if (!collides(S.player.px, ny, r)) { S.player.py = ny; moved = true; }
  if (!moved && performance.now() - S.stepSoundAt > 260) {
    S.stepSoundAt = performance.now();
    sfx.bump();
  }
  if (moved && performance.now() - S.stepSoundAt > (sprinting ? 170 : 240)) {
    S.stepSoundAt = performance.now();
    sfx.step();
  }
  enterCell(S.maze.at(Math.floor(S.player.px), Math.floor(S.player.py)));
}

function followClickPath(dt) {
  if (!S.clickPath.length) return false;
  const target = S.clickPath[0];
  const tx = target.x + 0.5;
  const ty = target.y + 0.5;
  const dx = tx - S.player.px;
  const dy = ty - S.player.py;
  if (Math.hypot(dx, dy) < 0.08) {
    S.clickPath.shift();
    return S.clickPath.length > 0;
  }
  movePlayer(dx, dy, dt);
  return true;
}

function updateShades(dt, now) {
  const playerCell = S.maze.at(Math.floor(S.player.px), Math.floor(S.player.py));
  for (const shade of S.shades) {
    if (now > shade.repathAt) {
      shade.repathAt = now + 650;
      const from = S.maze.at(Math.floor(shade.px), Math.floor(shade.py));
      if (from && playerCell) shade.path = findPath(S.maze, from, playerCell).slice(1);
    }
    const speed = 2.45 + S.depth * 0.16;
    let budget = speed * dt;
    while (budget > 0 && shade.path.length) {
      const target = shade.path[0];
      const tx = target.x + 0.5;
      const ty = target.y + 0.5;
      const dx = tx - shade.px;
      const dy = ty - shade.py;
      const d = Math.hypot(dx, dy);
      if (d < 0.05) { shade.path.shift(); continue; }
      const step = Math.min(budget, d);
      shade.px += (dx / d) * step;
      shade.py += (dy / d) * step;
      budget -= step;
    }
    const touchDist = Math.hypot(shade.px - S.player.px, shade.py - S.player.py);
    if (touchDist < 0.55 && now > S.invulnerableUntil && S.mode === "play") {
      S.touches += 1;
      S.elapsed += 10;
      S.invulnerableUntil = now + 2500;
      S.player.px = S.start.x + 0.5;
      S.player.py = S.start.y + 0.5;
      S.clickPath = [];
      S.lastCell = null;
      enterCell(S.start);
      sfx.shadeTouch();
      banner("The shade touched you! Back to the stair — +10s", 3200);
    }
  }
}

function useCompass() {
  if (S.mode !== "play") return;
  S.elapsed += 3;
  S.compassUntil = performance.now() + 2600;
  revealAround(S.exit, 1.6);
  sfx.compass();
  banner("Compass pulse — the gate glimmers (+3s)", 1800);
}

function dropChalk() {
  if (S.mode !== "play") return;
  const cell = S.maze.at(Math.floor(S.player.px), Math.floor(S.player.py));
  if (!cell) return;
  if (S.chalk.has(cell)) S.chalk.delete(cell);
  else { S.chalk.add(cell); sfx.chalk(); }
}

// --- input ---
window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  if (k === "shift") keys.add("shift");
  keys.add(k);
  if (k === " " ) dropChalk();
  if (k === "c") useCompass();
  if (k === "p" && S.mode === "play") {
    S.paused = !S.paused;
    banner(S.paused ? "Paused — press P to keep charting" : "The lantern flares again", S.paused ? 60000 : 1400);
  }
  if (k === "m") { S.muted = !isMuted(); setMuted(S.muted); }
  if (k === "r" && S.mode !== "title") newRun();
  if (k === "enter" && S.mode === "title") newRun();
  if (k === "enter" && S.mode === "clear") descend();
});
window.addEventListener("keyup", (e) => {
  const k = e.key.toLowerCase();
  if (k === "shift") keys.delete("shift");
  keys.delete(k);
});

function descend() {
  const next = S.depth + 1;
  newLevel(next, runSeed);
  segments = wallSegments();
  S.mode = "play";
  sfx.descend();
  banner(`Depth ${next} — larger, darker, ${S.sealsNeeded} seals`, 3000);
}

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * VIEW.w,
    y: ((e.clientY - rect.top) / rect.height) * VIEW.h,
  };
}

canvas.addEventListener("mousemove", (e) => {
  const p = canvasPos(e);
  const hit = S.buttons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  S.hoverButton = hit ? hit.id : null;
  canvas.style.cursor = hit ? "pointer" : "crosshair";
});

canvas.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  dropChalk();
});

canvas.addEventListener("mousedown", (e) => {
  const p = canvasPos(e);
  const hit = S.buttons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (hit) {
    if (hit.id === "begin") newRun();
    if (hit.id === "descend") descend();
    if (hit.id === "compass") useCompass();
    if (hit.id === "chalk") dropChalk();
    if (hit.id === "restart" && S.mode !== "title") newRun();
    if (hit.id === "sound") { S.muted = !isMuted(); setMuted(S.muted); }
    segments = wallSegments();
    return;
  }
  if (S.mode !== "play" || e.button !== 0) return;
  const g = S.geometry;
  if (!g) return;
  const cx = Math.floor((p.x - g.x) / g.cell);
  const cy = Math.floor((p.y - g.y) / g.cell);
  const target = S.maze.at(cx, cy);
  const from = S.maze.at(Math.floor(S.player.px), Math.floor(S.player.py));
  if (target && from) {
    const path = findPath(S.maze, from, target);
    if (path.length > 1) S.clickPath = path.slice(1);
  }
});

// --- demo scenes for honest screenshots: the game's own state, staged ---
function stageWalk(cells) {
  for (const cell of cells) {
    if (!S.visited.has(cell)) { S.visited.add(cell); S.trail.push(cell); }
    revealAround(cell);
  }
  const last = cells[cells.length - 1];
  if (last) {
    S.player.px = last.x + 0.5;
    S.player.py = last.y + 0.5;
    S.lastCell = last;
  }
}

function setupDemo(scene) {
  runSeed = 20261212;
  if (scene === "title") {
    newLevel(1, runSeed);
    stageWalk(findPath(S.maze, S.start, S.seals[0].cell).slice(0, 14));
    S.mode = "title";
    return;
  }
  if (scene === "cover") {
    newLevel(2, runSeed);
    const leg1 = findPath(S.maze, S.start, S.seals[0].cell);
    const leg2 = findPath(S.maze, S.seals[0].cell, S.seals[1].cell);
    const leg3 = findPath(S.maze, S.seals[1].cell, S.seals[2].cell);
    stageWalk([...leg1, ...leg2.slice(1), ...leg3.slice(1, Math.max(2, leg3.length - 4))]);
    S.seals[0].taken = true;
    S.seals[1].taken = true;
    S.sealsHeld = 2;
    S.elapsed = 83.4;
    S.steps = 147;
    S.oil = 0.62;
    S.mode = "play";
    S.compassUntil = performance.now() + 60000;
    const near = leg3[Math.max(0, leg3.length - 9)] || S.start;
    if (S.shades[0]) { S.shades[0].px = near.x + 0.5; S.shades[0].py = near.y + 0.5; }
    const chalkCell = leg2[Math.floor(leg2.length / 2)];
    if (chalkCell) S.chalk.add(chalkCell);
    banner("Two seals gathered — one still hidden in the dark", 60000);
    return;
  }
  if (scene === "deep") {
    newLevel(4, runSeed);
    const leg1 = findPath(S.maze, S.start, S.seals[0].cell);
    const leg2 = findPath(S.maze, S.seals[0].cell, S.exit);
    stageWalk([...leg1, ...leg2.slice(1, Math.floor(leg2.length * 0.45))]);
    S.seals[0].taken = true;
    S.sealsHeld = 1;
    S.elapsed = 214.7;
    S.steps = 386;
    S.oil = 0.28;
    S.touches = 1;
    S.mode = "play";
    const pc = S.maze.at(Math.floor(S.player.px), Math.floor(S.player.py));
    const dist = distanceField(S.maze, pc);
    const close = S.maze.cells.filter((c) => dist.get(c) === 4)[0];
    if (close && S.shades[0]) { S.shades[0].px = close.x + 0.5; S.shades[0].py = close.y + 0.5; }
    banner("Depth 4 — the shade is close behind you", 60000);
    return;
  }
  if (scene === "clear") {
    newLevel(3, runSeed);
    const route = [
      ...findPath(S.maze, S.start, S.seals[0].cell),
      ...findPath(S.maze, S.seals[0].cell, S.seals[1].cell).slice(1),
      ...findPath(S.maze, S.seals[1].cell, S.seals[2].cell).slice(1),
      ...findPath(S.maze, S.seals[2].cell, S.exit).slice(1),
    ];
    stageWalk(route);
    for (const seal of S.seals) seal.taken = true;
    S.sealsHeld = S.sealsNeeded;
    S.elapsed = 156.2;
    S.steps = 264;
    S.touches = 1;
    S.bestDepth = 3;
    S.mode = "clear";
  }
}

// --- boot + loop ---
const scene = new URLSearchParams(location.search).get("scene");
if (scene) setupDemo(scene);
else {
  newLevel(1, runSeed);
  S.mode = "title";
}
segments = wallSegments();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (S.mode === "play" && !scene && !S.paused) {
    S.elapsed += dt;
    let dx = 0;
    let dy = 0;
    if (keys.has("a") || keys.has("arrowleft")) dx -= 1;
    if (keys.has("d") || keys.has("arrowright")) dx += 1;
    if (keys.has("w") || keys.has("arrowup")) dy -= 1;
    if (keys.has("s") || keys.has("arrowdown")) dy += 1;
    if (dx || dy) {
      S.clickPath = [];
      movePlayer(dx, dy, dt);
    } else {
      followClickPath(dt);
    }
    updateShades(dt, now);
  }
  drawScene(ctx, S);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
