// SUNHOLLOW tuning: field and bed layout, crop economics, season calendar, weather
// and pest pressure. Every number that shapes the garden's rhythm lives here.

export const FIELD = { width: 960, height: 640 };
export const STEP = 1 / 60;

export const BEDS = { cols: 4, rows: 3, x: 150, y: 168, w: 150, h: 104, gapX: 18, gapY: 16 };
export const WELL = { x: 862, y: 520, radius: 34 };

export const PALETTE = {
  skyTop: '#7ec8e3',
  skyBottom: '#dff3d8',
  grass: '#7fbf5a',
  grassDark: '#6cab4c',
  soil: '#7a5230',
  soilWet: '#54381f',
  soilDry: '#9c7348',
  wood: '#a9713f',
  woodDark: '#7d5027',
  leaf: '#3e9e4f',
  leafLight: '#63c96f',
  sprout: '#8fe388',
  berry: '#e5484d',
  berryLeaf: '#2f8f5b',
  melon: '#f5b93f',
  melonRind: '#3d9e57',
  ripeGlow: '#ffe66d',
  wilted: '#8a7a52',
  pest: '#4a3728',
  pestWing: 'rgba(240,240,255,0.75)',
  crow: '#2b2f3a',
  gardener: '#f2c14e',
  gardenerHat: '#e08b3a',
  can: '#4a90d9',
  water: '#6ec6ff',
  text: '#20301c',
  panel: 'rgba(255,252,240,0.92)',
  dim: '#5c6e54',
  heart: '#e5484d',
  coin: '#d9a521',
};

export const CROPS = {
  sprout: { name: 'Sprout', seedCost: 10, growTime: 12, value: 60, waterNeed: 1, color: '#8fe388' },
  berry: { name: 'Berry', seedCost: 25, growTime: 24, value: 150, waterNeed: 1, color: '#e5484d' },
  melon: { name: 'Melon', seedCost: 60, growTime: 40, value: 340, waterNeed: 2, color: '#f5b93f' },
};
export const CROP_KEYS = ['sprout', 'berry', 'melon'];

export const GARDENER = {
  radius: 15,
  speed: 250,
  reach: 92,
  tankMax: 100,
  waterPerUse: 9,
  sprayCooldown: 0.55,
  sprayRadius: 66,
};

export const MOISTURE = {
  max: 100,
  startAfterWater: 100,
  plantMoisture: 60,
  dryRate: 2.6,
  wiltAfterDry: 12,
  overripeAfter: 16,
  perfectWindow: 5,
};

export const DAY_SECONDS = 62;
export const DAYS_PER_SEASON = 4;

export const SEASONS = [
  { name: 'Spring', icon: '🌱', growthMul: 1.0, dryMul: 1.0, priceMul: 1.0, pestMul: 0.8, sky: ['#7ec8e3', '#dff3d8'], grass: '#7fbf5a' },
  { name: 'Summer', icon: '☀️', growthMul: 1.25, dryMul: 1.45, priceMul: 1.1, pestMul: 1.0, sky: ['#4db2e8', '#eaf7c8'], grass: '#86c653' },
  { name: 'Autumn', icon: '🍂', growthMul: 0.95, dryMul: 0.9, priceMul: 1.5, pestMul: 1.35, sky: ['#e8a34d', '#f7e3c0'], grass: '#a8a04e' },
  { name: 'Winter', icon: '❄️', growthMul: 0.6, dryMul: 0.55, priceMul: 2.0, pestMul: 0.45, sky: ['#9db8d2', '#eef4fa'], grass: '#b9c9b8' },
];

export const WEATHERS = {
  sunny: { name: 'Sunny', dryMul: 1, growthMul: 1 },
  rain: { name: 'Rain', dryMul: -2.2, growthMul: 1.1 },
  drought: { name: 'Dry spell', dryMul: 1.8, growthMul: 0.95 },
  breeze: { name: 'Breeze', dryMul: 1.15, growthMul: 1.05 },
};

export const PEST = {
  aphidSpeed: 30,
  aphidEatTime: 9,
  crowIntervalBase: 26,
  crowWarnTime: 1.6,
};

export const SCORE = {
  startHearts: 3,
  maxHearts: 5,
  extraHeartEvery: 3000,
  perfectMul: 2,
  startSeeds: { sprout: 6, berry: 3, melon: 1 },
};

/** Pest pressure and drying creep up as the years of the garden pass. */
export function pressureForDay(day) {
  return {
    pestInterval: Math.max(3.2, 9.5 - day * 0.45),
    crowInterval: Math.max(14, PEST.crowIntervalBase - day * 0.8),
  };
}
