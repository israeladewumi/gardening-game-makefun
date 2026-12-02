// Garden effects: water droplets, soil puffs, leaf bursts, sparkle trails,
// floating coin text and gentle screen shake. Purely cosmetic; the world spawns them.

export function createEffects(rng) {
  const particles = [];
  const texts = [];
  let shake = 0;

  function add(p) {
    particles.push(p);
  }

  function droplets(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      add({
        x: x + rng.range(-26, 26),
        y: y + rng.range(-8, 4),
        vx: rng.range(-16, 16),
        vy: rng.range(60, 150),
        gravity: 320,
        life: rng.range(0.3, 0.55),
        maxLife: 0.55,
        size: rng.range(1.6, 3),
        color: '#6ec6ff',
        shape: 'drop',
      });
    }
  }

  function soilPuff(x, y) {
    for (let i = 0; i < 10; i += 1) {
      add({
        x: x + rng.range(-10, 10),
        y,
        vx: rng.range(-50, 50),
        vy: rng.range(-70, -10),
        gravity: 260,
        life: rng.range(0.3, 0.6),
        maxLife: 0.6,
        size: rng.range(2, 4),
        color: '#7a5230',
        shape: 'dot',
      });
    }
  }

  function leafBurst(x, y, color) {
    for (let i = 0; i < 16; i += 1) {
      const angle = rng.range(0, Math.PI * 2);
      add({
        x,
        y,
        vx: Math.cos(angle) * rng.range(40, 150),
        vy: Math.sin(angle) * rng.range(40, 150) - 60,
        gravity: 200,
        life: rng.range(0.5, 0.9),
        maxLife: 0.9,
        size: rng.range(2.5, 5),
        color,
        shape: 'leaf',
        spin: rng.range(-6, 6),
        angle: rng.range(0, Math.PI * 2),
      });
    }
  }

  function sparkles(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      add({
        x: x + rng.range(-24, 24),
        y: y + rng.range(-18, 18),
        vx: rng.range(-12, 12),
        vy: rng.range(-46, -14),
        gravity: -30,
        life: rng.range(0.5, 1),
        maxLife: 1,
        size: rng.range(1.8, 3.4),
        color,
        shape: 'star',
      });
    }
  }

  function feathers(x, y) {
    for (let i = 0; i < 8; i += 1) {
      add({
        x: x + rng.range(-14, 14),
        y: y + rng.range(-8, 8),
        vx: rng.range(-40, 40),
        vy: rng.range(-10, 30),
        gravity: 60,
        life: rng.range(0.7, 1.2),
        maxLife: 1.2,
        size: rng.range(3, 5.5),
        color: '#3a4152',
        shape: 'leaf',
        spin: rng.range(-4, 4),
        angle: rng.range(0, Math.PI * 2),
      });
    }
  }

  function floatingText(x, y, text, color, size) {
    texts.push({ x, y, text, color, size: size || 16, life: 1.15, maxLife: 1.15 });
  }

  function addShake(amount) {
    shake = Math.min(shake + amount, 10);
  }

  function update(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += (p.gravity || 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.spin) p.angle += p.spin * dt;
    }
    for (let i = texts.length - 1; i >= 0; i -= 1) {
      const t = texts[i];
      t.life -= dt;
      t.y -= 36 * dt;
      if (t.life <= 0) texts.splice(i, 1);
    }
    shake *= Math.exp(-8 * dt);
    if (shake < 0.05) shake = 0;
  }

  function draw(ctx) {
    ctx.save();
    for (const p of particles) {
      ctx.globalAlpha = Math.max(p.life / p.maxLife, 0);
      ctx.fillStyle = p.color;
      if (p.shape === 'drop') {
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size * 0.6, p.size, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'leaf') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.shape === 'star') {
        ctx.beginPath();
        for (let k = 0; k < 4; k += 1) {
          const a = (k / 4) * Math.PI * 2;
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + Math.cos(a) * p.size * 1.8, p.y + Math.sin(a) * p.size * 1.8);
        }
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    ctx.save();
    ctx.textAlign = 'center';
    for (const t of texts) {
      ctx.globalAlpha = Math.max(t.life / t.maxLife, 0);
      ctx.font = `800 ${t.size}px "Segoe UI", system-ui, sans-serif`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(32,48,28,0.55)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  }

  return {
    droplets,
    soilPuff,
    leafBurst,
    sparkles,
    feathers,
    floatingText,
    addShake,
    update,
    draw,
    shakeOffset() {
      if (shake === 0) return { x: 0, y: 0 };
      return { x: rng.range(-shake, shake), y: rng.range(-shake, shake) };
    },
    clear() {
      particles.length = 0;
      texts.length = 0;
      shake = 0;
    },
  };
}
