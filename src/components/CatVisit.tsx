"use client";

import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue, type ValueAnimationTransition } from "motion/react";
import { Cat, type Pose } from "./Cat";

const S = 104; // cat size, px
const SPEED = 120; // walking speed, px per second

/**
 * Each time a letter opens, the cat drops by, and every letter gets its own
 * little scene:
 *
 *   stroll  walks across, sits to look at her, walks off
 *   peek    pops up over the bottom edge, looks around, ducks away
 *   yarn    chases a ball of yarn in, bats it, chases it off
 *   hang    peeks down from the top, upside down
 *   nap     wanders in, curls up for a snooze, then moves on
 *   pounce  watches a butterfly, wiggles, and leaps after it
 *   love    (the last letter) sits with happy eyes as hearts float up
 *
 * Every visit lasts a few seconds and keeps clear of the text. Tapping the
 * cat always makes it purr; while it's sitting, peeking or napping, a tap
 * also makes it stay longer, and on a slow walk it stops to sit with her.
 */
type Mode = "stroll" | "peek" | "yarn" | "hang" | "nap" | "pounce" | "love";
const MODES: Mode[] = ["stroll", "peek", "yarn", "hang", "nap", "pounce"];

type Flip = "none" | "mirror" | "upside";
type Prop = "yarn" | "butterfly" | null;

class Cancelled extends Error {}

