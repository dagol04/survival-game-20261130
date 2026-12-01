// Ember Hollow — everything the player sees, drawn on one canvas: the
// clearing, the pond, the trees and rocks, the campfires and walls, the
// wolves, the wanderer, the weather, the day-night light, and the HUD in
// the same hand-drawn art as the world.

import { CYCLE, FIELD, PALETTE, PLAYER, WOLF, WORLD_GEN } from './config.js';
import { cycleLabel, daylight, isNight, isRaining } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_PAUSE = 'pause';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function lerpColor(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return `rgb(${r},${g},${bl})`;
}

function drawTree(ctx, node, time, night) {
  const sway = Math.sin(time * 0.9 + node.sway) * 0.04;
  ctx.save();
  ctx.translate(node.x, node.y);
  ctx.rotate(sway);
  // Trunk.
  ctx.fillStyle = PALETTE.treeTrunk;
  ctx.fillRect(-5, -6, 10, 18);
  // Canopy: three overlapping crowns.
  const leaf = night ? PALETTE.treeLeafNight : PALETTE.treeLeaf;
  const leaf2 = night ? '#1d3a22' : PALETTE.treeLeaf2;
  ctx.fillStyle = leaf;
  ctx.beginPath(); ctx.arc(-12, -18, 16, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(12, -18, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = leaf2;
  ctx.beginPath(); ctx.arc(0, -30, 19, 0, Math.PI * 2); ctx.fill();
  // A few apples on a healthy tree.
  if (node.hits > 0) {
    ctx.fillStyle = '#d94f4f';
    ctx.beginPath(); ctx.arc(-8, -26, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(10, -20, 2.5, 0, Math.PI * 2); ctx.fill();
  } else {
    // A stump, freshly cut.
    ctx.fillStyle = '#7a5a38';
    ctx.beginPath(); ctx.arc(0, -2, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a87c4e';
    ctx.beginPath(); ctx.arc(0, -2, 8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawRock(ctx, node, night) {
  ctx.fillStyle = night ? '#55555e' : PALETTE.rock;
  ctx.beginPath();
  ctx.ellipse(node.x, node.y, node.radius, node.radius * 0.75, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = night ? '#43434b' : PALETTE.rockDark;
  ctx.beginPath();
  ctx.ellipse(node.x - 6, node.y + 4, node.radius * 0.55, node.radius * 0.4, 0.3, 0, Math.PI * 2);
  ctx.fill();
  if (node.hits <= 0) {
    ctx.strokeStyle = night ? '#33333a' : '#5c5c62';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(node.x - 10, node.y - 8); ctx.lineTo(node.x + 2, node.y + 2); ctx.lineTo(node.x + 12, node.y - 6);
    ctx.stroke();
  }
}

function drawBush(ctx, node, night) {
  ctx.fillStyle = night ? '#16301c' : PALETTE.bushLeaf;
  ctx.beginPath(); ctx.arc(node.x - 9, node.y - 4, 11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(node.x + 9, node.y - 4, 11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(node.x, node.y - 12, 13, 0, Math.PI * 2); ctx.fill();
  if (node.hits > 0) {
    ctx.fillStyle = PALETTE.berry;
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 + 0.6;
      ctx.beginPath();
      ctx.arc(node.x + Math.cos(a) * 10, node.y - 8 + Math.sin(a) * 7, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCampfire(ctx, fire, time, night) {
  const flick = 1 + Math.sin(time * 11 + fire.flicker) * 0.12 + Math.sin(time * 23 + fire.flicker * 2) * 0.06;
  // Warm glow on the ground.
  const glow = ctx.createRadialGradient(fire.x, fire.y, 6, fire.x, fire.y, 120 * flick);
  glow.addColorStop(0, 'rgba(255, 190, 80, 0.34)');
  glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(fire.x, fire.y, 120 * flick, 0, Math.PI * 2); ctx.fill();
  // Stone ring.
  ctx.fillStyle = '#6f6f76';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(fire.x + Math.cos(a) * 18, fire.y + Math.sin(a) * 13, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Logs.
  ctx.strokeStyle = '#5a3a20';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(fire.x - 12, fire.y + 4); ctx.lineTo(fire.x + 12, fire.y - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(fire.x + 12, fire.y + 4); ctx.lineTo(fire.x - 12, fire.y - 4); ctx.stroke();
  // Flame: three tongues.
  ctx.fillStyle = PALETTE.fireEdge;
  ctx.beginPath();
  ctx.ellipse(fire.x, fire.y - 10 * flick, 11, 17 * flick, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.fireMid;
  ctx.beginPath();
  ctx.ellipse(fire.x, fire.y - 8 * flick, 7.5, 12 * flick, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath();
  ctx.ellipse(fire.x, fire.y - 5 * flick, 4, 7.5 * flick, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawWolf(ctx, wolf, time) {
  const bob = Math.sin(time * 10 + wolf.x) * 1.5;
  ctx.save();
  ctx.translate(wolf.x, wolf.y + bob);
  ctx.rotate(wolf.face ?? 0);
  // Tail, body, head, ears — a grey shape the player reads at a glance.
  ctx.fillStyle = PALETTE.wolfDark;
  ctx.beginPath(); ctx.ellipse(-20, 0, 10, 4, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.wolf;
  ctx.beginPath(); ctx.ellipse(0, 0, 18, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(16, 0, 9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(10, -8); ctx.lineTo(13, -16); ctx.lineTo(17, -8); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(18, -8); ctx.lineTo(21, -16); ctx.lineTo(25, -8); ctx.closePath(); ctx.fill();
  // Snout and glowing eyes.
  ctx.fillStyle = PALETTE.wolfDark;
  ctx.beginPath(); ctx.ellipse(24, 0, 5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.wolfEye;
  ctx.beginPath(); ctx.arc(15, -4, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(15, 4, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Health pips above a hurt wolf.
  if (wolf.health < WOLF.health) {
    ctx.fillStyle = '#e84e5c';
    for (let i = 0; i < wolf.health; i += 1) {
      ctx.fillRect(wolf.x - 10 + i * 11, wolf.y - 26, 9, 3);
    }
  }
}

function drawPlayer(ctx, player, time) {
  const p = player;
  const blink = p.invuln > 0 && Math.floor(time * 12) % 2 === 0;
  ctx.save();
  ctx.translate(p.x, p.y);
  if (blink) ctx.globalAlpha = 0.35;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 12, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Bob while walking.
  const bob = p.moving ? Math.sin(time * 12) * 2 : Math.sin(time * 2) * 0.8;
  ctx.translate(0, bob * 0.4);
  // Lantern glow (the wanderer's own small light).
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 74);
  glow.addColorStop(0, 'rgba(255, 210, 120, 0.20)');
  glow.addColorStop(1, 'rgba(255, 210, 120, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, 74, 0, Math.PI * 2); ctx.fill();
  // Body: coat, head, hat.
  ctx.fillStyle = PALETTE.playerCoat;
  ctx.beginPath(); ctx.arc(0, 2, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.playerSkin;
  ctx.beginPath(); ctx.arc(0, -8, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.playerHat;
  ctx.beginPath(); ctx.ellipse(0, -12, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-7, -22, 14, 10);
  // The axe, swung toward the facing.
  const swing = p.swingT > 0 ? 1 - p.swingT / PLAYER.swingTime : 0;
  const axeAngle = p.face + (p.swingT > 0 ? -1.1 + swing * 2.2 : 0.5);
  const ax = Math.cos(axeAngle) * 18;
  const ay = Math.sin(axeAngle) * 18 + 2;
  ctx.strokeStyle = '#7a5a38';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(ax, ay); ctx.stroke();
  ctx.fillStyle = '#c8ccd4';
  ctx.beginPath(); ctx.arc(ax, ay, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawBar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0) {
    roundRect(ctx, x + 2, y + 2, Math.max(6, (w - 4) * frac), h - 4, (h - 4) / 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 13px ' + '"Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${icon} ${label}`, x + 8, y + h / 2 + 0.5);
}

function drawHud(ctx, state, best) {
  const night = isNight(state);
  ctx.save();
  // Top bar.
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, 12, 10, 560, 58, 10);
  ctx.fill();
  drawBar(ctx, 24, 20, 220, 20, state.health / 100, PALETTE.heart, `${Math.ceil(state.health)}`, '♥');
  drawBar(ctx, 24, 44, 220, 20, state.hunger / 100, PALETTE.hunger, `${Math.ceil(state.hunger)}`, '🍖');
  // Day + clock.
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Day ${state.day} · ${cycleLabel(state)}`, 264, 30);
  const dialX = 300;
  const dialY = 54;
  ctx.strokeStyle = '#8b93a3';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(dialX, dialY, 9, 0, Math.PI * 2); ctx.stroke();
  const angle = -Math.PI / 2 + state.cycle * Math.PI * 2;
  ctx.strokeStyle = night ? '#e8e6ff' : '#ffcf5c';
  ctx.beginPath(); ctx.moveTo(dialX, dialY); ctx.lineTo(dialX + Math.cos(angle) * 8, dialY + Math.sin(angle) * 8); ctx.stroke();
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '13px "Trebuchet MS", sans-serif';
  ctx.fillText(night ? 'Night — wolves hunt' : 'Day — gather & build', 322, 54);
  // Score.
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Score ${state.score}`, 560, 30);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '12px "Trebuchet MS", sans-serif';
  ctx.fillText(`Best ${best}`, 560, 52);
  ctx.textAlign = 'left';

  // Inventory, bottom left: wood, stone, berries, built.
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, 12, FIELD.height - 64, 430, 52, 10);
  ctx.fill();
  const items = [
    { label: 'Wood', n: state.inv.wood, color: '#b98d5c', glyph: '🪵' },
    { label: 'Stone', n: state.inv.stone, color: '#9a9aa2', glyph: '🪨' },
    { label: 'Berries', n: state.inv.berry, color: '#c94f6d', glyph: '🫐' },
    { label: 'Built', n: state.built, color: '#ffcf5c', glyph: '🔥' },
  ];
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.textBaseline = 'middle';
  let ix = 28;
  for (const item of items) {
    ctx.fillStyle = item.color;
    ctx.fillText(`${item.glyph} ${item.n}`, ix, FIELD.height - 38);
    ix += 104;
  }
  ctx.restore();

  // Craft hints, bottom right.
  ctx.save();
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, FIELD.width - 372, FIELD.height - 64, 360, 52, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Click / E — chop & gather     F — eat berry', FIELD.width - 356, FIELD.height - 46);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.fillText('C — campfire (5 wood)     V — wall (4 wood + 2 stone)', FIELD.width - 356, FIELD.height - 26);
  ctx.restore();

  // Transient message, centre top.
  if (state.messageT > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.messageT);
    ctx.fillStyle = PALETTE.hudPanel;
    const w = 520;
    roundRect(ctx, (FIELD.width - w) / 2, 82, w, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, FIELD.width / 2, 100);
    ctx.restore();
  }

  // Low-health warning.
  if (state.health <= 25 && !state.over) {
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.2 * Math.sin(state.time * 6);
    ctx.fillStyle = '#e84e5c';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.restore();
  }
}

function drawWorld(ctx, state, time) {
  const light = daylight(state);
  const night = isNight(state);
  // Grass, shaded by the light.
  ctx.fillStyle = lerpColor(PALETTE.grassNight, PALETTE.grassDay, light);
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = lerpColor(PALETTE.grassNight2, PALETTE.grassDay2, light);
  for (let i = 0; i < 40; i += 1) {
    const gx = (i * 173) % FIELD.width;
    const gy = 90 + ((i * 97) % 600);
    ctx.beginPath(); ctx.ellipse(gx, gy, 90, 42, 0.4, 0, Math.PI * 2); ctx.fill();
  }
  // The pond.
  const pond = WORLD_GEN.pond;
  ctx.fillStyle = lerpColor(PALETTE.pondNight, PALETTE.pondDay, light);
  ctx.beginPath(); ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath(); ctx.ellipse(pond.x - 30, pond.y - 18, 60, 16, -0.3, 0, Math.PI * 2); ctx.fill();
  // Clouds drift across the sky band.
  ctx.fillStyle = night ? 'rgba(20, 26, 48, 0.7)' : 'rgba(255,255,255,0.55)';
  for (const cloud of state.clouds) {
    ctx.beginPath(); ctx.ellipse(cloud.x, cloud.y, cloud.size, cloud.size * 0.32, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cloud.x + cloud.size * 0.5, cloud.y + 6, cloud.size * 0.6, cloud.size * 0.26, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Grass tufts and flowers.
  ctx.strokeStyle = lerpColor('#122412', '#3f6b34', light);
  ctx.lineWidth = 2;
  for (const tuft of state.tufts) {
    const sway = Math.sin(time * 1.2 + tuft.sway) * 2;
    ctx.beginPath();
    ctx.moveTo(tuft.x, tuft.y);
    ctx.lineTo(tuft.x + sway, tuft.y - tuft.tall);
    ctx.moveTo(tuft.x + 4, tuft.y);
    ctx.lineTo(tuft.x + 4 + sway, tuft.y - tuft.tall * 0.8);
    ctx.stroke();
  }
  for (const flower of state.flowers) {
    ctx.fillStyle = flower.color;
    ctx.beginPath(); ctx.arc(flower.x, flower.y, 2.5, 0, Math.PI * 2); ctx.fill();
  }
  // The clearing's fire pit stones, where the wanderer woke.
  ctx.fillStyle = lerpColor('#3c3c40', '#8d8d94', light);
  ctx.beginPath(); ctx.arc(WORLD_GEN.clearing.x, WORLD_GEN.clearing.y, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = lerpColor(PALETTE.dirtDark, PALETTE.dirt, light);
  ctx.beginPath(); ctx.arc(WORLD_GEN.clearing.x, WORLD_GEN.clearing.y, 20, 0, Math.PI * 2); ctx.fill();

  // Walls, then nodes sorted by y, then campfires, wolves, player.
  for (const wall of state.walls) {
    ctx.fillStyle = PALETTE.wall;
    ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
    ctx.fillStyle = PALETTE.wallTop;
    ctx.fillRect(wall.x, wall.y, wall.w, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 1; i < 4; i += 1) ctx.fillRect(wall.x + i * 11, wall.y + 5, 2, wall.h - 5);
  }
  const drawables = [];
  for (const node of state.nodes) drawables.push({ y: node.y, draw: () => {
    if (node.kind === 'tree') drawTree(ctx, node, time, night);
    else if (node.kind === 'rock') drawRock(ctx, node, night);
    else drawBush(ctx, node, night);
  } });
  for (const fire of state.campfires) drawables.push({ y: fire.y, draw: () => drawCampfire(ctx, fire, time, night) });
  for (const wolf of state.wolves) drawables.push({ y: wolf.y, draw: () => drawWolf(ctx, wolf, time) });
  drawables.push({ y: state.player.y, draw: () => drawPlayer(ctx, state.player, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  // Particles.
  for (const p of state.particles) {
    const alpha = Math.max(0, p.life / p.max);
    if (p.kind === 'ember') {
      ctx.fillStyle = `rgba(255, ${Math.floor(140 + 60 * alpha)}, 60, ${alpha})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'fly') {
      ctx.fillStyle = `rgba(190, 255, 130, ${0.4 + 0.6 * Math.abs(Math.sin(time * 3 + p.x))})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'leaf') {
      ctx.fillStyle = `rgba(214, 164, 60, ${alpha * 0.8})`;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.life * 2);
      ctx.fillRect(-3, -2, 6, 4);
      ctx.restore();
    } else if (p.kind === 'rain') {
      ctx.strokeStyle = PALETTE.rain;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 4, p.y + 16); ctx.stroke();
    } else {
      ctx.fillStyle = `rgba(240, 230, 200, ${alpha})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Floating score text.
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  // Night veil with holes of warm light around fires and the lantern.
  if (light < 1) {
    const veil = ctx.createRadialGradient(
      state.player.x, state.player.y, 60,
      state.player.x, state.player.y, 420,
    );
    veil.addColorStop(0, `rgba(8, 12, 34, ${0.42 * (1 - light)})`);
    veil.addColorStop(1, `rgba(8, 12, 34, ${0.68 * (1 - light)})`);
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Firelight and lantern light glow back over the dark, additively.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const fire of state.campfires) {
      const g = ctx.createRadialGradient(fire.x, fire.y, 10, fire.x, fire.y, 150);
      g.addColorStop(0, 'rgba(255, 170, 60, 0.30)');
      g.addColorStop(1, 'rgba(255, 140, 40, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(fire.x, fire.y, 150, 0, Math.PI * 2); ctx.fill();
    }
    const lamp = ctx.createRadialGradient(state.player.x, state.player.y, 8, state.player.x, state.player.y, 90);
    lamp.addColorStop(0, 'rgba(255, 210, 120, 0.16)');
    lamp.addColorStop(1, 'rgba(255, 210, 120, 0)');
    ctx.fillStyle = lamp;
    ctx.beginPath(); ctx.arc(state.player.x, state.player.y, 90, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Rain streaks over everything.
  if (isRaining(state)) {
    ctx.fillStyle = 'rgba(120, 140, 180, 0.08)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(10, 14, 10, 0.66)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 54px "Trebuchet MS", sans-serif';
  ctx.fillText(title, FIELD.width / 2, 250);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '19px "Trebuchet MS", sans-serif';
  let y = 300;
  for (const line of lines) {
    ctx.fillText(line, FIELD.width / 2, y);
    y += 30;
  }
}

export function draw(ctx, state, screen, best, time) {
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  if (screen === SCREEN_TITLE) {
    drawWorld(ctx, state, time);
    overlay(ctx, 'EMBER HOLLOW', [
      'A tiny survival tale — gather by day, build a fire, outlast the night.',
      '',
      'WASD / arrows — walk      Click or E — chop, mine & pick berries',
      'F — eat a berry      C — campfire (5 wood)      V — wall (4 wood + 2 stone)',
      'Wolves hunt after dark. Firelight keeps them away. Don\'t starve.',
      '',
      best > 0 ? `Best score: ${best}` : 'No one has survived this hollow yet.',
      '',
      'Click or press Enter to begin',
    ], PALETTE.title);
    return;
  }
  drawWorld(ctx, state, time);
  drawHud(ctx, state, best);
  if (screen === SCREEN_OVER) {
    overlay(ctx, 'THE HOLLOW KEEPS YOU', [
      `You survived ${state.day - 1} ${state.day - 1 === 1 ? 'night' : 'nights'} — score ${state.score}.`,
      `Gathered ${state.gathered} ${state.gathered === 1 ? 'time' : 'times'} · built ${state.built} ${state.built === 1 ? 'thing' : 'things'} · drove off ${state.wolvesSlain} ${state.wolvesSlain === 1 ? 'wolf' : 'wolves'}.`,
      state.score > 0 && state.score >= best ? 'A new best score for the hollow!' : `Best score: ${best}`,
      '',
      'Press Enter or click to try again',
    ], '#ff9a7a');
  } else if (screen === SCREEN_PAUSE) {
    overlay(ctx, 'PAUSED', [
      'The hollow waits. The wolves do not, quite.',
      '',
      'Press P or Esc to carry on',
    ], PALETTE.title);
  }
}
