// The garden simulation: gardener movement and the smart tool, crop growth and
// moisture, pest and crow pressure, the seed economy, hearts and day/season flow.
// One fixed step at a time; sound and screens react to the events a step returns.

import { CROP_KEYS, CROPS, FIELD, GARDENER, MOISTURE, PEST, SCORE, pressureForDay } from './config.js';
import {
  STAGE_RIPE,
  bedStage,
  clearBed,
  createAphid,
  createBeds,
  createCrow,
  createGardener,
  cropValue,
  nearWell,
  plantCrop,
  steerAphid,
  steerCrow,
} from './garden.js';
import { createCalendar } from './seasons.js';

export const EVENT_NONE = 0;
export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_REFILL = 4;
export const EVENT_HARVEST = 8;
export const EVENT_PERFECT = 16;
export const EVENT_SPRAY = 32;
export const EVENT_PEST_DOWN = 64;
export const EVENT_PEST_EAT = 128;
export const EVENT_CROW = 256;
export const EVENT_WILT = 512;
export const EVENT_HEART_LOST = 1024;
export const EVENT_DAY = 2048;
export const EVENT_SEASON = 4096;
export const EVENT_BUY = 8192;
export const EVENT_DENIED = 16384;
export const EVENT_GAME_OVER = 32768;
export const EVENT_HEART_GAIN = 65536;

