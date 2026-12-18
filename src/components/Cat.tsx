"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { haptic } from "@/lib/haptics";
import { getScore } from "@/lib/score";

/**
 * Kakak's cat: big, black, magnificently round.
 *
 * Four poses. "sit" is upright with the tail curled round the front paws;
 * "loaf" is tucked up asleep (used while guarding the last letter); "walk"
 * is a side-on stroll, facing right, with a trotting gait; "peek" is just
 * the head and front paws, for peeking over an edge. Tap to pet: the
 * eyes close happily, hearts float up, and the phone purrs.
 */

export type Pose = "sit" | "loaf" | "walk" | "peek";
type Props = {
  pose?: Pose;
  className?: string;
  /** Petting makes the cat purr. Off for purely decorative cats. */
  pettable?: boolean;
  /** Where the cat is looking, -1 (left) to 1 (right). */
  look?: number;
  /** Looks up (for fireworks). */
  lookUp?: boolean;
  onPet?: () => void;
  label?: string;
  /** Walking speed for the gait: 1 is an amble, 2 a trot. */
  pace?: number;
  /** Bump this number to make the cat show hearts on its own (no purr). */
  cheer?: number;
};

const FUR = ["#3a3842", "#18171d"] as const;
const EYE = "#f2c14e";
const pivot = (x: number, y: number) => ({ transformBox: "view-box", originX: `${x}px`, originY: `${y}px` }) as const;

