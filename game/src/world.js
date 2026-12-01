// Ember Hollow — the world and its rules. A top-down survival clearing:
// gather wood, stone and berries by day, build a campfire and walls, and
// survive the wolves that come out after dark. Everything random comes from
// one seeded generator, so the same seed and the same inputs always replay
// the same world.

import {
  CYCLE, COST, FIELD, PLAYER, SCORE, VITALS, WEATHER, WOLF, WORLD_GEN,
} from './config.js';
import { createRandom, pick, range } from './random.js';

export const EVENT_CHOP = 1;
export const EVENT_PICKUP = 2;
export const EVENT_BUILD = 4;
export const EVENT_EAT = 8;
export const EVENT_HURT = 16;
export const EVENT_WOLF_DIE = 32;
export const EVENT_DAWN = 64;
export const EVENT_DUSK = 128;
export const EVENT_OVER = 256;
export const EVENT_DENIED = 512;
export const EVENT_GROWL = 1024;

const NODE_KINDS = {
  tree: { radius: 24, hits: 3, yield: { wood: 3 } },
  rock: { radius: 22, hits: 3, yield: { stone: 3 } },
  bush: { radius: 20, hits: 2, yield: { berry: 4 } },
};

function farFromPond(x, y) {
  const pond = WORLD_GEN.pond;
  const dx = (x - pond.x) / (pond.rx + 40);
  const dy = (y - pond.y) / (pond.ry + 40);
  return dx * dx + dy * dy > 1;
}

function inClearing(x, y) {
  const c = WORLD_GEN.clearing;
  return Math.hypot(x - c.x, y - c.y) < c.r;
}

export function createWorld(seed) {
  const random = createRandom(seed);
  const state = {
    seed,
    time: 0,
    day: 1,
    cycle: 0,
    wasNight: false,
    player: {
      x: FIELD.width / 2, y: FIELD.height / 2 + 40,
      face: -Math.PI / 2, swing: 0, swingT: 0, invuln: 0, moving: false,
    },
    health: VITALS.healthMax,
    hunger: VITALS.hungerMax,
    inv: { wood: 0, stone: 0, berry: 2 },
    nodes: [],
    campfires: [],
    walls: [],
    wolves: [],
    particles: [],
    floats: [],
    score: 0,
    gathered: 0,
    wolvesSlain: 0,
    built: 0,
    over: false,
    nextWolfIn: WOLF.spawnEvery,
    nextGrowlIn: 20,
    rain: false,
    message: '',
    messageT: 0,
  };

  function scatter(kind, count, margin) {
    for (let i = 0; i < count; i += 1) {
      let x = 0;
      let y = 0;
      let tries = 0;
      do {
        x = range(random, margin, FIELD.width - margin);
        y = range(random, margin + 40, FIELD.height - margin);
        tries += 1;
      } while (tries < 20 && (!farFromPond(x, y) || inClearing(x, y)));
      const def = NODE_KINDS[kind];
      state.nodes.push({
        kind, x, y, radius: def.radius, hits: def.hits, maxHits: def.hits,
        sway: random() * Math.PI * 2, id: state.nodes.length,
      });
    }
  }

  scatter('tree', WORLD_GEN.trees, 50);
  scatter('rock', WORLD_GEN.rocks, 50);
  scatter('bush', WORLD_GEN.bushes, 50);

  // Scenery: grass tufts and flowers, placed once and never simulated.
  state.tufts = [];
  for (let i = 0; i < WORLD_GEN.tufts; i += 1) {
    state.tufts.push({
      x: range(random, 16, FIELD.width - 16),
      y: range(random, 60, FIELD.height - 16),
      sway: random() * Math.PI * 2, tall: range(random, 6, 12),
    });
  }
  state.flowers = [];
  for (let i = 0; i < WORLD_GEN.flowers; i += 1) {
    state.flowers.push({
      x: range(random, 16, FIELD.width - 16),
      y: range(random, 60, FIELD.height - 16),
      color: pick(random, ['#e8e06a', '#d97ba8', '#f2f2f2', '#e89a5c']),
    });
  }
  // Drifting clouds, for the sky.
  state.clouds = [];
  for (let i = 0; i < 5; i += 1) {
    state.clouds.push({
      x: random() * FIELD.width, y: range(random, 30, 150),
      speed: range(random, 4, 10), size: range(random, 60, 130),
    });
  }

  return { state, random };
}

