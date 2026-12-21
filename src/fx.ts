// Particles and screen shake. Purely decorative: the rules never look here.

interface Particle {
  x: number; y: number; vx: number; vy: number;
  age: number; life: number; size: number; gravity: number; drag: number;
  color: string; round: boolean;
}

const calm = matchMedia('(prefers-reduced-motion: reduce)');
let particles: Particle[] = [];
let shakeLeft = 0;

export type Burst = 'step' | 'push' | 'puff' | 'splinter' | 'spark' | 'hold' | 'gold' | 'fluff' | 'confetti' | 'static' | 'breath';

interface Recipe {
  count: number; colors: string[]; speed: number; life: number; size: number;
  gravity?: number; drag?: number; lift?: number; round?: boolean; spread?: number;
}

const RECIPES: Record<Burst, Recipe> = {
  step: { count: 3, colors: ['#ffffff55', '#ffffff33'], speed: 26, life: 0.3, size: 3, drag: 4, round: true, spread: 8 },
  push: { count: 12, colors: ['#e8dcc0', '#b7a888'], speed: 60, life: 0.45, size: 4, drag: 5, round: true, spread: 14 },
  puff: { count: 22, colors: ['#d8d0c0', '#a9a08f', '#f4efe0'], speed: 130, life: 0.9, size: 7, drag: 3, lift: -20, round: true, spread: 10 },
  breath: { count: 14, colors: ['#e9f4ff', '#8fd0ff'], speed: 170, life: 0.35, size: 4, drag: 4, round: true },
  splinter: { count: 18, colors: ['#d9a066', '#8a5f38', '#f2c14e'], speed: 140, life: 0.7, size: 4, gravity: 340, lift: -90 },
  spark: { count: 16, colors: ['#fff4c2', '#f2c14e', '#e4484f'], speed: 120, life: 0.5, size: 3, drag: 2 },
  hold: { count: 40, colors: ['#e4484f', '#ffb0ab', '#ffffff'], speed: 190, life: 0.6, size: 4, drag: 3 },
  gold: { count: 44, colors: ['#fff4c2', '#f2c14e', '#ffffff'], speed: 160, life: 1.1, size: 4, drag: 2, lift: -40 },
  fluff: { count: 30, colors: ['#e8e2f0', '#b9b0c4'], speed: 70, life: 1.4, size: 5, drag: 2, gravity: 40, lift: -40, round: true },
  confetti: { count: 50, colors: ['#e4484f', '#3fa66a', '#f2c14e', '#4b7bd6'], speed: 190, life: 1.5, size: 4, gravity: 220, lift: -120 },
  static: { count: 36, colors: ['#ffffff', '#e4484f', '#4b7bd6'], speed: 200, life: 0.4, size: 4 },
};

export function burst(kind: Burst, x: number, y: number, aim?: { x: number; y: number }) {
  if (calm.matches) return;
  const r = RECIPES[kind];
  for (let i = 0; i < r.count; i++) {
    const angle = aim ? Math.atan2(aim.y, aim.x) + (Math.random() - 0.5) * 0.9 : Math.random() * Math.PI * 2;
    const speed = r.speed * (0.35 + Math.random() * 0.65);
    particles.push({
      x: x + (Math.random() - 0.5) * (r.spread ?? 4),
      y: y + (Math.random() - 0.5) * (r.spread ?? 4),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed + (r.lift ?? 0),
      age: 0,
      life: r.life * (0.6 + Math.random() * 0.4),
      size: r.size * (0.6 + Math.random() * 0.7),
      gravity: r.gravity ?? 0,
      drag: r.drag ?? 0,
      color: r.colors[i % r.colors.length],
      round: r.round ?? false,
    });
  }
  if (particles.length > 600) particles = particles.slice(-600);
}

export function shake(seconds = 0.25) {
  if (!calm.matches) shakeLeft = seconds;
}

export function clearFx() {
  particles = [];
  shakeLeft = 0;
}

/** How far to nudge the whole room this frame. */
export function shakeOffset(dt: number): { x: number; y: number } {
  if (shakeLeft <= 0) return { x: 0, y: 0 };
  shakeLeft -= dt;
  const jolt = () => Math.round((Math.random() - 0.5) * 8);
  return { x: jolt(), y: jolt() };
}

export function drawParticles(ctx: CanvasRenderingContext2D, dt: number) {
  particles = particles.filter((p) => (p.age += dt) < p.life);
  for (const p of particles) {
    const slow = Math.max(0, 1 - p.drag * dt);
    p.vx *= slow;
    p.vy = p.vy * slow + p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const left = 1 - p.age / p.life;
    const size = Math.max(2, Math.round(p.size * (p.round ? 0.5 + left / 2 : 1)));
    ctx.globalAlpha = Math.min(1, left * 1.6);
    ctx.fillStyle = p.color;
    if (p.round) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, size / 2 + 1, 0, Math.PI * 2);
      ctx.fill();
    } else ctx.fillRect(Math.round(p.x - size / 2), Math.round(p.y - size / 2), size, size);
  }
  ctx.globalAlpha = 1;
}