export function Cat({ pose = "sit", className, pettable = true, look = 0, lookUp = false, onPet, label = "Kakak's cat", pace = 1, cheer = 0 }: Props) {
  const uid = useId().replace(/:/g, "");
  const fur = `fur-${uid}`;
  const sheen = `sheen-${uid}`;
  const [happy, setHappy] = useState(false);
  const [hearts, setHearts] = useState<number[]>([]);
  const [twitch, setTwitch] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // An occasional ear flick, so the cat never looks frozen.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const loop = () => {
      t = setTimeout(() => {
        setTwitch((n) => n + 1);
        loop();
      }, 3500 + Math.random() * 5000);
    };
    loop();
    return () => clearTimeout(t);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const love = () => {
    setHappy(true);
    const id = performance.now();
    setHearts((h) => [...h.slice(-4), id]);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setHappy(false), 1800);
  };

  // Hearts without a tap, e.g. when the cat is simply content. Updated while
  // rendering (React's pattern for reacting to a prop change)…
  const [seenCheer, setSeenCheer] = useState(cheer);
  if (cheer !== seenCheer) {
    setSeenCheer(cheer);
    setHappy(true);
    setHearts((h) => [...h.slice(-4), -cheer]);
  }
  // …and the happy eyes relax again shortly after.
  useEffect(() => {
    if (cheer === 0) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setHappy(false), 1800);
  }, [cheer]);

  const pet = () => {
    if (!pettable) return;
    haptic.purr();
    getScore().purr();
    love();
    onPet?.();
  };

  const sleeping = pose === "loaf" && !happy;
  const eyeDx = look * 3;
  const eyeDy = lookUp ? -3 : 0;

  const svg = (
    <svg viewBox="0 0 160 160" className="h-full w-full overflow-visible" aria-hidden>
      <defs>
        <radialGradient id={fur} cx="0.38" cy="0.3" r="0.85">
          <stop offset="0" stopColor={FUR[0]} />
          <stop offset="1" stopColor={FUR[1]} />
        </radialGradient>
        <radialGradient id={sheen} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff" stopOpacity="0.09" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>

      {pose === "walk" ? (
        <Walker fur={fur} sheen={sheen} happy={happy} pace={pace} />
      ) : pose === "peek" ? (
        <g>
          {/* Just the head and front paws, peeking over an edge */}
          <path d="M42 170 C42 128 58 112 80 112 C102 112 118 128 118 170Z" fill={`url(#${fur})`} stroke="rgb(255 255 255 / 0.12)" strokeWidth="1.2" />
          <Head cx={80} cy={88} fur={fur} happy={happy} sleeping={false} eyeDx={eyeDx} eyeDy={eyeDy} twitch={twitch} tilt />
          {[54, 106].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="134" rx="14" ry="9" fill="#26252c" stroke="rgb(255 255 255 / 0.14)" strokeWidth="1.2" />
              <path d={`M${x - 5} 129 v6 M${x + 1} 128.5 v6.5 M${x + 7} 129.5 v5`} stroke="rgb(255 255 255 / 0.12)" strokeWidth="1.2" strokeLinecap="round" />
            </g>
          ))}
        </g>
      ) : pose === "sit" ? (
        <g>
          <ellipse cx="80" cy="151" rx="54" ry="6" fill="#000" opacity="0.28" />
          {/* Tail, curling round to the front and swishing lazily */}
          <motion.path
            d="M118 144 C146 146 156 126 148 108 C143 98 132 98 135 108"
            stroke={`url(#${fur})`}
            strokeWidth="13"
            strokeLinecap="round"
            fill="none"
            animate={{ rotate: [-5, 7, -5] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
            style={pivot(118, 144)}
          />
          {/* Body, breathing */}
          <motion.g animate={{ scaleY: [1, 1.025, 1], scaleX: [1, 1.012, 1] }} transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }} style={pivot(80, 150)}>
            <path
              d="M80 58 C40 58 17 96 17 122 C17 145 44 152 80 152 C116 152 143 145 143 122 C143 96 120 58 80 58Z"
              fill={`url(#${fur})`}
              stroke="rgb(255 255 255 / 0.12)"
              strokeWidth="1.5"
            />
            <ellipse cx="80" cy="118" rx="30" ry="26" fill={`url(#${sheen})`} />
            {/* Haunch line */}
            <path d="M40 128 C44 112 56 106 64 110" stroke="rgb(255 255 255 / 0.08)" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            <path d="M120 128 C116 112 104 106 96 110" stroke="rgb(255 255 255 / 0.08)" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            {/* Front paws */}
            <ellipse cx="66" cy="148" rx="11" ry="6.5" fill="#26252c" stroke="rgb(255 255 255 / 0.12)" strokeWidth="1.2" />
            <ellipse cx="94" cy="148" rx="11" ry="6.5" fill="#26252c" stroke="rgb(255 255 255 / 0.12)" strokeWidth="1.2" />
          </motion.g>
          <Head cx={80} cy={58} fur={fur} happy={happy} sleeping={false} eyeDx={eyeDx} eyeDy={eyeDy} twitch={twitch} tilt />
        </g>
      ) : (
        <g>
          <ellipse cx="80" cy="152" rx="62" ry="6" fill="#000" opacity="0.28" />
          <motion.g animate={{ scaleY: [1, 1.04, 1] }} transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut" }} style={pivot(80, 150)}>
            {/* A loaf of cat */}
            <path
              d="M18 140 C14 104 40 86 80 86 C120 86 146 104 142 140 C141 150 128 152 80 152 C32 152 19 150 18 140Z"
              fill={`url(#${fur})`}
              stroke="rgb(255 255 255 / 0.12)"
              strokeWidth="1.5"
            />
            <ellipse cx="96" cy="114" rx="34" ry="18" fill={`url(#${sheen})`} />
            {/* Tail wrapped along the front */}
            <path d="M138 140 C128 154 70 156 50 146" stroke="#26252c" strokeWidth="11" strokeLinecap="round" fill="none" />
            <path d="M138 140 C128 154 70 156 50 146" stroke="rgb(255 255 255 / 0.1)" strokeWidth="1.2" strokeLinecap="round" fill="none" />
          </motion.g>
          <Head cx={60} cy={100} fur={fur} happy={happy} sleeping={sleeping} eyeDx={0} eyeDy={0} twitch={twitch} />
          <AnimatePresence>
            {sleeping && (
              <motion.g key="z" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                {[0, 1, 2].map((i) => (
                  <motion.text
                    key={i}
                    x={96}
                    y={70}
                    fontSize={12 + i * 3}
                    fontWeight={700}
                    fill="currentColor"
                    fontFamily="var(--font-hand), cursive"
                    initial={{ opacity: 0, x: 96, y: 72 }}
                    animate={{ opacity: [0, 0.9, 0], x: [96, 104 + i * 6, 112 + i * 8], y: [72, 52 - i * 6, 36 - i * 10] }}
                    transition={{ duration: 3, delay: i * 1, repeat: Infinity, ease: "easeOut" }}
                  >
                    z
                  </motion.text>
                ))}
              </motion.g>
            )}
          </AnimatePresence>
        </g>
      )}

      {/* Hearts from petting */}
      {hearts.map((id, i) => (
        <motion.path
          key={id}
          d="M0 0 c0 -4 6 -4 6 0 c0 -4 6 -4 6 0 c0 5 -6 8 -6 10 c0 -2 -6 -5 -6 -10z"
          fill="#ff7aa2"
          initial={{ opacity: 0, x: 74, y: 40, scale: 0.4 }}
          animate={{ opacity: [0, 1, 1, 0], x: 74 + (i % 2 ? 28 : -28), y: -22, scale: 2.5 }}
          transition={{ duration: 1.6, ease: "easeOut" }}
          onAnimationComplete={() => setHearts((h) => h.filter((x) => x !== id))}
        />
      ))}
    </svg>
  );

  if (!pettable) {
    return <div className={className}>{svg}</div>;
  }

  return (
    <motion.button
      type="button"
      onClick={pet}
      whileTap={{ scale: 0.94 }}
      className={`touch-manipulation select-none ${className ?? ""}`}
      aria-label={`${label}. Tap to pet`}
    >
      {svg}
    </motion.button>
  );
}

