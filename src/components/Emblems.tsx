"use client";

import { useId } from "react";
import { motion } from "motion/react";
import type { EmblemKey } from "@/lib/types";

type Props = { kind: EmblemKey; palette: [string, string]; size?: number; animate?: boolean; className?: string };

/** Rotate/scale around a point given in the icon's 120×120 coordinates. */
const pivot = (x: number, y: number) => ({ transformBox: "view-box", originX: `${x}px`, originY: `${y}px` }) as const;

const loop = (duration: number, delay = 0) =>
  ({ duration, delay, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }) as const;

/** Hand-drawn style illustrations, one per family member. */
export function Emblem({ kind, palette, size = 96, animate = true, className }: Props) {
  const uid = useId().replace(/:/g, "");
  const [light, deep] = palette;
  const g = `g-${uid}`;
  const glow = `glow-${uid}`;
  const a = animate;

  return (
    <svg width={className ? undefined : size} height={className ? undefined : size} className={className} viewBox="0 0 120 120" fill="none" aria-hidden>
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="1" stopColor={deep} />
        </linearGradient>
        <radialGradient id={glow} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={light} stopOpacity="0.55" />
          <stop offset="1" stopColor={light} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="56" fill={`url(#${glow})`} />

      {kind === "oak" && (
        <g>
          <ellipse cx="60" cy="102" rx="34" ry="5" fill={deep} opacity="0.35" />
          <path d="M56 100 C57 86 55 78 52 70 M64 100 C63 86 66 78 70 70 M60 100 V66" stroke="#6b3b22" strokeWidth="7" strokeLinecap="round" />
          <motion.g
            animate={a ? { rotate: [-1.5, 1.5] } : undefined}
            transition={loop(4)}
            style={pivot(60, 95)}
          >
            <circle cx="40" cy="56" r="20" fill={`url(#${g})`} />
            <circle cx="80" cy="56" r="20" fill={`url(#${g})`} />
            <circle cx="60" cy="40" r="26" fill={`url(#${g})`} />
            <circle cx="60" cy="62" r="18" fill={deep} opacity="0.5" />
            <circle cx="50" cy="32" r="7" fill="#fff" opacity="0.28" />
          </motion.g>
          <motion.path
            d="M86 30 q4 -4 8 0 q4 -4 8 0"
            stroke="#fff"
            strokeWidth="2.2"
            strokeLinecap="round"
            animate={a ? { y: [0, -4], x: [0, 3] } : undefined}
            transition={loop(2.4)}
          />
        </g>
      )}

      {kind === "bloom" && (
        <g>
          <path d="M60 70 C60 88 58 96 60 108" stroke="#3f8f6b" strokeWidth="4" strokeLinecap="round" />
          <path d="M60 92 C70 86 78 88 82 80 C72 78 64 82 60 92Z" fill="#5cb88a" />
          <motion.g
            animate={a ? { rotate: [0, 360] } : undefined}
            transition={{ duration: 40, repeat: Infinity, ease: "linear" }}
            style={pivot(60, 50)}
          >
            {Array.from({ length: 6 }, (_, i) => (
              <ellipse key={i} cx="60" cy="30" rx="12" ry="20" fill={`url(#${g})`} transform={`rotate(${i * 60} 60 50)`} opacity="0.92" />
            ))}
          </motion.g>
          <motion.circle cx="60" cy="50" r="11" fill="#ffe08a" animate={a ? { scale: [1, 1.12] } : undefined} transition={loop(1.6)} />
          <circle cx="56" cy="46" r="3" fill="#fff" opacity="0.6" />
        </g>
      )}

      {kind === "stethoscope" && (
        <g>
          {/* Ear tubes */}
          <path d="M42 18 C42 36 50 46 60 52 M78 18 C78 36 70 46 60 52" stroke="#d7dde6" strokeWidth="4" strokeLinecap="round" fill="none" />
          <circle cx="42" cy="16" r="4.5" fill="#9aa4b2" />
          <circle cx="78" cy="16" r="4.5" fill="#9aa4b2" />
          {/* Main tube */}
          <path
            d="M60 52 C60 72 38 70 36 88 C34 104 58 110 70 98 C77 91 77 82 82 79"
            stroke="#17695f"
            strokeWidth="6.5"
            strokeLinecap="round"
            fill="none"
          />
          {/* Heartbeat: a soft ring pulsing out of the chest piece */}
          <motion.circle
            cx="90"
            cy="76"
            r="12"
            stroke="#fff"
            strokeWidth="2"
            fill="none"
            animate={a ? { scale: [1, 1.7], opacity: [0.7, 0] } : { opacity: 0 }}
            transition={{ duration: 1.4, repeat: Infinity, ease: "easeOut" }}
          />
          <circle cx="90" cy="76" r="12" fill="#c9ced6" />
          <circle cx="90" cy="76" r="8" fill={deep} />
          <circle cx="87" cy="73" r="2.5" fill="#fff" opacity="0.6" />
          <motion.path
            d="M86 42 c0 -4 6 -4 6 0 c0 -4 6 -4 6 0 c0 5 -6 8 -6 10 c0 -2 -6 -5 -6 -10z"
            fill="#ff7aa2"
            animate={a ? { scale: [0.85, 1.15] } : undefined}
            transition={{ duration: 0.7, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}
          />
        </g>
      )}

      {kind === "compass" && (
        <g>
          <circle cx="60" cy="60" r="38" fill={`url(#${g})`} />
          <circle cx="60" cy="60" r="30" fill="#1b1a24" opacity="0.35" />
          <circle cx="60" cy="60" r="30" stroke="#fff" strokeOpacity="0.4" strokeDasharray="2 6" />
          {["N", "E", "S", "W"].map((l, i) => (
            <text key={l} x="60" y="36" textAnchor="middle" fontSize="8" fontWeight="700" fill="#fff" opacity="0.85" transform={`rotate(${i * 90} 60 60)`}>
              {l}
            </text>
          ))}
          <motion.g
            animate={a ? { rotate: [-18, 14, -8, 10] } : undefined}
            transition={{ duration: 5, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}
            style={pivot(60, 60)}
          >
            <path d="M60 36 L66 60 L54 60Z" fill="#ff6b6b" />
            <path d="M60 84 L66 60 L54 60Z" fill="#fff" />
          </motion.g>
          <circle cx="60" cy="60" r="4" fill="#fff" />
        </g>
      )}

      {kind === "rocket" && (
        <g>
          {[
            [22, 26],
            [96, 34],
            [28, 88],
            [92, 92],
          ].map(([x, y], i) => (
            <motion.circle key={i} cx={x} cy={y} r="1.8" fill="#fff" animate={a ? { opacity: [0.2, 1] } : undefined} transition={loop(1 + i * 0.3)} />
          ))}
          <motion.g animate={a ? { y: [3, -3] } : undefined} transition={loop(1.8)}>
            <g transform="rotate(35 60 60)">
              <motion.path
                d="M52 84 Q60 112 68 84Z"
                fill="#ffb347"
                animate={a ? { scaleY: [0.8, 1.2] } : undefined}
                transition={{ duration: 0.18, repeat: Infinity, repeatType: "mirror" }}
                style={{ originX: 0.5, originY: 0 }}
              />
              <path d="M56 84 Q60 98 64 84Z" fill="#fff3c4" />
              <path d="M60 14 C76 28 76 64 70 84 H50 C44 64 44 28 60 14Z" fill={`url(#${g})`} />
              <path d="M50 66 L38 86 L50 82Z M70 66 L82 86 L70 82Z" fill={deep} />
              <circle cx="60" cy="46" r="8" fill="#1b1a24" />
              <circle cx="60" cy="46" r="5.5" fill="#9cc9ff" />
              <path d="M54 22 C58 18 62 18 66 22" stroke="#fff" strokeWidth="2" opacity="0.5" strokeLinecap="round" />
            </g>
          </motion.g>
        </g>
      )}

      {kind === "house" && (
        <g>
          <ellipse cx="60" cy="104" rx="36" ry="4.5" fill={deep} opacity="0.35" />
          {/* Chimney with a curl of smoke */}
          <rect x="76" y="30" width="10" height="20" rx="1.5" fill="#b9c6d8" />
          <motion.path
            d="M81 26 q-5 -5 0 -10 q5 -5 0 -10"
            stroke="#fff"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
            animate={a ? { y: [0, -5], opacity: [0.9, 0.2] } : undefined}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeOut" }}
          />
          {/* Walls and roof */}
          <rect x="30" y="56" width="60" height="46" rx="4" fill={`url(#${g})`} />
          <path d="M22 60 L60 26 L98 60 Z" fill={deep} stroke={deep} strokeWidth="6" strokeLinejoin="round" />
          <path d="M44 34 L60 26" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
          {/* Door and a warm window */}
          <rect x="52" y="76" width="16" height="26" rx="8" fill="#2b2a33" opacity="0.85" />
          <circle cx="64" cy="90" r="1.6" fill="#ffe08a" />
          <motion.rect
            x="36"
            y="66"
            width="12"
            height="12"
            rx="2"
            fill="#ffe08a"
            animate={a ? { opacity: [0.7, 1] } : undefined}
            transition={loop(1.8)}
          />
          <path d="M42 66 V78 M36 72 H48" stroke={deep} strokeWidth="1.5" />
          <motion.path
            d="M78 70 c0 -4 6 -4 6 0 c0 -4 6 -4 6 0 c0 5 -6 8 -6 10 c0 -2 -6 -5 -6 -10z"
            fill="#ff7aa2"
            animate={a ? { scale: [0.85, 1.12] } : undefined}
            transition={loop(0.9)}
          />
        </g>
      )}

      {kind === "balloon" && (
        <g>
          <motion.g animate={a ? { y: [-3, 3], rotate: [-4, 4] } : undefined} transition={loop(2.6)} style={pivot(60, 104)}>
            <path d="M60 78 C56 88 64 94 58 104" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" fill="none" opacity="0.8" />
            {/* A heart-shaped balloon */}
            <path
              d="M60 76 C44 64 26 54 26 38 C26 26 36 18 46 18 C53 18 58 22 60 28 C62 22 67 18 74 18 C84 18 94 26 94 38 C94 54 76 64 60 76Z"
              fill={`url(#${g})`}
            />
            <path d="M58 76 L62 76 L60 80Z" fill={deep} />
            <ellipse cx="42" cy="32" rx="6" ry="9" fill="#fff" opacity="0.4" transform="rotate(-30 42 32)" />
          </motion.g>
          {[
            [20, 82],
            [100, 70],
            [96, 22],
          ].map(([x, y], i) => (
            <motion.path
              key={i}
              d={`M${x} ${y} l1.6 3.6 3.6 1.6 -3.6 1.6 -1.6 3.6 -1.6 -3.6 -3.6 -1.6 3.6 -1.6z`}
              fill="#fff"
              animate={a ? { opacity: [0.2, 1], scale: [0.7, 1.1] } : undefined}
              transition={loop(1.1 + i * 0.3)}
            />
          ))}
        </g>
      )}
    </svg>
  );
}
