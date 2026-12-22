import { WORLD_SIZE, BUILDINGS, GOODS } from './data.js';
import { getRankForXp, getUnlockedBounds, getBuildingLevel, getProductionDurationMs } from './state.js';

export const TILE_W = 52;
export const TILE_H = 26;

export function gridToScreen(gx, gy, cam) {
  const isoX = (gx - gy) * (TILE_W / 2);
  const isoY = (gx + gy) * (TILE_H / 2);
  return {
    x: isoX * cam.zoom + cam.x,
    y: isoY * cam.zoom + cam.y
  };
}

export function screenToGrid(sx, sy, cam) {
  const isoX = (sx - cam.x) / cam.zoom;
  const isoY = (sy - cam.y) / cam.zoom;
  const gx = (isoX / (TILE_W / 2) + isoY / (TILE_H / 2)) / 2;
  const gy = (isoY / (TILE_H / 2) - isoX / (TILE_W / 2)) / 2;
  return { x: Math.floor(gx), y: Math.floor(gy) };
}

function hash2d(x, y) {
  let n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function drawIsoDiamond(ctx, cx, cy, w, h, fill, stroke = null, lineWidth = 1) {
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + w / 2, cy + h / 2);
  ctx.lineTo(cx, cy + h);
  ctx.lineTo(cx - w / 2, cy + h / 2);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawIsoBox(ctx, cx, cy, w, h, height, topColor, leftColor, rightColor, stroke = 'rgba(30,20,10,0.35)') {
  // cy is the top vertex of the ground diamond
  const topY = cy - height;

  // Left face
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, topY + h / 2);
  ctx.lineTo(cx, topY + h);
  ctx.lineTo(cx, cy + h);
  ctx.lineTo(cx - w / 2, cy + h / 2);
  ctx.closePath();
  ctx.fillStyle = leftColor;
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 0.8; ctx.stroke(); }

  // Right face
  ctx.beginPath();
  ctx.moveTo(cx + w / 2, topY + h / 2);
  ctx.lineTo(cx, topY + h);
  ctx.lineTo(cx, cy + h);
  ctx.lineTo(cx + w / 2, cy + h / 2);
  ctx.closePath();
  ctx.fillStyle = rightColor;
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 0.8; ctx.stroke(); }

  // Top face
  drawIsoDiamond(ctx, cx, topY, w, h, topColor, stroke, 0.8);
}

function drawPitchedRoof(ctx, cx, cy, w, h, wallH, roofH, colorLeft, colorRight) {
  const baseY = cy - wallH;
  const peakY = baseY + h / 2 - roofH;

  // Left roof slope
  ctx.beginPath();
  ctx.moveTo(cx, peakY);
  ctx.lineTo(cx - w / 2, baseY + h / 2);
  ctx.lineTo(cx, baseY + h);
  ctx.closePath();
  ctx.fillStyle = colorLeft;
  ctx.fill();
  ctx.strokeStyle = 'rgba(35,20,10,0.4)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Right roof slope
  ctx.beginPath();
  ctx.moveTo(cx, peakY);
  ctx.lineTo(cx + w / 2, baseY + h / 2);
  ctx.lineTo(cx, baseY + h);
  ctx.closePath();
  ctx.fillStyle = colorRight;
  ctx.fill();
  ctx.stroke();

  // Back roof slope (visible cap)
  ctx.beginPath();
  ctx.moveTo(cx, peakY);
  ctx.lineTo(cx - w / 2, baseY + h / 2);
  ctx.lineTo(cx, baseY);
  ctx.lineTo(cx + w / 2, baseY + h / 2);
  ctx.closePath();
  ctx.fillStyle = colorLeft;
  ctx.fill();
}