type HeadProps = {
  cx: number;
  cy: number;
  fur: string;
  happy: boolean;
  sleeping: boolean;
  eyeDx: number;
  eyeDy: number;
  twitch: number;
  tilt?: boolean;
};

/** A wide, round head (big cats have big cheeks), drawn around its centre. */
function Head({ cx, cy, fur, happy, sleeping, eyeDx, eyeDy, twitch, tilt }: HeadProps) {
  const flick = twitch % 2 === 0;
  return (
    // Drawn around (80, 58), then moved into place. The tilt lives on an inner
    // group because Motion's transforms replace an SVG transform attribute.
    <g transform={`translate(${cx - 80} ${cy - 58})`}>
    <motion.g
      animate={tilt ? { rotate: [-3, 3, -3] } : undefined}
      transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
      style={pivot(80, 78)}
    >
      {/* Ears */}
      <motion.g key={`l${twitch}`} animate={flick ? { rotate: [0, -14, 0] } : undefined} transition={{ duration: 0.35 }} style={pivot(60, 44)}>
        <path d="M50 50 L54 18 L76 38Z" fill={`url(#${fur})`} stroke="rgb(255 255 255 / 0.12)" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M54 42 L56.5 26 L68 37Z" fill="#5a3946" />
      </motion.g>
      <motion.g key={`r${twitch}`} animate={!flick ? { rotate: [0, 14, 0] } : undefined} transition={{ duration: 0.35 }} style={pivot(100, 44)}>
        <path d="M110 50 L106 18 L84 38Z" fill={`url(#${fur})`} stroke="rgb(255 255 255 / 0.12)" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M106 42 L103.5 26 L92 37Z" fill="#5a3946" />
      </motion.g>
      {/* Head */}
      <ellipse cx="80" cy="58" rx="35" ry="28" fill={`url(#${fur})`} stroke="rgb(255 255 255 / 0.12)" strokeWidth="1.2" />
      {/* Eyes */}
      {happy ? (
        <g stroke={EYE} strokeWidth="2.8" strokeLinecap="round" fill="none">
          <path d="M61 57 q6 -7 12 0" />
          <path d="M87 57 q6 -7 12 0" />
        </g>
      ) : sleeping ? (
        <g stroke="#8a8794" strokeWidth="2.4" strokeLinecap="round" fill="none">
          <path d="M61 56 q6 5 12 0" />
          <path d="M87 56 q6 5 12 0" />
        </g>
      ) : (
        <g>
          {[67, 93].map((x) => (
            <motion.g
              key={x}
              animate={{ scaleY: [1, 1, 0.08, 1] }}
              transition={{ duration: 4.6, times: [0, 0.93, 0.965, 1], repeat: Infinity }}
              style={pivot(x, 56)}
            >
              <ellipse cx={x} cy="56" rx="7" ry="7.5" fill={EYE} />
              <motion.ellipse cx={x} cy="56" rx="2" ry="5.6" fill="#141317" animate={{ x: eyeDx, y: eyeDy }} transition={{ type: "spring", stiffness: 120, damping: 14 }} />
              <circle cx={x - 2.4} cy="53" r="1.6" fill="#fff" opacity="0.85" />
            </motion.g>
          ))}
        </g>
      )}
      {/* Cheeks, nose, mouth, whiskers */}
      <circle cx="58" cy="66" r="5" fill="#ff7aa2" opacity={happy ? 0.35 : 0.14} />
      <circle cx="102" cy="66" r="5" fill="#ff7aa2" opacity={happy ? 0.35 : 0.14} />
      <path d="M76.5 64 H83.5 L80 67.5Z" fill="#c98a9a" />
      <path d="M80 67.5 q-3 4 -6.5 1.2 M80 67.5 q3 4 6.5 1.2" stroke="#8a8794" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      <g stroke="#c9c6d2" strokeWidth="1" strokeLinecap="round" opacity="0.55">
        <path d="M60 64 L38 61 M60 68 L39 70" />
        <path d="M100 64 L122 61 M100 68 L121 70" />
      </g>
    </motion.g>
    </g>
  );
}

