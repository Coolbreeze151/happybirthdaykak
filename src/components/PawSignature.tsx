"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "motion/react";
import { haptic } from "@/lib/haptics";
import { getScore } from "@/lib/score";

/** An inky paw print, pressed onto the paper. */
export function PawPrint({ size = 30, rotate = 0, className }: { size?: number; rotate?: number; className?: string }) {
  return (
    <motion.svg
      viewBox="0 0 40 40"
      className={className}
      style={{ width: size, height: size, mixBlendMode: "multiply" }}
      initial={{ opacity: 0, scale: 1.3, rotate }}
      animate={{ opacity: 0.85, scale: 1, rotate }}
      transition={{ duration: 0.16, ease: "easeOut" }}
      aria-hidden
    >
      <g fill="#2b2a33">
        <path d="M20 37 C11 37 8 31 10 26 C12 21 16 19 20 19 C24 19 28 21 30 26 C32 31 29 37 20 37Z" />
        <ellipse cx="7.5" cy="16" rx="4.2" ry="5.2" transform="rotate(-20 7.5 16)" />
        <ellipse cx="15" cy="9" rx="4.2" ry="5.4" transform="rotate(-6 15 9)" />
        <ellipse cx="25" cy="9" rx="4.2" ry="5.4" transform="rotate(6 25 9)" />
        <ellipse cx="32.5" cy="16" rx="4.2" ry="5.2" transform="rotate(20 32.5 16)" />
      </g>
      <g fill="#fffcf5" opacity="0.35">
        <circle cx="17" cy="29" r="1.2" />
        <circle cx="23" cy="32" r="0.9" />
        <circle cx="15" cy="10" r="0.8" />
      </g>
    </motion.svg>
  );
}

/**
 * The cat co-signs: a big black paw reaches up from the bottom of the
 * screen, presses down with a thunk, and leaves an inky paw print here.
 *
 * Renders the (initially empty) spot where the print lands. When `trigger`
 * turns true, after `delay` ms, the paw comes up to exactly that spot.
 */
