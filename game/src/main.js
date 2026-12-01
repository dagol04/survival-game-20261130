// Ember Hollow — the loop: title, play, pause, game over; the fixed-step
// simulation, the renderer, the sounds, and the screenshot scenes behind
// ?shot=start|day|night|end&seed=N.

import { BEST_KEY, FIELD, STEP } from './config.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE } from './input.js';
import { createWorld, stepWorld, resetWorld, EVENT_CHOP, EVENT_PICKUP, EVENT_BUILD, EVENT_EAT, EVENT_HURT, EVENT_WOLF_DIE, EVENT_DAWN, EVENT_DUSK, EVENT_OVER, EVENT_DENIED, EVENT_GROWL } from './world.js';
import { draw, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER, SCREEN_PAUSE } from './render.js';
import { sfx, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? 7) || 7;

const world = createWorld(seed);
world.reset = () => resetWorld(world);

let screen = SCREEN_TITLE;
let best = 0;
try {
  best = Number(window.localStorage.getItem(BEST_KEY) ?? 0) || 0;
} catch {
  best = 0;
}

/** Animation clock, separate from the simulation: the title screen sways. */
let animTime = 0;

const input = createInput(canvas);

function announce(text) {
  status.textContent = text;
}

function handleEvents(events) {
  if (events & EVENT_CHOP) sfx.chop();
  if (events & EVENT_PICKUP) sfx.pickup();
  if (events & EVENT_BUILD) sfx.build();
  if (events & EVENT_EAT) sfx.eat();
  if (events & EVENT_HURT) sfx.hurt();
  if (events & EVENT_WOLF_DIE) sfx.wolfDie();
  if (events & EVENT_DAWN) sfx.dawn();
  if (events & EVENT_DUSK) sfx.dusk();
  if (events & EVENT_DENIED) sfx.denied();
  if (events & EVENT_GROWL) sfx.growl();
  if (events & EVENT_OVER) {
    sfx.gameOver();
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      try {
        window.localStorage.setItem(BEST_KEY, String(best));
      } catch {
        // Private mode: the score just does not persist.
      }
    }
    announce(`Game over. You survived ${world.state.day - 1} nights with a score of ${world.state.score}.`);
  }
}

/** Size the canvas buffer to the window, keeping the field's aspect. */
function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  const w = Math.max(2, Math.floor(FIELD.width * scale));
  const h = Math.max(2, Math.floor(FIELD.height * scale));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  ctx.setTransform(w / FIELD.width, 0, 0, h / FIELD.height, 0, 0);
}

if (shotName) {
  // A staged screenshot: play the real rules forward, then hold the frame.
  const stepForShot = (move, actions, aim) => stepWorld(world, STEP, move, actions, aim);
  const staged = stageShot(shotName, world, stepForShot);
  screen = staged.screen;
  best = staged.best;
  animTime = world.state.time;
  fitCanvas();
  draw(ctx, world.state, screen, best, animTime);
  // Keep redrawing the held frame so the browser always shows it.
  const hold = () => {
    animTime += 1 / 60;
    draw(ctx, world.state, screen, best, animTime);
    requestAnimationFrame(hold);
  };
  requestAnimationFrame(hold);
} else {
  let last = performance.now();
  let accumulator = 0;

  function frame(now) {
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    animTime += dt;
    const actions = input.takeActions();

    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) {
        unlockAudio();
        screen = SCREEN_PLAY;
        announce('Day 1. Gather wood, stone and berries before dark.');
      }
    } else if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSE;
        announce('Paused.');
      } else {
        accumulator += dt;
        let guard = 0;
        let first = true;
        while (accumulator >= STEP && guard < 8) {
          // The frame's one-shot actions land on the first sub-step only.
          const stepActions = first ? actions : 0;
          first = false;
          const events = stepWorld(world, STEP, input.move(), stepActions, input.aim());
          handleEvents(events);
          accumulator -= STEP;
          guard += 1;
        }
        if (guard >= 8) accumulator = 0;
      }
    } else if (screen === SCREEN_PAUSE) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PLAY;
        announce('Back to the hollow.');
      }
    } else if (screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) {
        unlockAudio();
        resetWorld(world);
        screen = SCREEN_PLAY;
        announce('Day 1. Gather wood, stone and berries before dark.');
      }
    }

    fitCanvas();
    draw(ctx, world.state, screen, best, animTime);
    requestAnimationFrame(frame);
  }

  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  requestAnimationFrame(frame);
}
