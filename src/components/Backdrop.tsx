"use client";

import { useEffect, useRef } from "react";

/**
 * The world behind the card. It follows a school day into the night:
 * the chalkboard (arrival), the teacher's desk (reading the letters),
 * and New Year's Eve (the last letter and the cake).
 */
export type Mood = "board" | "desk" | "night";

export const MOOD_COLOR: Record<Mood, string> = {
  board: "#1d3a30",
  desk: "#f6f0e3",
  night: "#0b1230",
};

/** Chalk dust drifting down, or stars twinkling in place, on one canvas. */
function Particles({ kind }: { kind: "dust" | "stars" }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let w = 0;
    let h = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    type P = { x: number; y: number; r: number; vy: number; vx: number; tw: number; ph: number };
    let parts: P[] = [];

    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round((w * h) / (kind === "stars" ? 5200 : 11000));
      parts = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: kind === "stars" ? Math.random() * h * 0.85 : Math.random() * h,
        r: kind === "stars" ? Math.random() * 1.3 + 0.3 : Math.random() * 1.2 + 0.4,
        vy: kind === "stars" ? 0 : Math.random() * 0.12 + 0.03,
        vx: kind === "stars" ? 0 : (Math.random() - 0.5) * 0.06,
        tw: Math.random() * 0.02 + 0.005,
        ph: Math.random() * Math.PI * 2,
      }));
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.y += p.vy;
        p.x += p.vx;
        p.ph += p.tw;
        if (p.y > h + 4) {
          p.y = -4;
          p.x = Math.random() * w;
        }
        const a = 0.2 + 0.8 * Math.abs(Math.sin(p.ph));
        ctx.beginPath();
        ctx.fillStyle = kind === "stars" ? `rgba(255, 246, 220, ${a})` : `rgba(243, 239, 228, ${a * 0.45})`;
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!reduce) raf = requestAnimationFrame(draw);
    };

    resize();
    draw();
    window.addEventListener("resize", resize);
    const onVis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && !reduce) raf = requestAnimationFrame(draw);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [kind]);

  return <canvas ref={ref} className="absolute inset-0 h-full w-full" aria-hidden />;
}

/** Faint classroom doodles: half-erased chalk on the board, pencil on the desk. */
function Doodles({ color, opacity }: { color: string; opacity: number }) {
  return (
    <svg
      className="absolute inset-0 h-full w-full"
      viewBox="0 0 400 860"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      stroke={color}
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ opacity }}
      aria-hidden
    >
      <text x="22" y="64" fill={color} stroke="none" fontSize="34" fontFamily="var(--font-hand), cursive" transform="rotate(-6 22 64)">
        A B C
      </text>
      <text x="268" y="128" fill={color} stroke="none" fontSize="28" fontFamily="var(--font-hand), cursive" transform="rotate(5 268 128)">
        1 + 1 = 2
      </text>
      {/* Star */}
      <path d="M340 230 l7 15 16 2 -12 11 3 16 -14 -8 -14 8 3 -16 -12 -11 16 -2z" />
      {/* Apple */}
      <path d="M44 300 c-8 -8 -24 -6 -24 12 c0 16 12 28 20 28 c3 0 4 -2 6 -2 c2 0 3 2 6 2 c8 0 20 -12 20 -28 c0 -18 -16 -20 -24 -12z M46 300 c0 -6 2 -10 6 -13" />
      {/* Cat face */}
      <path d="M318 430 l4 -22 14 12 h18 l14 -12 4 22 c4 18 -10 32 -29 32 s-33 -14 -29 -32z M336 440 h0.5 M356 440 h0.5 M343 450 q3 3 6 0" />
      {/* Sun */}
      <circle cx="58" cy="520" r="14" />
      <path d="M58 494 v-8 M58 554 v-8 M32 520 h-8 M92 520 h-8 M40 502 l-6 -6 M82 544 l-6 -6 M76 502 l6 -6 M34 544 l6 -6" />
      {/* Paw prints walking off */}
      {[
        [300, 640],
        [328, 610],
        [304, 578],
      ].map(([x, y], i) => (
        <g key={i} fill={color} stroke="none">
          <ellipse cx={x} cy={y} rx="7" ry="6" />
          <circle cx={x - 7} cy={y - 9} r="2.6" />
          <circle cx={x - 2} cy={y - 12} r="2.6" />
          <circle cx={x + 3} cy={y - 12} r="2.6" />
          <circle cx={x + 8} cy={y - 9} r="2.6" />
        </g>
      ))}
      <text x="40" y="720" fill={color} stroke="none" fontSize="40" fontFamily="var(--font-hand), cursive" transform="rotate(-8 40 720)">
        A+
      </text>
      {/* Heart */}
      <path d="M200 790 c0 -10 14 -10 14 0 c0 -10 14 -10 14 0 c0 12 -14 18 -14 22 c0 -4 -14 -10 -14 -22z" />
      {/* Squiggle */}
      <path d="M150 40 q10 -10 20 0 t20 0 t20 0" />
    </svg>
  );
}

