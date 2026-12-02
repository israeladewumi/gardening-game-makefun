// All canvas drawing: the seasonal sky and sun arc, grass and soil beds, crops at
// every growth stage, the gardener with a watering can in hand, pests and crows,
// and the HUD — score, hearts, the season calendar and the seed/harvest inventory.

import { BEDS, CROP_KEYS, CROPS, FIELD, GARDENER, MOISTURE, PALETTE, SEASONS, WELL } from './config.js';
import { STAGE_BUDDING, STAGE_RIPE, STAGE_SEED, STAGE_SPROUT, STAGE_WILTED, bedStage } from './garden.js';
import { dayInSeason, seasonIndexForDay } from './seasons.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(FIELD.width * scale * dpr);
    canvas.height = Math.round(FIELD.height * scale * dpr);
    canvas.style.width = `${Math.round(FIELD.width * scale)}px`;
    canvas.style.height = `${Math.round(FIELD.height * scale)}px`;
    ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function drawSky(calendar, time) {
    const season = calendar.season;
    const gradient = ctx.createLinearGradient(0, 0, 0, 150);
    gradient.addColorStop(0, season.sky[0]);
    gradient.addColorStop(1, season.sky[1]);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, FIELD.width, 150);
    const sun = calendar.sunPosition();
    ctx.save();
    ctx.fillStyle = '#ffd94d';
    ctx.shadowColor = '#ffd94d';
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 260 + time * (6 + i * 2)) % (FIELD.width + 160)) - 80;
      const cy = 34 + (i % 2) * 26;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 44, 13, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 26, cy + 3, 30, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = season.grass;
    ctx.fillRect(0, 150, FIELD.width, FIELD.height - 150);
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    for (let i = 0; i < 26; i += 1) {
      const gx = (i * 173) % FIELD.width;
      const gy = 160 + ((i * 97) % (FIELD.height - 190));
      ctx.fillRect(gx, gy, 14, 3);
    }
    if (calendar.weatherKey === 'rain') {
      ctx.save();
      ctx.strokeStyle = 'rgba(110,180,255,0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < 60; i += 1) {
        const rx = (i * 61 + time * 340) % FIELD.width;
        const ry = (i * 83 + time * 520) % FIELD.height;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + 13);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawBed(bed, time) {
    const shakeX = bed.shake > 0 ? Math.sin(time * 60) * 1.6 : 0;
    ctx.save();
    ctx.translate(shakeX, 0);
    ctx.fillStyle = PALETTE.woodDark;
    ctx.beginPath();
    ctx.roundRect(bed.x - 4, bed.y - 4, bed.w + 8, bed.h + 8, 10);
    ctx.fill();
    const wet = bed.moisture / MOISTURE.max;
    ctx.fillStyle = wet > 0.55 ? PALETTE.soilWet : wet > 0.2 ? PALETTE.soil : PALETTE.soilDry;
    ctx.beginPath();
    ctx.roundRect(bed.x, bed.y, bed.w, bed.h, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    for (let r = 1; r <= 2; r += 1) {
      ctx.beginPath();
      ctx.moveTo(bed.x + 8, bed.y + (bed.h / 3) * r);
      ctx.lineTo(bed.x + bed.w - 8, bed.y + (bed.h / 3) * r);
      ctx.stroke();
    }
    if (bed.crop) drawCrop(bed, time);
    if (bed.crop && bed.health > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(bed.x + 8, bed.y + bed.h - 10, bed.w - 16, 4);
      ctx.fillStyle = PALETTE.water;
      ctx.fillRect(bed.x + 8, bed.y + bed.h - 10, (bed.w - 16) * wet, 4);
      if (bed.growth < 1) {
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(bed.x + 8, bed.y + 6, bed.w - 16, 4);
        ctx.fillStyle = PALETTE.leafLight;
        ctx.fillRect(bed.x + 8, bed.y + 6, (bed.w - 16) * bed.growth, 4);
      }
    }
    ctx.restore();
  }

  function leaf(x, y, size, angle, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(size * 0.6, 0, size, size * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCrop(bed, time) {
    const stage = bedStage(bed);
    const crop = CROPS[bed.crop];
    const cx = bed.cx;
    const baseY = bed.y + bed.h - 18;
    const sway = Math.sin(time * 2 + bed.col * 1.3 + bed.row) * 2;
    ctx.save();
    if (stage === STAGE_WILTED) {
      ctx.strokeStyle = PALETTE.wilted;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 16, baseY);
      ctx.quadraticCurveTo(cx, baseY - 8, cx + 18, baseY - 2);
      ctx.stroke();
      leaf(cx - 8, baseY - 4, 9, 2.6, PALETTE.wilted);
      leaf(cx + 10, baseY - 5, 8, 0.4, PALETTE.wilted);
      ctx.restore();
      return;
    }
    const height = 12 + bed.growth * 44;
    ctx.strokeStyle = PALETTE.leaf;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.quadraticCurveTo(cx + sway * 0.4, baseY - height * 0.6, cx + sway, baseY - height);
    ctx.stroke();
    const topX = cx + sway;
    const topY = baseY - height;
    if (stage === STAGE_SEED) {
      ctx.fillStyle = '#5d4023';
      ctx.beginPath();
      ctx.ellipse(cx, baseY - 2, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      leaf(topX, topY, 6, -0.7, PALETTE.sprout);
      leaf(topX, topY, 6, -2.4, PALETTE.sprout);
    } else if (stage === STAGE_SPROUT) {
      leaf(topX, topY, 11, -0.6, PALETTE.leafLight);
      leaf(topX, topY, 11, -2.5, PALETTE.leafLight);
      leaf(cx - 6, baseY - height * 0.5, 9, -2.9, PALETTE.leaf);
      leaf(cx + 6, baseY - height * 0.55, 9, -0.2, PALETTE.leaf);
    } else if (stage === STAGE_BUDDING) {
      leaf(topX, topY, 14, -0.6, PALETTE.leaf);
      leaf(topX, topY, 14, -2.5, PALETTE.leaf);
      leaf(cx - 8, baseY - height * 0.5, 11, -2.9, PALETTE.leafLight);
      leaf(cx + 8, baseY - height * 0.55, 11, -0.2, PALETTE.leafLight);
      ctx.fillStyle = crop.color;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.arc(topX, topY - 6, 6 + bed.growth * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (stage === STAGE_RIPE) {
      leaf(topX, topY, 15, -0.6, PALETTE.leaf);
      leaf(topX, topY, 15, -2.5, PALETTE.leaf);
      leaf(cx - 9, baseY - height * 0.5, 12, -2.9, PALETTE.leafLight);
      leaf(cx + 9, baseY - height * 0.55, 12, -0.2, PALETTE.leafLight);
      const bounce = Math.sin(time * 5 + bed.col) * 2;
      const perfect = bed.ripeTime <= MOISTURE.perfectWindow;
      ctx.save();
      ctx.shadowColor = PALETTE.ripeGlow;
      ctx.shadowBlur = perfect ? 20 : 10;
      ctx.fillStyle = crop.color;
      if (bed.crop === 'melon') {
        ctx.beginPath();
        ctx.ellipse(topX, topY - 8 + bounce, 17, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = PALETTE.melonRind;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(topX, topY - 8 + bounce, 17, 12, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (bed.crop === 'berry') {
        for (const [ox, oy] of [[-9, -6], [0, -13], [9, -6]]) {
          ctx.beginPath();
          ctx.arc(topX + ox, topY + oy + bounce, 6.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.beginPath();
        ctx.arc(topX, topY - 9 + bounce, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      if (perfect) {
        ctx.fillStyle = PALETTE.ripeGlow;
        ctx.font = `800 12px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('PERFECT!', cx, bed.y + 20);
      }
    }
    if (bed.moisture <= 4 && stage !== STAGE_RIPE) {
      ctx.fillStyle = '#4a90d9';
      ctx.font = `800 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('💧', cx + 26, bed.y + 22 + Math.sin(time * 6) * 2);
    }
    ctx.restore();
  }

  function drawWell(time) {
    ctx.save();
    ctx.translate(WELL.x, WELL.y);
    ctx.fillStyle = '#8d99ae';
    ctx.beginPath();
    ctx.ellipse(0, 10, 34, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5b6b82';
    ctx.beginPath();
    ctx.ellipse(0, 4, 30, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.water;
    ctx.beginPath();
    ctx.ellipse(0, 3, 24, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.woodDark;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-26, 6);
    ctx.lineTo(-26, -34);
    ctx.moveTo(26, 6);
    ctx.lineTo(26, -34);
    ctx.stroke();
    ctx.fillStyle = PALETTE.wood;
    ctx.beginPath();
    ctx.moveTo(-34, -34);
    ctx.lineTo(0, -52);
    ctx.lineTo(34, -34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,30,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(0, -16 + Math.sin(time * 2) * 1.5);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('WELL', 0, 34);
    ctx.restore();
  }

  function drawGardener(g, time) {
    ctx.save();
    ctx.translate(g.x, g.y);
    const bob = Math.abs(Math.sin(g.walkCycle)) * 2.4;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 16, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(0, -bob);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.arc(0, bob, GARDENER.reach + 40, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.scale(g.facing, 1);
    ctx.fillStyle = '#3a6ea5';
    ctx.beginPath();
    ctx.roundRect(-8, 2, 6, 13, 3);
    ctx.roundRect(3, 2, 6, 13, 3);
    ctx.fill();
    ctx.fillStyle = PALETTE.gardener;
    ctx.beginPath();
    ctx.roundRect(-11, -16, 22, 20, 7);
    ctx.fill();
    ctx.fillStyle = '#f7c98b';
    ctx.beginPath();
    ctx.arc(0, -23, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.gardenerHat;
    ctx.beginPath();
    ctx.ellipse(0, -29, 15, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-8, -37, 16, 9, 4);
    ctx.fill();
    // The watering can in hand: tilts and pours while watering.
    const watering = g.toolKind === 'water' && g.toolAnim > 0;
    ctx.save();
    ctx.translate(14, -8);
    ctx.rotate(watering ? -0.65 : 0.08);
    ctx.fillStyle = PALETTE.can;
    ctx.beginPath();
    ctx.roundRect(-4, -6, 15, 12, 3);
    ctx.fill();
    ctx.strokeStyle = PALETTE.can;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(11, -2);
    ctx.lineTo(20, 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-4, -3);
    ctx.quadraticCurveTo(-11, -6, -9, 3);
    ctx.stroke();
    ctx.fillStyle = '#2f6fb4';
    ctx.beginPath();
    ctx.ellipse(20, 3, 3.4, 2.2, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (g.toolKind === 'spray' && g.toolAnim > 0) {
      ctx.fillStyle = 'rgba(191,227,255,0.7)';
      for (let i = 0; i < 5; i += 1) {
        ctx.beginPath();
        ctx.arc(24 + i * 7, -10 + Math.sin(time * 20 + i) * 4, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    void time;
  }

  function drawAphid(aphid) {
    ctx.save();
    ctx.translate(aphid.x, aphid.y);
    ctx.fillStyle = PALETTE.pestWing;
    const flap = Math.sin(aphid.wing) * 0.5;
    ctx.save();
    ctx.rotate(-0.6 - flap);
    ctx.beginPath();
    ctx.ellipse(-6, -3, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.rotate(0.6 + flap);
    ctx.beginPath();
    ctx.ellipse(6, -3, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = PALETTE.pest;
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e5484d';
    ctx.beginPath();
    ctx.arc(-2.5, -1, 1.3, 0, Math.PI * 2);
    ctx.arc(2.5, -1, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCrow(crow, time) {
    if (crow.state === 'warn') {
      ctx.save();
      ctx.globalAlpha = 0.3 + Math.sin(time * 10) * 0.12;
      ctx.fillStyle = '#1c1f28';
      ctx.beginPath();
      ctx.ellipse(crow.targetBed.cx, crow.targetBed.cy + 8, 34, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#e5484d';
      ctx.font = `900 22px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('!', crow.targetBed.cx, crow.targetBed.y - 8);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(crow.x, crow.y);
    const flap = Math.sin(crow.flap) * 0.55;
    ctx.fillStyle = PALETTE.crow;
    ctx.save();
    ctx.rotate(-0.5 - flap);
    ctx.beginPath();
    ctx.ellipse(-16, 0, 17, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.rotate(0.5 + flap);
    ctx.beginPath();
    ctx.ellipse(16, 0, 17, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(11, -3, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5b93f';
    ctx.beginPath();
    ctx.moveTo(16, -3);
    ctx.lineTo(23, -1.5);
    ctx.lineTo(16, 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function panel(x, y, width, height) {
    ctx.save();
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = 'rgba(125,80,39,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 12);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawHud(state, calendar, best) {
    ctx.save();
    panel(10, 10, 250, 64);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.dim;
    ctx.font = `700 11px ${FONT}`;
    ctx.fillText('EARNINGS', 22, 28);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 27px ${FONT}`;
    ctx.fillText(String(state.score), 22, 58);
    ctx.font = `700 11px ${FONT}`;
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText(`BEST ${best}`, 150, 58);
    for (let i = 0; i < state.hearts; i += 1) {
      ctx.font = `17px ${FONT}`;
      ctx.fillText('❤️', 150 + i * 21, 30);
    }

    panel(FIELD.width / 2 - 190, 10, 380, 64);
    ctx.textAlign = 'center';
    SEASONS.forEach((season, i) => {
      const x = FIELD.width / 2 - 140 + i * 72;
      const active = i === calendar.seasonIndex;
      ctx.globalAlpha = active ? 1 : 0.38;
      ctx.font = `20px ${FONT}`;
      ctx.fillText(season.icon, x, 34);
      ctx.font = `700 10px ${FONT}`;
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(season.name.toUpperCase(), x, 49);
      ctx.globalAlpha = 1;
    });
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 13px ${FONT}`;
    const season = calendar.season;
    ctx.fillText(`Year ${calendar.year} · Day ${calendar.day} · ${season.name} ${dayInSeason(calendar.day)}/4 · ${calendar.weather.name}`, FIELD.width / 2, 68);

    panel(FIELD.width - 260, 10, 250, 64);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.dim;
    ctx.font = `700 11px ${FONT}`;
    ctx.fillText('WATERING CAN', FIELD.width - 248, 28);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(FIELD.width - 248, 36, 150, 12);
    ctx.fillStyle = PALETTE.water;
    ctx.fillRect(FIELD.width - 248, 36, 150 * (state.gardener.tank / GARDENER.tankMax), 12);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText(state.gardener.tank < GARDENER.waterPerUse ? 'REFILL AT WELL' : 'ready', FIELD.width - 248, 64);
    if (state.combo >= 2) {
      ctx.fillStyle = PALETTE.coin;
      ctx.font = `900 16px ${FONT}`;
      ctx.fillText(`BLOOM ×${state.combo}`, FIELD.width - 110, 64);
    }

    panel(10, FIELD.height - 74, 470, 64);
    ctx.font = `700 11px ${FONT}`;
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('SEEDS  (1/2/3 to select · auto-buy when empty)', 22, FIELD.height - 56);
    CROP_KEYS.forEach((key, i) => {
      const x = 22 + i * 118;
      const selected = state.gardener.seedIndex === i;
      ctx.fillStyle = selected ? 'rgba(99,201,111,0.35)' : 'rgba(0,0,0,0.05)';
      ctx.beginPath();
      ctx.roundRect(x, FIELD.height - 50, 108, 32, 8);
      ctx.fill();
      if (selected) {
        ctx.strokeStyle = PALETTE.leaf;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.fillStyle = CROPS[key].color;
      ctx.beginPath();
      ctx.arc(x + 14, FIELD.height - 34, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `800 13px ${FONT}`;
      ctx.fillText(`${CROPS[key].name} ×${state.seeds[key]}`, x + 26, FIELD.height - 29);
    });

    panel(FIELD.width - 330, FIELD.height - 74, 320, 64);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = `700 11px ${FONT}`;
    ctx.fillText('HARVESTED', FIELD.width - 318, FIELD.height - 56);
    CROP_KEYS.forEach((key, i) => {
      const x = FIELD.width - 318 + i * 102;
      ctx.fillStyle = CROPS[key].color;
      ctx.beginPath();
      ctx.arc(x + 8, FIELD.height - 34, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `800 13px ${FONT}`;
      ctx.fillText(`×${state.harvested[key]}`, x + 19, FIELD.height - 29);
    });

    if (state.bannerTimer > 0) {
      ctx.textAlign = 'center';
      ctx.font = `900 36px ${FONT}`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(32,48,28,0.5)';
      ctx.strokeText(state.bannerText, FIELD.width / 2, 128);
      ctx.fillStyle = '#fffbe8';
      ctx.fillText(state.bannerText, FIELD.width / 2, 128);
    }
    ctx.restore();
  }

  function drawAimHint(state, input) {
    const g = state.gardener;
    ctx.save();
    const reachable = Math.hypot(input.aimX - g.x, input.aimY - g.y) <= GARDENER.reach + 40;
    ctx.strokeStyle = reachable ? 'rgba(255,255,255,0.9)' : 'rgba(255,120,120,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(input.aimX, input.aimY, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(input.aimX - 13, input.aimY);
    ctx.lineTo(input.aimX - 5, input.aimY);
    ctx.moveTo(input.aimX + 5, input.aimY);
    ctx.lineTo(input.aimX + 13, input.aimY);
    ctx.moveTo(input.aimX, input.aimY - 13);
    ctx.lineTo(input.aimX, input.aimY - 5);
    ctx.moveTo(input.aimX, input.aimY + 5);
    ctx.lineTo(input.aimX, input.aimY + 13);
    ctx.stroke();
    ctx.restore();
  }

  function drawTitle(time, best) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `900 76px ${FONT}`;
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(32,48,28,0.45)';
    ctx.strokeText('SUNHOLLOW', FIELD.width / 2, 108);
    ctx.fillStyle = '#fffbe8';
    ctx.fillText('SUNHOLLOW', FIELD.width / 2, 108);
    ctx.font = `700 18px ${FONT}`;
    ctx.fillStyle = '#20301c';
    ctx.fillText('Plant. Water. Harvest at the perfect moment. Mind the crows.', FIELD.width / 2, 138);
    panel(FIELD.width / 2 - 320, 392, 640, 168);
    ctx.font = `600 15.5px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    const lines = [
      'MOVE  WASD / Arrows / left touch stick',
      'CLICK  smart tool: plant · water · harvest · spray pests',
      'SEEDS  1 Sprout · 2 Berry · 3 Melon (auto-buy when empty)',
      'SPRAY BURST  Space      PAUSE  P      HELP  H      MUTE  M',
      'Harvest glowing crops fast for PERFECT ×2 and bloom combos.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 426 + i * 25));
    if (Math.floor(time * 1.6) % 2 === 0) {
      ctx.font = `900 23px ${FONT}`;
      ctx.fillStyle = '#20301c';
      ctx.fillText('CLICK OR PRESS ENTER TO GARDEN', FIELD.width / 2, 600);
    }
    ctx.font = `700 13px ${FONT}`;
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText(`BEST ${best}`, FIELD.width / 2, 626);
    ctx.restore();
  }

  function drawHelp() {
    ctx.save();
    panel(FIELD.width / 2 - 340, 110, 680, 420);
    ctx.textAlign = 'center';
    ctx.font = `900 30px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('HOW TO GARDEN', FIELD.width / 2, 162);
    ctx.font = `600 15.5px ${FONT}`;
    ctx.fillStyle = PALETTE.dim;
    const lines = [
      'Click a bed to do the right thing: empty beds get your selected',
      'seed, thirsty crops get water, glowing crops get harvested.',
      'Your can holds limited water — refill it at the well.',
      '',
      'Crops grow only in moist soil. Dry crops wilt; ripe crops left',
      'too long wither. Either costs a garden heart. Harvest within',
      'the PERFECT window for double pay and a growing bloom combo.',
      '',
      'Aphids crawl to your crops and eat them — click to spray.',
      'Crows warn with a shadow, then swoop for ripe crops:',
      'stand near the bed to scare them off. Seasons turn every',
      'four days: summer dries fast, autumn pays more, winter is slow',
      'but precious. Survive the years, grow the earnings.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 202 + i * 24));
    ctx.font = `800 16px ${FONT}`;
    ctx.fillStyle = PALETTE.leaf;
    ctx.fillText('PRESS H OR CLICK TO RETURN', FIELD.width / 2, 512);
    ctx.restore();
  }

  function drawPause() {
    ctx.save();
    ctx.fillStyle = 'rgba(20,32,18,0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.font = `900 54px ${FONT}`;
    ctx.fillStyle = '#fffbe8';
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 8);
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText('P or Esc to resume · H for help · M to mute', FIELD.width / 2, FIELD.height / 2 + 30);
    ctx.restore();
  }

  function drawGameOver(state, calendar, best, isNewBest, time) {
    ctx.save();
    ctx.fillStyle = 'rgba(20,32,18,0.4)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.font = `900 64px ${FONT}`;
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(32,48,28,0.5)';
    ctx.strokeText('THE GARDEN RESTS', FIELD.width / 2, 168);
    ctx.fillStyle = '#fffbe8';
    ctx.fillText('THE GARDEN RESTS', FIELD.width / 2, 168);
    panel(FIELD.width / 2 - 270, 196, 540, 252);
    ctx.font = `700 14px ${FONT}`;
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('FINAL EARNINGS', FIELD.width / 2, 232);
    ctx.font = `900 52px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(String(state.score), FIELD.width / 2, 286);
    if (isNewBest) {
      ctx.font = `800 18px ${FONT}`;
      ctx.fillStyle = PALETTE.coin;
      ctx.fillText('★ NEW BEST ★', FIELD.width / 2, 316);
    }
    ctx.font = `600 16px ${FONT}`;
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText(`Survived to Year ${calendar.year}, ${calendar.season.name} · Day ${calendar.day}`, FIELD.width / 2, 352);
    ctx.fillText(`Harvests ${state.totalHarvests} · Perfect ${state.perfects}`, FIELD.width / 2, 380);
    ctx.fillText(`Sprouts ${state.harvested.sprout} · Berries ${state.harvested.berry} · Melons ${state.harvested.melon}`, FIELD.width / 2, 408);
    ctx.fillText(`BEST ${best}`, FIELD.width / 2, 436);
    if (Math.floor(time * 1.6) % 2 === 0) {
      ctx.font = `900 21px ${FONT}`;
      ctx.fillStyle = '#20301c';
      ctx.fillText('CLICK OR PRESS ENTER TO PLANT AGAIN', FIELD.width / 2, 502);
    }
    ctx.restore();
  }

  function drawTouchStick(stick) {
    if (stick.id === null) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(stick.ox, stick.oy, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(stick.x, stick.y, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return {
    ctx,
    drawScene(state, calendar, effects, time, dt) {
      drawSky(calendar, time);
      const offset = effects.shakeOffset();
      ctx.save();
      ctx.translate(offset.x, offset.y);
      for (const bed of state.beds) drawBed(bed, time);
      drawWell(time);
      for (const crow of state.crows) drawCrow(crow, time);
      for (const aphid of state.aphids) drawAphid(aphid);
      drawGardener(state.gardener, time);
      effects.draw(ctx);
      ctx.restore();
      void dt;
    },
    drawHud,
    drawAimHint,
    drawTitle,
    drawHelp,
    drawPause,
    drawGameOver,
    drawTouchStick,
    seasonIndexForDay,
  };
}
