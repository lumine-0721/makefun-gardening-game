// Boot and the single fixed-step loop. Input is read every frame; the world advances in exact
// 1/60 s steps (several in a slow frame, none in a fast one) and the renderer paints what is there.
// The game moves between title, play, the daily season-choice panel and the end panel.
//
// ?shot=start|play|end&seed=N stages one of three real-world scenes, paints it twice, then sets
// window.__shotReady for a deterministic screenshot. Without ?shot the game runs normally.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import {
  ACTION_CONFIRM, ACTION_INTERACT, ACTION_RESTART, createGardenerInput,
} from './input.js';
import {
  SCREEN_BOON, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, createRenderer,
} from './render.js';
import {
  EVENT_BOON, EVENT_HARVEST, EVENT_OVER, EVENT_PLANT, EVENT_WATER, EVENT_WITHER,
  createWorld, bedAt,
} from './world.js';
import { createSound } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createGardenerInput(canvas, renderer.view);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let clickTarget = -1;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    clickTarget = -1;
    screen = SCREEN_PLAY;
    sound.resume();
    announce('Playing. Water the beds, harvest blooms, and refill at the well.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    sound.over();
    announce(`Season over. ${world.state.coins} coins, ${world.state.harvested} harvested, day ${world.state.day}. Press R to replay.`);
  }

  function handleEvents(events) {
    if (events & EVENT_PLANT) {
      sound.plant();
      announce('Seed planted.');
    }
    if (events & EVENT_WATER) {
      sound.water();
      announce('Watered. Aphids washed away.');
    }
    if (events & EVENT_HARVEST) {
      sound.harvest();
      announce(`Harvested! ${world.state.coins} coins, ${world.state.harvested} flowers.`);
    }
    if (events & EVENT_WITHER) {
      sound.wither();
      announce(`A bloom withered. ${world.state.lives} flower lives left.`);
    }
    if (events & EVENT_BOON) {
      screen = SCREEN_BOON;
      sound.bell();
      announce(`Day ${world.state.day}. Choose the season weather with 1, 2 or 3.`);
    }
    if (events & EVENT_OVER) endGame();
  }

  function handleInput() {
    const actions = input.takeActions();
    const pointer = input.takePointer();
    if (pointer) clickTarget = bedAt(pointer.x, pointer.y);
    if (screen === SCREEN_TITLE && actions & ACTION_CONFIRM) {
      startGame();
      return;
    }
    if (screen === SCREEN_OVER) {
      if (actions & ACTION_RESTART) startGame();
      return;
    }
    if (screen === SCREEN_BOON) {
      const choice = input.takeChoice();
      if (choice >= 0) {
        world.chooseBoon(choice);
        screen = SCREEN_PLAY;
        sound.bell();
        announce(`${world.currentBoon().name} chosen.`);
      }
      return;
    }
    // Play: use the bed under the cursor when there was a click, otherwise the gardener's target.
    let interact = (actions & ACTION_INTERACT) !== 0;
    if (clickTarget >= 0) {
      const bed = world.state.beds[clickTarget];
      const box = world.bedBounds(clickTarget);
      const need = !bed.planted || bed.withered
        ? 'plant'
        : bed.stage === 3 ? 'harvest' : 'water';
      // Only interact when the gardener can actually reach the clicked bed.
      const dx = Math.abs(world.state.gardener.x + world.state.gardener.width / 2 - (box.x + box.width / 2));
      if (dx < 150) {
        world.actOnBed(clickTarget);
        interact = false;
      }
    }
    clickTarget = -1;
    if (interact) world.actOnBed(world.state.gardener.target);
  }

  function step() {
    const events = world.step(STEP, input.direction(), false);
    if (events) handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleInput();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen);
  }

  document.addEventListener('visibilitychange', () => {
    last = performance.now();
  });

  announce('Bloom Days. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