export function isNight(state) {
  return state.cycle >= CYCLE.dayFraction;
}

/** 1 in full daylight, 0 in the depth of night (smooth at the edges). */
export function daylight(state) {
  const c = state.cycle;
  const dawn = 0.06;
  const dusk = CYCLE.dayFraction;
  if (c < dawn) return c / dawn;
  if (c < dusk - 0.06) return 1;
  if (c < dusk) return 1 - (c - (dusk - 0.06)) / 0.06;
  if (c < dusk + 0.06) return (c - dusk) / 0.06;
  return 0;
}

export function isRaining(state) {
  return state.rain;
}

export function cycleLabel(state) {
  if (isNight(state)) return 'Night';
  if (state.cycle < 0.06) return 'Dawn';
  if (state.cycle > CYCLE.dayFraction - 0.06) return 'Dusk';
  return 'Day';
}

function addFloat(state, x, y, text, color) {
  state.floats.push({ x, y, text, color, life: 1.4 });
  if (state.floats.length > 24) state.floats.shift();
}

function spawnParticle(state, particle) {
  state.particles.push(particle);
  if (state.particles.length > 220) state.particles.shift();
}

function nearestNode(state, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const node of state.nodes) {
    if (node.hits <= 0) continue;
    const d = Math.hypot(node.x - x, node.y - y) - node.radius;
    if (d < bestD) { bestD = d; best = node; }
  }
  return best;
}

function nearestWolf(state, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const wolf of state.wolves) {
    const d = Math.hypot(wolf.x - x, wolf.y - y) - WOLF.radius;
    if (d < bestD) { bestD = d; best = wolf; }
  }
  return best;
}

function circleRectPush(px, py, radius, rect) {
  const cx = Math.max(rect.x, Math.min(px, rect.x + rect.w));
  const cy = Math.max(rect.y, Math.min(py, rect.y + rect.h));
  const dx = px - cx;
  const dy = py - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= radius * radius) return { x: px, y: py };
  if (d2 === 0) return { x: px, y: py - radius };
  const d = Math.sqrt(d2);
  return { x: px + (dx / d) * (radius - d), y: py + (dy / d) * (radius - d) };
}

function collide(state, entity, radius) {
  // Field bounds.
  entity.x = Math.max(24 + radius, Math.min(FIELD.width - 24 - radius, entity.x));
  entity.y = Math.max(70 + radius, Math.min(FIELD.height - 24 - radius, entity.y));
  // Solid nodes (trees and rocks; bushes are soft).
  for (const node of state.nodes) {
    if (node.kind === 'bush' || node.hits <= 0) continue;
    const dx = entity.x - node.x;
    const dy = entity.y - node.y;
    const min = radius + node.radius * 0.7;
    const d2 = dx * dx + dy * dy;
    if (d2 < min * min && d2 > 0.01) {
      const d = Math.sqrt(d2);
      entity.x = node.x + (dx / d) * min;
      entity.y = node.y + (dy / d) * min;
    }
  }
  // The pond is not walkable.
  const pond = WORLD_GEN.pond;
  const pdx = (entity.x - pond.x) / pond.rx;
  const pdy = (entity.y - pond.y) / pond.ry;
  const pd2 = pdx * pdx + pdy * pdy;
  if (pd2 < 1) {
    const push = 1 - Math.sqrt(pd2) + 0.02;
    entity.x += pdx * push * pond.rx;
    entity.y += pdy * push * pond.ry;
  }
  // Walls block.
  for (const wall of state.walls) {
    const fixed = circleRectPush(entity.x, entity.y, radius, wall);
    entity.x = fixed.x;
    entity.y = fixed.y;
  }
}

