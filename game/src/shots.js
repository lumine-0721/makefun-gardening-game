// Deterministic screenshot scenes behind ?shot=start|play|end&seed=1.
// Each scene stages the REAL world state (beds, gardener, aphids, particles, inventory), so the
// renderer draws exactly the same structures it draws during play. The same seed always yields
// the same frame, and main.js paints twice before exposing window.__shotReady.

import { CAN, GARDEN, SEASON, STAGE, WELL } from './config.js';
import { SCREEN_BOON, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** The crop/stage pattern used for the living backdrop: six columns, three rows, mixed stages. */
const PATTERN = [
  [3, 2, 1, 0, 3, 2],
  [2, 3, 0, 1, 2, 3],
  [1, 0, 3, 2, 1, 0],
];

function plantGarden(world, stageAt) {
  for (let index = 0; index < GARDEN.cols * GARDEN.rows; index += 1) {
    const col = index % GARDEN.cols;
    const row = (index / GARDEN.cols) | 0;
    const stage = stageAt === null ? PATTERN[row][col] : stageAt;
    world.setBed(index, {
      crop: (col + row * 2) % 4,
      stage: stage,
      progress: stage === STAGE.SPROUT || stage === STAGE.BUD ? 0.48 : 0.2,
      moisture: ((index * 7) % 10) / 14 + 0.22,
    });
  }
}

function placeAphid(world, x, y, target) {
  for (const aphid of world.state.aphids) {
    if (aphid.active) continue;
    aphid.active = true;
    aphid.x = x;
    aphid.y = y;
    aphid.vx = 0;
    aphid.vy = 0;
    aphid.target = target;
    aphid.stage = 2;
    aphid.wobble = 1.2;
    aphid.life = 999;
    return;
  }
}

function fillCanAndHold(world) {
  world.state.water = CAN.capacity;
  world.state.spray = 0;
}

/**
 * Put `world` into the requested staged scene and return { screen }, which main.js passes to
 * the real renderer. Unknown names fall back to the title scene.
 */
export function stageShot(name, world) {
  world.reset();
  world.state.started = true;
  world.state.gardener.facing = 1;

  if (name === 'end') {
    plantGarden(world, null);
    world.state.day = SEASON.days;
    world.state.dayProgress = 1;
    world.state.coins = 426;
    world.state.harvested = 23;
    world.state.seeds = 9;
    world.state.lives = 3;
    world.state.boon = 1; // Rainy Spell
    world.state.water = 68;
    world.state.ended = true;
    world.state.overReason = 'season';
    world.state.gardener.x = 848;
    world.state.gardener.target = -1;
    placeAphid(world, 1090, 470, 11);
    return { screen: SCREEN_OVER };
  }

  if (name === 'play') {
    plantGarden(world, null);
    world.state.day = 6;
    world.state.dayProgress = 0.52;
    world.state.coins = 138;
    world.state.harvested = 11;
    world.state.seeds = 7;
    world.state.lives = 4;
    world.state.boon = 1;
    world.state.water = 74;
    world.state.spray = 0.4;
    world.state.sprayX = 646;
    world.state.sprayY = 272;
    // Stand at the second bed of the middle row and splash it.
    world.state.gardener.x = 270;
    world.state.gardener.facing = 1;
    world.state.gardener.step = 1.2;
    world.state.gardener.target = 8;
    for (let index = 0; index < 22; index += 1) {
      const angle = -Math.PI / 2 + (index / 21 - 0.5) * 2;
      const speed = 90 + (index % 5) * 32;
      world.splash(354, 292, 0);
      const particle = world.state.particles[world.state.particles.length - 1];
      particle.active = true;
      particle.x = 354 + (index % 6) * 5;
      particle.y = 290 - (index % 4) * 8;
      particle.vx = Math.cos(angle) * speed;
      particle.vy = Math.sin(angle) * speed;
      particle.maxLife = 0.6;
      particle.life = 0.45 + (index % 3) * 0.05;
      particle.kind = 0;
    }
    world.sparkle(646, 262);
    placeAphid(world, 1125, 402, 11);
    placeAphid(world, 758, 236, 9);
    return { screen: SCREEN_PLAY };
  }

  // start: a calm but fully alive garden, with every HUD element on show.
  plantGarden(world, null);
  world.state.day = 1;
  world.state.dayProgress = 0.18;
  world.state.coins = 24;
  world.state.harvested = 3;
  world.state.seeds = 10;
  world.state.lives = 5;
  world.state.boon = 0;
  fillCanAndHold(world);
  world.state.gardener.x = 502;
  world.state.gardener.facing = 1;
  world.state.gardener.step = 0.8;
  world.state.gardener.target = 3;
  world.state.gardener.atWell = false;
  placeAphid(world, 934, 468, 10);
  return { screen: SCREEN_TITLE };
}
