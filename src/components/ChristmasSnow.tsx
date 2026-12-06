'use client';

import { useEffect, useRef } from 'react';

export function isChristmasPeriod(): boolean {
  const now = new Date();
  // Active in December up to Dec 30; automatically disables after Dec 30
  return now.getMonth() === 11 && now.getDate() <= 30;
}

export function SantaCapIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d="M5 21C6 11 14 5 24 7C21 11 23 16 26 21H5Z" fill="#DC2626" />
      <circle cx="26" cy="9" r="3" fill="#FFFFFF" />
      <rect x="3" y="19" width="25" height="5" rx="2.5" fill="#FFFFFF" />
    </svg>
  );
}

interface Flake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  color: string;
}

const FIREWORK_COLORS = ['#FACC15', '#34D399', '#38BDF8', '#F43F5E', '#A78BFA', '#FB923C'];

export default function ChristmasSnow({
  burstSignal,
  fireworks = false,
}: {
  burstSignal?: { x: number; y: number; id: number } | null;
  fireworks?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const flakesRef = useRef<Flake[]>([]);
  const sparksRef = useRef<Spark[]>([]);

  useEffect(() => {
    if (!burstSignal || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const bx = burstSignal.x - rect.left;
    const by = burstSignal.y - rect.top;

    // Scatter nearby flakes & spawn a gentle burst of sparkles
    flakesRef.current.forEach((f) => {
      const dx = f.x - bx;
      const dy = f.y - by;
      const dist = Math.hypot(dx, dy);
      if (dist < 160 && dist > 1) {
        const force = (160 - dist) / 30;
        f.vx += (dx / dist) * force;
        f.vy += (dy / dist) * force;
      }
    });

    for (let i = 0; i < 14; i++) {
      const angle = (Math.PI * 2 * i) / 14;
      const speed = 1.5 + Math.random() * 2.5;
      flakesRef.current.push({
        x: bx,
        y: by,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 1.5 + Math.random() * 2,
        alpha: 0.9,
      });
    }
    if (flakesRef.current.length > 95) {
      flakesRef.current = flakesRef.current.slice(-80);
    }

    if (fireworks) {
      for (let i = 0; i < 28; i++) {
        const angle = (Math.PI * 2 * i) / 28 + (Math.random() - 0.5) * 0.25;
        const speed = 2.2 + Math.random() * 4.2;
        sparksRef.current.push({
          x: bx,
          y: by,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.6,
          r: 1.8 + Math.random() * 2.4,
          alpha: 1,
          color: FIREWORK_COLORS[i % FIREWORK_COLORS.length],
        });
      }
      if (sparksRef.current.length > 180) {
        sparksRef.current = sparksRef.current.slice(-140);
      }
    }
  }, [burstSignal, fireworks]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      canvas.width = parent.clientWidth;
      canvas.height = parent.clientHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    flakesRef.current = Array.from({ length: 48 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.4,
      vy: 0.45 + Math.random() * 0.9,
      r: 1.2 + Math.random() * 2.2,
      alpha: 0.3 + Math.random() * 0.55,
    }));

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const f of flakesRef.current) {
        f.x += f.vx;
        f.y += f.vy;
        f.vx *= 0.985;
        if (f.vy < 0.4) f.vy += 0.03;

        if (f.y > canvas.height + 6) {
          f.y = -6;
          f.x = Math.random() * canvas.width;
          f.vy = 0.45 + Math.random() * 0.9;
        }
        if (f.x > canvas.width + 6) f.x = -6;
        if (f.x < -6) f.x = canvas.width + 6;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
        ctx.fill();
      }

      // Render firework sparks when triggered
      if (sparksRef.current.length > 0) {
        const alive: Spark[] = [];
        for (const s of sparksRef.current) {
          s.x += s.vx;
          s.y += s.vy;
          s.vx *= 0.96;
          s.vy = s.vy * 0.96 + 0.08;
          s.alpha -= 0.022;
          if (s.alpha > 0.02) {
            ctx.save();
            ctx.globalAlpha = s.alpha;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fillStyle = s.color;
            ctx.fill();
            ctx.restore();
            alive.push(s);
          }
        }
        sparksRef.current = alive;
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[1] w-full h-full"
    />
  );
}
