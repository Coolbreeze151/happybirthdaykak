"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "motion/react";
import { burst } from "@/lib/confetti";
import { haptic } from "@/lib/haptics";
import type { CardData } from "@/lib/types";
import { Cat } from "./Cat";
import { Emblem } from "./Emblems";

type Props = {
  card: CardData;
  onContinue: () => void;
};

/** Reveals a line left to right, as if it's being written in chalk. */
function ChalkLine({ text, delay, duration, className }: { text: string; delay: number; duration: number; className?: string }) {
  return (
    <motion.span
      className={`chalk block w-fit ${className ?? ""}`}
      initial={{ clipPath: "inset(-20% 100% -20% 0)" }}
      animate={{ clipPath: "inset(-20% -4% -20% 0)" }}
      transition={{ delay, duration, ease: [0.45, 0.05, 0.55, 0.95] }}
    >
      {text}
    </motion.span>
  );
}

function AgeCounter({ to, delay }: { to: number; delay: number }) {
  const v = useMotionValue(0);
  const rounded = useTransform(v, (n) => Math.round(n));
  useEffect(() => {
    const controls = animate(v, to, { delay, duration: 2.2, ease: [0.16, 1, 0.3, 1] });
    return () => controls.stop();
  }, [v, to, delay]);
  return <motion.span className="tabular-nums">{rounded}</motion.span>;
}

