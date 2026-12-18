"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent, useTransform } from "motion/react";
import { celebrate } from "@/lib/confetti";
import { haptic } from "@/lib/haptics";
import { getScore } from "@/lib/score";
import type { CardData } from "@/lib/types";
import { Cat } from "./Cat";
import { Fireworks } from "./Fireworks";

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

// --- Geometry (SVG units) ---------------------------------------------------
// The cake is drawn in a 300-wide box; the extra room on the right holds the
// plate the slice is served onto.
const VB_X = -10;
const VB_W = 300;
const VB_H = 256;
const CUT = 168; // where the knife comes down
const CAKE_TOP = 112; // top of the top tier's frosting
const CAKE_BOTTOM = 232; // board
const TIP_START = 100; // knife tip, resting just above the cake
const KNIFE_W = 40;
const KNIFE_H = 190;
const DONE_AT = 0.95;

/** The cake's silhouette; the cut line and cut faces are clipped to it. */
function CakeShapes() {
  return (
    <>
      <path d="M50 122 H190 V166 Q120 178 50 166Z" />
      <ellipse cx="120" cy="122" rx="70" ry="8" />
      <path d="M22 168 H218 V222 Q120 240 22 222Z" />
      <ellipse cx="120" cy="168" rx="98" ry="9" />
    </>
  );
}

/** Both tiers, frosting, a chalkboard plaque and sprinkles. */
function CakeBody({ nickname }: { nickname: string }) {
  return (
    <>
      {/* Bottom tier */}
      <path d="M22 168 H218 V222 Q120 240 22 222Z" fill="url(#sponge)" />
      <path d="M22 168 H218 V180 Q208 194 198 180 Q188 194 178 180 Q168 194 158 180 Q148 194 138 180 Q128 194 118 180 Q108 194 98 180 Q88 194 78 180 Q68 194 58 180 Q48 194 38 180 Q30 192 22 180Z" fill="#ff9fb8" />
      <ellipse cx="120" cy="168" rx="98" ry="9" fill="#ffb8c9" />
      <rect x="78" y="192" width="84" height="28" rx="5" fill="#1d3a30" stroke="#9a6a43" strokeWidth="3" />
      <text x="120" y="212" textAnchor="middle" fontSize="17" fontFamily="var(--font-hand), cursive" fontWeight="700" fill="#f3efe4">
        {nickname} ♥
      </text>
      {[36, 182, 204].map((x, i) => (
        <circle key={x} cx={x} cy={204 + (i % 2) * 6} r="3" fill={["#8fe3cf", "#c3a6ff", "#ffd36b"][i]} />
      ))}
      {/* Top tier */}
      <path d="M50 122 H190 V166 Q120 178 50 166Z" fill="url(#sponge)" />
      <path d="M50 122 H190 V132 Q182 144 174 132 Q166 144 158 132 Q150 144 142 132 Q134 144 126 132 Q118 144 110 132 Q102 144 94 132 Q86 144 78 132 Q70 144 62 132 Q56 142 50 132Z" fill="#fff4ea" />
      <ellipse cx="120" cy="122" rx="70" ry="8" fill="#fff4ea" />
      {[64, 88, 152, 178].map((x, i) => (
        <circle key={x} cx={x} cy={152 + (i % 2) * 5} r="3" fill={["#ff8fb1", "#8fe3cf", "#c3a6ff", "#ffd36b"][i]} />
      ))}
      {[104, 136].map((x) => (
        <path key={x} d={`M${x} 146 l2.4 5 5.4 .6 -4 3.7 1.1 5.3 -4.9 -2.7 -4.9 2.7 1.1 -5.3 -4 -3.7 5.4 -.6z`} fill="#f5b82e" />
      ))}
    </>
  );
}

