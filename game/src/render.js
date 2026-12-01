// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. A layered night sky (gradient, drifting nebulae, three parallax starfields),
// glowing canvas-drawn sprites, particles, popups and a bold HUD: score at the top, the
// wave at the left, hearts for lives at the right, and the combo under the score.

import { FIELD, FONT, LIVES, PALETTE, SHARD_COLORS } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, line: 34, bottom: 76 };
const HEART_SIZE = 22;
const HEART_GAP = 8;

const SHARD_FILL = {
  cyan: PALETTE.shardCyan,
  magenta: PALETTE.shardMagenta,
  amber: PALETTE.shardAmber,
  sun: PALETTE.sun,
};

/** A soft radial glow sprite, pre-rendered once per colour so a frame draws no gradients. */
function makeGlowSprite(color, radius) {
  const canvas = document.createElement('canvas');
  canvas.width = radius * 2;
  canvas.height = radius * 2;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(radius, radius, 0, radius, radius, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(0.35, color);
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, radius * 2, radius * 2);
  return canvas;
}

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const comboLabel = cachedLabel('COMBO x');

  const glows = {};
  for (const color of SHARD_COLORS) glows[color] = makeGlowSprite(SHARD_FILL[color], 34);
  glows.sun = makeGlowSprite(PALETTE.sun, 48);
  glows.ember = makeGlowSprite(PALETTE.ember, 40);
  glows.ship = makeGlowSprite(PALETTE.ship, 56);

  // Three starfields, near to far: each star is x, y, size and a twinkle phase.
  const starfields = [];
  {
    const random = createRandom(20261201);
    for (let layer = 0; layer < 3; layer += 1) {
      const stars = [];
      const count = 46 + layer * 34;
      for (let n = 0; n < count; n += 1) {
        stars.push({
          x: random() * FIELD.width,
          y: random() * FIELD.height,
          size: 0.8 + random() * (1.1 + layer * 0.5),
          phase: random() * Math.PI * 2,
          speed: 6 + layer * 10,
        });
      }
      starfields.push(stars);
    }
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight ?? ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function roundRect(x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
  }

  function drawBackground(time) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Two slow nebulae drifting across the sky.
    context.globalAlpha = 0.16;
    const nebulaX = 320 + Math.sin(time * 0.021) * 60;
    const nebulaY = 180 + Math.cos(time * 0.017) * 40;
    context.drawImage(glows.ember, nebulaX - 260, nebulaY - 260, 520, 520);
    context.globalAlpha = 0.13;
    const nebula2X = 980 + Math.cos(time * 0.015) * 70;
    context.drawImage(glows.cyan, nebula2X - 240, 480 - 240, 480, 480);
    context.globalAlpha = 1;
    for (let layer = 0; layer < starfields.length; layer += 1) {
      const stars = starfields[layer];
      for (let n = 0; n < stars.length; n += 1) {
        const star = stars[n];
        const y = (star.y + time * star.speed * 0.016) % FIELD.height;
        const twinkle = 0.55 + 0.45 * Math.sin(time * 0.0016 + star.phase);
        context.globalAlpha = twinkle * (0.35 + layer * 0.25);
        context.fillStyle = '#dfe8ff';
        context.fillRect(star.x, y, star.size, star.size);
      }
    }
    context.globalAlpha = 1;
  }

  function drawShard(shard) {
    const cx = shard.x + shard.size / 2;
    const cy = shard.y + shard.size / 2;
    const glow = glows[shard.color] ?? glows.cyan;
    context.globalAlpha = 0.55;
    context.drawImage(glow, cx - 34, cy - 34, 68, 68);
    context.globalAlpha = 1;
    context.save();
    context.translate(cx, cy);
    context.rotate(shard.angle);
    context.fillStyle = SHARD_FILL[shard.color];
    const half = shard.size / 2;
    context.beginPath();
    context.moveTo(0, -half);
    context.lineTo(half * 0.72, 0);
    context.lineTo(0, half);
    context.lineTo(-half * 0.72, 0);
    context.closePath();
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.85)';
    context.beginPath();
    context.moveTo(0, -half * 0.45);
    context.lineTo(half * 0.32, 0);
    context.lineTo(0, half * 0.45);
    context.lineTo(-half * 0.32, 0);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawSun(shard) {
    const cx = shard.x + shard.size / 2;
    const cy = shard.y + shard.size / 2;
    context.globalAlpha = 0.7;
    context.drawImage(glows.sun, cx - 48, cy - 48, 96, 96);
    context.globalAlpha = 1;
    context.save();
    context.translate(cx, cy);
    context.rotate(shard.angle);
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    for (let n = 0; n < 8; n += 1) {
      const angle = (n / 8) * Math.PI * 2;
      const outer = n % 2 === 0 ? 22 : 11;
      const x = Math.cos(angle) * outer;
      const y = Math.sin(angle) * outer;
      if (n === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
    context.fill();
    context.fillStyle = '#fff8d0';
    context.beginPath();
    context.arc(0, 0, 8, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawEmber(ember) {
    const cx = ember.x + ember.size / 2;
    const cy = ember.y + ember.size / 2;
    const pulse = 0.45 + 0.2 * Math.sin(ember.angle * 3);
    context.globalAlpha = pulse;
    context.drawImage(glows.ember, cx - 40, cy - 40, 80, 80);
    context.globalAlpha = 1;
    context.save();
    context.translate(cx, cy);
    context.rotate(ember.angle * 0.4);
    context.fillStyle = PALETTE.ember;
    context.beginPath();
    for (let n = 0; n < 10; n += 1) {
      const angle = (n / 10) * Math.PI * 2;
      const outer = n % 2 === 0 ? 19 : 12;
      const x = Math.cos(angle) * outer;
      const y = Math.sin(angle) * outer;
      if (n === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.emberCore;
    context.beginPath();
    context.arc(0, 0, 9, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#ffb3ad';
    context.beginPath();
    context.arc(-3, -3, 3, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawShip(ship, time) {
    const cx = ship.x + ship.width / 2;
    const cy = ship.y + ship.height / 2;
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (ship.invulnerable > 0 && Math.floor(ship.invulnerable * 10) % 2 === 0) return;
    const flicker = 0.5 + 0.12 * Math.sin(time * 0.02);
    context.globalAlpha = flicker;
    context.drawImage(glows.ship, cx - 56, cy - 56, 112, 112);
    context.globalAlpha = 1;
    context.save();
    context.translate(cx, cy);
    context.rotate(ship.tilt);
    // Engine flame, flickering.
    const flame = 12 + Math.sin(time * 0.05) * 4;
    context.fillStyle = '#ff9d2e';
    context.beginPath();
    context.moveTo(-8, 18);
    context.lineTo(0, 18 + flame);
    context.lineTo(8, 18);
    context.closePath();
    context.fill();
    // Hull: a little lantern with side fins.
    context.fillStyle = '#2b3a6e';
    context.beginPath();
    context.moveTo(-20, 12);
    context.lineTo(-12, -14);
    context.lineTo(12, -14);
    context.lineTo(20, 12);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(-12, -14);
    context.lineTo(0, -26);
    context.lineTo(12, -14);
    context.closePath();
    context.fill();
    // Glowing core.
    context.fillStyle = PALETTE.shipCore;
    context.beginPath();
    context.arc(0, 2, 9, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#fff';
    context.beginPath();
    context.arc(-2, 0, 3.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawParticles(particles) {
    for (let index = 0; index < particles.particles.length; index += 1) {
      const particle = particles.particles[index];
      if (!particle.active) continue;
      context.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      context.fillStyle = particle.color;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    context.textBaseline = 'alphabetic';
    for (let index = 0; index < particles.popups.length; index += 1) {
      const popup = particles.popups[index];
      if (!popup.active) continue;
      context.globalAlpha = Math.max(0, popup.life);
      text(popup.text, popup.x, popup.y, popup.size, popup.color, 'center', 'bold ');
    }
    context.globalAlpha = 1;
  }

  function drawHeart(x, y, size, filled) {
    context.save();
    context.translate(x, y);
    context.scale(size / 20, size / 20);
    context.beginPath();
    context.moveTo(10, 18);
    context.bezierCurveTo(0, 10, 0, 2, 5, 2);
    context.bezierCurveTo(8, 2, 10, 5, 10, 6);
    context.bezierCurveTo(10, 5, 12, 2, 15, 2);
    context.bezierCurveTo(20, 2, 20, 10, 10, 18);
    context.closePath();
    if (filled) {
      context.fillStyle = '#ff5f7a';
      context.fill();
    } else {
      context.strokeStyle = '#5a6486';
      context.lineWidth = 2;
      context.stroke();
    }
    context.restore();
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    text(waveLabel(state.wave), 24, 18, 24, PALETTE.text, 'left', 'bold ');
    text(scoreLabel(state.score), FIELD.width / 2, 12, 34, PALETTE.text, 'center', 'bold ');
    // Combo meter under the score, coloured by the chained colour.
    if (state.combo > 1) {
      const color = SHARD_FILL[state.comboColor] ?? PALETTE.text;
      text(comboLabel(state.combo), FIELD.width / 2, 52, 20, color, 'center', 'bold ');
      const barWidth = 120;
      const filled = (state.combo / 8) * barWidth;
      context.fillStyle = '#2a3352';
      context.fillRect(FIELD.width / 2 - barWidth / 2, 78, barWidth, 6);
      context.fillStyle = color;
      context.fillRect(FIELD.width / 2 - barWidth / 2, 78, filled, 6);
    }
    const firstHeart = FIELD.width - 24 - LIVES * (HEART_SIZE + HEART_GAP) + HEART_GAP;
    text('LIVES', firstHeart - 14, 20, 20, PALETTE.muted, 'right', 'bold ');
    for (let life = 0; life < LIVES; life += 1) {
      drawHeart(firstHeart + life * (HEART_SIZE + HEART_GAP), 18, HEART_SIZE, life < state.lives);
    }
    // Wave banner, fading in and out over its two seconds.
    if (state.bannerTime > 0) {
      const alpha = Math.min(1, state.bannerTime / 0.6) * Math.min(1, (2.2 - state.bannerTime) / 0.3 + 0.2);
      context.globalAlpha = Math.max(0, Math.min(1, alpha));
      text(`WAVE ${state.bannerWave}`, FIELD.width / 2, 300, 54, PALETTE.gold, 'center', 'bold ');
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = 120 + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(4,6,18,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, PANEL.width, height, 18);
    context.fill();
    context.strokeStyle = accent ?? PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, y, PANEL.width, height, 18);
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 74, 50, PALETTE.text, 'center', 'bold ');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 126 + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.gold, 'center', 'bold ');
  }

  const TITLE_LINES = [
    'Catch falling light. Chain one colour to raise your combo.',
    'Dodge the void embers — one touch costs a life.',
    'Golden sunshards are worth five shards. Near misses pay +5.',
    'Move with arrows or WASD, or steer with the mouse.',
    'P pauses, M mutes.',
    '',
  ];
  const PAUSED_LINES = ['The embers will wait for you.'];

  /** Paint one frame: the sky, the falling things, the ship, the HUD or a panel. */
  function draw(state, screen, best, time, particles) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (state.shake > 0) {
      const magnitude = state.shake * 22;
      context.translate((Math.random() - 0.5) * magnitude, (Math.random() - 0.5) * magnitude);
    }
    drawBackground(time);
    for (let index = 0; index < state.shards.length; index += 1) {
      const shard = state.shards[index];
      if (!shard.active) continue;
      if (shard.kind === 'sun') drawSun(shard);
      else drawShard(shard);
    }
    for (let index = 0; index < state.embers.length; index += 1) {
      const ember = state.embers[index];
      if (!ember.active) continue;
      drawEmber(ember);
    }
    drawShip(state.ship, time);
    if (particles) drawParticles(particles);
    if (state.flash > 0) {
      context.fillStyle = `rgba(255,59,48,${(state.flash * 0.9).toFixed(3)})`;
      context.fillRect(-30, -30, FIELD.width + 60, FIELD.height + 60);
    }
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[5] = best > 0 ? bestLabel(best) : 'A lantern-ship arcade game';
      drawPanel('LUMEN DRIFT', TITLE_LINES, 'Press Space or click to play', PALETTE.shardCyan);
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to keep drifting');
    else if (screen === SCREEN_OVER) {
      drawPanel(
        'GAME OVER',
        [finalLabel(state.score), bestLabel(best), '', 'Chain one colour. Dodge the embers.'],
        'Press Space or click to drift again',
        PALETTE.danger,
      );
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