export function Intro({ card, onContinue }: Props) {
  const [petted, setPetted] = useState(false);
  const [hint, setHint] = useState(false);

  useEffect(() => {
    const a = setTimeout(() => burst({ x: 0.5, y: 0.3 }), 2300);
    const b = setTimeout(() => setHint(true), 5200);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, []);

  const catLabel = card.catName ?? "Your cat";

  // Sizes and gaps scale with the screen height so everything, button
  // included, fits on one screen without scrolling. overflow-clip: the cat
  // slides in from off the right edge and the note and button rise up from
  // below; without it, those moments make the page bigger than the phone, so
  // the browser zooms out and the page can scroll.
  return (
    <motion.main
      className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-clip px-6 pt-[calc(var(--safe-top)+clamp(20px,5.5dvh,56px))] pb-[calc(var(--safe-bottom)+clamp(16px,3.5dvh,28px))]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: -30, filter: "blur(6px)" }}
      transition={{ duration: 0.6 }}
    >
      <motion.p
        initial={{ opacity: 0, letterSpacing: "0.6em" }}
        animate={{ opacity: 1, letterSpacing: "0.3em" }}
        transition={{ delay: 0.2, duration: 1.4 }}
        className="text-[12px] font-medium text-chalk-muted uppercase"
      >
        {card.birthdayLabel}
      </motion.p>

      <h1 className="font-hand mt-[clamp(8px,2dvh,16px)]" aria-label={`Happy Birthday, ${card.title} ${card.name}`}>
        <ChalkLine text="Happy Birthday," delay={0.5} duration={1.1} className="text-[length:clamp(40px,7dvh,54px)] leading-[1.05] font-medium" />
        <ChalkLine
          text={`${card.title} ${card.name}`}
          delay={1.5}
          duration={1.2}
          className="text-[length:clamp(46px,min(15vw,9dvh),66px)] leading-[1.05] font-bold"
        />
        {/* A chalk underline flourish */}
        <svg viewBox="0 0 300 18" className="chalk -mt-1 h-[14px] w-[min(78%,300px)]" fill="none" aria-hidden>
          <motion.path
            d="M4 12 C60 4 120 4 170 9 S260 14 296 6"
            stroke="var(--gold)"
            strokeWidth="3.5"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ delay: 2.6, duration: 0.6, ease: "easeOut" }}
          />
        </svg>
      </h1>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 2.7 }}
        className="mt-[clamp(10px,2.5dvh,22px)] flex items-end gap-4"
      >
        {/* A little easter egg: tap the number. */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.88, rotate: -6 }}
          onClick={(e) => {
            haptic.celebrate();
            const r = e.currentTarget.getBoundingClientRect();
            burst({ x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight });
          }}
          className="font-display text-[length:clamp(60px,10.5dvh,84px)] leading-[0.8] font-semibold tracking-[-0.05em] text-chalk select-none"
          aria-label={`${card.age}. Tap for confetti`}
        >
          <AgeCounter to={card.age} delay={2.8} />
        </motion.button>
        <div className="pb-1.5 text-[15px] leading-snug text-chalk-muted">
          years of being
          <br />
          <span className="text-chalk">everyone’s favourite {card.nickname}.</span>
        </div>
      </motion.div>

      {/* A note pinned to the board, with the cat perched on top. */}
      <div className="flex flex-1 flex-col justify-center pt-[clamp(64px,13dvh,120px)] pb-[clamp(12px,3dvh,32px)]">
      <motion.section
        initial={{ opacity: 0, y: 30, rotate: 0 }}
        animate={{ opacity: 1, y: 0, rotate: -1.2 }}
        transition={{ delay: 3.1, type: "spring", stiffness: 80, damping: 15 }}
        className="relative rounded-[22px] bg-paper p-5 pt-6 text-paper-ink shadow-[0_24px_50px_-20px_rgba(0,0,0,0.6)]"
      >
        {/* Washi tape */}
        <span className="absolute -top-3 left-6 h-6 w-20 -rotate-6 rounded-[3px] bg-[#f6c3cf]/85 shadow-sm" aria-hidden />

        <motion.div
          className="absolute right-2 bottom-[calc(100%-14px)] h-[clamp(100px,17dvh,140px)] w-[clamp(100px,17dvh,140px)]"
          initial={{ x: 220, opacity: 0 }}
          animate={{ x: 0, opacity: 1, y: [0, -4, 0, -4, 0, -4, 0] }}
          transition={{ delay: 3.6, duration: 1.6, ease: "easeOut", y: { delay: 3.6, duration: 1.6 } }}
        >
          <Cat
            pose="sit"
            look={-0.6}
            className="h-full w-full"
            label={catLabel}
            onPet={() => {
              setPetted(true);
              setHint(false);
            }}
          />
          <AnimatePresence>
            {hint && !petted && (
              <motion.span
                initial={{ opacity: 0, y: 6, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="font-hand chalk pointer-events-none absolute -left-[68px] top-2 rotate-[-8deg] text-[20px] whitespace-nowrap"
                aria-hidden
              >
                psst… pet me →
              </motion.span>
            )}
          </AnimatePresence>
        </motion.div>

        <div className="flex -space-x-2.5">
          {card.letters.map((l, i) => (
            <motion.div
              key={l.id}
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ delay: 3.3 + i * 0.08, type: "spring", stiffness: 260, damping: 14 }}
              className="grid size-10 place-items-center rounded-full border-2 border-paper"
              style={{ background: `linear-gradient(135deg, ${l.palette[0]}, ${l.palette[1]})` }}
            >
              <Emblem kind={l.emblem} palette={["#ffffff", "#ffffff"]} size={28} animate={false} />
            </motion.div>
          ))}
        </div>
        <p className="mt-3.5 text-[17px] leading-snug">
          Your family has handed in <span className="font-semibold">{card.letters.length} letters</span> for you.
        </p>
        <p className="mt-1 text-[14px] leading-snug text-paper-muted">No marking needed. Just open them one at a time, and take your time with each one.</p>
      </motion.section>
      </div>

      <motion.button
        type="button"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 3.5 }}
        whileTap={{ scale: 0.96 }}
        onClick={() => {
          haptic.open();
          onContinue();
        }}
        className="h-16 w-full shrink-0 rounded-full bg-chalk text-[17px] font-semibold text-board-deep shadow-[0_12px_40px_-12px_rgba(243,239,228,0.45)]"
      >
        Open your letters →
      </motion.button>
    </motion.main>
  );
}