function Board() {
  return (
    <>
      <div className="absolute inset-0 bg-board" />
      {/* Eraser smudges: where yesterday's lesson was wiped away */}
      <div className="absolute -top-[10vmax] -left-[20vmax] h-[60vmax] w-[80vmax] rotate-[-12deg] rounded-[50%] bg-white/[0.045] blur-[60px]" />
      <div className="absolute top-[40vh] -right-[25vmax] h-[45vmax] w-[70vmax] rotate-[8deg] rounded-[50%] bg-white/[0.035] blur-[70px]" />
      <div className="absolute -bottom-[20vmax] left-[5vmax] h-[50vmax] w-[70vmax] rounded-[50%] bg-black/20 blur-[80px]" />
      <Doodles color="#f3efe4" opacity={0.075} />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(10,24,19,0.6)_100%)]" />
    </>
  );
}

function Desk() {
  return (
    <>
      <div className="absolute inset-0 bg-desk" />
      {/* Squared paper, like a maths exercise book */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(rgb(66 110 196 / 0.07) 1px, transparent 1px), linear-gradient(90deg, rgb(66 110 196 / 0.07) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />
      <div className="absolute -top-[20vmax] -right-[20vmax] h-[60vmax] w-[60vmax] rounded-full bg-[#ffd89a]/40 blur-[90px]" />
      <div className="absolute -bottom-[25vmax] -left-[20vmax] h-[60vmax] w-[60vmax] rounded-full bg-[#ffc2d1]/30 blur-[90px]" />
      <Doodles color="#2b2a33" opacity={0.06} />
    </>
  );
}

function Night() {
  return (
    <>
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#070b22_0%,#0b1230_45%,#1d1745_85%,#2a1a48_100%)]" />
      <div className="absolute -top-[10vmax] left-[10vmax] h-[50vmax] w-[50vmax] rounded-full bg-[#3a4bb0]/25 blur-[90px]" />
      <div className="absolute bottom-0 inset-x-0 h-[40vh] bg-[radial-gradient(ellipse_at_bottom,rgba(255,170,120,0.18),transparent_70%)]" />
      {/* A city skyline far away, waiting for midnight */}
      <svg className="absolute inset-x-0 bottom-0 h-[16vh] w-full" viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden>
        <path
          d="M0 100 V78 h18 v-10 h14 v14 h20 v-26 h12 v26 h16 v-18 h22 v8 h14 v-34 h6 l3 -14 3 14 h6 v34 h4 v-34 h6 l3 -14 3 14 h6 v34 h16 v-20 h18 v12 h20 v-30 h14 v30 h12 v-16 h22 v22 h18 v-12 h16 v16 h20 v-24 h14 v24 h14 V100Z"
          fill="#060a1c"
        />
        {Array.from({ length: 26 }, (_, i) => (
          <rect key={i} x={10 + ((i * 53) % 380)} y={70 + ((i * 7) % 22)} width="2" height="2" fill="#ffd98a" style={{ animation: `twinkle ${2 + (i % 5)}s ease-in-out ${i * 0.3}s infinite` }} />
        ))}
      </svg>
    </>
  );
}

export function Backdrop({ mood }: { mood: Mood }) {
  const layer = "absolute inset-0 transition-opacity duration-[1400ms] ease-out";
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" style={{ backgroundColor: MOOD_COLOR[mood] }} aria-hidden>
      <div className={layer} style={{ opacity: mood === "board" ? 1 : 0 }}>
        <Board />
        {mood === "board" && <Particles kind="dust" />}
      </div>
      <div className={layer} style={{ opacity: mood === "desk" ? 1 : 0 }}>
        <Desk />
      </div>
      <div className={layer} style={{ opacity: mood === "night" ? 1 : 0 }}>
        <Night />
        {mood === "night" && <Particles kind="stars" />}
      </div>
    </div>
  );
}
