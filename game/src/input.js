// Keyboard and pointer input, kept separate from the rules. Held left/right keys give a steering
// direction; one-shot presses are queued as flags so a tap between two simulation frames is never
// lost or counted twice. Mouse clicks are translated from physical pixels to logical field
// coordinates, then mapped to the bed under the cursor.

import { FIELD } from './config.js';

export const ACTION_INTERACT = 1;
export const ACTION_CONFIRM = 2;
export const ACTION_RESTART = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const INTERACT = new Set(['Space', 'KeyE']);
const CONFIRM = new Set(['Enter', 'Space']);
const RESTART = new Set(['KeyR']);

export function createGardenerInput(canvas, view) {
  let left = false;
  let right = false;
  let actions = 0;
  let pointer = null;
  // Choice keys are remembered as raw codes for the day's seasonal boon panel.
  let choice = -1;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (event.code === 'Digit1') choice = 0;
    else if (event.code === 'Digit2') choice = 1;
    else if (event.code === 'Digit3') choice = 2;
    else if (INTERACT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_INTERACT;
      if (event.code === 'Space' && !event.repeat) actions |= ACTION_CONFIRM;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else return;
    event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });

  // A key held while the tab loses focus never sends keyup; let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scale = view.scale || 1;
    const x = (event.clientX - rect.left - view.x) / scale;
    const y = (event.clientY - rect.top - view.y) / scale;
    if (x < 0 || y < 0 || x > FIELD.width || y > FIELD.height) return;
    // A left click interacts; the physical coordinates are taken once, before any stepping.
    if (event.button === 0) {
      actions |= ACTION_INTERACT;
      pointer = { x, y };
    }
    event.preventDefault();
  });

  return {
    /** -1 for left, 1 for right, 0 for neither or both. */
    direction() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** The one-shot flags since the last call, cleared by the caller. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The logical position of the most recent click, consumed once. */
    takePointer() {
      const taken = pointer;
      pointer = null;
      return taken;
    },
    /** A single 1/2/3 press since the last call, or -1. */
    takeChoice() {
      const taken = choice;
      choice = -1;
      return taken;
    },
  };
}