function drawPineTree(ctx, cx, cy, scale, dark = false) {
  const s = scale;
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(cx + 3 * s, cy + 2 * s, 9 * s, 4.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Trunk
  ctx.fillStyle = '#5c3a21';
  ctx.fillRect(cx - 2 * s, cy - 6 * s, 4 * s, 8 * s);

  // Foliage tiers
  const c1 = dark ? '#244221' : '#2f5d29';
  const c2 = dark ? '#2d5228' : '#3d7434';
  const c3 = dark ? '#376230' : '#4d8c41';

  const drawCone = (yOff, rad, h, col) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy - yOff - h);
    ctx.lineTo(cx - rad, cy - yOff);
    ctx.lineTo(cx + rad, cy - yOff);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
  };

  drawCone(4 * s, 10 * s, 12 * s, c1);
  drawCone(10 * s, 8 * s, 11 * s, c2);
  drawCone(16 * s, 5.5 * s, 9 * s, c3);
}

function drawFlag(ctx, x, y, scale, time, color = '#b82424') {
  const s = scale;
  ctx.strokeStyle = '#4a3520';
  ctx.lineWidth = Math.max(1, 1.5 * s);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 16 * s);
  ctx.stroke();

  const wave = Math.sin(time * 0.005 + x * 0.1) * 2 * s;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - 16 * s);
  ctx.lineTo(x + 11 * s, y - 13 * s + wave);
  ctx.lineTo(x, y - 9 * s);
  ctx.closePath();
  ctx.fill();
}

