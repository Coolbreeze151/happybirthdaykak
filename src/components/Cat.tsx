"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useAnimationFrame, useMotionValue, useTransform, type MotionValue } from "motion/react";
import { haptic } from "@/lib/haptics";
import { getScore } from "@/lib/score";

/**
 * Kakak's cat: big, black, magnificently round.
 *
 * Five poses. "sit" is upright with the tail curled round the front paws;
 * "loaf" is tucked up asleep (used while guarding the last letter); "walk"
 * is a side-on stroll, facing right, with a trotting gait; "peek" is just
 * the head and front paws, for peeking over an edge; "dangle" is the long,
 * surprised cat you get when you pick one up round the chest; "groom" sits and
 * licks a paw; "belly" flops over, paws in the air (excited: bunny kicks, the
 * classic belly-rub trap); "reach" rears up, half standing on its back legs,
 * both front paws stretched up and batting at her finger. Now and then a sitting cat forgets its tongue
 * out (a "blep"). Tap to pet: the
 * eyes close happily, hearts float up, and the phone purrs.
 */

export type Pose = "sit" | "loaf" | "walk" | "peek" | "dangle" | "groom" | "belly" | "reach";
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
  /** Bump this number for a slow blink: a cat's way of saying "I love you". */
  kiss?: number;
  /** Big round pupils: hunting, playing, or being picked up. */
  excited?: boolean;
  /** Bump this number for a quick paw swat (sitting only). */
  swat?: number;
  /** Which way to swat: -1 left, 1 right. */
  swatDir?: number;
  /** While carried ("dangle"): 0 hangs limp, 1 kicks and wriggles, mouth open in protest. */
  struggle?: number;
  /** "reach": which way the paws point, in degrees from straight up (positive is to the right). */
  reachAngle?: MotionValue<number>;
};

// Her cat, drawn from her photos: a dark tabby. Near-black body with
// grey-brown tabby marks, a grey-brown striped face with a ginger nose
// bridge, big green eyes, pink ears, white bib, chin and paws, and a red
// collar with a white cat charm. Colours were picked from the photos.
const FUR = ["#2e2a25", "#141210"] as const;
const MARK = "#857c70";
const INK = "#14110e";
const PAW = "#ece6da";
const PAW_EDGE = "rgb(0 0 0 / 0.22)";
const LEG = "#26221e";
const TAIL = "#1f1c19";
const COLLAR = "#cf3f52";
const STRIPE = MARK;

/** A tapered, lens-shaped mark along a curve: thick in the middle, pointed at both ends. */
function streak([x0, y0, cx, cy, x1, y1, w]: readonly number[]) {
  const l = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = -(y1 - y0) / l;
  const ny = (x1 - x0) / l;
  const f = (v: number) => v.toFixed(1);
  return `M${f(x0)} ${f(y0)} Q${f(cx + nx * w)} ${f(cy + ny * w)} ${f(x1)} ${f(y1)} Q${f(cx - nx * w)} ${f(cy - ny * w)} ${f(x0)} ${f(y0)}Z`;
}
const streaks = (list: readonly (readonly number[])[]) => list.map(streak).join("");

/** Sitting, seen from the front: leg bars, chest necklaces, and the swirls on her haunches. */
const SIT_MARKS = streaks([
  ...[110, 120, 130, 139].flatMap((y) => [
    [57, y - 1, 64, y + 2.5, 72, y, 2.4],
    [103, y - 1, 96, y + 2.5, 88, y, 2.4],
  ]),
  [54, 92, 61, 99, 71, 101, 2.6],
  [106, 92, 99, 99, 89, 101, 2.6],
  [53, 101, 60, 108, 70, 111, 2.4],
  [107, 101, 100, 108, 90, 111, 2.4],
  [30, 142, 27, 122, 48, 116, 3.6],
  [124, 142, 133, 122, 112, 116, 3.6],
  [39, 145, 37, 130, 51, 126, 3],
  [121, 145, 123, 130, 109, 126, 3],
  [50, 104, 40, 108, 31, 122, 2.6],
  [110, 104, 120, 108, 129, 122, 2.6],
]);
/** The groomer has its right leg up, so no bars there. */
const GROOM_MARKS = streaks([
  ...[110, 120, 130, 139].map((y) => [57, y - 1, 64, y + 2.5, 72, y, 2.4]),
  [54, 92, 61, 99, 71, 101, 2.6],
  [53, 101, 60, 108, 70, 111, 2.4],
  [30, 142, 27, 122, 48, 116, 3.6],
  [124, 142, 133, 122, 112, 116, 3.6],
  [39, 145, 37, 130, 51, 126, 3],
  [121, 145, 123, 130, 109, 126, 3],
  [50, 104, 40, 108, 31, 122, 2.6],
  [110, 104, 120, 108, 129, 122, 2.6],
]);
/** Walking, seen from the side: stripes down from the spine, a swirl on the hip. */
const WALK_MARKS = streaks([
  ...[64, 76, 88, 100, 112].map((x, k) => [x, 76, x - 3, 92, x + 1 - (k % 2) * 2, 112 + (k % 2) * 4, 2.6]),
  [44, 108, 46, 88, 62, 86, 3.4],
  [52, 116, 50, 100, 62, 98, 2.6],
  [118, 80, 122, 92, 120, 106, 2.2],
]);
const pivot = (x: number, y: number) => ({ transformBox: "view-box", originX: `${x}px`, originY: `${y}px` }) as const;