/** One leg of the trot: swings from the hip. */
function Leg({ x, phase, near, pace }: { x: number; phase: 0 | 1; near: boolean; pace: number }) {
  return (
    <motion.rect
      x={x - 6.5}
      y={108}
      width={13}
      height={42}
      rx={6.5}
      fill={near ? "#26252c" : "#121116"}
      animate={{ rotate: phase ? [-20, 20] : [20, -20] }}
      transition={{ duration: 0.4 / pace, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}
      style={pivot(x, 112)}
    />
  );
}

/** Side-on, mid-stroll: short legs, generous belly, tail held high. Faces right. */
function Walker({ fur, sheen, happy, pace }: { fur: string; sheen: string; happy: boolean; pace: number }) {
  return (
    <g>
      <ellipse cx="86" cy="152" rx="54" ry="5" fill="#000" opacity="0.22" />
      <motion.g animate={{ y: [0, -2.5, 0] }} transition={{ duration: 0.4 / pace, repeat: Infinity, ease: "easeInOut" }}>
        {/* Tail, up and swaying */}
        <motion.path
          d="M44 100 C24 94 16 70 24 52 C28 44 37 45 33 54"
          stroke={`url(#${fur})`}
          strokeWidth="12"
          strokeLinecap="round"
          fill="none"
          animate={{ rotate: [-7, 9] }}
          transition={{ duration: 0.8, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}
          style={pivot(44, 100)}
        />
        {/* Far legs, then near legs; diagonal pairs move together */}
        <Leg x={56} phase={1} near={false} pace={pace} />
        <Leg x={112} phase={0} near={false} pace={pace} />
        <Leg x={68} phase={0} near pace={pace} />
        <Leg x={124} phase={1} near pace={pace} />
        {/* Body, with a belly that sways a little */}
        <path
          d="M40 102 C40 78 62 70 92 70 C122 70 142 82 142 104 C142 126 122 138 90 138 C58 138 40 128 40 102Z"
          fill={`url(#${fur})`}
          stroke="rgb(255 255 255 / 0.12)"
          strokeWidth="1.5"
        />
        <ellipse cx="88" cy="100" rx="34" ry="20" fill={`url(#${sheen})`} />
        {/* Head, three-quarters towards her so both eyes show */}
        <motion.g animate={{ rotate: [-2, 2] }} transition={{ duration: 0.8, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }} style={pivot(132, 96)}>
          <path d="M112 66 L115 38 L133 56Z" fill={`url(#${fur})`} stroke="rgb(255 255 255 / 0.12)" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M116 60 L118 46 L127 56Z" fill="#5a3946" />
          <path d="M140 56 L156 40 L157 68Z" fill={`url(#${fur})`} stroke="rgb(255 255 255 / 0.12)" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M144 57 L153 48 L153 63Z" fill="#5a3946" />
          <ellipse cx="135" cy="78" rx="28" ry="23" fill={`url(#${fur})`} stroke="rgb(255 255 255 / 0.12)" strokeWidth="1.2" />
          {happy ? (
            <g stroke={EYE} strokeWidth="2.6" strokeLinecap="round" fill="none">
              <path d="M121 77 q5 -6 10 0" />
              <path d="M139 77 q5 -6 10 0" />
            </g>
          ) : (
            [126, 144].map((x) => (
              <motion.g
                key={x}
                animate={{ scaleY: [1, 1, 0.08, 1] }}
                transition={{ duration: 3.8, times: [0, 0.92, 0.96, 1], repeat: Infinity }}
                style={pivot(x, 76)}
              >
                <ellipse cx={x} cy="76" rx="5.8" ry="6.4" fill={EYE} />
                <ellipse cx={x + 0.8} cy="76" rx="1.7" ry="4.8" fill="#141317" />
                <circle cx={x - 1.8} cy="73.5" r="1.3" fill="#fff" opacity="0.85" />
              </motion.g>
            ))
          )}
          <circle cx="120" cy="86" r="4" fill="#ff7aa2" opacity={happy ? 0.35 : 0.14} />
          <circle cx="152" cy="86" r="4" fill="#ff7aa2" opacity={happy ? 0.35 : 0.14} />
          <path d="M132.5 84 H138.5 L135.5 87Z" fill="#c98a9a" />
          <path d="M135.5 87 q-2.5 3.4 -5.5 1 M135.5 87 q2.5 3.4 5.5 1" stroke="#8a8794" strokeWidth="1.3" strokeLinecap="round" fill="none" />
          <g stroke="#c9c6d2" strokeWidth="1" strokeLinecap="round" opacity="0.55">
            <path d="M150 84 L170 80 M150 88 L169 90" />
            <path d="M121 84 L104 81 M121 88 L105 90" />
          </g>
        </motion.g>
      </motion.g>
    </g>
  );
}
