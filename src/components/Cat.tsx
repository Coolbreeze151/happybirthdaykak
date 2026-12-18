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

export type Pose = "sit" | "loaf" | "walk" | "peek" | "dangle" | "groom" | "belly" | "reach" | "back";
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

// Her cat: a brown-grey tabby with regular black stripes, a ginger nose, a white
// bib and white paws, green eyes, pink ears, and a red collar with a cat charm.
// Colours picked from her photo, lifted slightly so they read at small size.
const FUR = ["#45403a", "#2a2724"] as const;
const EYE = "#a9b16f";
const IRIS = "#7d8a32";
const PAW = "#ebe5d2";
const PAW_EDGE = "rgb(0 0 0 / 0.22)";
const LEG = "#3a342e";
// Tails are one flat colour: a patterned stroke can vanish past the edge of the drawing in some browsers.
const TAIL = "#36312c";
const COLLAR = "#cf3f52";
// A very dark brown-grey rather than black, so the stripes look softer.
const STRIPE = "#161310";
const TAN = "#9a7a56";
const MUZZLE = "#bfa784";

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
        {/* Fur: one even silver-grey; the stripes are drawn on each body */}
        <pattern id={fur} patternUnits="userSpaceOnUse" x="-60" y="-64" width="280" height="340">
          <rect x="-60" y="-64" width="280" height="340" fill={`url(#${fur}-base)`} />
        </pattern>
        <radialGradient id={`${fur}-patch`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={PAW} stopOpacity="0.95" />
          <stop offset="0.7" stopColor={PAW} stopOpacity="0.85" />
          <stop offset="1" stopColor={PAW} stopOpacity="0" />
        </radialGradient>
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
      ) : pose === "back" ? (
        <Back fur={fur} twitch={twitch} />
      ) : pose === "reach" ? (
        <Rear fur={fur} sheen={sheen} happy={happy} eyeDx={eyeDx} eyeDy={eyeDy} twitch={twitch} kissing={kissing} angle={reachAngle} />
      ) : pose === "sit" || pose === "groom" ? (
        <g>
          <ellipse cx="80" cy="151" rx="54" ry="6" fill="#000" opacity="0.28" />
          {/* Tail, curling round to the front and swishing lazily */}
          <motion.path
            d="M118 144 C146 146 156 126 148 108 C143 98 132 98 135 108"
            stroke={TAIL}
            strokeWidth="13"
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
            strokeWidth="12"
            strokeDasharray="6 6"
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
            <Stripes clip="M80 58 C40 58 17 96 17 122 C17 145 44 152 80 152 C116 152 143 145 143 122 C143 96 120 58 80 58Z" kind="front" box={[17, 84, 143, 146]} />
            <ellipse cx="80" cy="118" rx="30" ry="26" fill={`url(#${sheen})`} />
            {/* White bib and a white patch low on the belly, as in her photo */}
            <path d="M64 86 Q80 80 96 86 Q94 104 80 110 Q66 104 64 86Z" fill={PAW} />
            <ellipse cx="80" cy="132" rx="15" ry="11" fill={`url(#${fur}-patch)`} />
            {/* A soft ruff of chest fur */}
            <path d="M68 84 l4 9 4 -7 4 9 4 -9 4 7 4 -9" stroke="rgb(255 255 255 / 0.1)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            {/* Haunch line */}
            <path d="M40 128 C44 112 56 106 64 110" stroke="rgb(255 255 255 / 0.08)" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            <path d="M120 128 C116 112 104 106 96 110" stroke="rgb(255 255 255 / 0.08)" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            {/* Front paws */}
            <ellipse cx="66" cy="148" rx="11" ry="6.5" fill={PAW} stroke={PAW_EDGE} strokeWidth="1.2" />
            {pose === "sit" && <ellipse cx="94" cy="148" rx="11" ry="6.5" fill={PAW} stroke={PAW_EDGE} strokeWidth="1.2" />}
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
                <path d="M86 92 h14 M86 104 h14" stroke={STRIPE} strokeWidth="4.6" opacity="0.8" strokeLinecap="round" />
                <ellipse cx={93} cy={71} rx={8.5} ry={7.5} fill={PAW} stroke={PAW_EDGE} strokeWidth="1.2" />
                <path d="M89 66 v3 M93 65 v3 M97 66 v3" stroke="rgb(0 0 0 / 0.18)" strokeWidth="1.2" strokeLinecap="round" />
              </motion.g>
              {/* The tongue, drawn over the paw it is busy licking */}
              <motion.g animate={{ rotate: [4, 9, 4] }} transition={{ duration: 0.7, repeat: Infinity, ease: "easeInOut" }} style={pivot(80, 90)}>
                <motion.path d="M77 68.4 h6 v3 a3 3 0 0 1 -6 0z" fill="#ff8fa8" animate={{ scaleY: [0.3, 1.6, 0.3], rotate: [0, -25, 0] }} transition={{ duration: 0.35, repeat: Infinity, ease: "easeInOut" }} style={pivot(80, 68.4)} />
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
              <rect x={80 + 30 * swatDir - 8} y={104} width={16} height={60} rx={8} fill="#403b34" stroke="rgb(255 255 255 / 0.3)" strokeWidth="1.4" />
              <path d={`M${80 + 30 * swatDir - 7} 124 h14 M${80 + 30 * swatDir - 7} 138 h14`} stroke={STRIPE} strokeWidth="4.4" strokeLinecap="round" opacity="0.6" />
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
            <path d="M138 140 C128 154 70 156 50 146" stroke={STRIPE} strokeWidth="10" strokeDasharray="6 6" fill="none" />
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
  /** Leave the collar off, for poses that draw it at the neck themselves. */
  noCollar?: boolean;
};

