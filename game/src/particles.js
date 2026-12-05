// VOID CHART — particles.js: thrust sparks, impact bursts, scan rings and
// floating score text. Pure data + update + draw; no game decisions here.

export function createParticles() {
  return [];
}

export function spawnThrust(particles, x, y, angle, n = 2) {
  for (let i = 0; i < n; i += 1) {
    const spread = (Math.random() - 0.5) * 0.7;
    const speed = 90 + Math.random() * 90;
    particles.push({
      kind: 'spark',
      x, y,
      vx: Math.cos(angle + Math.PI + spread) * speed,
      vy: Math.sin(angle + Math.PI + spread) * speed,
      life: 0.35 + Math.random() * 0.25,
      max: 0.6,
      size: 2 + Math.random() * 2.5,
      color: Math.random() > 0.5 ? '#ffb347' : '#ff7a3c',
    });
  }
}

export function spawnBurst(particles, x, y, color, n = 22, speed = 160) {
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.3 + Math.random() * 0.7);
    particles.push({
      kind: 'spark',
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 0.4 + Math.random() * 0.4,
      max: 0.8,
      size: 1.5 + Math.random() * 2.5,
      color,
    });
  }
}

export function spawnRing(particles, x, y, color) {
  particles.push({ kind: 'ring', x, y, r: 8, life: 0.8, max: 0.8, color });
}

export function spawnFloater(particles, x, y, text, color) {
  particles.push({ kind: 'text', x, y, vy: -34, life: 1.6, max: 1.6, text, color: color || '#e8f4ff' });
}

export function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    if (p.kind === 'spark') {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-2.2 * dt);
      p.vy *= Math.exp(-2.2 * dt);
    } else if (p.kind === 'ring') {
      p.r += 260 * dt;
    } else if (p.kind === 'text') {
      p.y += p.vy * dt;
    }
  }
}

export function drawParticles(ctx, particles, cam) {
  for (const p of particles) {
    const a = Math.max(0, p.life / p.max);
    const sx = p.x - cam.x;
    const sy = p.y - cam.y;
    if (p.kind === 'spark') {
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx, sy, p.size * a + 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'ring') {
      ctx.globalAlpha = a * 0.9;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sx, sy, p.r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'text') {
      ctx.globalAlpha = Math.min(1, a * 1.6);
      ctx.fillStyle = p.color;
      ctx.font = 'bold 15px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(p.text, sx, sy);
    }
  }
  ctx.globalAlpha = 1;
}
