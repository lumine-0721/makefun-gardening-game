// The rules and state of BLOOM DAYS, with no drawing and no browser calls in this file.
// A fixed step advances moisture, growth, aphids, the gardener and the season. Events are
// returned as bit flags so the caller can fire sounds and screen-reader announcements without
// the world knowing anything about screens or audio. Nothing allocates after createWorld().

import {
  BOONS, CAN, CROPS, FIELD, GARDEN, GARDENER, HARVEST_COINS, MAX_LIVES,
  SEASON, START_SEEDS, STEP, STAGE, WELL,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_WITHER = 8;
export const EVENT_BUG = 16;
export const EVENT_BOON = 32;
export const EVENT_OVER = 64;

/** Layout maths shared with the renderer: the centre of a bed and its bounding box. */
export function bedBounds(index) {
  const col = index % GARDEN.cols;
  const row = (index / GARDEN.cols) | 0;
  return {
    x: GARDEN.left + col * (GARDEN.bedW + GARDEN.gapX),
    y: GARDEN.top + row * (GARDEN.bedH + GARDEN.gapY),
    width: GARDEN.bedW,
    height: GARDEN.bedH,
  };
}

/** The index of the bed under a point in logical coordinates, or -1 for a path or a HUD. */
export function bedAt(x, y) {
  for (let index = 0; index < GARDEN.cols * GARDEN.rows; index += 1) {
    const box = bedBounds(index);
    if (x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height) return index;
  }
  return -1;
}

/** The bed whose centre is nearest the gardener's feet, provided it is within reach. */
export function targetedBed(gardener) {
  const feetX = gardener.x + gardener.width / 2;
  const feetY = gardener.y + gardener.height;
  let best = -1;
  let bestDistance = 90 * 90;
  for (let index = 0; index < GARDEN.cols * GARDEN.rows; index += 1) {
    const box = bedBounds(index);
    const dx = feetX - (box.x + box.width / 2);
    const dy = feetY - (box.y + box.height + 12);
    const distance = dx * dx + dy * dy;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = index;
    }
  }
  return best;
}

