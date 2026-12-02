// Screenshot scenes behind ?shot=garden|title|harvest|over. Each scene plays the
// real rules forward with a seeded autopilot gardener, so every frame is a garden
// a player could really have grown, and the same seed always gives the same frame.

import { CROP_KEYS, CROPS, FIELD, GARDENER, MOISTURE, STEP, WELL } from './config.js';
import { STAGE_RIPE, bedStage } from './garden.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const NO_EDGES = { tool: false, spray: false, seed: -1, start: false, pause: false, mute: false, help: false };

function moveToward(gardener, x, y, input) {
  const dx = x - gardener.x;
  const dy = y - gardener.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 14) return dist;
  input.moveX = dx / dist;
  input.moveY = dy / dist;
  return dist;
}

/**
 * A diligent gardener: harvests ripe crops first, waters the driest bed, plants
 * empty beds with the best affordable seed, sprays aphids on sight, refills the
 * can at the well and stands guard when a crow warns. `skill` 1 is diligent;
 * a low skill forgets to water and spray, so the garden withers (game-over shot).
 */
export function autopilotInput(state, skill) {
  const g = state.gardener;
  const input = { moveX: 0, moveY: 0, aimX: g.x, aimY: g.y - 60, toolHeld: false };
  const edges = { ...NO_EDGES };

  const ripe = state.beds.filter((bed) => bedStage(bed) === STAGE_RIPE);
  const urgentRipe = ripe.filter((bed) => bed.ripeTime > 8);
  const criticalDry = state.beds.filter((bed) => bed.crop && bed.health > 0 && bed.moisture < 12);
  const dry = state.beds.filter((bed) => bed.crop && bed.health > 0 && bed.moisture < 30);
  const eatingAphids = state.aphids.filter((aphid) => aphid.targetBed && aphid.eatTime > 0);
  const empty = state.beds.filter((bed) => !bed.crop);
  const wilted = state.beds.filter((bed) => bed.crop && bed.health <= 0);
  const crowWarn = state.crows.find((crow) => crow.state === 'warn' || crow.state === 'swoop');

  let task = null;
  if (crowWarn && skill > 0.5) task = { x: crowWarn.targetBed.cx, y: crowWarn.targetBed.cy + 70, kind: 'guard' };
  else if (urgentRipe.length > 0) task = { x: urgentRipe[0].cx, y: urgentRipe[0].cy + 66, bed: urgentRipe[0], kind: 'harvest' };
  else if (criticalDry.length > 0 && skill > 0.3) {
    const driest = criticalDry.reduce((a, b) => (a.moisture < b.moisture ? a : b));
    task = g.tank >= GARDENER.waterPerUse
      ? { x: driest.cx, y: driest.cy + 66, bed: driest, kind: 'water' }
      : { x: WELL.x - 40, y: WELL.y + 10, kind: 'refill' };
  } else if (eatingAphids.length > 0 && skill > 0.45) {
    const aphid = eatingAphids[0];
    task = { x: aphid.x, y: aphid.y + 40, aimX: aphid.x, aimY: aphid.y, kind: 'spray' };
  } else if (ripe.length > 0) task = { x: ripe[0].cx, y: ripe[0].cy + 66, bed: ripe[0], kind: 'harvest' };
  else if (dry.length > 0 && skill > 0.3) {
    const driest = dry.reduce((a, b) => (a.moisture < b.moisture ? a : b));
    task = g.tank >= GARDENER.waterPerUse
      ? { x: driest.cx, y: driest.cy + 66, bed: driest, kind: 'water' }
      : { x: WELL.x - 40, y: WELL.y + 10, kind: 'refill' };
  } else if (wilted.length > 0) task = { x: wilted[0].cx, y: wilted[0].cy + 66, bed: wilted[0], kind: 'clear' };
  else if (empty.length > 0) {
    const bed = empty[0];
    // Pick the best seed actually in hand (or affordable); skip planting when broke.
    let seedIndex = -1;
    const preference = state.score >= 400 ? [2, 1, 0] : state.score >= 120 ? [1, 2, 0] : [0, 1, 2];
    for (const idx of preference) {
      const key = CROP_KEYS[idx];
      if (state.seeds[key] > 0 || state.score >= CROPS[key].seedCost) {
        seedIndex = idx;
        break;
      }
    }
    if (seedIndex >= 0) task = { x: bed.cx, y: bed.cy + 66, bed, kind: 'plant', seedIndex };
  }
  if (!task && state.aphids.length > 0 && skill > 0.45) {
    const aphid = state.aphids[0];
    task = { x: aphid.x, y: aphid.y + 40, aimX: aphid.x, aimY: aphid.y, kind: 'spray' };
  }

  if (!task) {
    moveToward(g, FIELD.width / 2, FIELD.height - 110, input);
    return { input, edges };
  }
  const dist = moveToward(g, task.x, task.y, input);
  const aimX = task.aimX !== undefined ? task.aimX : task.bed ? task.bed.cx : task.x;
  const aimY = task.aimY !== undefined ? task.aimY : task.bed ? task.bed.cy : task.y;
  input.aimX = aimX;
  input.aimY = aimY;
  const inRange = Math.hypot(aimX - g.x, aimY - g.y) <= GARDENER.reach + 40;
  if (dist < 26 && inRange) {
    if (task.kind === 'plant') edges.seed = task.seedIndex;
    if (task.kind !== 'guard' && task.kind !== 'refill') edges.tool = true;
    if (task.kind === 'spray' && state.aphids.length >= 3) edges.spray = true;
  }
  void MOISTURE;
  void CROP_KEYS;
  return { input, edges };
}