export function PawSignature({ trigger, delay = 0, size = 40, className }: { trigger: boolean; delay?: number; size?: number; className?: string }) {
  const reduce = useReducedMotion();
  const slot = useRef<HTMLSpanElement>(null);
  const [printed, setPrinted] = useState(false);
  const [reach, setReach] = useState<{ x: number; y: number; h: number } | null>(null);
  const done = useRef(false);

  useEffect(() => {
    // "done" is only set once the paw actually presses, so if this effect
    // re-runs before then (e.g. the motion preference resolves), it simply
    // starts the countdown again rather than being lost.
    if (!trigger || done.current) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const press = () => {
      done.current = true;
      setPrinted(true);
      haptic.stamp();
      getScore().stamp();
    };
    let poll: ReturnType<typeof setInterval> | undefined;
    const reachUp = () => {
      const r = slot.current?.getBoundingClientRect();
      if (!r) return;
      done.current = true;
      setReach({ x: r.left + r.width / 2, y: r.top + r.height / 2, h: window.innerHeight });
      timers.push(setTimeout(press, 620));
      timers.push(setTimeout(() => setReach(null), 1500));
    };
    timers.push(
      setTimeout(() => {
        if (reduce) {
          press();
          return;
        }
        // Wait until the spot is comfortably on screen, so she sees the paw arrive.
        // (A cheap position check; it stops as soon as the paw goes.)
        poll = setInterval(() => {
          const r = slot.current?.getBoundingClientRect();
          if (!r || r.top < 60 || r.bottom > window.innerHeight - 40) return;
          clearInterval(poll);
          timers.push(setTimeout(reachUp, 250));
        }, 200);
      }, delay),
    );
    return () => {
      timers.forEach(clearTimeout);
      clearInterval(poll);
    };
  }, [trigger, delay, reduce]);

  return (
    <span ref={slot} className={`relative inline-block align-middle ${className ?? ""}`} style={{ width: size, height: size }} aria-hidden>
      {printed && (
        <motion.svg
          viewBox="0 0 40 40"
          className="absolute inset-0 h-full w-full"
          initial={{ opacity: 0, scale: 1.35, rotate: -14 }}
          animate={{ opacity: 0.85, scale: 1, rotate: -14 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          style={{ mixBlendMode: "multiply" }}
        >
          <g fill="#2b2a33">
            <path d="M20 37 C11 37 8 31 10 26 C12 21 16 19 20 19 C24 19 28 21 30 26 C32 31 29 37 20 37Z" />
            <ellipse cx="7.5" cy="16" rx="4.2" ry="5.2" transform="rotate(-20 7.5 16)" />
            <ellipse cx="15" cy="9" rx="4.2" ry="5.4" transform="rotate(-6 15 9)" />
            <ellipse cx="25" cy="9" rx="4.2" ry="5.4" transform="rotate(6 25 9)" />
            <ellipse cx="32.5" cy="16" rx="4.2" ry="5.2" transform="rotate(20 32.5 16)" />
          </g>
          {/* A little ink texture, as if pressed on paper */}
          <g fill="#fffcf5" opacity="0.35">
            <circle cx="17" cy="29" r="1.2" />
            <circle cx="23" cy="32" r="0.9" />
            <circle cx="15" cy="10" r="0.8" />
          </g>
        </motion.svg>
      )}
      {reach &&
        createPortal(
          <div className="pointer-events-none fixed inset-0 z-[70] overflow-hidden" aria-hidden>
            <motion.div
              className="absolute"
              style={{ left: reach.x - 34, top: reach.y - 34, width: 68, height: reach.h - reach.y + 80, originX: 0.5, originY: 1 }}
              initial={{ y: reach.h - reach.y + 60, rotate: -6 }}
              animate={{ y: [reach.h - reach.y + 60, -6, 2, 2, reach.h - reach.y + 60], rotate: [-6, -3, -3, -3, -8], scaleY: [1, 1, 0.94, 1, 1] }}
              transition={{ duration: 1.45, times: [0, 0.32, 0.43, 0.6, 1], ease: ["easeOut", "easeIn", "easeOut", "easeIn"] }}
            >
              <svg viewBox="0 0 68 400" preserveAspectRatio="xMidYMin slice" className="h-full w-full overflow-visible">
                <defs>
                  <linearGradient id="paw-arm" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0" stopColor="#45403a" />
                    <stop offset="1" stopColor="#2a2724" />
                  </linearGradient>
                </defs>
                {/* Arm */}
                <rect x="12" y="30" width="44" height="400" rx="22" fill="url(#paw-arm)" />
                <path d="M20 70 V400" stroke="rgb(255 255 255 / 0.1)" strokeWidth="2" />
                {/* Paw, seen from above: four round toes over a soft pad, spread for the press */}
                <g fill="url(#paw-arm)" stroke="rgb(255 255 255 / 0.14)" strokeWidth="1.5">
                  <circle cx="11" cy="24" r="10" />
                  <circle cx="25" cy="12" r="10.5" />
                  <circle cx="43" cy="12" r="10.5" />
                  <circle cx="57" cy="24" r="10" />
                  <ellipse cx="34" cy="44" rx="30" ry="25" />
                </g>
                {/* Re-fill the seams so the toes read as one paw with soft creases */}
                <ellipse cx="34" cy="40" rx="27" ry="21" fill="url(#paw-arm)" />
                <path d="M18 26 C20 32 20 36 19 40 M34 20 V36 M50 26 C48 32 48 36 49 40" stroke="rgb(255 255 255 / 0.12)" strokeWidth="2" strokeLinecap="round" fill="none" />
              </svg>
            </motion.div>
          </div>,
          document.body,
        )}
    </span>
  );
}
