"use client";

import { useId } from "react";
import { motion } from "motion/react";

/** A teacher's red-pen tick, drawn in one stroke. */
export function RedTick({ className, delay = 0, color = "var(--redpen)" }: { className?: string; delay?: number; color?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden>
      <motion.path
        d="M8 34 C14 38 20 46 24 54 C32 34 44 18 58 8"
        stroke={color}
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ delay, duration: 0.55, ease: [0.6, 0, 0.3, 1] }}
      />
    </svg>
  );
}

/** A shiny gold-star sticker that slaps on with a little spin. */
export function GoldStar({ className, delay = 0, animate = true }: { className?: string; delay?: number; animate?: boolean }) {
  const id = `gold-${useId().replace(/:/g, "")}`;
  return (
    <motion.svg
      viewBox="0 0 64 64"
      className={className}
      aria-hidden
      initial={animate ? { scale: 2.2, rotate: -40, opacity: 0 } : false}
      animate={{ scale: 1, rotate: -8, opacity: 1 }}
      transition={{ delay, type: "spring", stiffness: 380, damping: 16 }}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe9a3" />
          <stop offset="0.5" stopColor="#f5b82e" />
          <stop offset="1" stopColor="#d48a12" />
        </linearGradient>
      </defs>
      <path
        d="M32 4 L40.2 21.6 L59.4 23.8 L45.2 37 L49.2 56 L32 46.4 L14.8 56 L18.8 37 L4.6 23.8 L23.8 21.6Z"
        fill={`url(#${id})`}
        stroke="#fff"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path d="M24 22 L30 12" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
    </motion.svg>
  );
}

/** A slightly smudged rubber stamp. */
/** `pressed`: put down by a paw, so it lands at once instead of dropping in from above. */
export function Stamp({ children, className, delay = 0, color = "var(--redpen)", pressed = false }: { children: React.ReactNode; className?: string; delay?: number; color?: string; pressed?: boolean }) {
  return (
    <motion.div
      className={`inline-flex flex-col items-center justify-center rounded-xl border-[3px] px-3 py-1.5 text-center leading-none font-black tracking-[0.12em] uppercase ${className ?? ""}`}
      style={{ color, borderColor: color, mixBlendMode: "multiply" }}
      initial={pressed ? { scale: 1.12, opacity: 0, rotate: -10 } : { scale: 2.4, opacity: 0, rotate: -4 }}
      animate={{ scale: 1, opacity: 0.88, rotate: -10 }}
      transition={pressed ? { delay, duration: 0.16, ease: "easeOut" } : { delay, type: "spring", stiffness: 520, damping: 22 }}
      aria-hidden
    >
      {children}
    </motion.div>
  );
}
