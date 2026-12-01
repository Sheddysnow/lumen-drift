// Particles and floating score popups: the sparks, bursts and drifting motes the world
// throws off when something is caught, hit or narrowly missed. Drawing lives in render.js;
// this file only owns the lists and their motion.

import { FIELD } from './config.js';

const MAX_PARTICLES = 240;
const MAX_POPUPS = 24;

export function createParticles() {
  const particles = [];
  const popups = [];
  for (let index = 0; index < MAX_PARTICLES; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#ffffff' });
  }
  for (let index = 0; index < MAX_POPUPS; index += 1) {
    popups.push({ active: false, x: 0, y: 0, life: 0, text: '', color: '#ffffff', size: 20 });
  }

  function freeParticle() {
    for (let index = 0; index < particles.length; index += 1) {
      if (!particles[index].active) return particles[index];
    }
    return null;
  }

  function freePopup() {
    for (let index = 0; index < popups.length; index += 1) {
      if (!popups[index].active) return popups[index];
    }
    return null;
  }

  return {
    particles,
    popups,
    /** A burst of `count` sparks from (x, y) in `color`, flying out in all directions. */
    burst(x, y, color, count, speed) {
      for (let n = 0; n < count; n += 1) {
        const particle = freeParticle();
        if (particle === null) return;
        const angle = Math.random() * Math.PI * 2;
        const power = speed * (0.35 + Math.random() * 0.65);
        particle.active = true;
        particle.x = x;
        particle.y = y;
        particle.vx = Math.cos(angle) * power;
        particle.vy = Math.sin(angle) * power - 40;
        particle.maxLife = 0.45 + Math.random() * 0.45;
        particle.life = particle.maxLife;
        particle.size = 2 + Math.random() * 3.5;
        particle.color = color;
      }
    },
    /** A slow golden mote trail behind the ship, one mote at a time. */
    trail(x, y) {
      const particle = freeParticle();
      if (particle === null) return;
      particle.active = true;
      particle.x = x + (Math.random() - 0.5) * 10;
      particle.y = y;
      particle.vx = (Math.random() - 0.5) * 20;
      particle.vy = 30 + Math.random() * 30;
      particle.maxLife = 0.5;
      particle.life = particle.maxLife;
      particle.size = 1.5 + Math.random() * 2;
      particle.color = '#ffd94d';
    },
    /** A score popup that rises and fades, such as "+80" or "DARE +5". */
    popup(x, y, text, color, size) {
      const item = freePopup();
      if (item === null) return;
      item.active = true;
      item.x = x;
      item.y = y;
      item.life = 1;
      item.text = text;
      item.color = color;
      item.size = size ?? 20;
    },
    /** Advance every particle and popup by dt seconds. */
    step(dt) {
      for (let index = 0; index < particles.length; index += 1) {
        const particle = particles[index];
        if (!particle.active) continue;
        particle.life -= dt;
        if (particle.life <= 0) {
          particle.active = false;
          continue;
        }
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.vy += 60 * dt;
        if (particle.y > FIELD.height + 10) particle.active = false;
      }
      for (let index = 0; index < popups.length; index += 1) {
        const popup = popups[index];
        if (!popup.active) continue;
        popup.life -= dt * 0.9;
        popup.y -= 42 * dt;
        if (popup.life <= 0) popup.active = false;
      }
    },
    clear() {
      for (const particle of particles) particle.active = false;
      for (const popup of popups) popup.active = false;
    },
  };
}
