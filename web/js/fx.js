// Particle effects on the foreground canvas: confetti, damage numbers,
// sparkles, chalk dust.
const TAU = Math.PI * 2;

export class Fx {
  constructor() { this.p = []; this.texts = []; }

  confetti(w, h, colors, amount = 1) {
    const n = Math.round(140 * amount * Math.min(1.6, Math.max(0.6, (w * h) / 1.3e6)));
    for (let i = 0; i < n; i++) {
      const fromLeft = i % 2 === 0;
      this.p.push({
        kind: 'conf', x: fromLeft ? -10 : w + 10, y: h * (0.55 + Math.random() * 0.3),
        vx: (fromLeft ? 1 : -1) * (h * (0.35 + Math.random() * 0.7)), vy: -h * (0.7 + Math.random() * 0.8),
        rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 14, s: Math.max(5, h * 0.011) * (0.6 + Math.random() * 0.8),
        c: colors[i % colors.length], life: 3.5 + Math.random() * 1.5, t: 0, shape: i % 3,
      });
    }
  }

  sparkle(x, y, color = '#fff', n = 14, r = 60) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = r * (0.5 + Math.random());
      this.p.push({ kind: 'spark', x, y, vx: Math.cos(a) * sp * 2, vy: Math.sin(a) * sp * 2, s: 2 + Math.random() * 4, c: color, life: 0.7 + Math.random() * 0.4, t: 0 });
    }
  }

  hit(x, y, text, color = '#ffd166') {
    this.texts.push({ x, y, text, color, t: 0, life: 1.4 });
    this.sparkle(x, y, color, 22, 90);
  }

  update(dt) {
    for (const p of this.p) {
      p.t += dt;
      if (p.kind === 'conf') {
        p.vy += 900 * dt * 0.9; p.vx *= Math.pow(0.35, dt); p.vy *= Math.pow(0.55, dt);
        p.x += p.vx * dt + Math.sin(p.t * 5 + p.rot) * 30 * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      } else { p.vx *= Math.pow(0.05, dt); p.vy *= Math.pow(0.05, dt); p.x += p.vx * dt; p.y += p.vy * dt; }
    }
    this.p = this.p.filter((p) => p.t < p.life);
    for (const s of this.texts) { s.t += dt; s.y -= 50 * dt; }
    this.texts = this.texts.filter((s) => s.t < s.life);
  }

  draw(ctx, w, h) {
    for (const p of this.p) {
      const a = Math.min(1, (p.life - p.t) * 2);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.c;
      if (p.kind === 'conf') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.scale(1, Math.abs(Math.cos(p.t * 6 + p.rot)) * 0.8 + 0.2);
        if (p.shape === 0) ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        else if (p.shape === 1) { ctx.beginPath(); ctx.arc(0, 0, p.s * 0.4, 0, TAU); ctx.lineWidth = p.s * 0.22; ctx.strokeStyle = p.c; ctx.stroke(); }
        else { ctx.lineWidth = p.s * 0.22; ctx.strokeStyle = p.c; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-p.s * 0.4, -p.s * 0.4); ctx.lineTo(p.s * 0.4, p.s * 0.4); ctx.moveTo(p.s * 0.4, -p.s * 0.4); ctx.lineTo(-p.s * 0.4, p.s * 0.4); ctx.stroke(); }
        ctx.restore();
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.s * (1 - p.t / p.life), 0, TAU); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    const fs = Math.max(22, Math.min(w, h) * 0.06);
    for (const s of this.texts) {
      const k = s.t / s.life, a = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3, sc = 1 + Math.max(0, 0.4 - s.t) * 1.5;
      ctx.save(); ctx.globalAlpha = a; ctx.translate(s.x, s.y); ctx.scale(sc, sc);
      ctx.font = `700 ${fs}px Fredoka, "Trebuchet MS", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = fs * 0.14; ctx.strokeStyle = 'rgba(20,10,30,0.85)'; ctx.strokeText(s.text, 0, 0);
      ctx.fillStyle = s.color; ctx.fillText(s.text, 0, 0);
      ctx.restore();
    }
  }
}
