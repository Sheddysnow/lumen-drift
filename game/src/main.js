// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the falling pattern. ?shot=title|play|wave|over (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot. window.__lumen exposes the live state for testing and debugging.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CATCH, EVENT_HIT, EVENT_NEAR, EVENT_OVER, EVENT_SUN, EVENT_WAVE } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createParticles } from './particles.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const particles = createParticles();
const audio = createAudio();

/** The live state, for the play-test harness: screen, score, lives, wave and combo. */
window.__lumen = {
  get screen() { return currentScreen; },
  get score() { return world.state.score; },
  get lives() { return world.state.lives; },
  get wave() { return world.state.wave; },
  get combo() { return world.state.combo; },
  get ship() { return { x: world.state.ship.x, y: world.state.ship.y }; },
};

let currentScreen = SCREEN_TITLE;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  currentScreen = scene.screen;
  // A staged frame never blinks the ship: the wave shot must show it flying.
  world.state.ship.invulnerable = 0;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, currentScreen, scene.best, performance.now(), particles);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    particles.clear();
    accumulator = 0;
    screen = SCREEN_PLAY;
    currentScreen = screen;
    audio.ensure();
    announce('Playing. 3 lives. Catch one colour in a row to raise your combo.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    currentScreen = screen;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    audio.over();
    announce(`Game over. Final score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      currentScreen = screen;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      currentScreen = screen;
      announce('Playing.');
    }
  }

  function steer() {
    const direction = input.direction();
    const pointer = input.pointer();
    if (pointer.held && pointer.position !== null) {
      // Pointer positions are CSS pixels; the field scales to fit the window.
      const rect = canvas.getBoundingClientRect();
      const scale = Math.min(rect.width / 1280, rect.height / 720);
      const offsetX = (rect.width - 1280 * scale) / 2;
      const offsetY = (rect.height - 720 * scale) / 2;
      return {
        x: 0, y: 0,
        pointerActive: true,
        pointerX: (pointer.position.x - offsetX) / scale,
        pointerY: (pointer.position.y - offsetY) / scale,
      };
    }
    return { x: direction.x, y: direction.y, pointerActive: false, pointerX: 0, pointerY: 0 };
  }

  function react(events) {
    const state = world.state;
    if (events & EVENT_CATCH) {
      const caught = state.lastCatch;
      audio.catch(caught.combo);
      particles.burst(caught.x, caught.y, caught.color === 'sun' ? '#ffd94d' : caught.color, 14, 200);
      particles.popup(caught.x, caught.y - 10, `+${caught.points}`, '#ffffff', 20);
    }
    if (events & EVENT_SUN) {
      const caught = state.lastCatch;
      audio.sun();
      particles.burst(caught.x, caught.y, '#ffd94d', 26, 300);
      particles.popup(caught.x, caught.y - 10, `SUNSHARD +${caught.points}`, '#ffd94d', 24);
    }
    if (events & EVENT_NEAR) {
      audio.nearMiss();
      particles.popup(state.lastNear.x, state.lastNear.y, 'DARE +5', '#ff9d2e', 18);
    }
    if (events & EVENT_WAVE) {
      audio.wave();
      particles.popup(640, 260, `WAVE BONUS +${state.lastCatch.points}`, '#ffd94d', 26);
    }
    if (events & EVENT_HIT) {
      audio.hit();
      particles.burst(state.ship.x + state.ship.width / 2, state.ship.y + state.ship.height / 2, '#ff3b30', 30, 320);
      announce(state.lives === 1 ? 'Hit. 1 life left.' : `Hit. ${state.lives} lives left.`);
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { x: 0, y: 0, pointerActive: false, pointerX: 0, pointerY: 0 }, true);
      return;
    }
    const events = world.step(STEP, steer(), false);
    react(events);
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    particles.step(STEP);
    // A faint trail mote behind the ship while it flies.
    if (screen === SCREEN_PLAY && Math.random() < 0.5) {
      particles.trail(world.state.ship.x + world.state.ship.width / 2, world.state.ship.y + world.state.ship.height);
    }
    renderer.draw(world.state, screen, best, now, particles);
  }

  // Leaving the tab pauses a running game rather than letting embers fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      currentScreen = screen;
      announce('Paused.');
    }
  });

  announce('Lumen Drift. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