export function createWorld(rng, effects) {
  const calendar = createCalendar(rng);
  const state = {
    gardener: createGardener(),
    beds: createBeds(),
    aphids: [],
    crows: [],
    score: 0,
    hearts: SCORE.startHearts,
    seeds: { ...SCORE.startSeeds },
    harvested: { sprout: 0, berry: 0, melon: 0 },
    perfects: 0,
    totalHarvests: 0,
    combo: 0,
    comboTimer: 0,
    time: 0,
    bannerText: '',
    bannerTimer: 0,
    pestTimer: 6,
    crowTimer: 30,
    nextExtraHeart: SCORE.extraHeartEvery,
    gameOver: false,
    pendingEvents: EVENT_NONE,
  };

  function loseHeart(x, y, reason) {
    if (state.gameOver) return;
    state.hearts -= 1;
    state.combo = 0;
    effects.floatingText(x, y - 26, reason, '#e5484d', 17);
    effects.addShake(5);
    state.pendingEvents |= EVENT_HEART_LOST;
    if (state.hearts <= 0) {
      state.gameOver = true;
      state.pendingEvents |= EVENT_GAME_OVER;
    }
  }

  function addScore(amount, x, y, label) {
    state.score += amount;
    effects.floatingText(x, y, `${label || ''}+${amount}`, '#d9a521', 17);
    if (state.score >= state.nextExtraHeart) {
      state.nextExtraHeart += SCORE.extraHeartEvery;
      if (state.hearts < SCORE.maxHearts) {
        state.hearts += 1;
        effects.floatingText(state.gardener.x, state.gardener.y - 34, '+1 HEART', '#e5484d', 18);
        state.pendingEvents |= EVENT_HEART_GAIN;
      }
    }
  }

  function bedAt(x, y) {
    for (const bed of state.beds) {
      if (x >= bed.x && x <= bed.x + bed.w && y >= bed.y && y <= bed.y + bed.h) return bed;
    }
    return null;
  }

  function inReach(x, y) {
    const g = state.gardener;
    return Math.hypot(x - g.x, y - g.y) <= GARDENER.reach + 40;
  }

  function useTool(x, y) {
    const g = state.gardener;
    if (!inReach(x, y)) {
      effects.floatingText(x, y - 10, 'too far', '#5c6e54', 13);
      state.pendingEvents |= EVENT_DENIED;
      return;
    }
    // Pests first: a click near an aphid sprays it.
    let sprayed = false;
    for (let i = state.aphids.length - 1; i >= 0; i -= 1) {
      const aphid = state.aphids[i];
      if (Math.hypot(aphid.x - x, aphid.y - y) < GARDENER.sprayRadius) {
        state.aphids.splice(i, 1);
        effects.leafBurst(aphid.x, aphid.y, '#4a3728');
        sprayed = true;
      }
    }
    if (sprayed) {
      g.toolAnim = 0.3;
      g.toolKind = 'spray';
      state.pendingEvents |= EVENT_SPRAY | EVENT_PEST_DOWN;
      return;
    }
    const bed = bedAt(x, y);
    if (!bed) {
      if (nearWell(g) || Math.hypot(x - 862, y - 520) < 60) refillTank();
      return;
    }
    const stage = bedStage(bed);
    if (stage === STAGE_RIPE) {
      harvestBed(bed);
      return;
    }
    if (!bed.crop) {
      plantBed(bed);
      return;
    }
    if (bed.health <= 0) {
      clearBed(bed);
      effects.soilPuff(bed.cx, bed.cy);
      g.toolAnim = 0.25;
      g.toolKind = 'dig';
      return;
    }
    waterBed(bed);
  }

  function plantBed(bed) {
    const g = state.gardener;
    const key = CROP_KEYS[g.seedIndex];
    const crop = CROPS[key];
    if (state.seeds[key] <= 0) {
      if (state.score >= crop.seedCost) {
        state.score -= crop.seedCost;
        state.seeds[key] += 1;
        state.pendingEvents |= EVENT_BUY;
        effects.floatingText(bed.cx, bed.cy - 34, `-${crop.seedCost} seed`, '#d9a521', 13);
      } else {
        effects.floatingText(bed.cx, bed.cy - 30, 'no seeds!', '#e5484d', 15);
        state.pendingEvents |= EVENT_DENIED;
        return;
      }
    }
    state.seeds[key] -= 1;
    plantCrop(bed, key);
    effects.soilPuff(bed.cx, bed.cy);
    g.toolAnim = 0.3;
    g.toolKind = 'plant';
    state.pendingEvents |= EVENT_PLANT;
  }

  function waterBed(bed) {
    const g = state.gardener;
    if (g.tank < GARDENER.waterPerUse) {
      effects.floatingText(g.x, g.y - 30, 'can empty — refill at the well!', '#4a90d9', 14);
      state.pendingEvents |= EVENT_DENIED;
      return;
    }
    g.tank -= GARDENER.waterPerUse;
    bed.moisture = MOISTURE.startAfterWater;
    bed.dryTime = 0;
    bed.shake = 0.2;
    effects.droplets(bed.cx, bed.y + 16, 16);
    g.toolAnim = 0.45;
    g.toolKind = 'water';
    state.pendingEvents |= EVENT_WATER;
  }

  function refillTank() {
    const g = state.gardener;
    if (g.tank >= GARDENER.tankMax) return;
    g.tank = GARDENER.tankMax;
    effects.sparkles(g.x, g.y - 16, '#6ec6ff', 8);
    effects.floatingText(g.x, g.y - 32, 'can refilled', '#4a90d9', 14);
    state.pendingEvents |= EVENT_REFILL;
  }

  function harvestBed(bed) {
    const g = state.gardener;
    const perfect = bed.ripeTime <= MOISTURE.perfectWindow;
    const base = cropValue(bed.crop, calendar.season, perfect);
    const comboBonus = perfect ? state.combo * 10 : 0;
    state.harvested[bed.crop] += 1;
    state.totalHarvests += 1;
    if (perfect) {
      state.perfects += 1;
      state.combo += 1;
      state.comboTimer = 6;
      effects.sparkles(bed.cx, bed.cy - 14, '#ffe66d', 14);
      state.pendingEvents |= EVENT_PERFECT;
    } else {
      state.combo = 0;
    }
    addScore(base + comboBonus, bed.cx, bed.cy - 30, perfect ? 'PERFECT ' : '');
    effects.leafBurst(bed.cx, bed.cy, CROPS[bed.crop].color);
    clearBed(bed);
    g.toolAnim = 0.3;
    g.toolKind = 'harvest';
    state.pendingEvents |= EVENT_HARVEST;
  }

  function sprayBurst() {
    const g = state.gardener;
    if (g.sprayTimer > 0) return;
    g.sprayTimer = GARDENER.sprayCooldown;
    g.toolAnim = 0.3;
    g.toolKind = 'spray';
    let downed = 0;
    for (let i = state.aphids.length - 1; i >= 0; i -= 1) {
      const aphid = state.aphids[i];
      if (Math.hypot(aphid.x - g.x, aphid.y - g.y) < GARDENER.sprayRadius + 40) {
        state.aphids.splice(i, 1);
        effects.leafBurst(aphid.x, aphid.y, '#4a3728');
        downed += 1;
      }
    }
    effects.sparkles(g.x, g.y, '#bfe3ff', 6);
    state.pendingEvents |= EVENT_SPRAY;
    if (downed > 0) state.pendingEvents |= EVENT_PEST_DOWN;
  }

  function stepGardener(dt, input, edges) {
    const g = state.gardener;
    if (g.sprayTimer > 0) g.sprayTimer -= dt;
    if (g.toolAnim > 0) g.toolAnim -= dt;
    if (edges.seed >= 0 && edges.seed <= 2) g.seedIndex = edges.seed;
    if (edges.seed === -2) g.seedIndex = (g.seedIndex + CROP_KEYS.length - 1) % CROP_KEYS.length;
    if (edges.seed === 1 && input.wheelSeed) g.seedIndex = (g.seedIndex + 1) % CROP_KEYS.length;

    const targetVx = input.moveX * GARDENER.speed;
    const targetVy = input.moveY * GARDENER.speed;
    const blend = Math.min(1, dt * 12);
    g.vx += (targetVx - g.vx) * blend;
    g.vy += (targetVy - g.vy) * blend;
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    g.x = Math.max(24, Math.min(FIELD.width - 24, g.x));
    g.y = Math.max(140, Math.min(FIELD.height - 24, g.y));
    const speed = Math.hypot(g.vx, g.vy);
    if (speed > 24) {
      g.walkCycle += dt * speed * 0.055;
      g.facing = g.vx < -8 ? -1 : g.vx > 8 ? 1 : g.facing;
    }
    if (nearWell(g) && g.tank < GARDENER.tankMax) refillTank();
    if (edges.tool) useTool(input.aimX, input.aimY);
    if (edges.spray) sprayBurst();
  }

  function stepBeds(dt) {
    const season = calendar.season;
    const weather = calendar.weather;
    for (const bed of state.beds) {
      if (bed.shake > 0) bed.shake -= dt;
      bed.moisture = Math.max(0, Math.min(MOISTURE.max, bed.moisture - MOISTURE.dryRate * season.dryMul * weather.dryMul * dt));
      // A soaking (moisture climbing past 85, by can or by rain) counts toward the
      // crop's water need; the soil must dry below 50 before another soaking counts.
      if (bed.moisture >= 85 && !bed.soaked) {
        bed.soaked = true;
        bed.waterings += 1;
      }
      if (bed.moisture < 50) bed.soaked = false;
      if (!bed.crop || bed.health <= 0) continue;
      const crop = CROPS[bed.crop];
      if (bed.moisture > 4) {
        bed.dryTime = 0;
        if (bed.growth < 1) {
          const wateredEnough = bed.waterings >= crop.waterNeed || bed.growth < 0.55;
          if (wateredEnough) bed.growth = Math.min(1, bed.growth + (dt / crop.growTime) * season.growthMul * weather.growthMul);
        } else {
          bed.ripeTime += dt;
          if (bed.ripeTime > MOISTURE.overripeAfter) {
            bed.health = 0;
            effects.leafBurst(bed.cx, bed.cy, '#8a7a52');
            state.pendingEvents |= EVENT_WILT;
            loseHeart(bed.cx, bed.cy, 'withered!');
          }
        }
      } else {
        bed.dryTime += dt;
        if (bed.dryTime > MOISTURE.wiltAfterDry) {
          bed.health = 0;
          effects.leafBurst(bed.cx, bed.cy, '#8a7a52');
          state.pendingEvents |= EVENT_WILT;
          loseHeart(bed.cx, bed.cy, 'dried out!');
        }
      }
    }
  }

  function stepPests(dt) {
    const pressure = pressureForDay(calendar.day);
    state.pestTimer -= dt;
    if (state.pestTimer <= 0) {
      state.pestTimer = pressure.pestInterval * rng.range(0.7, 1.3) / calendar.season.pestMul;
      if (state.aphids.length < 14) state.aphids.push(createAphid(rng));
      if (calendar.day >= 5 && rng.chance(0.4) && state.aphids.length < 14) state.aphids.push(createAphid(rng));
    }
    for (let i = state.aphids.length - 1; i >= 0; i -= 1) {
      const aphid = state.aphids[i];
      const eating = steerAphid(aphid, state.beds, dt, rng);
      if (aphid.idleTime > 20) {
        state.aphids.splice(i, 1);
        continue;
      }
      if (eating && aphid.targetBed) {
        const bed = aphid.targetBed;
        bed.health -= dt / PEST.aphidEatTime;
        if (Math.floor(aphid.eatTime * 3) !== Math.floor((aphid.eatTime - dt) * 3)) state.pendingEvents |= EVENT_PEST_EAT;
        if (bed.health <= 0) {
          effects.leafBurst(bed.cx, bed.cy, '#4a3728');
          loseHeart(bed.cx, bed.cy, 'eaten by pests!');
          aphid.targetBed = null;
          aphid.eatTime = 0;
        }
      }
    }
    state.crowTimer -= dt;
    const anyRipe = state.beds.some((bed) => bed.crop && bed.growth >= 1 && bed.health > 0);
    if (state.crowTimer <= 0 && anyRipe && state.crows.length === 0) {
      state.crowTimer = pressure.crowInterval * rng.range(0.8, 1.25);
      state.crows.push(createCrow(rng, state.beds));
      state.pendingEvents |= EVENT_CROW;
    } else if (state.crowTimer <= 0) {
      state.crowTimer = 5;
    }
    for (let i = state.crows.length - 1; i >= 0; i -= 1) {
      const crow = state.crows[i];
      const result = steerCrow(crow, state.gardener, dt);
      if (result === 'stole') {
        const bed = crow.targetBed;
        effects.feathers(bed.cx, bed.cy);
        clearBed(bed);
        loseHeart(bed.cx, bed.cy, 'crow stole it!');
      } else if (result === 'scared') {
        effects.feathers(crow.x, crow.y);
        effects.floatingText(crow.x, crow.y, 'scared off!', '#3a4152', 14);
      } else if (result === 'gone') {
        state.crows.splice(i, 1);
      }
    }
  }

  function onNewDay(kind) {
    const season = calendar.season;
    state.bannerText = kind === 'season' ? `${season.icon} ${season.name.toUpperCase()} — Year ${calendar.year}` : `Day ${calendar.day} · ${season.name}`;
    state.bannerTimer = 2.2;
    state.pendingEvents |= kind === 'season' ? EVENT_SEASON : EVENT_DAY;
    effects.sparkles(FIELD.width / 2, 150, '#ffe66d', 10);
  }

  return {
    state,
    calendar,
    reset() {
      state.gardener = createGardener();
      state.beds = createBeds();
      state.aphids = [];
      state.crows = [];
      state.score = 0;
      state.hearts = SCORE.startHearts;
      state.seeds = { ...SCORE.startSeeds };
      state.harvested = { sprout: 0, berry: 0, melon: 0 };
      state.perfects = 0;
      state.totalHarvests = 0;
      state.combo = 0;
      state.comboTimer = 0;
      state.time = 0;
      state.pestTimer = 7;
      state.crowTimer = 34;
      state.nextExtraHeart = SCORE.extraHeartEvery;
      state.gameOver = false;
      state.pendingEvents = EVENT_NONE;
      calendar.reset();
      state.bannerText = '🌱 Spring — Day 1';
      state.bannerTimer = 2.2;
      effects.clear();
    },
    step(dt, input, edges) {
      state.pendingEvents = EVENT_NONE;
      state.time += dt;
      if (state.bannerTimer > 0) state.bannerTimer -= dt;
      if (state.comboTimer > 0) {
        state.comboTimer -= dt;
        if (state.comboTimer <= 0) state.combo = 0;
      }
      const dayEvent = calendar.update(dt);
      if (dayEvent) onNewDay(dayEvent);
      stepGardener(dt, input, edges);
      stepBeds(dt);
      stepPests(dt);
      effects.update(dt);
      return state.pendingEvents;
    },
    /** Title-screen garden: a few crops at mixed stages, drifting aphids, no stakes. */
    stepAttract(dt) {
      state.time += dt;
      calendar.update(dt * 0.25);
      for (const bed of state.beds) {
        if (bed.crop && bed.growth < 1) bed.growth = Math.min(1, bed.growth + dt * 0.02);
      }
      if (state.aphids.length < 3 && rng.chance(dt * 0.4)) state.aphids.push(createAphid(rng));
      for (const aphid of state.aphids) steerAphid(aphid, state.beds, dt, rng);
      effects.update(dt);
    },
    seedTitleGarden() {
      const plan = ['sprout', 'berry', 'melon', 'sprout', 'berry', 'sprout', 'melon', 'berry', 'sprout', 'berry', 'melon', 'sprout'];
      const growths = [1, 0.8, 0.45, 0.3, 1, 0.65, 0.9, 0.25, 0.55, 1, 0.35, 0.75];
      state.beds.forEach((bed, i) => {
        plantCrop(bed, plan[i]);
        bed.growth = growths[i];
        bed.moisture = 70;
        bed.waterings = 2;
      });
    },
  };
}