export function renderCastle(ctx, canvasWidth, canvasHeight, state, cam, uiState, now) {
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);

  // Deep forest parchment backdrop
  ctx.fillStyle = '#263820';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  const rank = getRankForXp(state.xp);
  const bounds = getUnlockedBounds(rank);
  const z = cam.zoom;
  const tw = TILE_W * z;
  const th = TILE_H * z;

  // Build quick lookup for walls & palisades
  const wallSet = new Set();
  for (const b of state.buildings) {
    if (b.type === 'mauer' || b.type === 'palisade') wallSet.add(`${b.x},${b.y}`);
  }

  // 1. Draw terrain tiles with viewport culling
  const showGrid = Boolean(uiState.buildModeType || uiState.movingUid);

  for (let gx = 0; gx < WORLD_SIZE; gx++) {
    for (let gy = 0; gy < WORLD_SIZE; gy++) {
      const p = gridToScreen(gx, gy, cam);
      if (p.x + tw < -40 || p.x - tw > canvasWidth + 40 || p.y + th < -40 || p.y - th > canvasHeight + 40) {
        continue;
      }

      const unlocked = gx >= bounds.min && gx <= bounds.max && gy >= bounds.min && gy <= bounds.max;
      const n = hash2d(gx, gy);

      let fill;
      if (unlocked) {
        // Warm Stronghold meadow tones
        const g = Math.floor(138 + n * 16);
        const r = Math.floor(108 + n * 14);
        const b = Math.floor(66 + n * 10);
        fill = `rgb(${r},${g},${b})`;
      } else {
        // Darker outer woodland
        const g = Math.floor(88 + n * 12);
        const r = Math.floor(62 + n * 10);
        const b = Math.floor(46 + n * 8);
        fill = `rgb(${r},${g},${b})`;
      }

      const stroke = unlocked
        ? (showGrid ? 'rgba(255, 240, 195, 0.28)' : 'rgba(60, 75, 35, 0.14)')
        : 'rgba(25, 38, 18, 0.18)';

      drawIsoDiamond(ctx, p.x, p.y, tw, th, fill, stroke, showGrid ? 1 : 0.6);

      // Border highlight on outer edge of unlocked territory
      if (unlocked && (gx === bounds.min || gx === bounds.max || gy === bounds.min || gy === bounds.max)) {
        drawIsoDiamond(ctx, p.x, p.y, tw, th, 'rgba(218, 184, 108, 0.08)', 'rgba(218, 184, 108, 0.25)', 0.9);
      }
    }
  }

  // 2. Collect renderables (outer forest trees + placed buildings) sorted by depth (gx + gy)
  const renderQueue = [];

  // Deterministic trees outside unlocked bounds
  for (let gx = 0; gx < WORLD_SIZE; gx++) {
    for (let gy = 0; gy < WORLD_SIZE; gy++) {
      const unlocked = gx >= bounds.min && gx <= bounds.max && gy >= bounds.min && gy <= bounds.max;
      if (unlocked) continue;
      if (hash2d(gx * 3, gy * 3) > 0.62) {
        const p = gridToScreen(gx, gy, cam);
        if (p.x < -50 || p.x > canvasWidth + 50 || p.y < -50 || p.y > canvasHeight + 50) continue;
        renderQueue.push({ kind: 'forestTree', depth: gx + gy, x: p.x, y: p.y + th / 2 });
      }
    }
  }

  for (const b of state.buildings) {
    if (b.uid === uiState.movingUid) continue;
    const def = BUILDINGS[b.type];
    if (!def) continue;
    renderQueue.push({
      kind: 'building',
      depth: b.x + b.y + def.size - 0.5,
      building: b,
      def
    });
  }

  renderQueue.sort((a, b) => a.depth - b.depth);

  // 3. Render sorted objects
  for (const item of renderQueue) {
    if (item.kind === 'forestTree') {
      drawPineTree(ctx, item.x, item.y, z * 0.9, true);
    } else {
      drawBuilding(ctx, item.building, item.def, state, cam, wallSet, uiState.selectedUid === item.building.uid, now);
    }
  }

  // 4. Placement / Move preview
  if (uiState.preview && (uiState.buildModeType || uiState.movingUid)) {
    const type = uiState.buildModeType || state.buildings.find((b) => b.uid === uiState.movingUid)?.type;
    const def = BUILDINGS[type];
    if (def) {
      const { x, y, valid } = uiState.preview;
      const p = gridToScreen(x, y, cam);
      const fw = tw * def.size;
      const fh = th * def.size;
      drawIsoDiamond(
        ctx,
        p.x,
        p.y,
        fw,
        fh,
        valid ? 'rgba(82, 210, 96, 0.38)' : 'rgba(220, 62, 52, 0.42)',
        valid ? '#9effa8' : '#ff9992',
        2
      );
    }
  }

  // 5. Floating Hay-Day harvest bubbles (drawn on top so always clearly tappable)
  for (const b of state.buildings) {
    const def = BUILDINGS[b.type];
    if (!def) continue;
    let good = null;
    let totalAmt = 0;

    if (def.productionMode === 'queue' && b.readyItems && b.readyItems.length > 0) {
      good = GOODS[b.readyItems[0].output];
      totalAmt = b.readyItems.reduce((s, it) => s + it.amount, 0);
    } else if (b.readyCount > 0 && def.production) {
      good = GOODS[def.production.output];
      totalAmt = def.production.amount * b.readyCount;
    }
    if (!good) continue;

    const p = gridToScreen(b.x, b.y, cam);
    const cx = p.x;
    const cy = p.y + (th * def.size) / 2 - 34 * z + Math.sin(now * 0.005 + b.uid) * 4 * z;
    const r = Math.max(15, 16 * z);

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#fff5d6';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#c88d22';
    ctx.stroke();

    ctx.font = `${Math.round(r * 1.1)}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(good.icon, cx, cy + 1);

    if (totalAmt > 1) {
      ctx.fillStyle = '#8f2424';
      ctx.beginPath();
      ctx.arc(cx + r * 0.72, cy + r * 0.62, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff8e8';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText(String(totalAmt), cx + r * 0.72, cy + r * 0.64);
    }
    ctx.restore();
  }

  // 6. Optional Building Labels (🏷️) & Idle Queue Indicators (💤)
  if (uiState.showLabels) {
    ctx.save();
    for (const b of state.buildings) {
      const def = BUILDINGS[b.type];
      if (!def || def.isWall || b.type === 'weg' || b.type === 'baum' || b.type === 'fahne') continue;
      const p = gridToScreen(b.x, b.y, cam);
      const cx = p.x;
      const cy = p.y + th * def.size + 4;
      const lv = getBuildingLevel(state, b.type);
      const isIdleQueue =
        def.productionMode === 'queue' &&
        (!b.queue || b.queue.length === 0) &&
        (!b.readyItems || b.readyItems.length === 0);
      const label = `${def.name}${def.activityId ? ` Lv.${lv}` : ''}${isIdleQueue ? ' 💤' : ''}`;

      ctx.font = 'bold 10px Georgia, serif';
      const w = ctx.measureText(label).width + 10;
      ctx.fillStyle = 'rgba(35, 24, 15, 0.82)';
      ctx.fillRect(cx - w / 2, cy - 8, w, 15);
      ctx.strokeStyle = 'rgba(224, 173, 56, 0.55)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(cx - w / 2, cy - 8, w, 15);
      ctx.fillStyle = '#fcebc8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, cy);
    }
    ctx.restore();
  }
}

function drawBuilding(ctx, b, def, state, cam, wallSet, isSelected, now) {
  const z = cam.zoom;
  const tw = TILE_W * z;
  const th = TILE_H * z;
  const p = gridToScreen(b.x, b.y, cam);
  const fw = tw * def.size;
  const fh = th * def.size;
  const cx = p.x;
  const cy = p.y;

  // Selection highlight
  if (isSelected) {
    drawIsoDiamond(ctx, cx, cy, fw, fh, 'rgba(255, 224, 118, 0.28)', '#ffe066', 2);
  }

  const lv = getBuildingLevel(state, b.type);

  switch (b.type) {
    case 'weg': {
      drawIsoDiamond(ctx, cx, cy, tw, th, '#b6a385', '#8f7d63', 0.8);
      break;
    }
    case 'baum': {
      drawPineTree(ctx, cx, cy + th / 2, z * 1.05, false);
      break;
    }
    case 'fahne': {
      drawIsoBox(ctx, cx, cy + th * 0.25, tw * 0.35, th * 0.35, 5 * z, '#9e9688', '#7e776b', '#696257');
      drawFlag(ctx, cx, cy + th * 0.4, z * 1.25, now, '#b82424');
      break;
    }
    case 'palisade': {
      const h = 15 * z;
      drawIsoBox(ctx, cx, cy, tw * 0.78, th * 0.78, h, '#9e6f40', '#7a522c', '#5e3e1f');
      const hasAdj =
        wallSet.has(`${b.x},${b.y - 1}`) ||
        wallSet.has(`${b.x},${b.y + 1}`) ||
        wallSet.has(`${b.x - 1},${b.y}`) ||
        wallSet.has(`${b.x + 1},${b.y}`);
      if (hasAdj) {
        drawIsoBox(ctx, cx, cy, tw * 0.94, th * 0.94, h * 0.75, '#8f6338', '#6e4926', '#54371b', null);
      }
      break;
    }
    case 'vorratslager': {
      drawIsoDiamond(ctx, cx, cy, fw, fh, '#8f7d62', '#665843', 1.2);
      // Stacked logs & stone blocks
      drawIsoBox(ctx, cx - fw * 0.16, cy + fh * 0.2, fw * 0.34, fh * 0.34, 10 * z, '#b0844e', '#8a6437', '#6e4f2a');
      drawIsoBox(ctx, cx + fw * 0.16, cy + fh * 0.25, fw * 0.32, fh * 0.32, 12 * z, '#b5ada0', '#8f887d', '#736d64');
      break;
    }
    case 'mauer': {
      const h = 18 * z;
      // Base stone block
      drawIsoBox(ctx, cx, cy, tw * 0.86, th * 0.86, h, '#b5ada0', '#8d867a', '#736d62');
      // Auto-connect bridges to adjacent walls
      const hasN = wallSet.has(`${b.x},${b.y - 1}`);
      const hasS = wallSet.has(`${b.x},${b.y + 1}`);
      const hasW = wallSet.has(`${b.x - 1},${b.y}`);
      const hasE = wallSet.has(`${b.x + 1},${b.y}`);
      if (hasN || hasS || hasW || hasE) {
        drawIsoBox(ctx, cx, cy, tw * 0.98, th * 0.98, h * 0.82, '#ada597', '#867f73', '#6d675c', null);
      }
      // Crenellation merlon
      drawIsoBox(ctx, cx, cy - h + th * 0.15, tw * 0.34, th * 0.34, 4 * z, '#c9c1b4', '#9a9387', '#7d776c');
      break;
    }
    case 'bergfried': {
      const baseH = (32 + Math.min(lv - 1, 5) * 4) * z;
      drawIsoDiamond(ctx, cx, cy, fw, fh, '#968c7a', '#6e6658', 1);
      drawIsoBox(ctx, cx, cy + fh * 0.08, fw * 0.78, fh * 0.78, baseH, '#bfb6a6', '#948b7c', '#7a7265');
      // Upper keep tower
      drawIsoBox(ctx, cx, cy - baseH + fh * 0.22, fw * 0.44, fh * 0.44, 22 * z, '#cfc7b8', '#a39a8b', '#877f72');
      // Corner turrets
      const tOffX = fw * 0.28;
      const tOffY = fh * 0.28;
      drawIsoBox(ctx, cx - tOffX, cy + fh * 0.22, fw * 0.18, fh * 0.18, baseH + 8 * z, '#cbc3b4', '#9e9586', '#80786c');
      drawIsoBox(ctx, cx + tOffX, cy + fh * 0.22, fw * 0.18, fh * 0.18, baseH + 8 * z, '#cbc3b4', '#9e9586', '#80786c');
      // Wooden gate
      ctx.fillStyle = '#4f3018';
      ctx.beginPath();
      ctx.arc(cx + fw * 0.16, cy + fh * 0.74, 6 * z, Math.PI, 0);
      ctx.lineTo(cx + fw * 0.16 + 6 * z, cy + fh * 0.84);
      ctx.lineTo(cx + fw * 0.16 - 6 * z, cy + fh * 0.84);
      ctx.closePath();
      ctx.fill();
      // Royal Banner
      drawFlag(ctx, cx, cy - baseH - 20 * z + fh * 0.38, z * 1.35, now, '#b82424');
      break;
    }
    case 'kornspeicher': {
      drawIsoDiamond(ctx, cx, cy, fw, fh, '#8f7e60', '#695c45', 1);
      drawIsoBox(ctx, cx, cy + fh * 0.12, fw * 0.72, fh * 0.72, 18 * z, '#b08654', '#8e693d', '#73532e');
      drawPitchedRoof(ctx, cx, cy + fh * 0.12, fw * 0.78, fh * 0.78, 18 * z, 20 * z, '#8c4329', '#6e321d');
      break;
    }
    case 'huette': {
      drawIsoBox(ctx, cx, cy + fh * 0.12, fw * 0.72, fh * 0.72, 14 * z, '#d9ccb2', '#c4b496', '#a8987b');
      drawPitchedRoof(ctx, cx, cy + fh * 0.12, fw * 0.78, fh * 0.78, 14 * z, 15 * z, '#a64d2b', '#82391e');
      break;
    }
    case 'weizenfarm': {
      drawIsoDiamond(ctx, cx, cy, fw, fh, '#c9a648', '#8f7228', 1);
      // Wheat rows
      ctx.strokeStyle = '#e6c865';
      ctx.lineWidth = Math.max(1, 2 * z);
      for (let i = 1; i <= 4; i++) {
        const t = i / 5;
        ctx.beginPath();
        ctx.moveTo(cx - fw * 0.42 + fw * 0.42 * t, cy + fh * 0.42 + fh * 0.42 * t - fh * 0.18);
        ctx.lineTo(cx + fw * 0.42 * t, cy + fh * 0.42 * t + fh * 0.08);
        ctx.stroke();
      }
      // Small barn shed
      drawIsoBox(ctx, cx - fw * 0.14, cy + fh * 0.08, fw * 0.34, fh * 0.34, 10 * z, '#c4a478', '#9e8056', '#7d6340');
      drawPitchedRoof(ctx, cx - fw * 0.14, cy + fh * 0.08, fw * 0.38, fh * 0.38, 10 * z, 9 * z, '#9e4727', '#78331a');
      break;
    }
    case 'obstgarten': {
      drawIsoDiamond(ctx, cx, cy, fw, fh, '#6f9c4b', '#527836', 1);
      const offsets = [[-0.18, 0.36], [0.16, 0.36], [0, 0.62]];
      for (const [ox, oy] of offsets) {
        const tx = cx + fw * ox;
        const ty = cy + fh * oy;
        ctx.fillStyle = '#5c3a21';
        ctx.fillRect(tx - 2 * z, ty - 8 * z, 4 * z, 9 * z);
        ctx.fillStyle = '#3d7d34';
        ctx.beginPath();
        ctx.arc(tx, ty - 12 * z, 9 * z, 0, Math.PI * 2);
        ctx.fill();
        // Red apples
        ctx.fillStyle = '#d9362b';
        ctx.beginPath();
        ctx.arc(tx - 3 * z, ty - 13 * z, 1.8 * z, 0, Math.PI * 2);
        ctx.arc(tx + 3 * z, ty - 10 * z, 1.8 * z, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'muehle': {
      drawIsoBox(ctx, cx, cy + fh * 0.14, fw * 0.54, fh * 0.54, 28 * z, '#cfc5b4', '#a89d8c', '#8a8070');
      drawPitchedRoof(ctx, cx, cy + fh * 0.14, fw * 0.6, fh * 0.6, 28 * z, 14 * z, '#854629', '#66331c');
      // Rotating windmill sails
      const hubX = cx + fw * 0.12;
      const hubY = cy - 12 * z + fh * 0.35;
      const angle = (now * 0.0018) % (Math.PI * 2);
      ctx.save();
      ctx.translate(hubX, hubY);
      ctx.rotate(angle);
      ctx.strokeStyle = '#f2e4c9';
      ctx.lineWidth = Math.max(1.5, 2.5 * z);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -18 * z);
        ctx.stroke();
        ctx.fillStyle = 'rgba(245, 232, 200, 0.85)';
        ctx.fillRect(1.5 * z, -17 * z, 4.5 * z, 11 * z);
      }
      ctx.restore();
      break;
    }
    case 'baeckerei': {
      drawIsoBox(ctx, cx, cy + fh * 0.12, fw * 0.74, fh * 0.74, 17 * z, '#e0d3bc', '#c7b89d', '#ab9c82');
      drawPitchedRoof(ctx, cx, cy + fh * 0.12, fw * 0.8, fh * 0.8, 17 * z, 16 * z, '#b54c2a', '#8c371c');
      // Chimney + smoke puff
      drawIsoBox(ctx, cx + fw * 0.14, cy - 16 * z + fh * 0.25, fw * 0.14, fh * 0.14, 10 * z, '#7d756b', '#635c54', '#4f4942');
      const puffY = ((now * 0.015) % 16) * z;
      ctx.fillStyle = `rgba(240, 238, 232, ${0.55 - puffY / (32 * z)})`;
      ctx.beginPath();
      ctx.arc(cx + fw * 0.14, cy - 28 * z + fh * 0.25 - puffY, 4.5 * z, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'wachturm':
    case 'eckturm': {
      const h = (b.type === 'eckturm' ? 42 : 34) * z;
      drawIsoBox(ctx, cx, cy + fh * 0.14, fw * 0.64, fh * 0.64, h, '#bfb8ac', '#968f84', '#7a746b');
      drawIsoBox(ctx, cx, cy - h + fh * 0.12, fw * 0.7, fh * 0.7, 5 * z, '#cbc4b8', '#a39c90', '#878177');
      drawFlag(ctx, cx, cy - h - 4 * z + fh * 0.35, z * 1.1, now, '#1f5aa6');
      break;
    }
    case 'torhaus': {
      drawIsoBox(ctx, cx, cy + fh * 0.1, fw * 0.86, fh * 0.86, 28 * z, '#b8b0a2', '#8f887b', '#756f64');
      // Dark archway
      ctx.fillStyle = '#2b2016';
      ctx.beginPath();
      ctx.arc(cx, cy + fh * 0.72, 10 * z, Math.PI, 0);
      ctx.lineTo(cx + 10 * z, cy + fh * 0.86);
      ctx.lineTo(cx - 10 * z, cy + fh * 0.86);
      ctx.closePath();
      ctx.fill();
      drawFlag(ctx, cx, cy - 26 * z + fh * 0.4, z * 1.15, now, '#b82424');
      break;
    }
    case 'bibliothek': {
      drawIsoBox(ctx, cx, cy + fh * 0.12, fw * 0.76, fh * 0.76, 22 * z, '#d6cbb8', '#b8ab96', '#9c8f7b');
      drawPitchedRoof(ctx, cx, cy + fh * 0.12, fw * 0.82, fh * 0.82, 22 * z, 18 * z, '#4a3d73', '#362c57');
      break;
    }
    case 'brunnen': {
      drawIsoDiamond(ctx, cx, cy, fw, fh, '#a89f8d', '#7d7567', 1);
      drawIsoBox(ctx, cx, cy + fh * 0.2, fw * 0.55, fh * 0.55, 8 * z, '#5ba4cf', '#9c9589', '#7d776d');
      break;
    }
    case 'kapelle': {
      drawIsoBox(ctx, cx, cy + fh * 0.12, fw * 0.76, fh * 0.76, 24 * z, '#d6cfc2', '#b3aba0', '#968f85');
      drawPitchedRoof(ctx, cx, cy + fh * 0.12, fw * 0.82, fh * 0.82, 24 * z, 22 * z, '#5a626e', '#434952');
      // Bell tower
      drawIsoBox(ctx, cx, cy - 22 * z + fh * 0.18, fw * 0.24, fh * 0.24, 24 * z, '#dfd8cb', '#bab3a7', '#9e978c');
      break;
    }
    default: {
      // Generic medieval building (kuhweide, kaeserei, hopfenfeld, schenke, marktstand, statue)
      const isField = b.type === 'kuhweide' || b.type === 'hopfenfeld';
      if (isField) {
        drawIsoDiamond(ctx, cx, cy, fw, fh, b.type === 'kuhweide' ? '#6ca147' : '#588a3b', '#446b2c', 1.2);
      } else {
        drawIsoBox(ctx, cx, cy + fh * 0.12, fw * 0.72, fh * 0.72, 18 * z, '#d4c3a3', '#b3a07e', '#948263');
        drawPitchedRoof(ctx, cx, cy + fh * 0.12, fw * 0.78, fh * 0.78, 18 * z, 14 * z, '#9c4d2e', '#78381f');
      }
      ctx.font = `${Math.round(16 * z)}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(def.icon, cx, cy + fh * 0.45 - (isField ? 4 * z : 14 * z));
      break;
    }
  }

  // Subtle production progress bar (works for auto & Hay-Day queue buildings)
  const activeStart =
    def.productionMode === 'queue'
      ? (b.queue && b.queue.length > 0 ? b.queue[0].startedAt : null)
      : (!(b.readyCount > 0) ? b.prodStart : null);
  const activeBaseSec =
    def.productionMode === 'queue' && b.queue && b.queue.length > 0
      ? b.queue[0].baseSeconds
      : null;

  if ((def.production || def.recipes) && activeStart) {
    const dur = getProductionDurationMs(state, b.type, activeBaseSec);
    const pct = Math.min(1, Math.max(0, (now - activeStart) / dur));
    const barW = 28 * z;
    const barH = 4 * z;
    const bx = cx - barW / 2;
    const by = cy + fh * 0.88;
    ctx.fillStyle = 'rgba(20, 14, 8, 0.65)';
    ctx.fillRect(bx, by, barW, barH);
    ctx.fillStyle = '#e8b948';
    ctx.fillRect(bx + 1, by + 1, (barW - 2) * pct, barH - 2);
  }
}