function playForward(world, seconds, skill, stopWhen) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const { input, edges } = autopilotInput(world.state, skill);
    world.step(STEP, input, edges);
    if (world.state.gameOver) break;
    if (stopWhen && stopWhen(world)) break;
  }
}

function grownBeds(world) {
  return world.state.beds.filter((bed) => bed.crop && bed.health > 0).length;
}

function ripeBeds(world) {
  return world.state.beds.filter((bed) => bedStage(bed) === STAGE_RIPE).length;
}

/**
 * Stage the named scene. garden: a lush summer garden mid-work (the cover).
 * title: the seeded title garden. harvest: an autumn perfect-harvest moment.
 * over: a forgetful gardener's garden, lost to drought and pests.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'title') {
    world.seedTitleGarden();
    for (let i = 0; i < 3 / STEP; i += 1) world.stepAttract(STEP);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'harvest') {
    playForward(world, 720, 1, (w) => w.calendar.day >= 9 && ripeBeds(w) >= 2 && grownBeds(w) >= 8);
    // Freeze just after a harvest lands, so the +points text and sparkle are on screen.
    const scoreBefore = world.state.score;
    const cap = Math.floor(30 / STEP);
    for (let i = 0; i < cap; i += 1) {
      const { input, edges } = autopilotInput(world.state, 1);
      world.step(STEP, input, edges);
      if (world.state.score > scoreBefore) break;
      if (world.state.gameOver) break;
    }
    playForward(world, 0.35, 1, null);
    return { screen: SCREEN_PLAY, best: Math.max(world.state.score + 2400, 5200) };
  }
  if (name === 'over') {
    playForward(world, 900, 0.48, null);
    return { screen: world.state.gameOver ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  playForward(world, 420, 1, (w) => {
    const stages = w.state.beds.map((bed) => bedStage(bed));
    const ripe = stages.filter((s) => s === STAGE_RIPE).length;
    const budding = stages.filter((s) => s === 'budding').length;
    return w.calendar.day >= 6 && grownBeds(w) >= 9 && ripe >= 2 && budding >= 2;
  });
  // Freeze mid-watering: walk the gardener to a thirsty bed and pour.
  playForward(world, 25, 1, (w) => w.state.gardener.toolKind === 'water' && w.state.gardener.toolAnim > 0.2 && ripeBeds(w) >= 1);
  return { screen: SCREEN_PLAY, best: Math.max(world.state.score + 1800, 3900) };
}