/** A wide, round head (big cats have big cheeks), drawn around its centre. */
function Head({ cx, cy, fur, happy, sleeping, eyeDx, eyeDy, twitch, tilt, kissing, excited, blep, open, noCollar }: HeadProps) {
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
        <path d="M54 42 L56.5 26 L68 37Z" fill="#c9a597" />
        <path d="M57 40 l2 -6 M60 40 l3 -5" stroke="#efe3cf" strokeWidth="1" strokeLinecap="round" opacity="0.8" />
      </motion.g>
      <motion.g key={`r${twitch}`} animate={!flick ? { rotate: [0, 14, 0] } : undefined} transition={{ duration: 0.35 }} style={pivot(100, 44)}>
        <path d="M110 50 L106 18 L84 38Z" fill={`url(#${fur})`} stroke="rgb(255 255 255 / 0.12)" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M106 42 L103.5 26 L92 37Z" fill="#c9a597" />
        <path d="M103 40 l-2 -6 M100 40 l-3 -5" stroke="#efe3cf" strokeWidth="1" strokeLinecap="round" opacity="0.8" />
      </motion.g>
      {/* Fluffy cheek tufts, then the head */}
      <path d="M48 56 L36 60 L46 64 L35 70 L48 71Z" fill={`url(#${fur})`} stroke="rgb(255 255 255 / 0.1)" strokeWidth="1" strokeLinejoin="round" />
      <path d="M112 56 L124 60 L114 64 L125 70 L112 71Z" fill={`url(#${fur})`} stroke="rgb(255 255 255 / 0.1)" strokeWidth="1" strokeLinejoin="round" />
      {/* Red collar with her little white cat charm, under the chin */}
      {!noCollar && (
        <>
          <path d="M54 80 Q80 100 106 80" stroke={COLLAR} strokeWidth="5.5" strokeLinecap="round" fill="none" />
          <path d="M56 79.6 Q80 98 104 79.6" stroke="rgb(255 255 255 / 0.3)" strokeWidth="0.9" strokeLinecap="round" fill="none" />
          <Charm x={80} y={91} />
        </>
      )}
      <ellipse cx="80" cy="58" rx="35" ry="28" fill={`url(#${fur})`} stroke="rgb(255 255 255 / 0.12)" strokeWidth="1.2" />
      <path d="M62 46 q-4 6 -2 13 M98 46 q4 6 2 13 M66 76 q-6 -2 -9 -7 M94 76 q6 -2 9 -7" stroke={STRIPE} strokeWidth="2.2" strokeLinecap="round" fill="none" opacity="0.75" />
      {/* Tabby face: the "M" on a paler forehead, a ginger nose bridge, cheek stripes */}
      <ellipse cx="80" cy="41" rx="17" ry="9" fill="#9a8a74" opacity="0.5" />
      <path d="M70 34 L73 46 M76 32 L77.5 46 M84 32 L82.5 46 M90 34 L87 46" stroke={STRIPE} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M76 47 Q80 45 84 47 L83.6 64 L76.4 64Z" fill={TAN} />
      <path d="M55 60 q-5 1.5 -9 0 M56 65 q-5 2.5 -10 2 M105 60 q5 1.5 9 0 M104 65 q5 2.5 10 2" stroke={STRIPE} strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.8" />
      {/* Black lines running back from the outer corner of each eye, as on her */}
      <path d="M58.5 56 q-6 -0.5 -12 -3.5 M101.5 56 q6 -0.5 12 -3.5" stroke={STRIPE} strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <ellipse cx="74" cy="68.5" rx="7.5" ry="5.5" fill={MUZZLE} />
      <ellipse cx="86" cy="68.5" rx="7.5" ry="5.5" fill={MUZZLE} />
      <ellipse cx="80" cy="75" rx="7" ry="4" fill="#f6f2ea" />
      {/* Eyes */}
      {happy ? (
        <g stroke={EYE} strokeWidth="2.8" strokeLinecap="round" fill="none">
          <path d="M61 57 q6 -7 12 0" />
          <path d="M87 57 q6 -7 12 0" />
        </g>
      ) : sleeping ? (
        <g stroke="#2a2420" strokeWidth="2.4" strokeLinecap="round" fill="none">
          <path d="M61 56 q6 5 12 0" />
          <path d="M87 56 q6 5 12 0" />
        </g>
      ) : (
        <g>
          {[67, 93].map((x) => (
            <motion.g
              key={`${x}-${kissing ? "kiss" : "blink"}`}
              animate={{ scaleY: kissing ? [1, 0.12, 0.12, 1] : [1, 1, 0.08, 1] }}
              transition={kissing ? { duration: 1.5, times: [0, 0.3, 0.72, 1], ease: "easeInOut" } : { duration: 4.6, times: [0, 0.93, 0.965, 1], repeat: Infinity }}
              style={pivot(x, 56)}
            >
              <ellipse cx={x} cy="56" rx="10" ry="10.2" fill="#d8c3a0" opacity="0.55" />
              <ellipse cx={x} cy="56" rx="8.2" ry="8.4" fill={EYE} stroke={IRIS} strokeWidth="1.2" />
              <ellipse cx={x} cy="56" rx="8.2" ry="8.4" fill="none" stroke="#14110e" strokeWidth="1.5" />
              <motion.ellipse cx={x} cy="56" fill="#141317" initial={false} animate={{ x: eyeDx, y: eyeDy, rx: excited ? 5.4 : 2.6, ry: 6.6 }} transition={{ type: "spring", stiffness: 140, damping: 14 }} />
              <circle cx={x - 2.8} cy="52.6" r="1.9" fill="#fff" opacity="0.9" />
            </motion.g>
          ))}
        </g>
      )}
      {/* Cheeks, nose, mouth, whiskers */}
      <circle cx="58" cy="66" r="5" fill="#ff7aa2" opacity={happy ? 0.35 : 0.14} />
      <circle cx="102" cy="66" r="5" fill="#ff7aa2" opacity={happy ? 0.35 : 0.14} />
      <AnimatePresence>
        {blep && (
          <motion.path key="blep" d="M77.6 68.6 h4.8 v2.4 a2.4 2.4 0 0 1 -4.8 0z" fill="#ff8fa8" initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} exit={{ scaleY: 0 }} transition={{ duration: 0.18 }} style={pivot(80, 68.6)} />
        )}
      </AnimatePresence>
      <path d="M76.5 64 H83.5 L80 67.5Z" fill="#2b211d" />
      {open ? (
        <g>
          <ellipse cx="80" cy="72.5" rx="5" ry="5" fill="#3a1d26" />
          <ellipse cx="80" cy="75.5" rx="3.2" ry="1.8" fill="#ff8fa8" />
        </g>
      ) : (
        <path d="M80 67.5 q-3 4 -6.5 1.2 M80 67.5 q3 4 6.5 1.2" stroke="#3b2a22" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      )}
      <motion.g key={`w${twitch}`} stroke="#f4efe6" strokeWidth="1" strokeLinecap="round" opacity="0.75" animate={{ rotate: twitch % 3 === 0 ? [0, -5, 3, 0] : 0 }} transition={{ duration: 0.4 }} style={pivot(80, 66)}>
        <path d="M60 64 L38 61 M60 68 L39 70" />
        <path d="M100 64 L122 61 M100 68 L121 70" />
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
      <rect x={x - 6.5} y={108} width={13} height={42} rx={6.5} fill={near ? LEG : "#28241f"} />
      <path d={`M${x - 6} 126 h12 M${x - 6} 136 h12`} stroke={STRIPE} strokeWidth="4.4" opacity={near ? 0.8 : 0.5} />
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
          strokeDasharray="6 6"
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
        <Stripes clip="M40 102 C40 78 62 70 92 70 C122 70 142 82 142 104 C142 126 122 138 90 138 C58 138 40 128 40 102Z" kind="side" box={[54, 70, 132, 120]} />
        <ellipse cx="88" cy="100" rx="34" ry="20" fill={`url(#${sheen})`} />
        {/* Head, three-quarters towards her so both eyes show */}
        <motion.g animate={{ rotate: [-2, 2] }} transition={{ duration: 0.8, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }} style={pivot(132, 96)}>
          <path d="M112 66 L115 38 L133 56Z" fill={`url(#${fur})`} stroke="rgb(255 255 255 / 0.12)" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M116 60 L118 46 L127 56Z" fill="#c9a597" />
          <path d="M140 56 L156 40 L157 68Z" fill={`url(#${fur})`} stroke="rgb(255 255 255 / 0.12)" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M144 57 L153 48 L153 63Z" fill="#c9a597" />
          <path d="M120 98 Q135 106 150 98 Q146 110 135 113 Q124 110 120 98Z" fill={PAW} />
          <path d="M115 95 Q135 114 155 95" stroke={COLLAR} strokeWidth="5" strokeLinecap="round" fill="none" />
          <path d="M117 94.6 Q135 112 153 94.6" stroke="rgb(255 255 255 / 0.3)" strokeWidth="0.8" strokeLinecap="round" fill="none" />
          <Charm x={135} y={103} />
          <ellipse cx="135" cy="78" rx="28" ry="23" fill={`url(#${fur})`} stroke="rgb(255 255 255 / 0.12)" strokeWidth="1.2" />
          <ellipse cx="135" cy="64" rx="13" ry="7" fill="#9a8a74" opacity="0.5" />
          <path d="M127 59 L129 68 M132.5 57 L133.5 68 M138.5 57 L137.5 68 M144 59 L142 68" stroke={STRIPE} strokeWidth="1.9" strokeLinecap="round" />
          <path d="M119.5 76.5 q-4 -0.5 -7.5 -3 M150.5 76.5 q4 -0.5 7.5 -3" stroke={STRIPE} strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M132 69 Q135.5 67.5 139 69 L138.6 84 L132.4 84Z" fill={TAN} />
          <ellipse cx="131" cy="87.5" rx="6" ry="4.5" fill={MUZZLE} />
          <ellipse cx="140" cy="87.5" rx="6" ry="4.5" fill={MUZZLE} />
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
                <ellipse cx={x} cy="76" rx="8.2" ry="8.6" fill="#d8c3a0" opacity="0.55" />
                <ellipse cx={x} cy="76" rx="6.6" ry="6.9" fill={EYE} stroke="#14110e" strokeWidth="1.3" />
                <motion.ellipse cx={x + 0.8} cy="76" fill="#141317" initial={false} animate={{ rx: excited ? 4.4 : 2.1, ry: 5.4 }} transition={{ type: "spring", stiffness: 140, damping: 14 }} />
                <circle cx={x - 2.2} cy="73.2" r="1.5" fill="#fff" opacity="0.9" />
              </motion.g>
            ))
          )}
          <circle cx="120" cy="86" r="4" fill="#ff7aa2" opacity={happy ? 0.35 : 0.14} />
          <circle cx="152" cy="86" r="4" fill="#ff7aa2" opacity={happy ? 0.35 : 0.14} />
          <path d="M132.5 84 H138.5 L135.5 87Z" fill="#2b211d" />
          <path d="M135.5 87 q-2.5 3.4 -5.5 1 M135.5 87 q2.5 3.4 5.5 1" stroke="#3b2a22" strokeWidth="1.3" strokeLinecap="round" fill="none" />
          <g stroke="#f4efe6" strokeWidth="1" strokeLinecap="round" opacity="0.75">
            <path d="M150 84 L170 80 M150 88 L169 90" />
            <path d="M121 84 L104 81 M121 88 L105 90" />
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
        strokeDasharray="6 6"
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
          <rect x={p.x - 7} y={p.front ? 80 : 84} width={14} height={34} rx={7} fill={i % 2 ? LEG : "#332e27"} stroke="rgb(255 255 255 / 0.1)" />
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
      {/* Collar round the neck, where the head meets the body; the charm flops onto the floor side */}
      <path d="M66 92 Q86 116 66 140" stroke={COLLAR} strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M67.5 93.5 Q85 116 67.5 138.5" stroke="rgb(255 255 255 / 0.3)" strokeWidth="0.9" strokeLinecap="round" fill="none" />
      <g transform="rotate(-35 77 128)">
        <Charm x={77} y={128} />
      </g>
      {/* Head, upside down, looking at her */}
      <g transform="rotate(180 46 116)">
        <motion.g animate={{ rotate: [-4, 4] }} transition={{ duration: 1.8, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }} style={pivot(46, 116)}>
          <g transform="translate(46 116) scale(0.82) translate(-46 -116)">
            <Head cx={46} cy={116} fur={fur} happy={happy} sleeping={false} eyeDx={-eyeDx} eyeDy={0} twitch={twitch} kissing={kissing} excited={excited} noCollar />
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
          strokeDasharray="6 6"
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
        <path d={`M${x - w / 2 + 1} ${knee + len[1] * 0.45} h${w - 2}`} stroke={STRIPE} strokeWidth="4.4" opacity="0.8" />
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
        strokeDasharray="6 6"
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
 * Seen from behind, up on its back legs with both front paws raised over its
 * head: how it stamps the last letter, facing away from her, towards the page.
 * No face, just the backs of the ears, the tabby stripes down its back, the
 * collar at the nape and the tail curled on the floor.
 */
