// render.js — all drawing for The Sunken Cartographer.
// Layout: header band, the maze on the left under lantern light, and the
// cartographer's sidebar on the right — the fog-of-war map that fills in
// as you walk, the run clock, the step counter and the seal tally.

export const VIEW = { w: 1280, h: 800, mazeX: 24, mazeY: 88, mazeW: 848, mazeH: 688, sideX: 896, sideW: 360 };

const INK = "#e8dcc0";
const DIM = "#9aa7c4";
const GOLD = "#f2c14e";
const TEAL = "#2ee6a8";
const VIOLET = "#b18cff";

export function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const t = Math.floor((sec % 1) * 10);
  return `${m}:${String(s).padStart(2, "0")}.${t}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = "#141a2c", stroke = "#2c3550") {
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function mazeGeometry(S) {
  const cell = Math.min(VIEW.mazeW / S.maze.cols, VIEW.mazeH / S.maze.rows);
  const w = cell * S.maze.cols;
  const h = cell * S.maze.rows;
  return { cell, x: VIEW.mazeX + (VIEW.mazeW - w) / 2, y: VIEW.mazeY + (VIEW.mazeH - h) / 2, w, h };
}

function drawHeader(ctx, S) {
  ctx.fillStyle = "#0d1120";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const glow = ctx.createRadialGradient(420, 40, 60, 420, 40, 760);
  glow.addColorStop(0, "rgba(64,84,140,0.35)");
  glow.addColorStop(1, "rgba(13,17,32,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = GOLD;
  ctx.font = "26px Georgia, serif";
  ctx.fillText("✦", 28, 36);
  ctx.fillStyle = INK;
  ctx.font = "bold 25px Georgia, serif";
  ctx.fillText("THE SUNKEN CARTOGRAPHER", 62, 36);
  ctx.fillStyle = DIM;
  ctx.font = "italic 14.5px Georgia, serif";
  ctx.fillText("chart the drowned maze · gather the brass seals · outrun the shade", 472, 38);
  ctx.textAlign = "right";
  ctx.fillStyle = TEAL;
  ctx.font = "bold 17px Verdana, sans-serif";
  ctx.fillText(`DEPTH ${S.depth}`, VIEW.w - 28, 36);
}

function drawMazeFloor(ctx, S, g) {
  panel(ctx, VIEW.mazeX - 6, VIEW.mazeY - 6, VIEW.mazeW + 12, VIEW.mazeH + 12, "#10162a", "#33406b");
  for (const cell of S.maze.cells) {
    const x = g.x + cell.x * g.cell;
    const y = g.y + cell.y * g.cell;
    const checker = (cell.x + cell.y) % 2 === 0;
    ctx.fillStyle = S.visited.has(cell) ? (checker ? "#232c47" : "#202842") : (checker ? "#171e33" : "#151c2f");
    ctx.fillRect(x, y, g.cell + 0.5, g.cell + 0.5);
  }
  // The inked trail of where your boots have been.
  ctx.fillStyle = "rgba(242,193,78,0.20)";
  for (const cell of S.trail) {
    ctx.beginPath();
    ctx.arc(g.x + (cell.x + 0.5) * g.cell, g.y + (cell.y + 0.5) * g.cell, g.cell * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
  // Chalk crosses the player dropped to mark a tried turning.
  ctx.strokeStyle = "rgba(232,220,192,0.85)";
  ctx.lineWidth = Math.max(2, g.cell * 0.07);
  ctx.lineCap = "round";
  for (const cell of S.chalk) {
    const cx = g.x + (cell.x + 0.5) * g.cell;
    const cy = g.y + (cell.y + 0.5) * g.cell;
    const r = g.cell * 0.24;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
  }
}

function drawWalls(ctx, S, g) {
  const t = Math.max(5, g.cell * 0.20);
  ctx.lineCap = "round";
  for (const pass of [0, 1]) {
    ctx.strokeStyle = pass === 0 ? "#0a0e1a" : "#46588a";
    ctx.lineWidth = pass === 0 ? t + 4 : t;
    ctx.beginPath();
    for (const cell of S.maze.cells) {
      const x = g.x + cell.x * g.cell;
      const y = g.y + cell.y * g.cell;
      if (cell.walls.n) { ctx.moveTo(x, y); ctx.lineTo(x + g.cell, y); }
      if (cell.walls.w) { ctx.moveTo(x, y); ctx.lineTo(x, y + g.cell); }
      if (cell.x === S.maze.cols - 1 && cell.walls.e) { ctx.moveTo(x + g.cell, y); ctx.lineTo(x + g.cell, y + g.cell); }
      if (cell.y === S.maze.rows - 1 && cell.walls.s) { ctx.moveTo(x, y + g.cell); ctx.lineTo(x + g.cell, y + g.cell); }
    }
    ctx.stroke();
  }
  // Pale stone caps catch the lantern light.
  ctx.strokeStyle = "rgba(190,205,240,0.35)";
  ctx.lineWidth = Math.max(1.5, t * 0.28);
  ctx.beginPath();
  for (const cell of S.maze.cells) {
    const x = g.x + cell.x * g.cell;
    const y = g.y + cell.y * g.cell;
    if (cell.walls.n) { ctx.moveTo(x + 2, y - t * 0.22); ctx.lineTo(x + g.cell - 2, y - t * 0.22); }
    if (cell.walls.w) { ctx.moveTo(x - t * 0.22, y + 2); ctx.lineTo(x - t * 0.22, y + g.cell - 2); }
  }
  ctx.stroke();
}

function drawExitGate(ctx, S, g, now) {
  const ex = g.x + (S.exit.x + 0.5) * g.cell;
  const ey = g.y + (S.exit.y + 0.5) * g.cell;
  const open = S.sealsHeld >= S.sealsNeeded;
  const pulse = 0.75 + 0.25 * Math.sin(now / 320);
  const halo = ctx.createRadialGradient(ex, ey, 2, ex, ey, g.cell * 1.5);
  halo.addColorStop(0, open ? `rgba(46,230,168,${0.55 * pulse})` : "rgba(46,230,168,0.18)");
  halo.addColorStop(1, "rgba(46,230,168,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(ex - g.cell * 1.5, ey - g.cell * 1.5, g.cell * 3, g.cell * 3);
  // Stone arch.
  ctx.strokeStyle = open ? TEAL : "#5d7a72";
  ctx.lineWidth = Math.max(3, g.cell * 0.11);
  ctx.beginPath();
  ctx.arc(ex, ey + g.cell * 0.28, g.cell * 0.34, Math.PI, 0);
  ctx.moveTo(ex - g.cell * 0.34, ey + g.cell * 0.28);
  ctx.lineTo(ex - g.cell * 0.34, ey + g.cell * 0.42);
  ctx.moveTo(ex + g.cell * 0.34, ey + g.cell * 0.28);
  ctx.lineTo(ex + g.cell * 0.34, ey + g.cell * 0.42);
  ctx.stroke();
  ctx.fillStyle = open ? "rgba(46,230,168,0.85)" : "rgba(46,230,168,0.30)";
  ctx.beginPath();
  ctx.arc(ex, ey + g.cell * 0.28, g.cell * 0.26, Math.PI, 0);
  ctx.lineTo(ex + g.cell * 0.26, ey + g.cell * 0.42);
  ctx.lineTo(ex - g.cell * 0.26, ey + g.cell * 0.42);
  ctx.closePath();
  ctx.fill();
  if (!open) {
    // Chains across the gate until every seal is gathered.
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = Math.max(2, g.cell * 0.06);
    ctx.beginPath();
    ctx.moveTo(ex - g.cell * 0.3, ey - g.cell * 0.18);
    ctx.lineTo(ex + g.cell * 0.3, ey + g.cell * 0.34);
    ctx.moveTo(ex + g.cell * 0.3, ey - g.cell * 0.18);
    ctx.lineTo(ex - g.cell * 0.3, ey + g.cell * 0.34);
    ctx.stroke();
  }
  ctx.fillStyle = open ? TEAL : "#8fd8bf";
  ctx.font = `bold ${Math.max(11, g.cell * 0.30)}px Verdana, sans-serif`;
  ctx.textAlign = "center";
  // Label sits below the arch when the gate hugs the top wall.
  const labelY = S.exit.y === 0 ? ey + g.cell * 0.78 : ey - g.cell * 0.52;
  ctx.fillText(open ? "EXIT ▸ OPEN" : "EXIT", ex, labelY);
}

function drawSeal(ctx, x, y, r, now, held) {
  const bob = Math.sin(now / 420 + x) * r * 0.12;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = held ? GOLD : "rgba(242,193,78,0.95)";
  ctx.strokeStyle = "#8a6414";
  ctx.lineWidth = Math.max(1.5, r * 0.14);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#7a5510";
  ctx.font = `bold ${r * 1.15}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("✦", 0, r * 0.06);
  ctx.restore();
}