export function createWorld(random) {
  const count = GARDEN.cols * GARDEN.rows;
  const gardener = {
    x: 0, y: GARDEN.pathY - GARDENER.height, width: GARDENER.width, height: GARDENER.height,
    facing: 1, step: 0, target: -1, atWell: false,
  };
  const beds = [];
  for (let index = 0; index < count; index += 1) {
    beds.push({
      index,
      crop: 0,
      stage: STAGE.SEED,
      progress: 0,
      moisture: 0.6,
      dryTime: 0,
      aphids: 0,
      nudge: 0,
      planted: false,
      withered: false,
      bloomFlash: 0,
    });
  }
  const aphids = [];
  for (let index = 0; index < 24; index += 1) {
    aphids.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, target: 0, stage: 0, wobble: 0, life: 0 });
  }
  const particles = [];
  for (let index = 0; index < 80; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0, kind: 0 });
  }
  const state = {
    gardener, beds, aphids, particles,
    seeds: START_SEEDS,
    harvested: 0,
    coins: 0,
    lives: MAX_LIVES,
    day: 1,
    dayProgress: 0,
    elapsed: 0,
    water: CAN.capacity,
    spray: 0,
    sprayX: 0,
    sprayY: 0,
    boon: 0,
    choices: [0, 1, 2],
    overReason: '',
    ended: false,
    started: false,
    generation: 0,
  };
  let aphidTimer = 0;

  function reset() {
    gardener.x = (FIELD.width - gardener.width) / 2;
    gardener.facing = 1;
    gardener.step = 0;
    gardener.target = -1;
    gardener.atWell = false;
    for (let index = 0; index < count; index += 1) {
      const bed = beds[index];
      bed.crop = index % CROPS.length;
      bed.stage = STAGE.SEED;
      bed.progress = 0;
      bed.moisture = 0.6;
      bed.dryTime = 0;
      bed.aphids = 0;
      bed.nudge = 0;
      bed.planted = false;
      bed.withered = false;
      bed.bloomFlash = 0;
    }
    for (const aphid of aphids) aphid.active = false;
    for (const particle of particles) particle.active = false;
    state.seeds = START_SEEDS;
    state.harvested = 0;
    state.coins = 0;
    state.lives = MAX_LIVES;
    state.day = 1;
    state.dayProgress = 0;
    state.elapsed = 0;
    state.water = CAN.capacity;
    state.spray = 0;
    state.boon = 0;
    state.choices = [0, 1, 2];
    state.overReason = '';
    state.ended = false;
    state.started = false;
    state.generation += 1;
    aphidTimer = 4;
  }

  function currentBoon() {
    return BOONS[state.boon];
  }

  function finish(reason) {
    if (state.ended) return EVENT_OVER;
    state.ended = true;
    state.overReason = reason;
    return EVENT_OVER;
  }

  function newDay() {
    if (state.day >= SEASON.days) return finish('season');
    state.day += 1;
    // The choice rotates through three offers; the numbers stay seeded and repeatable.
    const base = (state.day - 2 + state.generation) % (BOONS.length - 1) + 1;
    state.choices = [base, base % (BOONS.length - 1) + 1, (base + 1) % (BOONS.length - 1) + 1];
    return EVENT_BOON;
  }

  function chooseBoon(choice) {
    if (choice < 0 || choice > 2) return 0;
    state.boon = state.choices[choice];
    return 0;
  }

  function freeAphid() {
    for (let index = 0; index < aphids.length; index += 1) if (!aphids[index].active) return aphids[index];
    return null;
  }

  function spawnAphid() {
    const aphid = freeAphid();
    if (aphid === null) return;
    // Aphids arrive from either screen edge and head for a growing crop.
    let target = -1;
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const candidate = (random() * count) | 0;
      if (beds[candidate].planted && beds[candidate].stage < STAGE.BLOOM) {
        target = candidate;
        break;
      }
    }
    if (target < 0) {
      for (let index = 0; index < count; index += 1) {
        if (beds[index].planted) { target = index; break; }
      }
    }
    if (target < 0) return;
    const box = bedBounds(target);
    const fromLeft = random() < 0.5;
    aphid.active = true;
    aphid.x = fromLeft ? 6 : FIELD.width - 22;
    aphid.y = 130 + random() * 480;
    aphid.target = target;
    aphid.vx = (box.x + box.width / 2 - aphid.x) * 0.55;
    aphid.vy = (box.y + box.height / 2 - aphid.y) * 0.55 + (random() - 0.5) * 40;
    aphid.wobble = random() * 6.28;
    aphid.life = 26 + random() * 10;
    aphid.stage = (random() * 3) | 0;
  }

  function freeParticle() {
    for (let index = 0; index < particles.length; index += 1) if (!particles[index].active) return particles[index];
    return null;
  }

  function splash(x, y, amount) {
    for (let index = 0; index < amount; index += 1) {
      const particle = freeParticle();
      if (particle === null) return;
      const angle = -Math.PI / 2 + (random() - 0.5) * 2.0;
      const speed = 90 + random() * 190;
      particle.active = true;
      particle.x = x + (random() - 0.5) * 22;
      particle.y = y + (random() - 0.5) * 10;
      particle.vx = Math.cos(angle) * speed;
      particle.vy = Math.sin(angle) * speed;
      particle.maxLife = 0.32 + random() * 0.34;
      particle.life = particle.maxLife;
      particle.kind = 0;
    }
  }

  function sparkle(x, y) {
    for (let index = 0; index < 14; index += 1) {
      const particle = freeParticle();
      if (particle === null) return;
      const angle = random() * Math.PI * 2;
      const speed = 60 + random() * 140;
      particle.active = true;
      particle.x = x;
      particle.y = y;
      particle.vx = Math.cos(angle) * speed;
      particle.vy = Math.sin(angle) * speed - 60;
      particle.maxLife = 0.4 + random() * 0.4;
      particle.life = particle.maxLife;
      particle.kind = 1;
    }
  }

  /** Plant, water or harvest the bed the gardener is standing at. */
  function actOnBed(index) {
    if (index < 0 || state.ended) return 0;
    const bed = beds[index];
    const box = bedBounds(index);
    const centreX = box.x + box.width / 2;
    const centreY = box.y + box.height / 2;
    let events = 0;
    if (!bed.planted) {
      if (state.seeds <= 0) return 0;
      state.seeds -= 1;
      bed.planted = true;
      bed.withered = false;
      bed.stage = STAGE.SEED;
      bed.progress = 0;
      bed.moisture = 0.5;
      bed.aphids = 0;
      bed.crop = (index + state.generation) % CROPS.length;
      bed.nudge = 0.35;
      events |= EVENT_PLANT;
    } else if (bed.withered) {
      // Clear a withered plant so the bed can be sown again.
      bed.planted = false;
      bed.withered = false;
      bed.stage = STAGE.SEED;
      bed.progress = 0;
      bed.nudge = 0.35;
      sparkle(centreX, centreY);
      return events;
    } else if (bed.stage === STAGE.BLOOM) {
      const boon = currentBoon();
      const value = Math.round(CROPS[bed.crop].reward * (boon.harvest || 1));
      state.coins += value + Math.round(HARVEST_COINS / 4);
      state.harvested += 1;
      state.seeds += 2;
      bed.planted = false;
      bed.stage = STAGE.SEED;
      bed.progress = 0;
      bed.aphids = 0;
      bed.bloomFlash = 0.8;
      sparkle(centreX, centreY);
      events |= EVENT_HARVEST;
    } else {
      if (state.water < CAN.waterPerUse) return 0;
      state.water = Math.max(0, state.water - CAN.waterPerUse);
      bed.moisture = Math.min(1, bed.moisture + 0.72);
      bed.dryTime = 0;
      bed.nudge = 0.3;
      state.spray = CAN.sprayDuration;
      state.sprayX = centreX;
      state.sprayY = centreY - 16;
      splash(centreX, centreY - 18, 16);
      // A splash washes the bugs off this bed and knocks nearby aphids aside.
      bed.aphids = 0;
      for (const aphid of aphids) {
        if (!aphid.active || aphid.target !== index) continue;
        aphid.active = false;
        events |= EVENT_BUG;
      }
      events |= EVENT_WATER;
    }
    return events;
  }

  /** One fixed simulation step. `move` is -1/0/1; `action` is a one-shot interact press. */
  function step(dt, move, action) {
    if (state.ended) return 0;
    let events = 0;
    const boon = currentBoon();
    state.started = true;
    state.elapsed += dt;
    state.dayProgress += dt / SEASON.secondsPerDay;
    while (state.dayProgress >= 1 && !state.ended) {
      state.dayProgress -= 1;
      events |= newDay();
    }

    // Walk along the single horizontal path; the well sits at its far right end.
    let direction = 0;
    if (move < 0) direction = -1;
    else if (move > 0) direction = 1;
    gardener.facing = direction || gardener.facing;
    gardener.x = Math.max(0, Math.min(FIELD.width - gardener.width, gardener.x + direction * GARDENER.speed * dt));
    gardener.step += Math.abs(direction) * dt * 11;
    gardener.atWell = gardener.x + gardener.width > WELL.x - WELL.r && gardener.x < WELL.x + WELL.r;
    if (gardener.atWell && state.water < CAN.capacity) {
      state.water = Math.min(CAN.capacity, state.water + CAN.refillRate * dt);
      if (random() < dt * 18) splash(WELL.x, WELL.y - 14, 1);
    }
    gardener.target = targetedBed(gardener);

    if (state.spray > 0) state.spray = Math.max(0, state.spray - dt);

    if (action) events |= actOnBed(gardener.target);

    const thirstScale = boon.thirst * (1 + (state.day - 1) * 0.045);
    for (let index = 0; index < count; index += 1) {
      const bed = beds[index];
      if (bed.nudge > 0) bed.nudge = Math.max(0, bed.nudge - dt);
      if (bed.bloomFlash > 0) bed.bloomFlash = Math.max(0, bed.bloomFlash - dt);
      if (!bed.planted || bed.withered) continue;

      const crop = CROPS[bed.crop];
      const need = crop.thirst[bed.stage] * thirstScale;
      bed.moisture = Math.max(0, bed.moisture - need * dt);
      if (bed.moisture < 0.22) bed.dryTime += dt;
      else bed.dryTime = Math.max(0, bed.dryTime - dt * 0.6);

      if (bed.stage === STAGE.BLOOM) {
        if (bed.dryTime > crop.bloomGrace) {
          bed.withered = true;
          state.lives -= 1;
          events |= EVENT_WITHER;
          if (state.lives <= 0) events |= finish('flowers');
        }
        continue;
      }

      if (bed.moisture < 0.18) continue; // Bone dry: growth stops until watered.
      let rate = 1;
      if (bed.moisture < 0.5) rate = 0.4;
      if (bed.aphids > 0) rate *= 0.25; // Bugs eat leaves and stall growth.
      const stall = bed.aphids > 0 ? 1 : 0;
      bed.progress += dt * rate * boon.growth / (1 + stall * 0.75);
      if (bed.progress >= crop.growth[bed.stage]) {
        bed.progress -= crop.growth[bed.stage];
        bed.stage += 1;
        bed.nudge = 0.4;
        if (bed.stage === STAGE.BLOOM) bed.bloomFlash = 0.9;
        if (bed.stage > STAGE.BLOOM) bed.stage = STAGE.BLOOM;
      }
    }

    // Aphids drift toward their chosen bed, settle on it, then nibble.
    aphidTimer -= dt * boon.aphid * (1 + (state.day - 1) * 0.07);
    if (aphidTimer <= 0) {
      spawnAphid();
      aphidTimer = 6.5 + random() * 4;
    }
    for (const aphid of aphids) {
      if (!aphid.active) continue;
      aphid.life -= dt;
      aphid.wobble += dt * 9;
      if (aphid.life <= 0) { aphid.active = false; continue; }
      const bed = beds[aphid.target];
      const box = bedBounds(aphid.target);
      const homeX = box.x + box.width / 2 + Math.sin(aphid.wobble) * 16;
      const homeY = box.y + box.height / 2 - 8 + Math.cos(aphid.wobble * 0.7) * 10;
      aphid.vx += (homeX - aphid.x) * dt * 2.4;
      aphid.vy += (homeY - aphid.y) * dt * 2.4;
      aphid.vx *= 0.96;
      aphid.vy *= 0.96;
      aphid.x += aphid.vx * dt;
      aphid.y += aphid.vy * dt;
      if (Math.abs(aphid.x - homeX) < 26 && Math.abs(aphid.y - homeY) < 26 && bed.planted && !bed.withered) {
        bed.aphids = 1;
      }
    }

    // Particles are purely decorative but live in the real world state so shots reproduce them.
    for (const particle of particles) {
      if (!particle.active) continue;
      particle.life -= dt;
      if (particle.life <= 0) { particle.active = false; continue; }
      particle.vy += 520 * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      if (particle.y > GARDEN.pathY) { particle.active = false; }
    }

    return events;
  }

  /** Directly seed a bed for the deterministic screenshot scenes (still the real state shape). */
  function setBed(index, setup) {
    const bed = beds[index];
    if (setup === null) {
      bed.planted = false;
      bed.withered = false;
      bed.stage = STAGE.SEED;
      bed.progress = 0;
      bed.aphids = 0;
      bed.moisture = 0.55;
      return;
    }
    bed.planted = true;
    bed.withered = false;
    bed.crop = setup.crop | 0;
    bed.stage = setup.stage | 0;
    bed.progress = setup.progress || 0;
    bed.moisture = setup.moisture === undefined ? 0.7 : setup.moisture;
    bed.dryTime = setup.dryTime || 0;
    bed.aphids = setup.aphids || 0;
  }

  reset();
  return {
    state, reset, step, bedBounds, bedAt, targetedBed,
    actOnBed, chooseBoon, splash, sparkle, setBed, currentBoon,
  };
}