function Back({ fur, twitch }: { fur: string; twitch: number }) {
  const body = "M80 46 C46 46 30 80 32 110 C34 138 52 152 80 152 C108 152 126 138 128 110 C130 80 114 46 80 46Z";
  return (
    <g>
      <ellipse cx="80" cy="152" rx="46" ry="5.5" fill="#000" opacity="0.26" />
      {/* Haunches, with the soles of the back feet showing */}
      {[50, 110].map((hx) => (
        <g key={hx}>
          <ellipse cx={hx} cy={134} rx={21} ry={17} fill={`url(#${fur})`} stroke="rgb(255 255 255 / 0.1)" strokeWidth="1.2" />
          <ellipse cx={hx + (hx < 80 ? -4 : 4)} cy={149} rx={12} ry={5.5} fill={PAW} stroke={PAW_EDGE} strokeWidth="1.2" />
          <ellipse cx={hx + (hx < 80 ? -4 : 4)} cy={149.5} rx={4.5} ry={2.4} fill="#e9a2ad" />
        </g>
      ))}
      <motion.g animate={{ rotate: [-1.5, 1.5, -1.5] }} transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }} style={pivot(80, 150)}>
        {/* Both front paws raised over its head, backs of the paws to her */}
        {[
          [48, -12],
          [112, 12],
        ].map(([sx, spread]) => (
          <g key={sx} transform={`rotate(${180 + spread} ${sx} 84)`}>
            <rect x={sx - 8} y={76} width={16} height={66} rx={8} fill="#403b34" stroke="rgb(255 255 255 / 0.22)" strokeWidth="1.4" />
            <path d={`M${sx - 7} 98 h14 M${sx - 7} 112 h14 M${sx - 7} 126 h14`} stroke={STRIPE} strokeWidth="4.6" strokeLinecap="round" opacity="0.7" />
            <ellipse cx={sx} cy={144} rx={10.5} ry={9} fill={PAW} stroke={PAW_EDGE} strokeWidth="1.2" />
            <path d={`M${sx - 4} 148 v4 M${sx} 149 v4 M${sx + 4} 148 v4`} stroke={PAW_EDGE} strokeWidth="1" strokeLinecap="round" />
          </g>
        ))}
        <path d={body} fill={`url(#${fur})`} stroke="rgb(255 255 255 / 0.12)" strokeWidth="1.5" />
        <Stripes clip={body} kind="front" box={[32, 70, 128, 146]} />
        {/* The darker line down its spine */}
        <path d="M80 62 C79 90 81 118 80 148" stroke={STRIPE} strokeWidth="7" strokeLinecap="round" opacity="0.6" fill="none" />
        {/* Back of the head: ears from behind, stripes running down to the nape */}
        <motion.g key={twitch} animate={{ rotate: [0, -10, 0] }} transition={{ duration: 0.35 }} style={pivot(62, 26)}>
          <path d="M50 32 L54 0 L76 20Z" fill={`url(#${fur})`} stroke="rgb(255 255 255 / 0.14)" strokeWidth="1.2" strokeLinejoin="round" />
        </motion.g>
        <path d="M110 32 L106 0 L84 20Z" fill={`url(#${fur})`} stroke="rgb(255 255 255 / 0.14)" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M48 38 L36 42 L46 46 L35 52 L48 53Z" fill={`url(#${fur})`} stroke="rgb(255 255 255 / 0.1)" strokeWidth="1" strokeLinejoin="round" />
        <path d="M112 38 L124 42 L114 46 L125 52 L112 53Z" fill={`url(#${fur})`} stroke="rgb(255 255 255 / 0.1)" strokeWidth="1" strokeLinejoin="round" />
        <ellipse cx="80" cy="40" rx="35" ry="28" fill={`url(#${fur})`} stroke="rgb(255 255 255 / 0.12)" strokeWidth="1.2" />
        <path d="M80 14 V44 M69 16 Q66 30 68 44 M91 16 Q94 30 92 44 M58 24 Q55 34 58 46 M102 24 Q105 34 102 46" stroke={STRIPE} strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.8" />
        {/* Collar round the nape */}
        <path d="M48 58 Q80 72 112 58" stroke={COLLAR} strokeWidth="5.5" strokeLinecap="round" fill="none" />
        {/* Tail curled on the floor, in front of the body */}
        <path d="M88 148 C104 156 128 154 132 140 C135 128 126 124 123 132" stroke={TAIL} strokeWidth="12" strokeLinecap="round" fill="none" />
        <path d="M88 148 C104 156 128 154 132 140 C135 128 126 124 123 132" stroke={STRIPE} strokeWidth="11" strokeDasharray="6 6" fill="none" />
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
        <rect x={sx - 8} y={sy - 8} width={16} height={66} rx={8} fill="#403b34" stroke="rgb(255 255 255 / 0.28)" strokeWidth="1.4" />
        <path d={`M${sx - 7} ${sy + 14} h14 M${sx - 7} ${sy + 28} h14 M${sx - 7} ${sy + 42} h14`} stroke={STRIPE} strokeWidth="4.6" strokeLinecap="round" opacity="0.7" />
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
        const a = e + (tip - e) / 3;
        const b = e + ((tip - e) * 2) / 3;
        // A gentle S-bend, ending in a rounded tip rather than a needle point
        d += `M${e} ${y - 6} C${a} ${y - 6.5} ${b} ${y + 1.5} ${tip} ${y + 3} A2 2 0 0 ${e < x0 ? 1 : 0} ${tip} ${y + 7} C${b} ${y + 8.5} ${a} ${y + 3.5} ${e} ${y + 6}Z`;
      }
    }
  } else {
    for (let x = x0; x <= x1; x += 11.5) {
      const a = y0 + (y1 - y0) / 3;
      const b = y0 + ((y1 - y0) * 2) / 3;
      // A gentle S-bend down the flank, ending in a rounded tip
      d += `M${x - 6.2} ${y0 - 4} C${x - 5.5} ${a} ${x + 1.5} ${b} ${x + 0.4} ${y1} A2 2 0 0 0 ${x + 4.4} ${y1} C${x + 5.5} ${b} ${x - 1.5} ${a} ${x + 6.2} ${y0 - 4}Z`;
    }
  }
  return (
    <g>
      <clipPath id={id}>
        <path d={clip} />
      </clipPath>
      <path d={d} fill={STRIPE} opacity="0.85" clipPath={`url(#${id})`} />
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