function drawPickups(ctx, S, g, now) {
  for (const seal of S.seals) {
    if (seal.taken) continue;
    drawSeal(ctx, g.x + (seal.cell.x + 0.5) * g.cell, g.y + (seal.cell.y + 0.5) * g.cell, g.cell * 0.26, now, false);
  }
  for (const flask of S.oilFlasks) {
    if (flask.taken) continue;
    const x = g.x + (flask.cell.x + 0.5) * g.cell;
    const y = g.y + (flask.cell.y + 0.5) * g.cell;
    ctx.fillStyle = "#e08a3c";
    roundRect(ctx, x - g.cell * 0.13, y - g.cell * 0.05, g.cell * 0.26, g.cell * 0.34, g.cell * 0.08);
    ctx.fill();
    ctx.fillStyle = "#ffd9a0";
    ctx.fillRect(x - g.cell * 0.06, y - g.cell * 0.20, g.cell * 0.12, g.cell * 0.16);
    ctx.fillStyle = "#fff3d6";
    ctx.font = `bold ${Math.max(9, g.cell * 0.24)}px Verdana, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("OIL", x, y + g.cell * 0.46);
  }
}

function drawShade(ctx, shade, g, now) {
  const x = g.x + shade.px * g.cell;
  const y = g.y + shade.py * g.cell;
  const r = g.cell * 0.34;
  const wob = Math.sin(now / 180 + shade.phase) * r * 0.08;
  const halo = ctx.createRadialGradient(x, y, 2, x, y, r * 2.4);
  halo.addColorStop(0, "rgba(120,80,220,0.40)");
  halo.addColorStop(1, "rgba(120,80,220,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);
  ctx.fillStyle = "#241a3d";
  ctx.strokeStyle = VIOLET;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y + wob, r, Math.PI * 0.95, Math.PI * 2.05);
  for (let i = 0; i <= 4; i++) {
    const fx = x - r + (2 * r * i) / 4;
    ctx.lineTo(fx, y + r * (i % 2 ? 0.55 : 0.95) + wob);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#e6dcff";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x + s * r * 0.36, y - r * 0.18 + wob, r * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, S, g, now) {
  const x = g.x + S.player.px * g.cell;
  const y = g.y + S.player.py * g.cell;
  const r = g.cell * 0.30;
  // Lantern light pooling around the cartographer.
  const flicker = 1 + Math.sin(now / 90) * 0.03 + Math.sin(now / 37) * 0.02;
  const light = ctx.createRadialGradient(x, y, 4, x, y, g.cell * 2.6 * flicker);
  light.addColorStop(0, "rgba(255,196,86,0.34)");
  light.addColorStop(0.55, "rgba(255,170,60,0.13)");
  light.addColorStop(1, "rgba(255,170,60,0)");
  ctx.fillStyle = light;
  ctx.fillRect(x - g.cell * 2.7, y - g.cell * 2.7, g.cell * 5.4, g.cell * 5.4);
  // Cloak.
  ctx.fillStyle = "#c96f2e";
  ctx.strokeStyle = "#7a3f14";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Hood and face, turned toward travel.
  const fx = x + S.player.faceX * r * 0.34;
  const fy = y + S.player.faceY * r * 0.34;
  ctx.fillStyle = "#f4d9ae";
  ctx.beginPath();
  ctx.arc(fx, fy, r * 0.52, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#8a4d1c";
  ctx.beginPath();
  ctx.arc(fx, fy, r * 0.52, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  ctx.fillStyle = "#2a1a0c";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(fx + s * r * 0.20 + S.player.faceX * r * 0.12, fy + S.player.faceY * r * 0.12, r * 0.075, 0, Math.PI * 2);
    ctx.fill();
  }
  // The lantern itself, swung out to one side.
  const lx = x + r * 1.05;
  const ly = y + r * 0.55 + Math.sin(now / 240) * r * 0.10;
  ctx.strokeStyle = "#5a4322";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + r * 0.6, y + r * 0.3);
  ctx.lineTo(lx, ly - r * 0.34);
  ctx.stroke();
  ctx.fillStyle = "#ffcf6e";
  roundRect(ctx, lx - r * 0.24, ly - r * 0.34, r * 0.48, r * 0.62, r * 0.12);
  ctx.fill();
  ctx.strokeStyle = "#8a6414";
  ctx.stroke();
}

function drawClickPath(ctx, S, g) {
  if (!S.clickPath.length) return;
  ctx.fillStyle = "rgba(46,230,168,0.75)";
  for (const cell of S.clickPath) {
    ctx.beginPath();
    ctx.arc(g.x + (cell.x + 0.5) * g.cell, g.y + (cell.y + 0.5) * g.cell, Math.max(2.5, g.cell * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCompass(ctx, S, g, now) {
  if (!S.compassUntil || now > S.compassUntil) return;
  const x = g.x + S.player.px * g.cell;
  const y = g.y + S.player.py * g.cell;
  const ex = g.x + (S.exit.x + 0.5) * g.cell;
  const ey = g.y + (S.exit.y + 0.5) * g.cell;
  const ang = Math.atan2(ey - y, ex - x);
  const fade = Math.min(1, (S.compassUntil - now) / 600);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, g.cell * (1.1 + 0.25 * Math.sin(now / 160)), 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.translate(x + Math.cos(ang) * g.cell * 1.45, y + Math.sin(ang) * g.cell * 1.45);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(g.cell * 0.34, 0);
  ctx.lineTo(-g.cell * 0.22, g.cell * 0.20);
  ctx.lineTo(-g.cell * 0.22, -g.cell * 0.20);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMinimap(ctx, S) {
  const x0 = VIEW.sideX + 16;
  const y0 = 138;
  const w = VIEW.sideW - 32;
  const cell = Math.min(w / S.maze.cols, 300 / S.maze.rows);
  const mw = cell * S.maze.cols;
  const mh = cell * S.maze.rows;
  const ox = x0 + (w - mw) / 2;
  panel(ctx, VIEW.sideX, 88, VIEW.sideW, 368);
  ctx.fillStyle = INK;
  ctx.font = "bold 16px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText("CARTOGRAPHER'S MAP", x0, 112);
  ctx.fillStyle = DIM;
  ctx.font = "italic 12.5px Georgia, serif";
  ctx.fillText("inked as you walk — blank parchment is unexplored", x0, 132 - 14 + 14);
  ctx.fillStyle = "#0a0e1a";
  ctx.fillRect(ox - 4, y0 + 14, mw + 8, mh + 8);
  for (const cellObj of S.maze.cells) {
    const x = ox + cellObj.x * cell;
    const y = y0 + 18 + cellObj.y * cell;
    if (!S.revealed.has(cellObj)) {
      ctx.fillStyle = "#11172a";
      ctx.fillRect(x, y, cell, cell);
      continue;
    }
    ctx.fillStyle = S.visited.has(cellObj) ? "#3d4c7d" : "#27335a";
    ctx.fillRect(x, y, cell, cell);
    ctx.strokeStyle = "#aebadd";
    ctx.lineWidth = Math.max(1, cell * 0.16);
    ctx.beginPath();
    if (cellObj.walls.n) { ctx.moveTo(x, y); ctx.lineTo(x + cell, y); }
    if (cellObj.walls.w) { ctx.moveTo(x, y); ctx.lineTo(x, y + cell); }
    if (cellObj.x === S.maze.cols - 1 && cellObj.walls.e) { ctx.moveTo(x + cell, y); ctx.lineTo(x + cell, y + cell); }
    if (cellObj.y === S.maze.rows - 1 && cellObj.walls.s) { ctx.moveTo(x, y + cell); ctx.lineTo(x + cell, y + cell); }
    ctx.stroke();
  }
  const dot = (cellObj, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (cellObj.x + 0.5) * cell, y0 + 18 + (cellObj.y + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const seal of S.seals) if (!seal.taken && S.revealed.has(seal.cell)) dot(seal.cell, GOLD, Math.max(2.5, cell * 0.24));
  if (S.revealed.has(S.exit) || S.compassUntil > performance.now()) dot(S.exit, TEAL, Math.max(3, cell * 0.30));
  for (const shade of S.shades) {
    const c = S.maze.at(Math.floor(shade.px), Math.floor(shade.py));
    if (c && S.revealed.has(c)) dot(c, VIOLET, Math.max(2.5, cell * 0.24));
  }
  const pc = S.maze.at(Math.floor(S.player.px), Math.floor(S.player.py));
  if (pc) {
    dot(pc, "#ffb84e", Math.max(3.5, cell * 0.32));
    ctx.strokeStyle = "#fff3d6";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ox + (pc.x + 0.5) * cell, y0 + 18 + (pc.y + 0.5) * cell, Math.max(5, cell * 0.45), 0, Math.PI * 2);
    ctx.stroke();
  }
  const pct = Math.round((S.revealed.size / S.maze.cells.length) * 100);
  ctx.fillStyle = DIM;
  ctx.font = "13px Verdana, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`charted ${pct}% of depth ${S.depth}`, x0, y0 + 18 + mh + 26);
  ctx.fillStyle = TEAL;
  ctx.textAlign = "right";
  ctx.fillText("● exit", x0 + w, y0 + 18 + mh + 26);
  ctx.fillStyle = GOLD;
  ctx.fillText("● seal   ", x0 + w - 52, y0 + 18 + mh + 26);
}

function statBox(ctx, x, y, w, label, value, color = INK) {
  panel(ctx, x, y, w, 62, "#141a2c", "#2c3550");
  ctx.fillStyle = DIM;
  ctx.font = "bold 11px Verdana, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(label, x + 12, y + 18);
  ctx.fillStyle = color;
  ctx.font = "bold 25px Verdana, sans-serif";
  ctx.fillText(value, x + 12, y + 44);
}

function drawSidebar(ctx, S, now) {
  drawMinimap(ctx, S);
  const x = VIEW.sideX;
  statBox(ctx, x, 468, 172, "⏱ RUN TIME", formatTime(S.elapsed), "#ffd97a");
  statBox(ctx, x + 188, 468, 172, "👣 STEPS", String(S.steps));
  statBox(ctx, x, 542, 172, "DEPTH", `${S.depth} / ∞`);
  // Seals box with drawn medallions.
  panel(ctx, x + 188, 542, 172, 62);
  ctx.fillStyle = DIM;
  ctx.font = "bold 11px Verdana, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("BRASS SEALS", x + 200, 560);
  for (let i = 0; i < S.sealsNeeded; i++) {
    const sx = x + 210 + i * 32;
    if (i < S.sealsHeld) drawSeal(ctx, sx, 584, 13, now, true);
    else {
      ctx.strokeStyle = "#54638c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, 584, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#54638c";
      ctx.font = "13px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("✦", sx, 585);
    }
  }
  ctx.fillStyle = S.sealsHeld >= S.sealsNeeded ? TEAL : DIM;
  ctx.font = "bold 11.5px Verdana, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(S.sealsHeld >= S.sealsNeeded ? "gate open!" : `${S.sealsHeld} of ${S.sealsNeeded}`, x + 204 + S.sealsNeeded * 32, 585);
  // Lantern oil bar.
  panel(ctx, x, 616, VIEW.sideW, 44);
  ctx.fillStyle = DIM;
  ctx.font = "bold 11px Verdana, sans-serif";
  ctx.fillText("LANTERN OIL — hold SHIFT to sprint", x + 12, 632);
  roundRect(ctx, x + 12, 642, VIEW.sideW - 24, 10, 5);
  ctx.fillStyle = "#232c47";
  ctx.fill();
  roundRect(ctx, x + 12, 642, Math.max(0, (VIEW.sideW - 24) * S.oil), 10, 5);
  ctx.fillStyle = S.oil > 0.25 ? "#e08a3c" : "#e05252";
  ctx.fill();
  // Buttons row.
  S.buttons = [];
  const labels = [
    ["compass", "◎ Compass +3s (C)"],
    ["chalk", "✕ Chalk (Space)"],
    ["restart", "↺ Restart (R)"],
    ["sound", S.muted ? "🔇 Sound (M)" : "🔊 Sound (M)"],
  ];
  labels.forEach(([id, label], i) => {
    const bx = x + (i % 2) * 188;
    const by = 672 + Math.floor(i / 2) * 46;
    const bw = 172;
    const bh = 38;
    const hot = S.hoverButton === id;
    panel(ctx, bx, by, bw, bh, hot ? "#22304f" : "#182038", hot ? GOLD : "#33406b");
    ctx.fillStyle = INK;
    ctx.font = "bold 13.5px Verdana, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(label, bx + bw / 2, by + bh / 2 + 1);
    S.buttons.push({ id, x: bx, y: by, w: bw, h: bh });
  });
  ctx.fillStyle = DIM;
  ctx.font = "12.5px Verdana, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("WASD / arrows move · click a corridor to walk there", x, 672 + 104);
}

function drawBanner(ctx, S) {
  if (!S.banner || performance.now() > S.banner.until) return;
  const text = S.banner.text;
  ctx.font = "bold 19px Georgia, serif";
  const w = ctx.measureText(text).width + 44;
  const x = VIEW.mazeX + (VIEW.mazeW - w) / 2;
  panel(ctx, x, 100, w, 40, "rgba(16,22,42,0.92)", GOLD);
  ctx.fillStyle = "#ffd97a";
  ctx.textAlign = "center";
  ctx.fillText(text, x + w / 2, 121);
}

function drawTitle(ctx, S, now) {
  ctx.fillStyle = "rgba(7,10,18,0.72)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const x = 290, y = 118, w = 700, h = 560;
  panel(ctx, x, y, w, h, "#121830", GOLD);
  ctx.textAlign = "center";
  ctx.fillStyle = GOLD;
  ctx.font = "30px Georgia, serif";
  ctx.fillText("✦  ✦  ✦", x + w / 2, y + 52);
  ctx.fillStyle = INK;
  ctx.font = "bold 46px Georgia, serif";
  ctx.fillText("THE SUNKEN", x + w / 2, y + 108);
  ctx.fillText("CARTOGRAPHER", x + w / 2, y + 158);
  ctx.fillStyle = DIM;
  ctx.font = "italic 17px Georgia, serif";
  ctx.fillText("Beneath the drowned city, the maze redraws itself each night.", x + w / 2, y + 196);
  ctx.fillText("Chart it by lantern light. Gather every brass seal to unchain", x + w / 2, y + 222);
  ctx.fillText("the exit gate — and do not let the shade touch you.", x + w / 2, y + 248);
  ctx.textAlign = "left";
  ctx.fillStyle = INK;
  ctx.font = "16.5px Verdana, sans-serif";
  const lines = [
    ["WASD / ←↑↓→", "walk the corridors"],
    ["Mouse click", "walk to a corridor you can see"],
    ["SHIFT", "sprint (burns lantern oil)"],
    ["SPACE / right-click", "drop a chalk cross at a turning"],
    ["C", "compass pulse toward the exit (+3s)"],
    ["P / R", "pause / restart the run"],
  ];
  lines.forEach(([key, what], i) => {
    ctx.fillStyle = GOLD;
    ctx.font = "bold 15px Verdana, sans-serif";
    ctx.fillText(key, x + 92, y + 296 + i * 30);
    ctx.fillStyle = INK;
    ctx.font = "15px Verdana, sans-serif";
    ctx.fillText(what, x + 330, y + 296 + i * 30);
  });
  const bw = 340, bh = 58, bx = x + (w - bw) / 2, by = y + h - 88;
  const hot = S.hoverButton === "begin";
  panel(ctx, bx, by, bw, bh, hot ? "#2a6b52" : "#1d4d3a", TEAL);
  ctx.fillStyle = "#eafff5";
  ctx.font = "bold 21px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("BEGIN THE DESCENT ▸", bx + bw / 2, by + bh / 2 + 1);
  S.buttons = [{ id: "begin", x: bx, y: by, w: bw, h: bh }];
  void now;
}

function drawDepthClear(ctx, S) {
  ctx.fillStyle = "rgba(7,10,18,0.66)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const x = 390, y = 192, w = 500, h = 408;
  panel(ctx, x, y, w, h, "#121830", TEAL);
  ctx.textAlign = "center";
  ctx.fillStyle = TEAL;
  ctx.font = "bold 38px Georgia, serif";
  ctx.fillText(`DEPTH ${S.depth} CHARTED!`, x + w / 2, y + 66);
  ctx.fillStyle = DIM;
  ctx.font = "italic 16px Georgia, serif";
  ctx.fillText("the gate sighs open — the stairs wind deeper", x + w / 2, y + 100);
  ctx.fillStyle = INK;
  ctx.font = "19px Verdana, sans-serif";
  const rows = [
    ["Run time", formatTime(S.elapsed)],
    ["Steps taken", String(S.steps)],
    ["Map charted", `${Math.round((S.revealed.size / S.maze.cells.length) * 100)}%`],
    ["Shade touches", String(S.touches)],
    ["Best depth", String(Math.max(S.bestDepth, S.depth))],
  ];
  rows.forEach(([k, v], i) => {
    ctx.textAlign = "left";
    ctx.fillStyle = DIM;
    ctx.fillText(k, x + 90, y + 150 + i * 34);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffd97a";
    ctx.font = "bold 19px Verdana, sans-serif";
    ctx.fillText(v, x + w - 90, y + 150 + i * 34);
    ctx.font = "19px Verdana, sans-serif";
  });
  const bw = 330, bh = 56, bx = x + (w - bw) / 2, by = y + h - 80;
  const hot = S.hoverButton === "descend";
  panel(ctx, bx, by, bw, bh, hot ? "#2a6b52" : "#1d4d3a", TEAL);
  ctx.fillStyle = "#eafff5";
  ctx.font = "bold 20px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(`DESCEND TO DEPTH ${S.depth + 1} ▸`, bx + bw / 2, by + bh / 2 + 1);
  S.buttons = [{ id: "descend", x: bx, y: by, w: bw, h: bh }];
}

export function drawScene(ctx, S) {
  const now = performance.now();
  const g = mazeGeometry(S);
  S.geometry = g;
  drawHeader(ctx, S);
  drawMazeFloor(ctx, S, g);
  drawClickPath(ctx, S, g);
  drawPickups(ctx, S, g, now);
  drawExitGate(ctx, S, g, now);
  drawWalls(ctx, S, g);
  for (const shade of S.shades) drawShade(ctx, shade, g, now);
  drawPlayer(ctx, S, g, now);
  drawCompass(ctx, S, g, now);
  drawSidebar(ctx, S, now);
  drawBanner(ctx, S);
  if (S.mode === "title") drawTitle(ctx, S, now);
  if (S.mode === "clear") drawDepthClear(ctx, S);
}