function swingAt(state, random) {
  const player = state.player;
  const reach = PLAYER.swingRange + PLAYER.radius;
  const aimX = player.x + Math.cos(player.face) * reach;
  const aimY = player.y + Math.sin(player.face) * reach;
  const wolf = nearestWolf(state, aimX, aimY, 30);
  if (wolf) {
    wolf.health -= 1;
    wolf.x += Math.cos(player.face) * 26;
    wolf.y += Math.sin(player.face) * 26;
    collide(state, wolf, WOLF.radius);
    addFloat(state, wolf.x, wolf.y - 20, 'Whack!', '#ffe9b0');
    if (wolf.health <= 0) {
      state.wolves = state.wolves.filter((w) => w !== wolf);
      state.wolvesSlain += 1;
      state.score += SCORE.perWolf;
      addFloat(state, wolf.x, wolf.y - 26, `+${SCORE.perWolf} Wolf driven off`, '#e8b13c');
      for (let i = 0; i < 10; i += 1) {
        spawnParticle(state, {
          kind: 'puff', x: wolf.x, y: wolf.y,
          vx: range(random, -40, 40), vy: range(random, -40, 40), life: 0.6, max: 0.6,
        });
      }
      return EVENT_WOLF_DIE;
    }
    return EVENT_CHOP;
  }
  const node = nearestNode(state, aimX, aimY, 34);
  if (!node) return 0;
  node.hits -= 1;
  addFloat(state, node.x, node.y - node.radius - 8, 'Chop', '#f2ecd8');
  spawnParticle(state, {
    kind: 'chip', x: node.x, y: node.y,
    vx: range(random, -50, 50), vy: range(random, -70, -20), life: 0.5, max: 0.5,
  });
  if (node.hits > 0) return EVENT_CHOP;
  const def = NODE_KINDS[node.kind];
  for (const [key, amount] of Object.entries(def.yield)) {
    state.inv[key] += amount;
    state.score += SCORE.perGather * amount;
    addFloat(state, node.x, node.y - node.radius - 24, `+${amount} ${key}`, '#ffe9b0');
  }
  state.gathered += 1;
  return EVENT_PICKUP;
}

function tryBuild(state, random, kind) {
  const cost = COST[kind];
  if (state.inv.wood < cost.wood || state.inv.stone < cost.stone) return EVENT_DENIED;
  const player = state.player;
  const bx = player.x + Math.cos(player.face) * 54;
  const by = player.y + Math.sin(player.face) * 54;
  if (kind === 'campfire') {
    state.campfires.push({ x: bx, y: by, flicker: random() * 10 });
    for (let i = 0; i < 14; i += 1) {
      spawnParticle(state, {
        kind: 'ember', x: bx + range(random, -8, 8), y: by + range(random, -4, 4),
        vx: range(random, -6, 6), vy: range(random, -46, -18), life: range(random, 0.6, 1.4), max: 1.4,
      });
    }
  } else {
    state.walls.push({ x: bx - 23, y: by - 8, w: 46, h: 16 });
  }
  state.inv.wood -= cost.wood;
  state.inv.stone -= cost.stone;
  state.built += 1;
  state.score += SCORE.perBuild;
  addFloat(state, bx, by - 30, kind === 'campfire' ? 'Campfire built!' : 'Wall raised!', '#ffcf5c');
  return EVENT_BUILD;
}

function spawnWolf(state, random) {
  const edge = Math.floor(random() * 4);
  let x = 0;
  let y = 0;
  if (edge === 0) { x = range(random, 40, FIELD.width - 40); y = 80; }
  else if (edge === 1) { x = range(random, 40, FIELD.width - 40); y = FIELD.height - 40; }
  else if (edge === 2) { x = 40; y = range(random, 90, FIELD.height - 40); }
  else { x = FIELD.width - 40; y = range(random, 90, FIELD.height - 40); }
  const speed = Math.min(WOLF.maxSpeed, WOLF.speed + WOLF.speedPerDay * (state.day - 1));
  state.wolves.push({ x, y, health: WOLF.health, speed, biteT: 0, growled: false });
  return EVENT_GROWL;
}

function respawnAtDawn(state, random) {
  // Each dawn a few spent nodes grow back somewhere new, so the clearing
  // never runs dry.
  const spent = state.nodes.filter((n) => n.hits <= 0);
  for (const node of spent.slice(0, 3)) {
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      x = range(random, 50, FIELD.width - 50);
      y = range(random, 90, FIELD.height - 50);
      tries += 1;
    } while (tries < 12 && (!farFromPond(x, y) || inClearing(x, y)));
    node.x = x;
    node.y = y;
    node.hits = node.maxHits;
  }
}