/** A gold "32" topper on two picks, with a twinkle. */
function Topper({ age }: { age: number }) {
  const digits = String(age).split("");
  return (
    <g>
      {digits.map((d, i) => {
        const x = 120 + (i - (digits.length - 1) / 2) * 40;
        return (
          <g key={i}>
            <rect x={x - 1.2} y="92" width="2.4" height="26" rx="1.2" fill="#c9a24a" />
            <text
              x={x}
              y="98"
              textAnchor="middle"
              fontSize="54"
              fontWeight="700"
              fontFamily="var(--font-display), Georgia, serif"
              fill="#ffe3a3"
              stroke="#c9862b"
              strokeWidth="3"
              paintOrder="stroke"
            >
              {d}
            </text>
          </g>
        );
      })}
      {[
        [78, 52],
        [164, 44],
        [150, 86],
      ].map(([x, y], i) => (
        <motion.path
          key={i}
          d={`M${x} ${y} l2 4.5 4.5 2 -4.5 2 -2 4.5 -2 -4.5 -4.5 -2 4.5 -2z`}
          fill="#fff6dc"
          animate={{ opacity: [0.2, 1, 0.2], scale: [0.7, 1.1, 0.7] }}
          transition={{ duration: 1.6 + i * 0.4, repeat: Infinity, delay: i * 0.3 }}
          style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
        />
      ))}
    </g>
  );
}

/** A cake knife with an ivory handle and a ribbon, pointing down. */
function Knife() {
  return (
    <svg viewBox={`0 0 ${KNIFE_W} ${KNIFE_H}`} className="h-full w-full overflow-visible" aria-hidden>
      <defs>
        <linearGradient id="blade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.45" stopColor="#dfe4ea" />
          <stop offset="1" stopColor="#a9b1bd" />
        </linearGradient>
        <linearGradient id="handle" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="1" stopColor="#e7dcc6" />
        </linearGradient>
      </defs>
      <path d="M13 62 H27 C28.5 110 26.5 152 20 188 C15 150 12 110 13 62Z" fill="url(#blade)" stroke="#8d96a3" strokeWidth="0.8" />
      <path d="M15.5 68 C15.5 110 17 150 20 182" stroke="#fff" strokeWidth="1.2" opacity="0.8" fill="none" />
      <rect x="11.5" y="55" width="17" height="8" rx="2" fill="#d9a83a" />
      <rect x="11" y="4" width="18" height="53" rx="8" fill="url(#handle)" stroke="#cdbf9f" strokeWidth="0.8" />
      <rect x="11" y="14" width="18" height="2.5" fill="#d9a83a" opacity="0.8" />
      {/* Ribbon bow */}
      <path d="M20 48 C8 40 2 46 6 52 C9 56 16 53 20 50Z M20 48 C32 40 38 46 34 52 C31 56 24 53 20 50Z" fill="#ff8fb1" stroke="#e0627a" strokeWidth="0.8" />
      <path d="M19 50 L12 66 M21 50 L28 64" stroke="#ff8fb1" strokeWidth="3" strokeLinecap="round" />
      <circle cx="20" cy="49" r="3" fill="#e0627a" />
    </svg>
  );
}

type Crumb = { id: number; x: number; y: number };

type CakeProps = {
  card: CardData;
  /** Already cut on an earlier visit. */
  cut: boolean;
  onCut: () => void;
  onReport: () => void;
  onBack: () => void;
};

/**
 * The finale: she drags the knife down through the cake. The cut follows her
 * finger, crumbs fall, and the phone ticks as the blade goes through. Once it
 * reaches the board, a slice slides onto a plate and the fireworks begin.
 * A "Cut it for me" button and the keyboard do the same, so nobody depends
 * on the gesture.
 */
