// Garden entities: soil beds with crops at growth stages, aphid pests, crows,
// and the gardener with a watering can. The world steps them; this file creates
// and steers them.

import { BEDS, CROPS, FIELD, GARDENER, MOISTURE, PEST, WELL } from './config.js';

export const STAGE_EMPTY = 'empty';
export const STAGE_SEED = 'seed';
export const STAGE_SPROUT = 'sprout';
export const STAGE_BUDDING = 'budding';
export const STAGE_RIPE = 'ripe';
export const STAGE_WILTED = 'wilted';

export function createBeds() {
  const beds = [];
  for (let row = 0; row < BEDS.rows; row += 1) {
    for (let col = 0; col < BEDS.cols; col += 1) {
      const x = BEDS.x + col * (BEDS.w + BEDS.gapX);
      const y = BEDS.y + row * (BEDS.h + BEDS.gapY);
      beds.push({
        col,
        row,
        x,
        y,
        w: BEDS.w,
        h: BEDS.h,
        cx: x + BEDS.w / 2,
        cy: y + BEDS.h / 2,
        crop: null,
        growth: 0,
        moisture: 60,
        dryTime: 0,
        ripeTime: 0,
        waterings: 0,
        health: 1,
        shake: 0,
      });
    }
  }
  return beds;
}

export function bedStage(bed) {
  if (!bed.crop) return STAGE_EMPTY;
  if (bed.health <= 0) return STAGE_WILTED;
  if (bed.growth >= 1) return STAGE_RIPE;
  if (bed.growth >= 0.62) return STAGE_BUDDING;
  if (bed.growth >= 0.22) return STAGE_SPROUT;
  return STAGE_SEED;
}

export function plantCrop(bed, cropKey) {
  bed.crop = cropKey;
  bed.growth = 0;
  bed.moisture = Math.max(bed.moisture, MOISTURE.plantMoisture);
  bed.dryTime = 0;
  bed.ripeTime = 0;
  bed.waterings = 0;
  bed.soaked = false;
  bed.health = 1;
}

export function clearBed(bed) {
  bed.crop = null;
  bed.growth = 0;
  bed.dryTime = 0;
  bed.ripeTime = 0;
  bed.waterings = 0;
  bed.health = 1;
}

export function createGardener() {
  return {
    x: FIELD.width / 2,
    y: FIELD.height - 90,
    vx: 0,
    vy: 0,
    radius: GARDENER.radius,
    facing: 1,
    walkCycle: 0,
    tank: GARDENER.tankMax,
    sprayTimer: 0,
    toolAnim: 0,
    toolKind: 'idle',
    seedIndex: 0,
  };
}

export function createAphid(rng) {
  const side = rng.int(0, 3);
  let x = 20;
  let y = 20;
  if (side === 0) {
    x = rng.range(40, FIELD.width - 40);
    y = 130;
  } else if (side === 1) {
    x = 20;
    y = rng.range(150, FIELD.height - 60);
  } else if (side === 2) {
    x = FIELD.width - 20;
    y = rng.range(150, FIELD.height - 60);
  } else {
    x = rng.range(40, FIELD.width - 40);
    y = FIELD.height - 24;
  }
  return { x, y, vx: 0, vy: 0, radius: 7, targetBed: null, eatTime: 0, idleTime: 0, wing: rng.range(0, Math.PI * 2), wobble: rng.range(0, Math.PI * 2) };
}

/** Steer an aphid toward its target bed; returns true while it is eating the crop. */
export function steerAphid(aphid, beds, dt, rng) {
  aphid.wing += dt * 26;
  aphid.wobble += dt * 5;
  if (!aphid.targetBed || !aphid.targetBed.crop || aphid.targetBed.health <= 0) {
    let best = null;
    let bestDist = Infinity;
    for (const bed of beds) {
      if (!bed.crop || bed.health <= 0) continue;
      const dist = Math.hypot(bed.cx - aphid.x, bed.cy - aphid.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = bed;
      }
    }
    aphid.targetBed = best;
    aphid.eatTime = 0;
  }
  if (!aphid.targetBed) {
    // Nothing to eat: wander a while, then move on to another garden.
    aphid.idleTime += dt;
    aphid.x += Math.cos(aphid.wobble) * 14 * dt;
    aphid.y += Math.sin(aphid.wobble * 1.3) * 10 * dt;
    return false;
  }
  aphid.idleTime = 0;
  const bed = aphid.targetBed;
  const dx = bed.cx - aphid.x;
  const dy = bed.cy - aphid.y;
  const dist = Math.hypot(dx, dy) || 1;
  if (dist < 30) {
    aphid.eatTime += dt;
    aphid.x += Math.cos(aphid.wobble * 2) * 8 * dt;
    aphid.y += Math.sin(aphid.wobble * 2.3) * 8 * dt;
    return true;
  }
  const speed = PEST.aphidSpeed * (0.85 + (Math.sin(aphid.wobble) + 1) * 0.15);
  aphid.vx += ((dx / dist) * speed - aphid.vx) * Math.min(1, dt * 3);
  aphid.vy += ((dy / dist) * speed - aphid.vy) * Math.min(1, dt * 3);
  aphid.x += aphid.vx * dt;
  aphid.y += aphid.vy * dt;
  void rng;
  return false;
}

export function createCrow(rng, beds) {
  const ripe = beds.filter((bed) => bed.crop && bed.growth >= 1 && bed.health > 0);
  const target = ripe.length > 0 ? rng.pick(ripe) : rng.pick(beds);
  return {
    x: rng.chance(0.5) ? -40 : FIELD.width + 40,
    y: rng.range(90, 180),
    state: 'warn',
    warnTime: PEST.crowWarnTime,
    targetBed: target,
    flap: 0,
    vx: 0,
    vy: 0,
  };
}

/**
 * Crow behaviour: warns with a shadow over its target, swoops in, and steals the
 * crop unless the gardener is close enough to scare it off. Returns 'stole' once.
 */
export function steerCrow(crow, gardener, dt) {
  crow.flap += dt * 14;
  const bed = crow.targetBed;
  if (crow.state === 'warn') {
    crow.warnTime -= dt;
    crow.x += (bed.cx - crow.x) * Math.min(1, dt * 1.2);
    crow.y += (120 - crow.y) * Math.min(1, dt * 2);
    if (crow.warnTime <= 0) crow.state = 'swoop';
    return null;
  }
  if (crow.state === 'swoop') {
    const dx = bed.cx - crow.x;
    const dy = bed.cy - 18 - crow.y;
    const dist = Math.hypot(dx, dy) || 1;
    crow.x += (dx / dist) * 330 * dt;
    crow.y += (dy / dist) * 330 * dt;
    const gardenerNear = Math.hypot(gardener.x - bed.cx, gardener.y - bed.cy) < 120;
    if (gardenerNear && dist < 190) {
      crow.state = 'flee';
      return 'scared';
    }
    if (dist < 16) {
      crow.state = 'flee';
      return bed.crop && bed.growth >= 1 ? 'stole' : 'missed';
    }
    return null;
  }
  crow.x += (crow.x < FIELD.width / 2 ? -1 : 1) * 300 * dt;
  crow.y -= 130 * dt;
  return crow.x < -70 || crow.x > FIELD.width + 70 || crow.y < -60 ? 'gone' : null;
}

export function nearWell(gardener) {
  return Math.hypot(gardener.x - WELL.x, gardener.y - WELL.y) < WELL.radius + 26;
}

export function cropValue(cropKey, season, perfect) {
  const base = CROPS[cropKey].value * season.priceMul;
  return Math.round(perfect ? base * 2 : base);
}