/** Advance the world by `dt` seconds. Returns an EVENT_* bitmask. */
export function stepWorld(world, dt, move, actions, aim) {
  const { state, random } = world;
  if (state.over) return 0;
  let events = 0;
  const player = state.player;

  state.time += dt;
  const prevCycle = state.cycle;
  state.cycle = (state.time % CYCLE.length) / CYCLE.length;
  const night = isNight(state);

  // Dawn / dusk bookkeeping.
  if (prevCycle > state.cycle) {
    state.day += 1;
    state.score += SCORE.perDay;
    respawnAtDawn(state, random);
    addFloat(state, player.x, player.y - 40, `Day ${state.day} — +${SCORE.perDay}`, '#ffe9b0');
    events |= EVENT_DAWN;
  }
  if (night && !state.wasNight) {
    events |= EVENT_DUSK;
    state.nextWolfIn = 3;
    state.message = 'Night falls. The wolves are out — stay by the fire.';
    state.messageT = 5;
  }
  state.wasNight = night;

  // Rain comes and goes.
  const rainPhase = (state.time - WEATHER.firstRainAt) % WEATHER.rainEvery;
  state.rain = state.time > WEATHER.firstRainAt && rainPhase < WEATHER.rainLength;

  // Movement and facing.
  player.moving = move.x !== 0 || move.y !== 0;
  if (player.moving) {
    player.x += move.x * PLAYER.speed * dt;
    player.y += move.y * PLAYER.speed * dt;
    if (!aim) player.face = Math.atan2(move.y, move.x);
  }
  if (aim) {
    const dx = aim.x - player.x;
    const dy = aim.y - player.y;
    if (Math.hypot(dx, dy) > 24) player.face = Math.atan2(dy, dx);
  }
  collide(state, player, PLAYER.radius);
  if (player.swingT > 0) player.swingT -= dt;
  if (player.invuln > 0) player.invuln -= dt;

  // One-shot actions.
  if (actions & 3 /* ACTION_CONFIRM | ACTION_GATHER */ && player.swingT <= 0) {
    player.swingT = PLAYER.swingTime;
    player.swing = player.face;
    events |= swingAt(state, random);
  }
  if (actions & 4 /* ACTION_EAT */) {
    if (state.inv.berry > 0 && state.hunger < VITALS.hungerMax) {
      state.inv.berry -= 1;
      state.hunger = Math.min(VITALS.hungerMax, state.hunger + VITALS.berryFood);
      state.health = Math.min(VITALS.healthMax, state.health + VITALS.berryHeal);
      addFloat(state, player.x, player.y - 34, `+${VITALS.berryFood} food`, '#e89a5c');
      events |= EVENT_EAT;
    } else {
      events |= EVENT_DENIED;
    }
  }
  if (actions & 8 /* ACTION_FIRE */) events |= tryBuild(state, random, 'campfire');
  if (actions & 16 /* ACTION_WALL */) events |= tryBuild(state, random, 'wall');

  // Hunger, starvation, fireside recovery.
  const nearFire = state.campfires.some((f) => Math.hypot(f.x - player.x, f.y - player.y) < 150);
  const drain = VITALS.hungerDrain * (state.rain ? 1.4 : 1) * (night ? 1.25 : 1);
  state.hunger = Math.max(0, state.hunger - drain * dt);
  if (state.hunger <= 0) {
    state.health -= VITALS.starveDrain * dt;
  } else if (nearFire && state.health < VITALS.healthMax) {
    state.health = Math.min(VITALS.healthMax, state.health + VITALS.firesideHeal * dt);
  }

  // Wolves.
  if (night) {
    state.nextWolfIn -= dt;
    const cap = WOLF.basePack + (state.day - 1);
    if (state.nextWolfIn <= 0 && state.wolves.length < cap) {
      events |= spawnWolf(state, random);
      state.nextWolfIn = WOLF.spawnEvery;
    }
    state.nextGrowlIn -= dt;
    if (state.nextGrowlIn <= 0 && state.wolves.length > 0) {
      events |= EVENT_GROWL;
      state.nextGrowlIn = range(random, 14, 26);
    }
  }
  for (const wolf of state.wolves) {
    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    const dist = Math.hypot(dx, dy) || 1;
    // A lit campfire keeps wolves at bay.
    let feared = null;
    for (const fire of state.campfires) {
      const fd = Math.hypot(wolf.x - fire.x, wolf.y - fire.y);
      if (fd < WOLF.fireFear) { feared = fire; break; }
    }
    let vx = 0;
    let vy = 0;
    if (feared) {
      vx = (wolf.x - feared.x) / Math.max(1, Math.hypot(wolf.x - feared.x, wolf.y - feared.y));
      vy = (wolf.y - feared.y) / Math.max(1, Math.hypot(wolf.x - feared.x, wolf.y - feared.y));
      wolf.x += vx * wolf.speed * 0.7 * dt;
      wolf.y += vy * wolf.speed * 0.7 * dt;
    } else {
      wolf.x += (dx / dist) * wolf.speed * dt;
      wolf.y += (dy / dist) * wolf.speed * dt;
    }
    wolf.face = Math.atan2(dy, dx);
    collide(state, wolf, WOLF.radius);
    if (wolf.biteT > 0) wolf.biteT -= dt;
    if (dist < PLAYER.radius + WOLF.radius + 6 && wolf.biteT <= 0 && player.invuln <= 0) {
      wolf.biteT = WOLF.biteCooldown;
      player.invuln = PLAYER.invulnerable;
      state.health -= WOLF.biteDamage;
      player.x += (dx / dist) * 22;
      player.y += (dy / dist) * 22;
      addFloat(state, player.x, player.y - 34, `-${WOLF.biteDamage}`, '#e84e5c');
      events |= EVENT_HURT;
    }
  }
  // At dawn the pack melts back into the trees.
  if (!night && state.wolves.length > 0) {
    state.wolves = [];
  }

  // Ambient particles: embers, fireflies, leaves, rain.
  for (const fire of state.campfires) {
    if (random() < dt * 14) {
      spawnParticle(state, {
        kind: 'ember', x: fire.x + range(random, -10, 10), y: fire.y + range(random, -6, 2),
        vx: range(random, -8, 8), vy: range(random, -52, -20), life: range(random, 0.7, 1.5), max: 1.5,
      });
    }
  }
  if (night && random() < dt * 6) {
    spawnParticle(state, {
      kind: 'fly', x: range(random, 60, FIELD.width - 60), y: range(random, 90, FIELD.height - 60),
      vx: range(random, -14, 14), vy: range(random, -10, 10), life: range(random, 2, 4), max: 4,
    });
  }
  if (!night && random() < dt * 3) {
    spawnParticle(state, {
      kind: 'leaf', x: range(random, 60, FIELD.width - 60), y: 80,
      vx: range(random, -12, 12), vy: range(random, 18, 34), life: range(random, 4, 7), max: 7,
    });
  }
  if (state.rain && random() < dt * 60) {
    spawnParticle(state, {
      kind: 'rain', x: range(random, 0, FIELD.width), y: -10,
      vx: -30, vy: 520, life: 1.6, max: 1.6,
    });
  }
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0 && p.y < FIELD.height + 20);
  for (const f of state.floats) {
    f.y -= 26 * dt;
    f.life -= dt;
  }
  state.floats = state.floats.filter((f) => f.life > 0);
  for (const cloud of state.clouds) {
    cloud.x += cloud.speed * dt;
    if (cloud.x - cloud.size > FIELD.width) cloud.x = -cloud.size;
  }
  if (state.messageT > 0) state.messageT -= dt;

  // Death.
  if (state.health <= 0) {
    state.health = 0;
    state.over = true;
    events |= EVENT_OVER;
  }
  return events;
}

/** Fresh world for a screenshot scene: reset, then play forward by script. */
export function resetWorld(world) {
  const fresh = createWorld(world.state.seed);
  world.state = fresh.state;
  world.random = fresh.random;
}
