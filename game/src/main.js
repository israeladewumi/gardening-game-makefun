// Boot and the frame loop: wires input, audio, world and renderer, runs the
// fixed-step simulation, and owns the screen state machine (title, help, play,
// pause, game over). ?shot=<scene> stages a screenshot instead of live play.

import { FIELD, STEP } from './config.js';
import {
  EVENT_BUY,
  EVENT_CROW,
  EVENT_DAY,
  EVENT_DENIED,
  EVENT_GAME_OVER,
  EVENT_HARVEST,
  EVENT_HEART_GAIN,
  EVENT_HEART_LOST,
  EVENT_PERFECT,
  EVENT_PEST_DOWN,
  EVENT_PEST_EAT,
  EVENT_PLANT,
  EVENT_REFILL,
  EVENT_SEASON,
  EVENT_SPRAY,
  EVENT_WATER,
  EVENT_WILT,
  createWorld,
} from './world.js';
import { createEffects } from './particles.js';
import { SCREEN_OVER, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE, createRenderer } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { makeRng, seedFromUrl } from './rng.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const rng = makeRng(seedFromUrl());
const effects = createEffects(rng);
const world = createWorld(rng, effects);
const renderer = createRenderer(canvas);
const input = createInput(canvas, FIELD);
const audio = createAudio();

const BEST_KEY = 'sunhollow-best';
let best = 0;
try {
  best = Number.parseInt(window.localStorage.getItem(BEST_KEY) || '0', 10) || 0;
} catch {
  best = 0;
}
let isNewBest = false;
let screen = SCREEN_TITLE;
let showHelp = false;
let helpReturn = SCREEN_TITLE;
let statusTimer = 0;

function announce(text) {
  statusLine.textContent = text;
  statusTimer = 2.5;
}

function saveBest() {
  if (world.state.score > best) {
    best = world.state.score;
    isNewBest = true;
    try {
      window.localStorage.setItem(BEST_KEY, String(best));
    } catch {
      // Storage can be unavailable; the best score simply will not persist.
    }
  }
}

function startGame() {
  audio.unlock();
  world.reset();
  isNewBest = false;
  screen = SCREEN_PLAY;
  showHelp = false;
  audio.startMusic();
  announce('Spring, day 1. Plant something lovely.');
}

function playEventSounds(events) {
  if (events & EVENT_PLANT) audio.plant();
  if (events & EVENT_WATER) audio.water();
  if (events & EVENT_REFILL) audio.refill();
  if (events & EVENT_HARVEST) audio.harvest();
  if (events & EVENT_PERFECT) audio.perfect();
  if (events & EVENT_SPRAY) audio.spray();
  if (events & EVENT_PEST_DOWN) audio.pestDown();
  if (events & EVENT_PEST_EAT) audio.pestEat();
  if (events & EVENT_CROW) audio.crow();
  if (events & EVENT_WILT) audio.wilt();
  if (events & EVENT_HEART_LOST) audio.heartLost();
  if (events & EVENT_HEART_GAIN) audio.perfect();
  if (events & EVENT_DAY) audio.dayStart();
  if (events & EVENT_SEASON) audio.seasonStart();
  if (events & EVENT_BUY) audio.buy();
  if (events & EVENT_DENIED) audio.denied();
  if (events & EVENT_GAME_OVER) {
    audio.gameOver();
    audio.stopMusic();
  }
}

function drawFrame(dt) {
  renderer.drawScene(world.state, world.calendar, effects, world.state.time, dt);
  if (screen === SCREEN_PLAY || screen === SCREEN_PAUSE || screen === SCREEN_OVER) {
    renderer.drawHud(world.state, world.calendar, best);
  }
  if (screen === SCREEN_PLAY && !showHelp) renderer.drawAimHint(world.state, input.state);
  if (screen === SCREEN_TITLE) renderer.drawTitle(world.state.time, best);
  if (screen === SCREEN_PAUSE) renderer.drawPause();
  if (screen === SCREEN_OVER) renderer.drawGameOver(world.state, world.calendar, best, isNewBest, world.state.time);
  if (showHelp) renderer.drawHelp();
  if (input.state.usingTouch) renderer.drawTouchStick(input.stick);
}

function frame(dt) {
  const edges = input.consumeEdges();
  if (edges.mute) announce(audio.toggleMute() ? 'Sound muted.' : 'Sound on.');

  if (showHelp) {
    if (edges.help || edges.start || edges.pause) {
      showHelp = false;
      screen = helpReturn;
    }
  } else if (edges.help && screen !== SCREEN_OVER) {
    helpReturn = screen;
    showHelp = true;
  } else if (screen === SCREEN_TITLE) {
    world.stepAttract(dt);
    if (edges.start) startGame();
  } else if (screen === SCREEN_PLAY) {
    if (edges.pause) {
      screen = SCREEN_PAUSE;
      audio.stopMusic();
    } else {
      const events = world.step(dt, input.state, edges);
      playEventSounds(events);
      if (world.state.gameOver) {
        saveBest();
        screen = SCREEN_OVER;
        announce(`The garden rests. Final earnings ${world.state.score}.`);
      }
    }
  } else if (screen === SCREEN_PAUSE) {
    if (edges.pause || edges.start) {
      screen = SCREEN_PLAY;
      audio.startMusic();
    }
  } else if (screen === SCREEN_OVER) {
    world.stepAttract(dt);
    if (edges.start) startGame();
  }

  if (statusTimer > 0) {
    statusTimer -= dt;
    if (statusTimer <= 0) statusLine.textContent = '';
  }
  drawFrame(dt);
}

const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  best = Math.max(best, staged.best);
  if (screen === SCREEN_OVER) isNewBest = true;
  // Redraw the staged frame on every animation frame so a screenshot taken at any
  // moment lands on a fully painted canvas.
  function drawShot() {
    drawFrame(0);
    document.title = `SUNHOLLOW shot:${shotName} ready`;
    requestAnimationFrame(drawShot);
  }
  requestAnimationFrame(drawShot);
} else {
  world.seedTitleGarden();
  let last = performance.now();
  let accumulator = 0;
  function loop(now) {
    const elapsed = Math.min((now - last) / 1000, 0.1);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      frame(STEP);
      accumulator -= STEP;
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