export function CatVisit({ seed, finale, label }: { seed: number; finale: boolean; label: string }) {
  const reduce = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null);
  const safeTop = useRef<HTMLDivElement>(null);
  const safeBottom = useRef<HTMLDivElement>(null);

  const x = useMotionValue(-999);
  const y = useMotionValue(0);
  const rot = useMotionValue(0);
  const squash = useMotionValue(1);
  const propX = useMotionValue(-999);
  const propY = useMotionValue(0);
  // A ball rolls: its spin follows how far it has travelled.
  const propSpin = useTransform(propX, (v) => (v / 15) * (180 / Math.PI));

  const [visible, setVisible] = useState(false);
  const [pose, setPose] = useState<Pose>("walk");
  const [flip, setFlip] = useState<Flip>("none");
  const [look, setLook] = useState(0);
  const [lookUp, setLookUp] = useState(false);
  const [pace, setPace] = useState(1);
  const [cheer, setCheer] = useState(0);
  const [prop, setProp] = useState<Prop>(null);

  const holdUntil = useRef(0);
  const interrupt = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (reduce) return;
    const mode: Mode = finale ? "love" : MODES[seed % MODES.length];
    let cancelled = false;
    const running: { stop: () => void }[] = [];

    const W = stage.current!.clientWidth;
    const top = safeTop.current!.offsetHeight;
    const H = stage.current!.clientHeight - safeBottom.current!.offsetHeight;
    const ground = H - S - 4;
    const offL = -S - 30;
    const offR = W + 30;

    // --- Building blocks ---------------------------------------------------
    const alive = () => {
      if (cancelled) throw new Cancelled();
    };
    const wait = async (ms: number) => {
      await new Promise((r) => setTimeout(r, ms));
      alive();
    };
    const go = async (mv: MotionValue<number>, to: number | number[], opts: ValueAnimationTransition<number>) => {
      const c = animate(mv, to as number, opts);
      running.push(c);
      await c;
      alive();
    };
    /** Stay put for a while; petting adds time. */
    const hold = async (ms: number) => {
      holdUntil.current = Date.now() + ms;
      while (Date.now() < holdUntil.current) await wait(120);
    };
    /** Walk (or trot) to x. A gentle walk can be interrupted by a tap: she sits for a cuddle, then carries on. */
    const walkTo = async (tx: number, speed = 1, interruptible = true): Promise<void> => {
      setPose("walk");
      setPace(speed);
      setFlip(tx < x.get() ? "mirror" : "none");
      const c = animate(x, tx, { duration: Math.abs(tx - x.get()) / (SPEED * speed), ease: "linear" });
      running.push(c);
      const tapped = interruptible ? new Promise<"tap">((r) => (interrupt.current = () => r("tap"))) : new Promise<never>(() => {});
      const how = await Promise.race([c.then(() => "arrived" as const), tapped]);
      interrupt.current = null;
      c.stop();
      alive();
      if (how === "tap") {
        setPose("sit");
        setLook(0);
        await hold(2400);
        return walkTo(tx, speed, interruptible);
      }
    };
    const sit = (lookAt = 0) => {
      setPose("sit");
      setFlip("none");
      setLook(lookAt);
    };
    const show = () => setVisible(true);

    // --- The scenes ------------------------------------------------------------
    const scenes: Record<Mode, () => Promise<void>> = {
      async stroll() {
        x.set(offL);
        y.set(ground);
        show();
        await walkTo(W * 0.5 - S / 2);
        sit();
        await hold(2600);
        await walkTo(offR);
      },

      async peek() {
        setPose("peek");
        x.set(W * 0.64 - S / 2);
        y.set(H + 8);
        show();
        await go(y, H - S * 0.9, { type: "spring", stiffness: 260, damping: 17 });
        setLook(-0.9);
        await hold(900);
        setLook(0.9);
        await hold(900);
        setLook(0);
        await hold(1500);
        await go(y, H + 8, { duration: 0.3, ease: "easeIn" });
      },

      async yarn() {
        const rest = W * 0.34;
        x.set(offR + 120);
        y.set(ground);
        propX.set(offR);
        propY.set(H - 34);
        setProp("yarn");
        show();
        const ball = go(propX, rest, { duration: 1.3, ease: [0.2, 0.7, 0.3, 1] });
        await wait(350);
        await walkTo(rest + 22, 2, false);
        await ball;
        sit(-0.9);
        await hold(1300);
        // A swat: the ball hops and rolls away, and she's off after it.
        setFlip("mirror");
        void go(propY, [H - 34, H - 58, H - 34], { duration: 0.45, ease: "easeOut" });
        void go(propX, offL - 60, { duration: 1.2, ease: [0.3, 0.6, 0.4, 1] });
        await wait(250);
        await walkTo(offL - 20, 2.3, false);
      },

      async hang() {
        setPose("peek");
        setFlip("upside");
        x.set(W / 2 - S / 2);
        y.set(-S - 10);
        show();
        // Paws hook over the top edge; the rest dangles into view.
        await go(y, top - S * 0.08, { type: "spring", stiffness: 170, damping: 12 });
        void go(rot, [0, 7, -6, 4, -2, 0], { duration: 2.8, ease: "easeInOut" });
        setLook(0.8);
        await hold(1000);
        setLook(-0.8);
        await hold(1000);
        setLook(0);
        await hold(1400);
        await go(y, -S - 10, { duration: 0.35, ease: "easeIn" });
      },

      async nap() {
        x.set(offR);
        y.set(ground);
        show();
        await walkTo(W * 0.52 - S / 2);
        setFlip("none");
        setPose("loaf");
        await hold(3800);
        // A big stretch, then on her way.
        sit();
        await go(squash, [1, 1.08, 0.94, 1], { duration: 0.7, ease: "easeInOut" });
        await wait(250);
        await walkTo(offL);
      },

      async pounce() {
        const spot = W * 0.1;
        x.set(offL);
        y.set(ground);
        show();
        await walkTo(spot);
        sit(0.9);
        // A butterfly drifts in towards her…
        propX.set(W + 20);
        propY.set(H - S * 2.3);
        setProp("butterfly");
        setLookUp(true);
        void go(propY, [H - S * 2.3, H - S * 1.9, H - S * 2.4, H - S * 2.0, H - S * 2.2], { duration: 2.2, ease: "easeInOut" });
        await go(propX, spot + S * 1.3, { duration: 2.2, ease: [0.2, 0.6, 0.3, 1] });
        await hold(500);
        // …a wiggle…
        await go(squash, [1, 0.9, 1, 0.9, 1, 0.86], { duration: 0.75, ease: "easeInOut" });
        // …and it flutters off with the cat leaping after it.
        void go(propX, W + 60, { duration: 1.3, ease: "easeIn" });
        void go(propY, H * 0.2, { duration: 1.3, ease: "easeOut" });
        setLookUp(false);
        setPose("walk");
        setPace(2.4);
        setFlip("none");
        squash.set(1);
        const leap = { duration: 0.95, times: [0, 0.45, 1], ease: "easeOut" as const };
        void go(rot, [-16, 0, 14], leap);
        void go(y, [ground, ground - H * 0.2, ground - H * 0.05], leap);
        await go(x, offR + 40, { duration: 0.95, ease: "easeIn" });
      },

      async love() {
        x.set(offL);
        y.set(ground);
        show();
        await walkTo(W * 0.5 - S / 2);
        sit();
        await wait(400);
        for (let i = 0; i < 3; i++) {
          setCheer((c) => c + 1);
          await wait(650);
        }
        await hold(1400);
        setPose("loaf");
        await hold(2200);
        sit();
        await wait(400);
        await walkTo(offR);
      },
    };

    (async () => {
      try {
        // Let the letter finish opening first.
        await wait(1100);
        await scenes[mode]();
        setVisible(false);
        setProp(null);
      } catch (e) {
        if (!(e instanceof Cancelled)) throw e;
      }
    })();

    return () => {
      cancelled = true;
      running.forEach((c) => c.stop());
      interrupt.current?.();
    };
  }, [seed, finale, reduce, x, y, rot, squash, propX, propY]);

  if (reduce) return null;

  const inner = flip === "mirror" ? "scaleX(-1)" : flip === "upside" ? "rotate(180deg)" : undefined;

  return (
    <motion.div
      ref={stage}
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden text-paper-ink"
      exit={{ opacity: 0, transition: { duration: 0.1 } }}
    >
      <div ref={safeTop} className="invisible absolute h-[var(--safe-top)]" />
      <div ref={safeBottom} className="invisible absolute h-[var(--safe-bottom)]" />

      {prop === "yarn" && (
        <motion.div className="absolute top-0 left-0 h-[30px] w-[30px]" style={{ x: propX, y: propY, rotate: propSpin }} aria-hidden>
          <Yarn />
        </motion.div>
      )}
      {prop === "butterfly" && (
        <motion.div className="absolute top-0 left-0 h-[34px] w-[34px]" style={{ x: propX, y: propY }} aria-hidden>
          <Butterfly />
        </motion.div>
      )}

      {visible && (
        <motion.div
          className="pointer-events-auto absolute top-0 left-0"
          style={{ x, y, rotate: rot, scaleY: squash, width: S, height: S, originX: 0.5, originY: flip === "upside" ? 0 : 1 }}
        >
          <div className="h-full w-full" style={{ transform: inner }}>
            <Cat
              pose={pose}
              look={flip === "upside" ? -look : look}
              lookUp={lookUp}
              pace={pace}
              cheer={cheer}
              className="h-full w-full drop-shadow-[0_6px_10px_rgba(43,42,51,0.25)]"
              label={label}
              onPet={() => {
                if (interrupt.current) interrupt.current();
                else holdUntil.current = Math.max(holdUntil.current, Date.now() + 1800);
              }}
            />
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}

function Yarn() {
  return (
    <svg viewBox="0 0 30 30" className="h-full w-full overflow-visible">
      <circle cx="15" cy="15" r="14" fill="#ff8fb1" />
      <g stroke="#e0627a" strokeWidth="1.4" fill="none" strokeLinecap="round">
        <path d="M4 10 C12 14 18 14 26 9" />
        <path d="M3 17 C11 21 19 21 27 16" />
        <path d="M9 3 C6 12 7 20 11 28" />
        <path d="M19 2 C23 10 23 20 18 28" />
      </g>
      <circle cx="10" cy="9" r="3" fill="#fff" opacity="0.35" />
    </svg>
  );
}

function Butterfly() {
  return (
    <svg viewBox="0 0 34 34" className="h-full w-full overflow-visible">
      <motion.g animate={{ scaleX: [1, 0.25, 1] }} transition={{ duration: 0.28, repeat: Infinity, ease: "easeInOut" }} style={{ transformBox: "view-box", originX: "17px", originY: "17px" }}>
        <path d="M17 16 C10 4 2 6 4 14 C5 19 12 19 17 17Z" fill="#c3a6ff" />
        <path d="M17 18 C11 20 6 26 10 29 C13 31 16 25 17 19Z" fill="#ffd36b" />
        <path d="M17 16 C24 4 32 6 30 14 C29 19 22 19 17 17Z" fill="#c3a6ff" />
        <path d="M17 18 C23 20 28 26 24 29 C21 31 18 25 17 19Z" fill="#ffd36b" />
      </motion.g>
      <path d="M17 11 V24" stroke="#2b2a33" strokeWidth="2" strokeLinecap="round" />
      <path d="M17 11 l-3 -4 M17 11 l3 -4" stroke="#2b2a33" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}
