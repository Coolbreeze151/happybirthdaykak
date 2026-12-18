"use client";

import { useEffect, useRef } from "react";
import { getScore } from "@/lib/score";

const COLORS = ["#ffd36b", "#ff8fb1", "#ffffff", "#8fe3cf", "#c3a6ff", "#ff9f6b", "#9cc9ff"];

type Rocket = { x: number; y: number; vx: number; vy: number; ty: number; color: string; heart: boolean };
type Spark = { x: number; y: number; vx: number; vy: number; life: number; decay: number; color: string; r: number };

/**
 * New Year's Eve over the city: rockets rise and burst, with the odd
 * heart-shaped one. She can tap the sky to launch more.
 */
export function Fireworks({ active }: { active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!active) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    let raf = 0;
    const rockets: Rocket[] = [];
    const sparks: Spark[] = [];
    const started = performance.now();
    let nextAuto = started + 200;
    let shown = 0;

    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const launch = (x = w * (0.15 + Math.random() * 0.7), ty = h * (0.12 + Math.random() * 0.3)) => {
      const y = h + 10;
      // Enough speed to reach the target height under gravity.
      const vy = -Math.sqrt(2 * 0.06 * (y - ty));
      rockets.push({ x, y, vx: (Math.random() - 0.5) * 0.8, vy, ty, color: COLORS[Math.floor(Math.random() * COLORS.length)], heart: Math.random() < 0.22 });
    };

    const explode = (r: Rocket) => {
      const count = r.heart ? 90 : 70 + Math.floor(Math.random() * 40);
      const size = 0.7 + Math.random() * 0.5;
      const second = COLORS[Math.floor(Math.random() * COLORS.length)];
      for (let i = 0; i < count; i++) {
        let vx: number;
        let vy: number;
        if (r.heart) {
          const t = (i / count) * Math.PI * 2;
          vx = (16 * Math.pow(Math.sin(t), 3)) / 5.5;
          vy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 5.5;
        } else {
          const a = Math.random() * Math.PI * 2;
          const s = (Math.random() * 0.7 + 0.3) * 4.2 * size;
          vx = Math.cos(a) * s;
          vy = Math.sin(a) * s;
        }
        sparks.push({
          x: r.x,
          y: r.y,
          vx,
          vy,
          life: 1,
          decay: 0.009 + Math.random() * 0.012,
          color: r.heart ? "#ff8fb1" : i % 3 === 0 ? second : r.color,
          r: Math.random() * 1.2 + 1,
        });
      }
      getScore().boom((r.x / w) * 2 - 1, size);
    };

    const frame = (now: number) => {
      // Fade the previous frame rather than clearing it, leaving soft trails.
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0,0,0,0.2)";
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";

      // A big opening volley, then a calmer show that winds down after a while.
      const elapsed = now - started;
      if (now > nextAuto && elapsed < 45000) {
        launch();
        shown++;
        nextAuto = now + (shown < 7 ? 380 + Math.random() * 300 : 1300 + Math.random() * 1600);
      }

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.x += r.vx;
        r.y += r.vy;
        r.vy += 0.06;
        ctx.fillStyle = "rgba(255,236,200,0.9)";
        ctx.beginPath();
        ctx.arc(r.x, r.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
        if (r.vy >= -0.4 || r.y <= r.ty) {
          rockets.splice(i, 1);
          explode(r);
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.975;
        s.vy = s.vy * 0.975 + 0.035;
        s.life -= s.decay;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.min(1, s.life * 1.4) * (s.life < 0.3 && Math.random() < 0.3 ? 0.3 : 1);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * (0.6 + s.life * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };

    // Tap the sky (anywhere that isn't a button) to launch one there.
    const onTap = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("button, a")) return;
      launch(e.clientX, Math.max(h * 0.08, e.clientY));
    };

    resize();
    raf = requestAnimationFrame(frame);
    window.addEventListener("resize", resize);
    window.addEventListener("pointerdown", onTap);
    const onVis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(frame);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointerdown", onTap);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [active]);

  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-0 h-full w-full" aria-hidden />;
}
