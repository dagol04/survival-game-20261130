// The screenshot scenes behind ?shot=start|day|night|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (walk to the nearest useful node, chop it, build a
// campfire when there is wood, eat when hungry), so the frame is what a
// short game really looks like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const DAY_SECONDS = 34;
const NIGHT_SECONDS = 78;
const END_LIMIT_SECONDS = 600;

/** Walk toward the nearest node worth chopping, else the centre. */
function pilotMove(state) {
  const player = state.player;
  let target = null;
  let best = Infinity;
  for (const node of state.nodes) {
    if (node.hits <= 0) continue;
    const d = Math.hypot(node.x - player.x, node.y - player.y);
    if (d < best) { best = d; target = node; }
  }
  if (!target) return { x: 0, y: 0 };
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const d = Math.hypot(dx, dy) || 1;
  return { x: dx / d, y: dy / d };
}

/** What the pilot does with its hands each step: gather, build, eat. */
function pilotActions(world, seconds) {
  const { state } = world;
  const player = state.player;
  let actions = 0;
  // Build a campfire once there is wood to spare, near the middle.
  if (state.inv.wood >= 5 && state.campfires.length === 0 && seconds > 12) {
    actions |= 8; // ACTION_FIRE
  }
  // Eat when hungry and berries are on hand.
  if (state.hunger < 55 && state.inv.berry > 0) actions |= 4; // ACTION_EAT
  // Chop whatever is in reach.
  const aim = pilotAim(state);
  if (aim) actions |= 2; // ACTION_GATHER
  return actions;
}

function pilotAim(state) {
  const player = state.player;
  let target = null;
  let best = Infinity;
  for (const node of state.nodes) {
    if (node.hits <= 0) continue;
    const d = Math.hypot(node.x - player.x, node.y - player.y) - node.radius;
    if (d < best) { best = d; target = node; }
  }
  if (!target || best > 90) return null;
  return { x: target.x, y: target.y };
}

function runFor(world, stepFn, seconds, stopEarly) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = stepFn(i * STEP);
    if (stopEarly && (events & EVENT_OVER)) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene (start, day, night or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world, stepFn) {
  const { reset } = world;
  reset();
  if (name !== 'day' && name !== 'night' && name !== 'end') {
    runFor(world, () => stepFn({ x: 0, y: 0 }, 0, null), START_SECONDS, false);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'day') {
    runFor(world, (t) => stepFn(pilotMove(world.state), pilotActions(world, t), pilotAim(world.state)), DAY_SECONDS, false);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'night') {
    // First gather and build by day, then stand by the fire as night falls.
    runFor(world, (t) => stepFn(pilotMove(world.state), pilotActions(world, t), pilotAim(world.state)), DAY_SECONDS, false);
    const remaining = NIGHT_SECONDS - DAY_SECONDS;
    runFor(world, (t) => {
      const fire = world.state.campfires[0];
      let move = { x: 0, y: 0 };
      if (fire) {
        const dx = fire.x - world.state.player.x;
        const dy = fire.y - world.state.player.y;
        const d = Math.hypot(dx, dy);
        if (d > 60) move = { x: dx / d, y: dy / d };
      }
      // Swing at any wolf that gets close.
      let aim = null;
      let best = Infinity;
      for (const wolf of world.state.wolves) {
        const d = Math.hypot(wolf.x - world.state.player.x, wolf.y - world.state.player.y);
        if (d < best) { best = d; aim = { x: wolf.x, y: wolf.y }; }
      }
      const actions = aim && best < 90 ? 2 : 0;
      return stepFn(move, actions, aim);
    }, remaining, false);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  // end: a wanderer who gathers and builds, survives one night by the fire,
  // then wanders off into the dark on the second night and does not come back.
  runFor(world, (t) => stepFn(pilotMove(world.state), pilotActions(world, t), pilotAim(world.state)), DAY_SECONDS, false);
  // Night one: stand by the fire and swing at anything that gets close.
  const toDawn = 96 - DAY_SECONDS;
  runFor(world, () => {
    const fire = world.state.campfires[0];
    let move = { x: 0, y: 0 };
    if (fire) {
      const dx = fire.x - world.state.player.x;
      const dy = fire.y - world.state.player.y;
      const d = Math.hypot(dx, dy);
      if (d > 60) move = { x: dx / d, y: dy / d };
    }
    let aim = null;
    let best = Infinity;
    for (const wolf of world.state.wolves) {
      const d = Math.hypot(wolf.x - world.state.player.x, wolf.y - world.state.player.y);
      if (d < best) { best = d; aim = { x: wolf.x, y: wolf.y }; }
    }
    const actions = aim && best < 90 ? 2 : 0;
    return stepFn(move, actions, aim);
  }, toDawn, false);
  // Night two: walk to the far corner, away from the fire, and never fight.
  const corner = { x: 1180, y: 120 };
  runFor(world, () => {
    const player = world.state.player;
    const dx = corner.x - player.x;
    const dy = corner.y - player.y;
    const d = Math.hypot(dx, dy);
    const move = d > 10 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 };
    return stepFn(move, 0, null);
  }, 300, true);
  return { screen: SCREEN_OVER, best: world.state.score };
}