export function Cat({ pose = "sit", className, pettable = true, look = 0, lookUp = false, onPet, label = "Kakak's cat", pace = 1, cheer = 0, kiss = 0, excited = false, swat = 0, swatDir = 1, struggle = 0, reachAngle }: Props) {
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

  // A sitting cat sometimes forgets its tongue is out.
  const [blep, setBlep] = useState(false);
  useEffect(() => {
    if (pose !== "sit") return;
    let t: ReturnType<typeof setTimeout>;
    const loop = () => {
      t = setTimeout(() => {
        setBlep(true);
        t = setTimeout(() => {
          setBlep(false);
          loop();
        }, 2200);
      }, 7000 + Math.random() * 9000);
    };
    loop();
    return () => {
      clearTimeout(t);
      setBlep(false);
    };
  }, [pose]);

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

  // A swat, triggered from outside. It shows only right after the bump: a pose
  // that remounts later (landing, sitting back down) must not replay it.
  const [seenSwat, setSeenSwat] = useState(swat);
  const [swatting, setSwatting] = useState(0);
  if (swat !== seenSwat) {
    setSeenSwat(swat);
    setSwatting(swat);
  }
  useEffect(() => {
    if (!swatting) return;
    const t = setTimeout(() => setSwatting(0), 600);
    return () => clearTimeout(t);
  }, [swatting]);

  // A slow blink, triggered from outside.
  const [seenKiss, setSeenKiss] = useState(kiss);
  const [kissing, setKissing] = useState(false);
  if (kiss !== seenKiss) {
    setSeenKiss(kiss);
    setKissing(true);
  }
  useEffect(() => {
    if (!kissing) return;
    const t = setTimeout(() => setKissing(false), 1600);
    return () => clearTimeout(t);
  }, [kissing]);

  // Petting: a tap, or stroking back and forth. The purr itself is paced so
  // a long stroke becomes one continuous, rumbling purr rather than a stutter.
  const lastPurr = useRef(0);
  const stroke = useRef<{ x: number; y: number; d: number } | null>(null);
  const stroked = useRef(false);
  const pet = () => {
    if (!pettable) return;
    const now = performance.now();
    if (now - lastPurr.current > 1100) {
      lastPurr.current = now;
      haptic.purr();
      getScore().purr();
    }
    love();
    onPet?.();
  };

  const sleeping = pose === "loaf" && !happy;
  const eyeDx = look * 3;
  const eyeDy = lookUp ? -3 : 0;

  const svg = (
    <svg viewBox="0 0 160 160" className="h-full w-full overflow-visible" aria-hidden>
      <defs>
        <radialGradient id={`${fur}-base`} cx="0.42" cy="0.3" r="0.8">
          <stop offset="0" stopColor={FUR[0]} />
          <stop offset="1" stopColor={FUR[1]} />
        </radialGradient>
        <radialGradient id={`${fur}-face`} cx="0.5" cy="0.62" r="0.6">
          <stop offset="0" stopColor="#8a7f71" />
          <stop offset="0.7" stopColor="#5e564c" />
          <stop offset="1" stopColor="#3a342e" />
        </radialGradient>
        <radialGradient id={`${fur}-iris`} cx="0.5" cy="0.5" r="0.6">
          <stop offset="0" stopColor="#c7cf8a" />
          <stop offset="0.7" stopColor="#9aa85c" />
          <stop offset="1" stopColor="#6f7a3c" />
        </radialGradient>
        {/* Fur: near-black; the tabby marks are drawn on each body */}
        <pattern id={fur} patternUnits="userSpaceOnUse" x="-60" y="-64" width="280" height="340">
          <rect x="-60" y="-64" width="280" height="340" fill={`url(#${fur}-base)`} />
        </pattern>
        <radialGradient id={sheen} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff" stopOpacity="0.09" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Poses crossfade rather than pop. */}
      {/* Not initial={false}: that would freeze every looping animation of the
          first pose at its end frame, so a cat walking in would glide on stiff legs. */}
      <AnimatePresence>
      <motion.g key={pose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
      {pose === "walk" ? (
        <Walker fur={fur} sheen={sheen} happy={happy} pace={pace} excited={excited} />
      ) : pose === "dangle" ? (
        <Dangle fur={fur} sheen={sheen} happy={happy} eyeDx={eyeDx} eyeDy={eyeDy} twitch={twitch} kissing={kissing} struggle={struggle} />
      ) : pose === "peek" ? (
        <g>
          {/* Just the head and front paws, peeking over an edge */}
          <path d="M42 170 C42 128 58 112 80 112 C102 112 118 128 118 170Z" fill={`url(#${fur})`} stroke="rgb(255 255 255 / 0.12)" strokeWidth="1.2" />
          <Stripes clip="M42 170 C42 128 58 112 80 112 C102 112 118 128 118 170Z" kind="front" box={[42, 126, 118, 168]} />
          <Head cx={80} cy={88} fur={fur} happy={happy} sleeping={false} eyeDx={eyeDx} eyeDy={eyeDy} twitch={twitch} tilt kissing={kissing} excited={excited} />
          {[54, 106].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="134" rx="14" ry="9" fill={PAW} stroke={PAW_EDGE} strokeWidth="1.2" />
              <path d={`M${x - 5} 129 v6 M${x + 1} 128.5 v6.5 M${x + 7} 129.5 v5`} stroke="rgb(0 0 0 / 0.18)" strokeWidth="1.2" strokeLinecap="round" />
            </g>
          ))}
        </g>
      ) : pose === "belly" ? (
        <Belly fur={fur} sheen={sheen} happy={happy} twitch={twitch} kissing={kissing} excited={excited} eyeDx={eyeDx} />
      ) : pose === "reach" ? (
        <Rear fur={fur} sheen={sheen} happy={happy} eyeDx={eyeDx} eyeDy={eyeDy} twitch={twitch} kissing={kissing} angle={reachAngle} />
      ) : pose === "sit" || pose === "groom" ? (
        <g>
          <ellipse cx="80" cy="151" rx="54" ry="6" fill="#000" opacity="0.28" />
          {/* Tail, curling round to the front and swishing lazily */}
          <motion.path
            d="M118 144 C146 146 156 126 148 108 C143 98 132 98 135 108"
            stroke={TAIL}
            strokeWidth="11"
            strokeLinecap="round"
            fill="none"
            animate={{ rotate: [-5, 7, -5] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
            style={pivot(118, 144)}
          />
          {/* Tail rings */}
          <motion.path
            d="M118 144 C146 146 156 126 148 108 C143 98 132 98 135 108"
            stroke={STRIPE}
            strokeWidth="10"
            strokeDasharray="3.5 8.5"
            fill="none"
            animate={{ rotate: [-5, 7, -5] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
            style={pivot(118, 144)}
          />
          {/* Body, breathing: shoulders, wide haunches, front legs down to white paws */}
          <motion.g animate={{ scaleY: [1, 1.025, 1], scaleX: [1, 1.012, 1] }} transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }} style={pivot(80, 150)}>
            <path
              d="M80 74 C66 74 57 82 53 96 C46 103 31 115 27 133 C24 147 31 153 45 153 L115 153 C129 153 136 147 133 133 C129 115 114 103 107 96 C103 82 94 74 80 74Z"
              fill={`url(#${fur})`}
              stroke="rgb(255 255 255 / 0.1)"
              strokeWidth="1.2"
            />
            {/* Front legs, a shade lighter, with soft shadow lines */}
            <path d="M57 100 C56 116 57.5 134 59 148 L73 148 C73.5 134 73 116 72 100Z" fill="#2c2823" opacity="0.9" />
            {pose === "sit" && <path d="M103 100 C104 116 102.5 134 101 148 L87 148 C86.5 134 87 116 88 100Z" fill="#2c2823" opacity="0.9" />}
            <path d="M55 102 C54 120 55 136 57 148 M105 102 C106 120 105 136 103 148 M73 106 C73.5 124 73.5 138 73 148 M87 106 C86.5 124 86.5 138 87 148" stroke="#0a0908" strokeWidth="1.3" opacity="0.55" fill="none" strokeLinecap="round" />
            <path d={pose === "sit" ? SIT_MARKS : GROOM_MARKS} fill={MARK} opacity="0.95" />
            {/* White bib, a pale patch low on the chest, white feet */}
            <path d="M73 86 Q80 84.5 87 86 Q85.5 96 80 100 Q74.5 96 73 86Z" fill={PAW} />
            <ellipse cx="80" cy="131" rx="5" ry="8" fill="#d8d0c2" opacity="0.4" />
            <ellipse cx="44" cy="150" rx="10" ry="4.4" fill={PAW} />
            <ellipse cx="116" cy="150" rx="10" ry="4.4" fill={PAW} />
            <path d="M57 147 C57 141 74 141 74 147 C74 152 57 152 57 147Z" fill={PAW} />
            <path d="M62 146 v4 M65.5 145.6 v4.4 M69 146 v4" stroke="#bdb3a4" strokeWidth="0.8" strokeLinecap="round" />
            {pose === "sit" && (
              <>
                <path d="M86 147 C86 141 103 141 103 147 C103 152 86 152 86 147Z" fill={PAW} />
                <path d="M91 146 v4 M94.5 145.6 v4.4 M98 146 v4" stroke="#bdb3a4" strokeWidth="0.8" strokeLinecap="round" />
              </>
            )}
          </motion.g>
          {pose === "groom" ? (
            <>
              {/* Eyes shut, head dipped to the paw, tongue going */}
              <motion.g animate={{ rotate: [4, 9, 4] }} transition={{ duration: 0.7, repeat: Infinity, ease: "easeInOut" }} style={pivot(80, 90)}>
                <Head cx={80} cy={58} fur={fur} happy sleeping={false} eyeDx={0} eyeDy={0} twitch={twitch} />
              </motion.g>
              {/* The raised paw, licked in little strokes */}
              <motion.g animate={{ rotate: [-10, 4, -10], y: [0, -3, 0] }} transition={{ duration: 0.7, repeat: Infinity, ease: "easeInOut" }} style={pivot(94, 118)}>
                <rect x={85} y={64} width={16} height={58} rx={8} fill={LEG} stroke="rgb(255 255 255 / 0.12)" strokeWidth="1.2" />
                <path d="M86 92 h14 M86 104 h14" stroke={STRIPE} strokeWidth="3.2" opacity="0.8" strokeLinecap="round" />
                <ellipse cx={93} cy={71} rx={8.5} ry={7.5} fill={PAW} stroke={PAW_EDGE} strokeWidth="1.2" />
                <path d="M89 66 v3 M93 65 v3 M97 66 v3" stroke="rgb(0 0 0 / 0.18)" strokeWidth="1.2" strokeLinecap="round" />
              </motion.g>
              {/* The tongue, drawn over the paw it is busy licking */}
              <motion.g animate={{ rotate: [4, 9, 4] }} transition={{ duration: 0.7, repeat: Infinity, ease: "easeInOut" }} style={pivot(80, 90)}>
                <motion.path d="M77 73 h6 v3 a3 3 0 0 1 -6 0z" fill="#ff8fa8" animate={{ scaleY: [0.3, 1.6, 0.3], rotate: [0, -25, 0] }} transition={{ duration: 0.35, repeat: Infinity, ease: "easeInOut" }} style={pivot(80, 73)} />
              </motion.g>
            </>
          ) : (
            <Head cx={80} cy={58} fur={fur} happy={happy} sleeping={false} eyeDx={eyeDx} eyeDy={eyeDy} twitch={twitch} tilt kissing={kissing} excited={excited} blep={blep && !happy} />
          )}
          {/* A swat: one paw flicks out from the shoulder, past the body, towards her finger */}
          {pose === "sit" && swatting > 0 && (
            <motion.g
              key={swatting}
              initial={{ rotate: 0, opacity: 0 }}
              animate={{ rotate: [0, -105 * swatDir, -85 * swatDir, 0], opacity: [0, 1, 1, 0] }}
              transition={{ duration: 0.55, times: [0, 0.3, 0.7, 1], ease: "easeOut" }}
              style={pivot(80 + 30 * swatDir, 104)}
            >
              <rect x={80 + 30 * swatDir - 8} y={104} width={16} height={60} rx={8} fill="#2e2a26" stroke="rgb(255 255 255 / 0.3)" strokeWidth="1.4" />
              <path d={`M${80 + 30 * swatDir - 7} 124 h14 M${80 + 30 * swatDir - 7} 138 h14`} stroke={STRIPE} strokeWidth="3" strokeLinecap="round" opacity="0.6" />
              <ellipse cx={80 + 30 * swatDir} cy={157} rx={9} ry={7.5} fill={PAW} stroke={PAW_EDGE} strokeWidth="1.2" />
              <path d={`M${80 + 30 * swatDir - 4} 162 v-4 M${80 + 30 * swatDir} 163 v-4 M${80 + 30 * swatDir + 4} 162 v-4`} stroke="rgb(0 0 0 / 0.2)" strokeWidth="1.2" strokeLinecap="round" />
            </motion.g>
          )}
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
            <Stripes clip="M18 140 C14 104 40 86 80 86 C120 86 146 104 142 140 C141 150 128 152 80 152 C32 152 19 150 18 140Z" kind="side" box={[40, 86, 140, 130]} />
            <ellipse cx="96" cy="114" rx="34" ry="18" fill={`url(#${sheen})`} />
            {/* Tail wrapped along the front */}
            <path d="M138 140 C128 154 70 156 50 146" stroke={LEG} strokeWidth="11" strokeLinecap="round" fill="none" />
            <path d="M138 140 C128 154 70 156 50 146" stroke={STRIPE} strokeWidth="10" strokeDasharray="3.5 8.5" fill="none" />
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
      </motion.g>
      </AnimatePresence>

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
      onClick={() => {
        // A stroke already purred; don't count its final lift as a tap too.
        if (stroked.current) stroked.current = false;
        else pet();
      }}
      onPointerDown={(e) => {
        stroke.current = { x: e.clientX, y: e.clientY, d: 0 };
        stroked.current = false;
      }}
      onPointerMove={(e) => {
        const s = stroke.current;
        if (!s) return;
        s.d += Math.hypot(e.clientX - s.x, e.clientY - s.y);
        s.x = e.clientX;
        s.y = e.clientY;
        if (s.d > 46) {
          s.d = 0;
          stroked.current = true;
          pet();
        }
      }}
      onPointerUp={() => (stroke.current = null)}
      onPointerCancel={() => (stroke.current = null)}
      whileTap={{ scale: 0.95 }}
      className={`touch-none select-none ${className ?? ""}`}
      aria-label={`${label}. Tap or stroke to pet`}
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
  kissing?: boolean;
  excited?: boolean;
  /** Tongue tip poking out. */
  blep?: boolean;
  /** Mouth wide open: meowing in protest. */
  open?: boolean;
};

/** Her face, drawn from her photo, around its centre. */
function Head({ cx, cy, fur, happy, sleeping, eyeDx, eyeDy, twitch, tilt, kissing, excited, blep, open }: HeadProps) {
  const flick = twitch % 2 === 0;
  const face = `url(#${fur}-face)`;
  return (
    // Drawn around (80, 58), then moved into place. The tilt lives on an inner
    // group because Motion's transforms replace an SVG transform attribute.
    <g transform={`translate(${cx - 80} ${cy - 58})`}>
    <motion.g
      animate={tilt ? { rotate: [-3, 3, -3] } : undefined}
      transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
      style={pivot(80, 78)}
    >
      {/* Tall ears, pink inside, with pale tufts */}
      <motion.g key={`l${twitch}`} animate={flick ? { rotate: [0, -14, 0] } : undefined} transition={{ duration: 0.35 }} style={pivot(62, 42)}>
        <path d="M51 47 C49 34 48 20 50 9 C58 13 67 22 74 33 Z" fill={face} stroke="#0f0d0b" strokeWidth="0.8" strokeLinejoin="round" />
        <path d="M54.5 40 C53.5 31 53 22 54 15 C59 18 65 25 69.5 32 Z" fill="#c9958b" />
        <path d="M56 38 l1 -9 M58.5 37 l2 -8 M61 36 l3 -6" stroke="#f1e6da" strokeWidth="0.9" strokeLinecap="round" />
      </motion.g>
      <motion.g key={`r${twitch}`} animate={!flick ? { rotate: [0, 14, 0] } : undefined} transition={{ duration: 0.35 }} style={pivot(98, 42)}>
        <path d="M109 47 C111 34 112 20 110 9 C102 13 93 22 86 33 Z" fill={face} stroke="#0f0d0b" strokeWidth="0.8" strokeLinejoin="round" />
        <path d="M105.5 40 C106.5 31 107 22 106 15 C101 18 95 25 90.5 32 Z" fill="#c9958b" />
        <path d="M104 38 l-1 -9 M101.5 37 l-2 -8 M99 36 l-3 -6" stroke="#f1e6da" strokeWidth="0.9" strokeLinecap="round" />
      </motion.g>
      {/* Red collar with her little white cat charm, under the chin */}
      <path d="M56 80 Q80 97 104 80" stroke={COLLAR} strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M58 79.6 Q80 95 102 79.6" stroke="rgb(255 255 255 / 0.3)" strokeWidth="0.8" strokeLinecap="round" fill="none" />
      <Charm x={80} y={89} />
      {/* Head, with a ruff of cheek fur */}
      <path d="M80 27 C97 27 108 35 111 48 C113 55 114 61 117 66 C113 67 112 69 114 72 C109 72 107 76 104 79 C97 85 89 88 80 88 C71 88 63 85 56 79 C53 76 51 72 46 72 C48 69 47 67 43 66 C46 61 47 55 49 48 C52 35 63 27 80 27Z" fill={face} />
      <path d="M49 48 C52 35 63 27 80 27 C97 27 108 35 111 48 C104 42 96 40 92 44 L80 46 L68 44 C64 40 56 42 49 48Z" fill="#2a2520" opacity="0.55" />
      {/* The tabby "M" and forehead stripes */}
      <g stroke={INK} strokeWidth="2.6" strokeLinecap="round" fill="none">
        <path d="M73 30 C73.5 35 74 39 75 44" />
        <path d="M78 28 C78 33 78.3 38 78.6 43" />
        <path d="M82 28 C82 33 81.7 38 81.4 43" />
        <path d="M87 30 C86.5 35 86 39 85 44" />
        <path d="M67 34 C68 38 69 41 71 44" />
        <path d="M93 34 C92 38 91 41 89 44" />
      </g>
      {/* Lines from the eyes and across the cheeks */}
      <g stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none">
        <path d="M59 57 C55 57 51 56 47 54" />
        <path d="M101 57 C105 57 109 56 113 54" />
        <path d="M60 64 C56 65 52 66 48 65" />
        <path d="M100 64 C104 65 108 66 112 65" />
        <path d="M61 69 C58 71 55 72 51 72" />
        <path d="M99 69 C102 71 105 72 109 72" />
      </g>
      {/* Ginger nose bridge, muzzle, white chin */}
      <path d="M75.5 50 Q80 47.5 84.5 50 L83.5 64 Q80 66 76.5 64Z" fill="#a37b52" />
      <ellipse cx="74" cy="72" rx="7.2" ry="5.2" fill="#b9a183" />
      <ellipse cx="86" cy="72" rx="7.2" ry="5.2" fill="#b9a183" />
      <ellipse cx="80" cy="80" rx="5.6" ry="3.8" fill="#e8e1d4" />
      <g fill="#3a2e24">
        <circle cx="71" cy="71" r="0.6" />
        <circle cx="73" cy="73.5" r="0.6" />
        <circle cx="70" cy="74" r="0.6" />
        <circle cx="89" cy="71" r="0.6" />
        <circle cx="87" cy="73.5" r="0.6" />
        <circle cx="90" cy="74" r="0.6" />
      </g>
      {/* Eyes: big, almond-round, green */}
      {happy ? (
        <g stroke={INK} strokeWidth="2.4" strokeLinecap="round" fill="none">
          <path d="M60 57 q8 -7 16 0" />
          <path d="M84 57 q8 -7 16 0" />
        </g>
      ) : sleeping ? (
        <g stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none">
          <path d="M60 55 q8 5 16 0" />
          <path d="M84 55 q8 5 16 0" />
        </g>
      ) : (
        <g>
          {[68, 92].map((x) => {
            const s = x < 80 ? 1 : -1;
            return (
              <motion.g
                key={`${x}-${kissing ? "kiss" : "blink"}`}
                animate={{ scaleY: kissing ? [1, 0.12, 0.12, 1] : [1, 1, 0.08, 1] }}
                transition={kissing ? { duration: 1.5, times: [0, 0.3, 0.72, 1], ease: "easeInOut" } : { duration: 4.6, times: [0, 0.93, 0.965, 1], repeat: Infinity }}
                style={pivot(x, 55)}
              >
                <g transform={`translate(${x} 55) scale(${s * 1.22} 1.3) translate(-68 -55)`}>
                  <path d="M58 55.8 C61 48.6 72 47.6 77 53.8 C73.4 62 62.2 62.6 58 55.8Z" fill="#cbb995" opacity="0.7" />
                  <path d="M59.5 55.5 C62 50 71.5 49.5 75.5 54.5 C72.5 60.5 63 60.8 59.5 55.5Z" fill={`url(#${fur}-iris)`} stroke="#0d0b09" strokeWidth="1.5" />
                </g>
                <motion.ellipse cx={x} cy="55.3" fill="#0d0b09" initial={false} animate={{ x: eyeDx, y: eyeDy, rx: excited ? 5.6 : 3.8, ry: 6.2 }} transition={{ type: "spring", stiffness: 140, damping: 14 }} />
                <circle cx={x - 2.6} cy="52" r="1.6" fill="#fff" opacity="0.9" />
              </motion.g>
            );
          })}
        </g>
      )}
      <circle cx="58" cy="68" r="4.5" fill="#ff7aa2" opacity={happy ? 0.3 : 0} />
      <circle cx="102" cy="68" r="4.5" fill="#ff7aa2" opacity={happy ? 0.3 : 0} />
      {/* Nose, mouth, whiskers */}
      <AnimatePresence>
        {blep && (
          <motion.path key="blep" d="M77.6 73 h4.8 v2.4 a2.4 2.4 0 0 1 -4.8 0z" fill="#ff8fa8" initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} exit={{ scaleY: 0 }} transition={{ duration: 0.18 }} style={pivot(80, 73)} />
        )}
      </AnimatePresence>
      <path d="M75.8 64.5 Q80 62.8 84.2 64.5 Q82.6 68.6 80 69.4 Q77.4 68.6 75.8 64.5Z" fill="#3a2925" />
      <path d="M77.5 64.6 Q80 63.8 82.5 64.6" stroke="#8b6a5e" strokeWidth="0.8" fill="none" strokeLinecap="round" />
      {open ? (
        <g>
          <path d="M80 69.4 V71" stroke="#2a1f1b" strokeWidth="1.2" strokeLinecap="round" />
          <ellipse cx="80" cy="75" rx="4.6" ry="4.4" fill="#3a1d26" />
          <ellipse cx="80" cy="77.4" rx="3" ry="1.6" fill="#ff8fa8" />
        </g>
      ) : (
        <path d="M80 69.4 V72.5 M80 72.5 q-2.6 2.6 -5.6 1.4 M80 72.5 q2.6 2.6 5.6 1.4" stroke="#2a1f1b" strokeWidth="1.2" strokeLinecap="round" fill="none" />
      )}
      <motion.g key={`w${twitch}`} stroke="#f6f2ea" strokeWidth="0.7" strokeLinecap="round" opacity="0.9" fill="none" animate={{ rotate: twitch % 3 === 0 ? [0, -5, 3, 0] : 0 }} transition={{ duration: 0.4 }} style={pivot(80, 72)}>
        <path d="M70 72 C58 68 46 67 34 68 M70 74 C58 73 46 74 35 77 M71 76 C60 77 50 80 40 85" />
        <path d="M90 72 C102 68 114 67 126 68 M90 74 C102 73 114 74 125 77 M89 76 C100 77 110 80 120 85" />
      </motion.g>
    </motion.g>
    </g>
  );
}

/** One leg of the trot: swings from the hip. */
function Leg({ x, phase, near, pace }: { x: number; phase: 0 | 1; near: boolean; pace: number }) {
  return (
    <motion.g
      animate={{ rotate: phase ? [-20, 20] : [20, -20] }}
      transition={{ duration: 0.4 / pace, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}
      style={pivot(x, 112)}
    >
      <rect x={x - 6.5} y={108} width={13} height={42} rx={6.5} fill={near ? LEG : "#100e0c"} />
      <path d={`M${x - 6} 126 h12 M${x - 6} 136 h12`} stroke={STRIPE} strokeWidth="3" opacity={near ? 0.8 : 0.5} />
      <ellipse cx={x + 1} cy={146} rx={7.5} ry={5} fill={near ? PAW : "#bdb4a6"} />
    </motion.g>
  );
}

/** Side-on, mid-stroll: short legs, generous belly, tail held high. Faces right. */
function Walker({ fur, sheen, happy, pace, excited }: { fur: string; sheen: string; happy: boolean; pace: number; excited: boolean }) {
  return (
    <g>
      <ellipse cx="86" cy="152" rx="54" ry="5" fill="#000" opacity="0.22" />
      <motion.g animate={{ y: [0, -2.5, 0] }} transition={{ duration: 0.4 / pace, repeat: Infinity, ease: "easeInOut" }}>
        {/* Tail, up and swaying */}
        <motion.path
          d="M44 100 C24 94 16 70 24 52 C28 44 37 45 33 54"
          stroke={TAIL}
          strokeWidth="12"
          strokeLinecap="round"
          fill="none"
          animate={{ rotate: [-7, 9] }}
          transition={{ duration: 0.8, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}
          style={pivot(44, 100)}
        />
        {/* Tail rings */}
        <motion.path
          d="M44 100 C24 94 16 70 24 52 C28 44 37 45 33 54"
          stroke={STRIPE}
          strokeWidth="11"
          strokeDasharray="3.5 8.5"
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
        <path d={WALK_MARKS} fill={MARK} opacity="0.95" />
        <ellipse cx="88" cy="100" rx="34" ry="20" fill={`url(#${sheen})`} />
        {/* Her face, turned towards her while she walks */}
        <motion.g animate={{ rotate: [-2, 2] }} transition={{ duration: 0.8, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }} style={pivot(132, 96)}>
          <g transform="translate(130 74) scale(0.68) translate(-80 -58)">
            <Head cx={80} cy={58} fur={fur} happy={happy} sleeping={false} eyeDx={2} eyeDy={0} twitch={0} excited={excited} />
          </g>
        </motion.g>
      </motion.g>
    </g>
  );
}

/**
 * Flopped over, paws in the air, head upside down: an invitation (supposedly).
 * Excited, the back legs bunny-kick and the front paws clamp: the trap.
 */
function Belly({ fur, sheen, happy, twitch, kissing, excited, eyeDx }: { fur: string; sheen: string; happy: boolean; twitch: number; kissing: boolean; excited: boolean; eyeDx: number }) {
  const paws = [
    { x: 84, front: true },
    { x: 100, front: true },
    { x: 122, front: false },
    { x: 138, front: false },
  ];
  return (
    <g>
      <ellipse cx="92" cy="152" rx="66" ry="6" fill="#000" opacity="0.26" />
      {/* Tail, swishing along the floor */}
      <motion.path
        d="M146 128 C162 132 168 146 154 150"
        stroke={TAIL}
        strokeWidth="11"
        strokeLinecap="round"
        fill="none"
        animate={{ rotate: excited ? [-14, 14] : [-6, 6] }}
        transition={{ duration: excited ? 0.3 : 1.4, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}
        style={pivot(146, 128)}
      />
      {/* Tail rings */}
      <motion.path
        d="M146 128 C162 132 168 146 154 150"
        stroke={STRIPE}
        strokeWidth="10"
        strokeDasharray="3.5 8.5"
        fill="none"
        animate={{ rotate: excited ? [-14, 14] : [-6, 6] }}
        transition={{ duration: excited ? 0.3 : 1.4, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}
        style={pivot(146, 128)}
      />
      {/* Paws in the air */}
      {paws.map((p, i) => (
        <motion.g
          key={p.x}
          animate={
            excited
              ? p.front
                ? { rotate: i % 2 ? [-30, -10] : [30, 10] }
                : { rotate: i % 2 ? [-24, 18] : [18, -24] }
              : { rotate: i % 2 ? [-8, 6] : [8, -6] }
          }
          transition={{ duration: excited ? (p.front ? 0.25 : 0.14) : 1.2 + i * 0.15, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}
          style={pivot(p.x, 112)}
        >
          <rect x={p.x - 7} y={p.front ? 80 : 84} width={14} height={34} rx={7} fill={i % 2 ? LEG : "#1c1a17"} stroke="rgb(255 255 255 / 0.1)" />
          <ellipse cx={p.x} cy={p.front ? 84 : 88} rx={7.5} ry={6} fill={PAW} stroke={PAW_EDGE} />
        </motion.g>
      ))}
      {/* Body on its back, wriggling */}
      <motion.g animate={{ rotate: excited ? [-3, 3] : [-1.5, 1.5] }} transition={{ duration: excited ? 0.2 : 1.6, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }} style={pivot(100, 150)}>
        <path
          d="M58 128 C58 106 80 98 106 98 C132 98 150 108 150 128 C150 146 130 152 104 152 C78 152 58 148 58 128Z"
          fill={`url(#${fur})`}
          stroke="rgb(255 255 255 / 0.12)"
          strokeWidth="1.5"
        />
        {/* The fluffy belly: irresistible */}
        <Stripes clip="M58 128 C58 106 80 98 106 98 C132 98 150 108 150 128 C150 146 130 152 104 152 C78 152 58 148 58 128Z" kind="side" box={[70, 98, 146, 134]} />
        <ellipse cx="104" cy="118" rx="30" ry="13" fill={`url(#${sheen})`} />
        <path d="M86 112 l4 5 4 -5 4 5 4 -5 4 5 4 -5 4 5 4 -5" stroke="rgb(255 255 255 / 0.1)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </motion.g>
      {/* Head, upside down, looking at her */}
      <g transform="rotate(180 46 116)">
        <motion.g animate={{ rotate: [-4, 4] }} transition={{ duration: 1.8, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }} style={pivot(46, 116)}>
          <g transform="translate(46 116) scale(0.82) translate(-46 -116)">
            <Head cx={46} cy={116} fur={fur} happy={happy} sleeping={false} eyeDx={-eyeDx} eyeDy={0} twitch={twitch} kissing={kissing} excited={excited} />
          </g>
        </motion.g>
      </g>
    </g>
  );
}

/**
 * Picked up round the chest: one long, heavy cat, all the weight sagging into a
 * big round belly. Limp, it hangs and sways; struggling, the back legs bicycle,
 * the front paws flail, the body twists and the tail lashes, mouth open in
 * protest.
 *
 * Every moving part follows one smoothed struggle level rather than the raw
 * prop, so the cat flares up quickly (0.25 s) and then tires and eases into
 * going limp (0.9 s): no part ever snaps to a new position.
 */
function Dangle({ fur, sheen, happy, eyeDx, eyeDy, twitch, kissing, struggle }: { fur: string; sheen: string; happy: boolean; eyeDx: number; eyeDy: number; twitch: number; kissing: boolean; struggle: number }) {
  const target = Math.max(0, Math.min(1, struggle));
  const level = useMotionValue(target);
  useEffect(() => {
    const c = animate(level, target, target > level.get() ? { duration: 0.25, ease: "easeOut" } : { duration: 0.9, ease: [0.3, 0, 0.2, 1] });
    return () => c.stop();
  }, [level, target]);

  const sway = useLoop(level, [-3, 3, -3], [-10, 10, -10], [1.8, 0.44], 0);
  const lash = useLoop(level, [-16, 16, -16], [-34, 34, -34], [1.4, 0.32], 0.3);
  const twist = useLoop(level, [1, 1, 1], [1, 0.92, 1], [2.4, 0.36], 0.6);
  return (
    <g>
      <motion.g style={{ ...pivot(80, 128), rotate: sway }}>
        {/* Tail: swinging, or lashing */}
        <motion.path
          d="M80 194 C76 212 88 226 80 244"
          stroke={TAIL}
          strokeWidth="12"
          strokeLinecap="round"
          fill="none"
          style={{ ...pivot(80, 194), rotate: lash }}
        />
        {/* Tail rings */}
        <motion.path
          d="M80 194 C76 212 88 226 80 244"
          stroke={STRIPE}
          strokeWidth="11"
          strokeDasharray="3.5 8.5"
          fill="none"
          style={{ ...pivot(80, 194), rotate: lash }}
        />
        {/* Back legs: dangling, or bicycling (thigh, knee, foot), out of step */}
        <Limb x={57} y={182} side={-1} len={[14, 16]} w={17} level={level} upper={[[2, 5, 0, 2], [-12, 38, 8, -12]]} lower={[[4, 0, 7, 4], [35, 0, 75, 35]]} dur={[1.6, 0.31]} offset={0.1} />
        <Limb x={103} y={182} side={1} len={[14, 16]} w={17} level={level} upper={[[3, 0, 5, 3], [30, -10, 14, 30]]} lower={[[0, 6, 3, 0], [10, 70, 0, 10]]} dur={[1.8, 0.35]} offset={0.55} />
        {/* The heavy body, twisting */}
        <motion.g style={{ ...pivot(80, 150), scaleX: twist }}>
          <path
            d="M63 70 C45 96 20 132 24 164 C28 196 54 200 80 200 C106 200 132 196 136 164 C140 132 115 96 97 70Z"
            fill={`url(#${fur})`}
            stroke="rgb(255 255 255 / 0.12)"
            strokeWidth="1.5"
          />
          <Stripes clip="M63 70 C45 96 20 132 24 164 C28 196 54 200 80 200 C106 200 132 196 136 164 C140 132 115 96 97 70Z" kind="front" box={[24, 98, 136, 192]} />
          <ellipse cx="80" cy="150" rx="36" ry="33" fill={`url(#${sheen})`} />
          {/* The belly fluff, hanging heavy */}
          <path d="M58 184 l4 -6 4 6 4 -6 4 6 4 -6 4 6 4 -6 4 6 4 -6 4 6" stroke="rgb(255 255 255 / 0.09)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </motion.g>
        {/* Front legs: hanging, or flailing and swiping (upper arm, elbow, paw), out of step */}
        <Limb x={53} y={92} side={-1} len={[20, 18]} w={15} level={level} upper={[[3, 6, 1, 3], [18, 80, 40, 18]]} lower={[[0, 4, -2, 0], [-10, -65, 15, -10]]} dur={[1.4, 0.43]} offset={0.3} />
        <Limb x={107} y={92} side={1} len={[20, 18]} w={15} level={level} upper={[[2, 0, 5, 2], [60, 15, 85, 60]]} lower={[[2, -2, 4, 2], [-55, 10, -30, -55]]} dur={[1.5, 0.37]} offset={0.8} />
        <Head cx={80} cy={50} fur={fur} happy={happy} sleeping={false} eyeDx={eyeDx} eyeDy={eyeDy} twitch={twitch} kissing={kissing} excited open={target > 0.5} />
      </motion.g>
    </g>
  );
}

/** Reads a looping keyframe list (first value repeated last) at phase 0-1, easing in and out between keys. */
function sample(keys: readonly number[], phase: number) {
  const n = keys.length - 1;
  const at = phase * n;
  const i = Math.min(n - 1, Math.floor(at));
  const t = 0.5 - 0.5 * Math.cos(Math.PI * (at - i));
  return keys[i] + (keys[i + 1] - keys[i]) * t;
}

/**
 * A looping motion that blends smoothly between a limp loop and a wild one as
 * the struggle level changes. The loop's own clock speeds up and slows down
 * with the level, so a change never makes it jump. offset staggers the phase.
 */
function useLoop(level: MotionValue<number>, limp: readonly number[], wild: readonly number[], period: [number, number], offset: number) {
  const out = useMotionValue(limp[0]);
  const phase = useRef(offset);
  useAnimationFrame((_, delta) => {
    const s = level.get();
    phase.current = (phase.current + delta / 1000 / (period[0] + (period[1] - period[0]) * s)) % 1;
    out.set(sample(limp, phase.current) * (1 - s) + sample(wild, phase.current) * s);
  });
  return out;
}

type Keys = readonly [number, number, number, number];

/**
 * A two-part leg for the carried cat: a top segment swinging from the hip or
 * shoulder, and a lower segment bending at the knee or elbow, ending in a paw
 * with toe beans that show more the harder it struggles. Angles are given as
 * "outwards" for this side, as [limp, wild] keyframe loops.
 */
function Limb({ x, y, side, len, w, level, upper, lower, dur, offset }: { x: number; y: number; side: -1 | 1; len: [number, number]; w: number; level: MotionValue<number>; upper: [Keys, Keys]; lower: [Keys, Keys]; dur: [number, number]; offset: number }) {
  // Outwards is clockwise on the left, anticlockwise on the right.
  const out = (k: Keys) => k.map((v) => -side * v);
  const top = useLoop(level, out(upper[0]), out(upper[1]), dur, offset);
  const bend = useLoop(level, out(lower[0]), out(lower[1]), dur, offset);
  const beans = useTransform(level, (s) => 0.15 + 0.75 * s);
  const knee = y + len[0];
  const paw = knee + len[1];
  return (
    <motion.g style={{ ...pivot(x, y), rotate: top }}>
      <rect x={x - w / 2} y={y - w / 2} width={w} height={len[0] + w} rx={w / 2} fill={LEG} stroke="rgb(255 255 255 / 0.1)" />
      <motion.g style={{ ...pivot(x, knee), rotate: bend }}>
        <rect x={x - w / 2} y={knee - w / 2} width={w} height={len[1] + w / 2} rx={w / 2} fill={LEG} stroke="rgb(255 255 255 / 0.1)" />
        <path d={`M${x - w / 2 + 1} ${knee + len[1] * 0.45} h${w - 2}`} stroke={STRIPE} strokeWidth="3" opacity="0.8" />
        <ellipse cx={x} cy={paw} rx={w * 0.62} ry={w * 0.52} fill={PAW} stroke={PAW_EDGE} />
        {/* Toe beans, splayed in protest */}
        <motion.g fill="#ff9fb5" style={{ opacity: beans }}>
          <circle cx={x - w * 0.3} cy={paw + w * 0.12} r={w * 0.12} />
          <circle cx={x} cy={paw + w * 0.24} r={w * 0.12} />
          <circle cx={x + w * 0.3} cy={paw + w * 0.12} r={w * 0.12} />
        </motion.g>
      </motion.g>
    </motion.g>
  );
}

/**
 * Rearing up: half standing on its back legs, round belly forward, head up,
 * both front paws stretched towards her finger and batting at it in turn.
 */
function Rear({ fur, sheen, happy, eyeDx, eyeDy, twitch, kissing, angle }: { fur: string; sheen: string; happy: boolean; eyeDx: number; eyeDy: number; twitch: number; kissing: boolean; angle?: MotionValue<number> }) {
  const still = useMotionValue(0);
  const aim = angle ?? still;
  return (
    <g>
      <ellipse cx="80" cy="152" rx="46" ry="5.5" fill="#000" opacity="0.26" />
      {/* Tail along the floor, tip twitching with excitement */}
      <motion.path
        d="M112 146 C134 150 150 144 152 130 C153 122 146 120 144 126"
        stroke={TAIL}
        strokeWidth="12"
        strokeLinecap="round"
        fill="none"
        animate={{ rotate: [-5, 6, -5] }}
        transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
        style={pivot(112, 146)}
      />
      {/* Tail rings */}
      <motion.path
        d="M112 146 C134 150 150 144 152 130 C153 122 146 120 144 126"
        stroke={STRIPE}
        strokeWidth="11"
        strokeDasharray="3.5 8.5"
        fill="none"
        animate={{ rotate: [-5, 6, -5] }}
        transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
        style={pivot(112, 146)}
      />
      {/* Back legs, crouched to spring: haunches and feet */}
      {[50, 110].map((hx) => (
        <g key={hx}>
          <ellipse cx={hx} cy={134} rx={21} ry={17} fill={`url(#${fur})`} stroke="rgb(255 255 255 / 0.1)" strokeWidth="1.2" />
          <ellipse cx={hx + (hx < 80 ? -4 : 4)} cy={149} rx={13} ry={6} fill={PAW} stroke={PAW_EDGE} strokeWidth="1.2" />
        </g>
      ))}
      {/* Body upright, swaying a little as it balances */}
      <motion.g animate={{ rotate: [-2, 2, -2] }} transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }} style={pivot(80, 150)}>
        <path
          d="M80 46 C46 46 30 80 32 110 C34 138 52 152 80 152 C108 152 126 138 128 110 C130 80 114 46 80 46Z"
          fill={`url(#${fur})`}
          stroke="rgb(255 255 255 / 0.12)"
          strokeWidth="1.5"
        />
        <Stripes clip="M80 46 C46 46 30 80 32 110 C34 138 52 152 80 152 C108 152 126 138 128 110 C130 80 114 46 80 46Z" kind="front" box={[32, 84, 128, 146]} />
        <ellipse cx="80" cy="112" rx="28" ry="30" fill={`url(#${sheen})`} />
        <path d="M64 74 Q80 68 96 74 Q94 92 80 98 Q66 92 64 74Z" fill={PAW} />
        <path d="M68 70 l4 9 4 -7 4 9 4 -9 4 7 4 -9" stroke="rgb(255 255 255 / 0.1)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        {/* Both front paws up, a little apart, batting out of step. Drawn behind
            the head, so reaching straight up never hides the face. */}
        <ReachArm angle={aim} sx={48} sy={84} spread={-14} delay={0} />
        <ReachArm angle={aim} sx={112} sy={84} spread={14} delay={0.27} />
        <Head cx={80} cy={40} fur={fur} happy={happy} sleeping={false} eyeDx={eyeDx} eyeDy={eyeDy} twitch={twitch} kissing={kissing} excited />
      </motion.g>
    </g>
  );
}

/**
 * One front leg stretched out from the shoulder towards her finger, toe beans
 * showing, batting at it: a quick reach-and-grab, over and over.
 */
function ReachArm({ angle, sx, sy, spread, delay }: { angle: MotionValue<number>; sx: number; sy: number; spread: number; delay: number }) {
  // The leg is drawn hanging down; 180 degrees turns it straight up.
  const rotate = useTransform(angle, (a) => 180 + a + spread);
  return (
    <motion.g style={{ ...pivot(sx, sy), rotate }}>
      <motion.g
        animate={{ rotate: [0, -10, 7, 0], scaleY: [1, 1.2, 0.94, 1] }}
        transition={{ duration: 0.55, delay, repeat: Infinity, ease: "easeInOut" }}
        style={pivot(sx, sy)}
      >
        <rect x={sx - 8} y={sy - 8} width={16} height={66} rx={8} fill="#2e2a26" stroke="rgb(255 255 255 / 0.28)" strokeWidth="1.4" />
        <path d={`M${sx - 7} ${sy + 14} h14 M${sx - 7} ${sy + 28} h14 M${sx - 7} ${sy + 42} h14`} stroke={STRIPE} strokeWidth="3.2" strokeLinecap="round" opacity="0.7" />
        <ellipse cx={sx} cy={sy + 60} rx={10.5} ry={9} fill={PAW} stroke={PAW_EDGE} strokeWidth="1.2" />
        {/* Toe beans and pad, spread wide to grab */}
        <g fill="#ff9fb5">
          <ellipse cx={sx} cy={sy + 59} rx={4} ry={3.2} />
          <circle cx={sx - 5.5} cy={sy + 64.5} r={1.9} />
          <circle cx={sx} cy={sy + 66.5} r={1.9} />
          <circle cx={sx + 5.5} cy={sy + 64.5} r={1.9} />
        </g>
      </motion.g>
    </motion.g>
  );
}

/**
 * Regular tabby stripes on one body, clipped to its outline, all the same
 * width and spacing. "front": stripes sweep in from both sides and taper to a
 * point before the middle, never meeting. "side": stripes run down from the
 * back and taper towards the belly.
 */
function Stripes({ clip, kind, box }: { clip: string; kind: "front" | "side"; box: [number, number, number, number] }) {
  const id = `st${useId().replace(/:/g, "")}`;
  const [x0, y0, x1, y1] = box;
  let d = "";
  if (kind === "front") {
    const reach = (x1 - x0) * 0.3;
    for (let y = y0; y <= y1; y += 11.5) {
      for (const e of [x0 - 4, x1 + 4]) {
        const tip = e < x0 ? x0 + reach : x1 - reach;
        const mid = (e + tip) / 2;
        d += `M${e} ${y - 3.6} Q${mid} ${y - 1.8} ${tip} ${y + 5} Q${mid} ${y + 3.2} ${e} ${y + 3.6}Z`;
      }
    }
  } else {
    for (let x = x0; x <= x1; x += 11.5) {
      const mid = y0 + (y1 - y0) / 2;
      d += `M${x - 3.8} ${y0 - 4} Q${x - 0.6} ${mid} ${x + 2.4} ${y1} Q${x + 3.4} ${mid} ${x + 3.8} ${y0 - 4}Z`;
    }
  }
  return (
    <g>
      <clipPath id={id}>
        <path d={clip} />
      </clipPath>
      <path d={d} fill={STRIPE} opacity="0.9" clipPath={`url(#${id})`} />
    </g>
  );
}

/** Her collar charm: a little white cat on a gold ring, with a red bead. */
function Charm({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={1.3} fill="none" stroke="#d6a83e" strokeWidth="0.8" />
      <circle cx={x + 2.4} cy={y + 0.6} r={1} fill="#e0313f" />
      <g fill="#fbfaf7" stroke="#c9a03a" strokeWidth="0.5" strokeLinejoin="round">
        <path d={`M${x + 2.2} ${y + 9} q3 -1 2 -4`} fill="none" stroke="#fbfaf7" strokeWidth="1.1" strokeLinecap="round" />
        <ellipse cx={x} cy={y + 6.6} rx={2.9} ry={3.2} />
        <path d={`M${x - 2.1} ${y + 2.4} l0.4 -2.2 l1.4 1.3z M${x + 2.1} ${y + 2.4} l-0.4 -2.2 l-1.4 1.3z`} />
        <circle cx={x} cy={y + 3.2} r={2.2} />
      </g>
    </g>
  );
}
