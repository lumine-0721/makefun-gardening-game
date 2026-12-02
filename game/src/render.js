// Drawing only. The world state, the screen name and the current boon panel go in; pixels come
// out. The 1280x720 field is scaled uniformly to the window and centred. All art is hand-drawn
// with canvas paths: bright daytime sky, rolling hills, soil beds, flowers, gardener, bugs and a
// large, readable HUD. No state is changed here.

import {
  BOONS, CAN, CROPS, FIELD, FONT, GARDEN, GARDENER, HUD, MAX_LIVES,
  PALETTE, SEASON, STAGE, WELL,
} from './config.js';
import { bedBounds } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_BOON = 'boon';
export const SCREEN_OVER = 'over';

function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${size}|${weight || 'normal'}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? weight + ' ' : ''}${size}px ${FONT}`);
    ctx.font = fonts.get(key);
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function drawSky() {
    const gradient = ctx.createLinearGradient(0, 0, 0, HUD.height + 130);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    ctx.fillStyle = PALETTE.sun;
    circle(ctx, 1152, 148, 42);
    ctx.fillStyle = 'rgba(255, 240, 185, 0.32)';
    circle(ctx, 1152, 148, 60);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
    const clouds = [[210, 150, 1], [520, 132, 0.75], [890, 160, 0.9]];
    for (const [x, y, s] of clouds) {
      ellipse(ctx, x, y, 52 * s, 16 * s);
      ellipse(ctx, x - 26 * s, y - 9 * s, 22 * s, 18 * s);
      ellipse(ctx, x + 8 * s, y - 16 * s, 30 * s, 22 * s);
      ellipse(ctx, x + 36 * s, y - 6 * s, 22 * s, 15 * s);
    }

    ctx.fillStyle = PALETTE.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, 165);
    ctx.quadraticCurveTo(180, 112, 360, 162);
    ctx.quadraticCurveTo(560, 214, 760, 156);
    ctx.quadraticCurveTo(980, 100, 1280, 168);
    ctx.lineTo(1280, 260);
    ctx.lineTo(0, 260);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, 186);
    ctx.quadraticCurveTo(240, 150, 480, 196);
    ctx.quadraticCurveTo(760, 242, 1020, 184);
    ctx.quadraticCurveTo(1160, 156, 1280, 190);
    ctx.lineTo(1280, 268);
    ctx.lineTo(0, 268);
    ctx.closePath();
    ctx.fill();

    // A tidy leaf fence along the back of the garden.
    ctx.fillStyle = PALETTE.hedge;
    for (let x = 16; x < FIELD.width; x += 26) {
      circle(ctx, x, 190 + Math.sin(x * 0.09) * 3, 17);
    }
    ctx.fillRect(0, 194, FIELD.width, 12);
  }

  function drawGround() {
    ctx.fillStyle = PALETTE.grass || '#a9cf8a';
    ctx.fillRect(0, 206, FIELD.width, FIELD.height - 206);
    ctx.fillStyle = '#9cc580';
    for (let x = 28; x < FIELD.width; x += 72) {
      ctx.fillRect(x, 220, 3, 10);
      ctx.fillRect(x + 12, 226, 3, 8);
    }

    // Sand-coloured paths between the three bed rows and along the bottom.
    ctx.fillStyle = PALETTE.walkEdge;
    roundRect(ctx, 52, 158, 1176, GARDEN.pathY - 158 + 66, 18);
    ctx.fill();
    ctx.fillStyle = PALETTE.walk;
    roundRect(ctx, 58, 162, 1164, GARDEN.pathY - 162 + 64, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 95, 55, 0.16)';
    ctx.lineWidth = 2;
    for (let x = 76; x < FIELD.width - 40; x += 46) {
      ctx.beginPath();
      ctx.moveTo(x, 174);
      ctx.lineTo(x - 12, GARDEN.pathY + 20);
      ctx.stroke();
    }
  }

  function drawWell() {
    const x = WELL.x;
    const y = WELL.y;
    ctx.fillStyle = 'rgba(70, 55, 35, 0.18)';
    ellipse(ctx, x, y + 30, 56, 14);
    ctx.fillStyle = '#b9b3a2';
    roundRect(ctx, x - 42, y - 6, 84, 38, 8);
    ctx.fill();
    ctx.fillStyle = '#8e887a';
    for (let i = -2; i <= 2; i += 1) {
      ctx.fillRect(x + i * 16 - 5, y - 4, 10, 34);
    }
    ctx.fillStyle = PALETTE.waterDark;
    ellipse(ctx, x, y - 3, 38, 13);
    ctx.fillStyle = PALETTE.water;
    ellipse(ctx, x, y - 4, 32, 9);
    ctx.strokeStyle = '#7b5c3f';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x - 38, y - 10);
    ctx.lineTo(x - 38, y - 62);
    ctx.lineTo(x + 38, y - 62);
    ctx.lineTo(x + 38, y - 10);
    ctx.stroke();
    ctx.fillStyle = '#a8794b';
    ctx.beginPath();
    ctx.moveTo(x - 50, y - 62);
    ctx.lineTo(x, y - 86);
    ctx.lineTo(x + 50, y - 62);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d8a877';
    roundRect(ctx, x - 14, y - 68, 28, 16, 4);
    ctx.fill();
    text('WELL', x, y + 62, 15, PALETTE.muted, 'center', 'bold');
  }

  function drawBed(bed, state, highlighted) {
    const box = bedBounds(bed.index);
    const x = box.x;
    const y = box.y;
    const w = box.width;
    const h = box.height;
    const lift = bed.nudge > 0 ? Math.sin(bed.nudge * 24) * 2 : 0;

    ctx.fillStyle = 'rgba(65, 48, 28, 0.20)';
    roundRect(ctx, x + 4, y + 8, w, h, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.soilEdge;
    roundRect(ctx, x, y + lift, w, h, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.soil;
    roundRect(ctx, x + 7, y + 7 + lift, w - 14, h - 14, 9);
    ctx.fill();
    ctx.fillStyle = PALETTE.soilDark;
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 6; col += 1) {
        ellipse(ctx, x + 20 + col * 24, y + 24 + row * 30 + lift, 4, 2.5);
      }
    }

    if (highlighted) {
      ctx.strokeStyle = '#f2d269';
      ctx.lineWidth = 4;
      roundRect(ctx, x - 3, y - 3 + lift, w + 6, h + 6, 14);
      ctx.stroke();
    }

    // A moisture bar beside the bed: blue fill over a pale trough.
    const barX = x + w - 8;
    const barY = y + 14 + lift;
    const barH = h - 28;
    ctx.fillStyle = PALETTE.moistureBack;
    roundRect(ctx, barX, barY, 11, barH, 5);
    ctx.fill();
    const fillH = Math.max(3, Math.round(barH * Math.min(1, Math.max(0, bed.moisture))));
    ctx.fillStyle = bed.moisture < 0.2 ? '#d17b4c' : PALETTE.moisture;
    roundRect(ctx, barX, barY + barH - fillH, 11, fillH, 5);
    ctx.fill();

    if (bed.planted) drawPlant(bed, x + w / 2, y + h - 24 + lift);
    else {
      ctx.fillStyle = PALETTE.seed;
      ellipse(ctx, x + w / 2 - 10, y + h - 30 + lift, 6, 4);
      ellipse(ctx, x + w / 2 + 12, y + h - 22 + lift, 6, 4);
      text('+', x + w / 2, y + h - 48 + lift, 22, 'rgba(255,255,255,0.75)', 'center', 'bold');
    }

    // A small crop label keeps the six columns distinguishable at contact-sheet size.
    if (bed.planted && !bed.withered) {
      text(CROPS[bed.crop].short.toUpperCase(), x + 12, y + h - 10 + lift, 12, 'rgba(255, 245, 220, 0.86)', 'left', 'bold');
    }
    if (bed.withered) {
      text('WITHERED', x + w / 2, y + h / 2 + 6, 18, '#f7e8d4', 'center', 'bold');
    }
  }

  /** Hand-drawn crop art for each of the four visible stages. */
  function drawPlant(bed, px, py) {
    const crop = CROPS[bed.crop];
    if (bed.withered) {
      ctx.strokeStyle = '#6d5a43';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - 8, py - 32);
      ctx.lineTo(px + 4, py - 52);
      ctx.stroke();
      ctx.fillStyle = '#8a7455';
      ellipse(ctx, px + 8, py - 48, 8, 4);
      return;
    }
    const stage = bed.stage;
    if (stage === STAGE.SEED) {
      ctx.fillStyle = crop.centre;
      ellipse(ctx, px, py - 5, 8, 6);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ellipse(ctx, px - 2, py - 7, 2.5, 2);
      return;
    }
    if (stage === STAGE.SPROUT) {
      ctx.strokeStyle = PALETTE.stem;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px + 2, py - 18, px, py - 30);
      ctx.stroke();
      ctx.fillStyle = PALETTE.leaf;
      ellipse(ctx, px - 12, py - 22, 13, 7);
      ellipse(ctx, px + 12, py - 26, 13, 7);
      ctx.fillStyle = PALETTE.leafDark;
      ellipse(ctx, px - 12, py - 20, 8, 3);
      return;
    }
    if (stage === STAGE.BUD) {
      ctx.strokeStyle = PALETTE.stem;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px - 3, py - 28, px, py - 52);
      ctx.stroke();
      ctx.fillStyle = PALETTE.leaf;
      ellipse(ctx, px - 16, py - 30, 15, 8);
      ellipse(ctx, px + 16, py - 40, 15, 8);
      ctx.fillStyle = crop.bud;
      ellipse(ctx, px, py - 56, 11, 15);
      ctx.fillStyle = PALETTE.leafDark;
      ellipse(ctx, px, py - 68, 9, 5);
      return;
    }
    // Bloom: a large, clearly readable flower head with layered petals.
    const flash = bed.bloomFlash > 0 ? 1 + bed.bloomFlash * 0.12 : 1;
    ctx.strokeStyle = PALETTE.stem;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px - 4, py - 32, px, py - 58);
    ctx.stroke();
    ctx.fillStyle = PALETTE.leaf;
    ellipse(ctx, px - 18, py - 32, 17, 9);
    ellipse(ctx, px + 18, py - 42, 17, 9);
    const hx = px;
    const hy = py - 66;
    ctx.fillStyle = crop.petal;
    if (crop.name === 'LAVENDER') {
      for (let i = 0; i < 6; i += 1) {
        ellipse(ctx, hx + (i - 2.5) * 8 * flash, hy + (i % 2) * 12, 8 * flash, 14 * flash);
      }
    } else if (crop.name === 'DAISY') {
      for (let i = 0; i < 8; i += 1) {
        const angle = (i / 8) * Math.PI * 2;
        ellipse(ctx, hx + Math.cos(angle) * 19 * flash, hy + Math.sin(angle) * 19 * flash, 10 * flash, 6 * flash);
      }
    } else {
      for (let i = 0; i < 6; i += 1) {
        const angle = (i / 6) * Math.PI * 2;
        ellipse(ctx, hx + Math.cos(angle) * 15 * flash, hy + Math.sin(angle) * 15 * flash, 12 * flash, 10 * flash);
      }
    }
    ctx.fillStyle = crop.centre;
    circle(ctx, hx, hy, 12 * flash);
    ctx.fillStyle = crop.name === 'DAISY' ? '#fff2b0' : '#f7d98a';
    circle(ctx, hx - 3, hy - 3, 4);
  }

  function drawAphids(state) {
    for (const aphid of state.aphids) {
      if (!aphid.active) continue;
      ctx.save();
      ctx.translate(aphid.x, aphid.y);
      ctx.fillStyle = PALETTE.aphidDark;
      ellipse(ctx, 0, 2, 9, 6);
      ctx.fillStyle = PALETTE.aphid;
      circle(ctx, -1, 0, 8);
      circle(ctx, 6, -1, 5);
      ctx.strokeStyle = PALETTE.aphidDark;
      ctx.lineWidth = 1.5;
      const wiggle = Math.sin(aphid.wobble * 2) * 2;
      ctx.beginPath();
      ctx.moveTo(-4, -5);
      ctx.lineTo(-8, -10 + wiggle);
      ctx.moveTo(4, -5);
      ctx.lineTo(8, -10 - wiggle);
      ctx.moveTo(-6, 5);
      ctx.lineTo(-11, 9 + wiggle);
      ctx.stroke();
      ctx.fillStyle = '#203b16';
      circle(ctx, 8, -2, 1.6);
      ctx.restore();
    }
  }

  function drawParticles(state) {
    for (const particle of state.particles) {
      if (!particle.active) continue;
      const alpha = Math.min(1, particle.life / particle.maxLife);
      ctx.globalAlpha = alpha;
      if (particle.kind === 0) {
        ctx.fillStyle = PALETTE.water;
        ellipse(ctx, particle.x, particle.y, 3.4, 5);
      } else {
        ctx.fillStyle = PALETTE.lifeCore;
        circle(ctx, particle.x, particle.y, 3.4);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawWateringCan(x, y, facing, waterLevel) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing, 1);
    // A clearly visible blue can held out in front of the gardener.
    ctx.fillStyle = PALETTE.canDark;
    roundRect(ctx, 6, -30, 40, 34, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.canBody;
    roundRect(ctx, 8, -32, 36, 32, 7);
    ctx.fill();
    ctx.fillStyle = PALETTE.canHi;
    ctx.fillRect(12, -29, 5, 24);
    // Water level indicator on the can's side.
    ctx.fillStyle = PALETTE.waterDark;
    const level = Math.max(0, Math.min(1, waterLevel / CAN.capacity));
    ctx.fillRect(13, -6 - 22 * level, 26, 22 * level);
    ctx.fillStyle = PALETTE.water;
    ctx.fillRect(13, -6 - 22 * level, 26, Math.max(2, 22 * level - 2));
    // Spout and rose, pointing forward and slightly up.
    ctx.strokeStyle = PALETTE.canDark;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(44, -22);
    ctx.lineTo(66, -40);
    ctx.stroke();
    ctx.fillStyle = PALETTE.canBody;
    ellipse(ctx, 68, -41, 8, 6);
    ctx.fillStyle = PALETTE.canHi;
    for (let i = -1; i <= 1; i += 1) circle(ctx, 73, -44 + i * 4, 1.6);
    // Handle.
    ctx.strokeStyle = PALETTE.canDark;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(22, -32, 15, Math.PI * 1.12, Math.PI * 1.92);
    ctx.stroke();
    ctx.restore();
  }

  function drawGardener(state) {
    const g = state.gardener;
    const x = g.x + g.width / 2;
    const y = g.y;
    const bob = Math.sin(g.step) * 2;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.scale(g.facing, 1);

    // Boots and legs.
    ctx.fillStyle = PALETTE.trousers;
    roundRect(ctx, -17, 38, 14, 30, 5);
    ctx.fill();
    roundRect(ctx, 3, 38, 14, 30, 5);
    ctx.fill();
    ctx.fillStyle = '#5c432c';
    roundRect(ctx, -21, 64, 20, 10, 4);
    ctx.fill();
    roundRect(ctx, 2, 64, 20, 10, 4);
    ctx.fill();

    // Shirt, arms and head.
    ctx.fillStyle = PALETTE.shirt;
    roundRect(ctx, -22, 4, 44, 38, 11);
    ctx.fill();
    ctx.fillStyle = '#4b88ae';
    roundRect(ctx, -22, 30, 44, 10, 4);
    ctx.fill();
    ctx.fillStyle = PALETTE.skin;
    circle(ctx, -25, 22, 7); // back arm
    circle(ctx, 0, -8, 17);
    ctx.fillStyle = '#553c2a';
    ellipse(ctx, 4, -7, 2.2, 3);
    ctx.fillStyle = '#e99083';
    ellipse(ctx, -7, -2, 4, 2.5);
    // Straw hat.
    ctx.fillStyle = PALETTE.hat;
    ellipse(ctx, 0, -22, 30, 8);
    ctx.beginPath();
    ctx.moveTo(-15, -22);
    ctx.quadraticCurveTo(-12, -44, 0, -44);
    ctx.quadraticCurveTo(13, -44, 16, -22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f4c48e';
    ctx.fillRect(-15, -27, 30, 4);

    // Front arm reaches around the can; the can is drawn last so it reads as held.
    ctx.fillStyle = PALETTE.skin;
    circle(ctx, 26, 22, 7);
    ctx.restore();
    drawWateringCan(x + 16 * g.facing, y + 24 + bob, g.facing, state.water);

    // The water jet while watering.
    if (state.spray > 0) {
      const sx = x + 80 * g.facing;
      const sy = y - 17;
      ctx.strokeStyle = 'rgba(99, 185, 230, 0.72)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + 14 * g.facing, sy - 18, state.sprayX, state.sprayY);
      ctx.stroke();
    }
  }

  function drawFlowerIcon(x, y, filled, radius) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = filled ? PALETTE.life : 'rgba(120, 110, 96, 0.30)';
    for (let i = 0; i < 5; i += 1) {
      const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ellipse(ctx, Math.cos(angle) * radius * 0.62, Math.sin(angle) * radius * 0.62, radius * 0.44, radius * 0.44);
    }
    ctx.fillStyle = filled ? PALETTE.lifeCore : 'rgba(255,255,255,0.45)';
    circle(ctx, 0, 0, radius * 0.35);
    ctx.restore();
  }

  function drawHud(state) {
    ctx.fillStyle = 'rgba(255, 250, 240, 0.95)';
    ctx.fillRect(0, 0, FIELD.width, HUD.height);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, HUD.height - 4, FIELD.width, 4);

    // Coins.
    ctx.fillStyle = PALETTE.coin;
    circle(ctx, 34, 34, 17);
    ctx.fillStyle = '#a87a22';
    circle(ctx, 34, 34, 11);
    ctx.fillStyle = PALETTE.coin;
    circle(ctx, 34, 34, 8);
    text(`${state.coins}`, 62, 44, 30, PALETTE.text, 'left', 'bold');
    text('COINS', 62, 66, 13, PALETTE.muted, 'left', 'bold');

    // Inventory: seeds and harvest count.
    const invX = 190;
    ctx.fillStyle = PALETTE.seed;
    ellipse(ctx, invX + 12, 32, 9, 7);
    ctx.fillStyle = '#f0d6a2';
    ellipse(ctx, invX + 12, 30, 3, 2);
    text(`Seeds ${state.seeds}`, invX + 30, 42, 25, PALETTE.text, 'left', 'bold');
    ctx.fillStyle = PALETTE.good;
    circle(ctx, invX + 14, 74, 9);
    ctx.fillStyle = PALETTE.lifeCore;
    circle(ctx, invX + 14, 74, 3.5);
    text(`Harvested ${state.harvested}`, invX + 30, 83, 20, PALETTE.text, 'left', 'bold');

    // Season calendar: SPRING · DAY n and a day progress bar.
    const calX = 480;
    const calW = 330;
    ctx.fillStyle = PALETTE.calendar;
    roundRect(ctx, calX, 12, calW, 88, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, calX, 12, calW, 88, 12);
    ctx.stroke();
    text(`SPRING  ·  DAY ${state.day} / ${SEASON.days}`, calX + calW / 2, 46, 25, PALETTE.text, 'center', 'bold');
    ctx.fillStyle = '#e4d0a4';
    roundRect(ctx, calX + 22, 62, calW - 44, 15, 7);
    ctx.fill();
    ctx.fillStyle = PALETTE.good;
    roundRect(ctx, calX + 22, 62, Math.max(6, (calW - 44) * Math.min(1, state.dayProgress)), 15, 7);
    ctx.fill();
    for (let day = 1; day < SEASON.days; day += 1) {
      ctx.fillStyle = 'rgba(120, 100, 70, 0.3)';
      ctx.fillRect(calX + 22 + (calW - 44) * day / SEASON.days, 62, 2, 15);
    }
    text('Day progress', calX + calW / 2, 94, 12, PALETTE.muted, 'center');

    // Water in the can.
    const waterX = 860;
    text('CAN', waterX, 34, 17, PALETTE.muted, 'left', 'bold');
    ctx.fillStyle = '#e2d8c1';
    roundRect(ctx, waterX + 46, 18, 150, 24, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.water;
    roundRect(ctx, waterX + 46, 18, Math.max(6, 150 * Math.max(0, state.water / CAN.capacity)), 24, 12);
    ctx.fill();
    text(`${Math.round(state.water)}%`, waterX + 121, 36, 17, '#204d68', 'center', 'bold');
    text(state.gardener.atWell ? 'REFILLING' : 'Well at bottom right', waterX + 46, 66, 14, PALETTE.muted, 'left');

    // Five flower lives as large top icons.
    text('FLOWERS', 1182, 34, 16, PALETTE.muted, 'right', 'bold');
    for (let life = 0; life < MAX_LIVES; life += 1) {
      drawFlowerIcon(1032 + life * 38, 72, life < state.lives, 15);
    }
  }

  function drawPanel(x, y, width, height) {
    ctx.fillStyle = PALETTE.panelShadow;
    roundRect(ctx, x + 8, y + 10, width, height, 20);
    ctx.fill();
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, width, height, 20);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 4;
    roundRect(ctx, x, y, width, height, 20);
    ctx.stroke();
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(255, 250, 235, 0.22)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const x = 300;
    const y = 244;
    const w = 680;
    const h = 254;
    drawPanel(x, y, w, h);
    text('BLOOM DAYS', FIELD.width / 2, y + 78, 66, PALETTE.accent, 'center', 'bold');
    text('花 开 时 节', FIELD.width / 2, y + 116, 26, PALETTE.good, 'center', 'bold');
    text('Grow flowers. Water often. Harvest before they wither.', FIELD.width / 2, y + 160, 21, PALETTE.text, 'center');
    text('Move: ← → / A D     Plant · Water · Harvest: E, Space or click     Refill at the well', FIELD.width / 2, y + 192, 18, PALETTE.muted, 'center');
    text('PRESS SPACE OR CLICK TO BEGIN', FIELD.width / 2, y + 230, 25, PALETTE.good, 'center', 'bold');
  }

  function drawBoon(state) {
    const x = 324;
    const y = 218;
    const w = 632;
    const h = 290;
    drawPanel(x, y, w, h);
    text(`DAY ${state.day}  ·  SEASON CHOICE`, FIELD.width / 2, y + 56, 30, PALETTE.accent, 'center', 'bold');
    text('Pick the weather for the days ahead', FIELD.width / 2, y + 88, 19, PALETTE.muted, 'center');
    for (let i = 0; i < 3; i += 1) {
      const boon = BOONS[state.choices[i]];
      const cardX = x + 26 + i * 196;
      ctx.fillStyle = i === 0 ? '#f3e4bf' : '#f7f0df';
      roundRect(ctx, cardX, y + 108, 180, 126, 10);
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.lineWidth = 2;
      roundRect(ctx, cardX, y + 108, 180, 126, 10);
      ctx.stroke();
      text(`${i + 1}`, cardX + 90, y + 140, 22, PALETTE.accent, 'center', 'bold');
      text(boon.name, cardX + 90, y + 170, 19, PALETTE.text, 'center', 'bold');
      // Wrap the description onto two short lines.
      const words = boon.description.split(' ');
      let line = '';
      let row = 0;
      for (const word of words) {
        const trial = line ? line + ' ' + word : word;
        if (trial.length > 20 && line) {
          text(line, cardX + 90, y + 194 + row * 18, 13, PALETTE.muted, 'center');
          line = word;
          row += 1;
        } else line = trial;
      }
      text(line, cardX + 90, y + 194 + row * 18, 13, PALETTE.muted, 'center');
    }
    text('Press 1, 2 or 3', FIELD.width / 2, y + h - 24, 20, PALETTE.good, 'center', 'bold');
  }

  function drawOver(state) {
    ctx.fillStyle = 'rgba(40, 55, 35, 0.42)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const x = 344;
    const y = 176;
    const w = 592;
    const h = 380;
    drawPanel(x, y, w, h);
    text('THE SEASON ENDS', FIELD.width / 2, y + 74, 44, PALETTE.accent, 'center', 'bold');
    text(state.overReason === 'flowers' ? 'The last flower withered.' : 'Twelve days of gardening complete.', FIELD.width / 2, y + 108, 19, PALETTE.muted, 'center');
    text(`${state.coins}`, FIELD.width / 2, y + 158, 40, PALETTE.coin, 'center', 'bold');
    text('FINAL COINS', FIELD.width / 2, y + 182, 15, PALETTE.muted, 'center', 'bold');
    text(`${state.harvested}`, FIELD.width / 2, y + 232, 40, PALETTE.good, 'center', 'bold');
    text('FLOWERS HARVESTED', FIELD.width / 2, y + 256, 15, PALETTE.muted, 'center', 'bold');
    text(`DAY ${state.day} OF ${SEASON.days}`, FIELD.width / 2, y + 302, 28, PALETTE.text, 'center', 'bold');
    text(`Season: ${BOONS[state.boon].name}`, FIELD.width / 2, y + 330, 17, PALETTE.muted, 'center');
    text('PRESS R TO REPLAY', FIELD.width / 2, y + h - 26, 25, PALETTE.good, 'center', 'bold');
  }

  /** Paint one frame: the living garden, the HUD, then any overlay for the current screen. */
  function draw(state, screen) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.page;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    drawSky();
    drawGround();
    drawWell();
    for (let index = 0; index < state.beds.length; index += 1) {
      drawBed(state.beds[index], state, screen === SCREEN_PLAY && state.gardener.target === index);
    }
    drawAphids(state);
    drawGardener(state);
    drawParticles(state);
    drawHud(state);

    if (screen === SCREEN_TITLE) drawTitle(state);
    else if (screen === SCREEN_BOON) drawBoon(state);
    else if (screen === SCREEN_OVER) drawOver(state);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}
