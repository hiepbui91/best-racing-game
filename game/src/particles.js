// Sunset Grand Prix — skid marks, dust and sparks. One job: the marks the
// race leaves on the asphalt and the puffs that sell speed and contact.
export function makeParticles() {
  return {
    skids: [], // {x1,y1,x2,y2,life} rear-wheel marks, fade slowly
    puffs: [], // {x,y,vx,vy,r,life,maxLife,color}
    addSkid(car) {
      const s = 0.5;
      const bx = Math.cos(car.angle), by = Math.sin(car.angle);
      const nx = -by, ny = bx;
      for (const side of [-9, 9]) {
        const wx = car.x - bx * 20 + nx * side;
        const wy = car.y - by * 20 + ny * side;
        const last = this.skids[this.skids.length - 1];
        this.skids.push({ x1: wx, y1: wy, x2: wx - car.vx * 0.03, y2: wy - car.vy * 0.03, life: 1 });
        void last;
      }
      if (this.skids.length > 900) this.skids.splice(0, this.skids.length - 900);
    },
    addDust(x, y, color = 'rgba(190,170,130,0.5)') {
      this.puffs.push({
        x, y,
        vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40 - 20,
        r: 6 + Math.random() * 8, life: 0.7, maxLife: 0.7, color,
      });
    },
    addSparks(x, y) {
      for (let i = 0; i < 6; i++) {
        this.puffs.push({
          x, y,
          vx: (Math.random() - 0.5) * 260, vy: (Math.random() - 0.5) * 260,
          r: 2 + Math.random() * 2, life: 0.35, maxLife: 0.35, color: '#ffd166',
        });
      }
    },
    update(dt) {
      for (const p of this.puffs) {
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 0.96; p.vy *= 0.96;
        p.life -= dt;
      }
      this.puffs = this.puffs.filter((p) => p.life > 0);
      for (const s of this.skids) s.life -= dt * 0.06;
      this.skids = this.skids.filter((s) => s.life > 0);
    },
    draw(ctx, camera) {
      const { x: cx, y: cy, scale } = camera;
      ctx.save();
      ctx.lineCap = 'round';
      for (const s of this.skids) {
        ctx.strokeStyle = `rgba(20,20,22,${0.45 * s.life})`;
        ctx.lineWidth = 4 * scale;
        ctx.beginPath();
        ctx.moveTo(cx + s.x1 * scale, cy + s.y1 * scale);
        ctx.lineTo(cx + s.x2 * scale, cy + s.y2 * scale);
        ctx.stroke();
      }
      for (const p of this.puffs) {
        const a = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(cx + p.x * scale, cy + p.y * scale, p.r * scale * (1.6 - a * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },
  };
}