export function CakeScene({ card, cut: alreadyCut, onCut, onReport, onBack }: CakeProps) {
  const [done, setDone] = useState(alreadyCut);
  const [touched, setTouched] = useState(false);
  const [crumbs, setCrumbs] = useState<Crumb[]>([]);
  const [pct, setPct] = useState(0);
  const svgRef = useRef<SVGSVGElement>(null);
  const [scale, setScale] = useState(1); // px per SVG unit
  const y = useMotionValue(0); // knife travel in px
  const lastStep = useRef(0);
  const finishing = useRef(false);

  // The SVG scales with the screen, so measure how big a unit is.
  useLayoutEffect(() => {
    const measure = () => setScale((svgRef.current?.clientWidth ?? VB_W) / VB_W);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const travel = (CAKE_BOTTOM - TIP_START) * scale;
  const tipY = useTransform(y, (v) => TIP_START + v / scale);
  const cutDepth = useTransform(tipY, (t) => Math.max(CAKE_TOP, Math.min(CAKE_BOTTOM, t)));

  const finish = useCallback(() => {
    if (finishing.current) return;
    finishing.current = true;
    haptic.success();
    getScore().slice();
    setTimeout(() => {
      setDone(true);
      onCut();
      celebrate(2.5);
      getScore().setScene("celebrate");
    }, 380);
  }, [onCut]);

  // Feedback while cutting: a tick and a few crumbs every step of the way.
  useMotionValueEvent(tipY, "change", (t) => {
    if (finishing.current) return;
    const p = (t - CAKE_TOP) / (CAKE_BOTTOM - CAKE_TOP);
    if (p <= 0) return;
    const step = Math.floor(p * 10);
    if (step > lastStep.current) {
      lastStep.current = step;
      setPct(Math.min(100, step * 10));
      haptic.tick();
      const id = performance.now();
      setCrumbs((c) => [...c.slice(-10), { id, x: CUT + (step % 2 ? 4 : -4), y: t }]);
    }
    if (p >= DONE_AT) finish();
  });

  const autoCut = () => {
    if (finishing.current) return;
    setTouched(true);
    haptic.tap();
    void animate(y, travel, { duration: 1.1, ease: [0.45, 0, 0.2, 1] });
  };

  const nudge = (fraction: number) => {
    setTouched(true);
    void animate(y, Math.min(travel, y.get() + travel * fraction), { duration: 0.25 });
  };

  // Gently suggest the motion until she first touches the knife.
  const hint = !touched && !done;

  useEffect(() => {
    if (alreadyCut) getScore().setScene("celebrate");
  }, [alreadyCut]);

  return (
    <motion.main
      className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col items-center px-6 pt-[calc(var(--safe-top)+clamp(36px,7dvh,64px))] pb-[calc(var(--safe-bottom)+28px)] text-center text-[#fff3dc]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 1 }}
    >
      <Fireworks active={done} />

      <div className="relative z-10 flex w-full flex-1 flex-col items-center">
        {/* Fixed height, so the cake doesn't jump when the heading changes */}
        <div className="min-h-[156px]">
        <AnimatePresence mode="wait">
          {!done ? (
            <motion.div key="wish" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
              <p className="text-[12px] font-medium tracking-[0.3em] text-white/60 uppercase">One last thing</p>
              <h2 className="font-display mt-3 text-[44px] leading-none italic">Make a wish.</h2>
              <p className="mt-3 text-[16px] leading-relaxed text-balance text-white/65">Close your eyes and make it count. Then cut the cake.</p>
            </motion.div>
          ) : (
            <motion.div
              key="done"
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: alreadyCut ? 0 : 0.5, type: "spring", stiffness: 120, damping: 14 }}
            >
              <p className="text-[12px] font-medium tracking-[0.3em] text-white/60 uppercase">Wish granted ✦</p>
              <h2 className="font-display mt-3 text-[44px] leading-[1.02]">
                Happy {ordinal(card.age)},
                <br />
                <span className="text-gold italic">{card.nickname}.</span>
              </h2>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: alreadyCut ? 0.2 : 1.3 }}
                className="font-hand mt-2 text-[24px] text-[#ffd9a8]"
              >
                and a very happy {card.newYear} ✦
              </motion.p>
            </motion.div>
          )}
        </AnimatePresence>
        </div>

        {/* Room above for the knife; once it's gone, the cake glides up into that space. */}
        <motion.div
          layout="position"
          className={`relative w-[min(86vw,340px)] ${done ? "mt-[clamp(12px,3dvh,40px)]" : "mt-[clamp(84px,13dvh,128px)]"}`}
          initial={{ opacity: 0, scale: 0.9, y: 30 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ delay: 0.4, type: "spring", stiffness: 80, damping: 14 }}
        >
          <svg ref={svgRef} viewBox={`${VB_X} 0 ${VB_W} ${VB_H}`} className="block w-full overflow-visible" role="img" aria-label={done ? "The cake, with a slice served on a plate" : "Birthday cake"}>
            <defs>
              <linearGradient id="sponge" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#fbe3cf" />
                <stop offset="1" stopColor="#efc9ad" />
              </linearGradient>
              {/* Inside the cake: sponge, cream and strawberry jam */}
              <pattern id="layers" width="12" height="20" patternUnits="userSpaceOnUse">
                <rect width="12" height="12" fill="#f2cfa4" />
                <rect y="12" width="12" height="4" fill="#fff6ec" />
                <rect y="16" width="12" height="4" fill="#ff8fb1" />
              </pattern>
              <clipPath id="cake-shape">
                <CakeShapes />
              </clipPath>
              <clipPath id="left-of-cut">
                <rect x={VB_X} y="0" width={CUT - VB_X} height={VB_H} />
              </clipPath>
              <clipPath id="right-of-cut">
                <rect x={CUT} y="0" width={VB_W} height={VB_H} />
              </clipPath>
            </defs>

            {/* Cake board and plate */}
            <ellipse cx="120" cy="236" rx="112" ry="11" fill="#000" opacity="0.35" />
            <motion.g initial={false} animate={{ opacity: done ? 1 : 0, y: done ? 0 : 6 }} transition={{ delay: alreadyCut ? 0 : 0.2 }}>
              <ellipse cx="246" cy="240" rx="40" ry="9" fill="#000" opacity="0.3" />
              <ellipse cx="246" cy="236" rx="40" ry="9" fill="#f7f4ee" />
              <ellipse cx="246" cy="235" rx="30" ry="6" fill="#ece6dc" />
            </motion.g>

            {/* The cake stays put… */}
            <g clipPath="url(#left-of-cut)">
              <CakeBody nickname={card.nickname} />
            </g>
            {/* …the cut face shows once the slice is out… */}
            <motion.rect
              x={CUT - 8}
              y={CAKE_TOP}
              width="8"
              height={CAKE_BOTTOM - CAKE_TOP}
              fill="url(#layers)"
              clipPath="url(#cake-shape)"
              initial={false}
              animate={{ opacity: done ? 1 : 0 }}
              transition={{ delay: alreadyCut ? 0 : 0.25 }}
            />
            {/* …and the slice slides onto the plate, layers showing. */}
            <motion.g
              initial={false}
              animate={done ? { x: 52, y: 4, rotate: 3 } : { x: 0, y: 0, rotate: 0 }}
              transition={alreadyCut ? { duration: 0 } : { delay: 0.15, type: "spring", stiffness: 90, damping: 13 }}
              style={{ transformBox: "fill-box", originX: 0.5, originY: 1 }}
            >
              <g clipPath="url(#right-of-cut)">
                <CakeBody nickname={card.nickname} />
              </g>
              <motion.rect
                x={CUT}
                y={CAKE_TOP}
                width="8"
                height={CAKE_BOTTOM - CAKE_TOP}
                fill="url(#layers)"
                clipPath="url(#cake-shape)"
                initial={false}
                animate={{ opacity: done ? 1 : 0 }}
              />
            </motion.g>

            {/* The cut, drawn as the knife goes through */}
            {!done && (
              <g clipPath="url(#cake-shape)">
                <motion.line x1={CUT} x2={CUT} y1={CAKE_TOP - 10} y2={cutDepth} stroke="#6b3c26" strokeWidth="2.4" strokeLinecap="round" opacity="0.75" />
              </g>
            )}

            {crumbs.map((c) => (
              <motion.circle
                key={c.id}
                cx={c.x}
                cy={c.y}
                r="1.8"
                fill="#f2cfa4"
                initial={{ opacity: 1, y: 0, x: 0 }}
                animate={{ opacity: 0, y: 26, x: (c.x - CUT) * 2 }}
                transition={{ duration: 0.8, ease: "easeIn" }}
                onAnimationComplete={() => setCrumbs((cs) => cs.filter((x) => x.id !== c.id))}
              />
            ))}

            <Topper age={card.age} />
          </svg>

          {/* The knife: a draggable slider over the cut line */}
          <AnimatePresence>
            {!done && (
              <motion.div
                key="knife"
                className="absolute"
                style={{
                  left: (CUT - VB_X) * scale - (KNIFE_W * scale) / 2 - 12,
                  top: (TIP_START - KNIFE_H) * scale,
                  width: KNIFE_W * scale + 24,
                  height: KNIFE_H * scale,
                }}
                exit={{ opacity: 0, y: -40, x: 30, rotate: 25, transition: { duration: 0.45 } }}
              >
                <motion.div
                  role="slider"
                  tabIndex={0}
                  aria-label="Cake knife. Drag down to cut the cake"
                  aria-orientation="vertical"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={pct}
                  drag="y"
                  dragConstraints={{ top: 0, bottom: travel }}
                  dragElastic={0}
                  dragMomentum={false}
                  onPointerDown={() => {
                    setTouched(true);
                    haptic.tap();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown" || e.key === "PageDown") {
                      e.preventDefault();
                      nudge(0.15);
                    } else if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      autoCut();
                    }
                  }}
                  whileTap={{ scale: 1.04, rotate: -2 }}
                  whileDrag={{ scale: 1.04 }}
                  className="h-full w-full cursor-grab touch-none rounded-xl px-3 outline-none focus-visible:ring-2 focus-visible:ring-gold active:cursor-grabbing"
                  style={{ y }}
                >
                  <motion.div
                    className="h-full w-full drop-shadow-[0_8px_14px_rgba(0,0,0,0.45)]"
                    animate={hint ? { y: [0, 10, 0] } : { y: 0 }}
                    transition={hint ? { duration: 1.6, repeat: Infinity, ease: "easeInOut", delay: 1.4 } : { duration: 0.2 }}
                  >
                    <Knife />
                  </motion.div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* The cat keeps her company: watching the knife, then the fireworks. */}
          <div className="pointer-events-auto absolute -left-[clamp(24px,7vw,40px)] bottom-[2%] h-[clamp(84px,23vw,104px)] w-[clamp(84px,23vw,104px)]">
            <Cat pose="sit" look={done ? 0 : 0.9} lookUp={done} className="h-full w-full" label={card.catName ?? "Your cat"} />
          </div>
        </motion.div>

        <AnimatePresence>
          {!done && (
            <motion.div key="how" className="mt-6 flex flex-col items-center gap-1" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay: 1 }}>
              <p className="flex items-center justify-center gap-2 text-[15px] text-white/85">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M12 4v15M6 13l6 6 6-6" />
                </svg>
                Drag the knife down through the cake
              </p>
              <button
                type="button"
                onClick={autoCut}
                className="h-12 rounded-full px-5 text-[14px] font-medium text-gold underline-offset-4 hover:underline active:bg-white/5"
              >
                Cut it for me
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-auto w-full pt-6">
          {done && (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: alreadyCut ? 0.3 : 2.2 }}>
              <p className="mb-4 text-[13px] text-white/50">Tap the sky for more fireworks</p>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  haptic.open();
                  onReport();
                }}
                className="h-16 w-full rounded-full bg-[#fff3dc] text-[17px] font-semibold text-night shadow-[0_12px_40px_-10px_rgba(255,211,107,0.6)]"
              >
                See your report card ✦
              </motion.button>
              <button
                type="button"
                onClick={() => {
                  haptic.tap();
                  onBack();
                }}
                className="mt-3 h-14 w-full rounded-full border border-white/15 bg-night/60 text-[16px] font-medium backdrop-blur-md active:bg-white/10"
              >
                Read the letters again
              </button>
            </motion.div>
          )}
        </div>
      </div>
    </motion.main>
  );
}
